import { overBudget, BudgetExceeded, BUDGET_MESSAGE } from "@/lib/budget";
import { alert } from "@/lib/alerts";
import { guardAccess } from "@/lib/guard";
import { hit, limited } from "@/lib/ratelimit";
import { after } from "next/server";
import { db } from "@/lib/supabase";
import { gemini, embed, pickModel, FAST_MODEL, LITE_THINKING } from "@/lib/gemini";
import { toPrompt, type FinRow } from "@/lib/financials";
import { buildContextBlock, buildStaticPrompt, PROFILE_EXTRACT_PROMPT, ToolMode, TOOLS } from "@/lib/persona";
import { cachedPrefix, forgetPrefix } from "@/lib/promptCache";
import { isGenericQuestion, lookupBank, personalize } from "@/lib/answerBank";
import { emit } from "@/lib/automation";

export const runtime = "nodejs";
export const maxDuration = 60;

const META_SEP = "\u0000DDMETA";
// history window: verbatim messages since the summary checkpoint; when it passes ROLL_AT, older ones fold into the summary
const HISTORY_ROLL_AT = 14;
const HISTORY_KEEP = 4;
const HISTORY_HARD_MAX = 20;
const CTA_TAG = /\n?\s*\[\[CTA\]\]\s*/g;
const NEXT_TAG = /\n?\s*\[\[NEXT:[^\]]*\]\]\s*/g;
/** "[[NEXT: a | b | c]]" -> up to 3 short follow-up replies the user can tap. */
function nextReplies(full: string): string[] {
  const m = full.match(/\[\[NEXT:\s*([^\]]+)\]\]/);
  if (!m) return [];
  return m[1].split("|").map((x) => x.trim().replace(/^["״']|["״']$/g, "")).filter((x) => x.length >= 2 && x.length <= 60).slice(0, 3);
}
const PAIN_RE =
  /(אין לי לקוחות|אין לקוחות|המחזור ירד|ירידה במחזור|תקוע|תקועה|במינוס|הפסדים|חובות|לסגור את העסק|נשחקתי|שחוק|ליווי|פגישה|כמה זה עולה|לעבוד איתך|לעבוד אתכם|שותף|גיוס כסף|משקיע)/;
const CTA_COOLDOWN = 4; // assistant turns between CTAs
const MAX_MSG_LEN = 4000;

type Turn = { role: "user" | "assistant"; content: string; cta: boolean };
type Attachment = { name: string; mime: string; data?: string; text?: string };

const INLINE_MIME = /^(image\/(png|jpe?g|webp|heic|heif)|application\/pdf)$/;
const MAX_INLINE_BYTES = 3_600_000; // stay under Vercel's 4.5MB body limit
const MAX_TEXT_CHARS = 40_000;

function parseAttachments(raw: unknown): Attachment[] {
  if (!Array.isArray(raw)) return [];
  let budget = MAX_INLINE_BYTES;
  const out: Attachment[] = [];
  for (const a of raw.slice(0, 5)) {
    if (!a || typeof a !== "object") continue;
    const o = a as Record<string, unknown>;
    const name = String(o.name ?? "קובץ").slice(0, 120);
    const mime = String(o.mime ?? "");
    if (typeof o.text === "string" && o.text.trim()) {
      out.push({ name, mime, text: o.text.slice(0, MAX_TEXT_CHARS) });
    } else if (typeof o.data === "string" && INLINE_MIME.test(mime)) {
      const bytes = Math.floor((o.data.length * 3) / 4);
      if (bytes > budget) continue;
      budget -= bytes;
      out.push({ name, mime, data: o.data });
    }
  }
  return out;
}

export async function POST(req: Request) {
  const gate = await guardAccess("chat", 80, 60);
  if (gate instanceof Response) return gate;
  const userId = gate.userId;
  const paid = gate.access.plan === "paid";

  const body = await req.json().catch(() => ({}));
  const attachments = parseAttachments(body.attachments);
  const voice = body.voice === true;
  const text = (String(body.message ?? "").trim() || (attachments.length ? "תסתכל על מה שצירפתי ותגיד לי מה אתה רואה." : "")).slice(0, MAX_MSG_LEN);
  const requestedMode = String(body.mode ?? "chat") as ToolMode;
  const mode: ToolMode = TOOLS.some((t) => t.id === requestedMode) ? requestedMode : "chat";
  if (!text) return new Response("empty", { status: 400 });

  // monthly ₪ budget for all AI (lib/budget.ts): pause softly instead of failing mid-answer
  if (await overBudget()) {
    return new Response(JSON.stringify({ error: "ai_budget", message: BUDGET_MESSAGE }), { status: 429, headers: { "Content-Type": "application/json" } });
  }

  // daily caps per user (protects the budget). Free (forever): FREE_DAILY_MSGS (default 30) / 5 voice. Paid: 100 / 60.
  const capKey = `u:${userId}`;
  const freeCap = Math.max(5, Number(process.env.FREE_DAILY_MSGS) || 30);
  const [chatCap, voiceCap] = paid ? [100, 60] : [freeCap, 5];
  const [dayFull, voiceFull] = await Promise.all([limited(capKey, "chat", chatCap, 60 * 24), voice ? limited(capKey, "voice", voiceCap, 60 * 24) : Promise.resolve(false)]);
  if (dayFull || voiceFull) {
    return new Response(JSON.stringify({ error: "daily_cap", message: voiceFull ? (paid ? "הגעת למכסת השיחות הקוליות להיום. נמשיך מחר – או בכתב בצ'אט." : "בפלטפורמה החינמית יש 5 תשובות קוליות ביום. נמשיך בכתב בצ'אט, או מחר בקול 🙂") : paid ? "הגעת למכסת ההודעות להיום. נמשיך מחר 🙂" : `בפלטפורמה החינמית יש ${freeCap} הודעות ביום, והגעת אליהן. נמשיך מחר 🔥` }), { status: 429, headers: { "Content-Type": "application/json" } });
  }
  if (voice) void hit(capKey, "voice").catch(() => {});

  const supabase = db();

  // ---- retrieval helpers (declared early so voice can start embedding right away) ----
  let knowledge: { source: string; content: string; id: number; similarity: number; title?: string | null; url?: string | null }[] = [];
  let golden: { question: string; answer: string }[] = [];
  let topSimilarity: number | null = null;
  let preEmb: { text: string; emb: number[] } | null = null;
  const retrieve = async (query: string) => {
    try {
      const qEmb = preEmb && preEmb.text === query ? preEmb.emb : await embed(query, "RETRIEVAL_QUERY");
      const [k, g] = await Promise.all([
        supabase.rpc("match_knowledge", { query_embedding: qEmb, match_count: voice ? 3 : 4, min_similarity: 0.6 }),
        supabase.rpc("match_golden", { query_embedding: qEmb, match_count: 2, min_similarity: 0.75 }),
      ]);
      knowledge = (k.data ?? []) as typeof knowledge;
      golden = (g.data ?? []) as typeof golden;
      topSimilarity = knowledge[0]?.similarity ?? null;
    } catch (e) {
      console.error("retrieval failed", e);
    }
  };
  // cost saver: a greeting / one-word message doesn't need a knowledge search (saves the embedding call)
  const trivial = text.replace(/[^\p{L}\p{N}]/gu, "").length < 12 && !attachments.length;
  const voiceRetrieval = voice && !trivial ? retrieve(text) : null;

  // ---- user + conversation, in parallel ----
  let conversationId: string | null = body.conversationId ?? null;
  let conv: { id: string; mode: string; cta_shown_count: number; lead_submitted: boolean; summary?: string | null; summary_upto?: number } | null = null;
  const [{ data: user }, convRes, { data: finRows }] = await Promise.all([
    supabase.from("users").select("id, full_name, profile").eq("id", userId).single(),
    conversationId
      ? supabase
          .from("conversations")
          .select("id, mode, cta_shown_count, lead_submitted, summary, summary_upto")
          .eq("id", conversationId)
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("financials").select("period, data").eq("user_id", userId).order("period", { ascending: false }).limit(3),
  ]);
  if (!user) return new Response("unauthorized", { status: 401 });
  conv = convRes.data;
  if (!conv) {
    const { data, error } = await supabase
      .from("conversations")
      .insert({ user_id: userId, mode, title: text.slice(0, 60) })
      .select("id, mode, cta_shown_count, lead_submitted")
      .single();
    if (error || !data) return new Response("db error", { status: 500 });
    conv = data;
  }
  conversationId = conv.id;
  const activeMode = (body.mode ? mode : (conv.mode as ToolMode)) || "chat";

  // cost saver: greetings / thanks / "what can you do" get a fixed answer – no model call at all
  const canned = !voice && !attachments.length && activeMode === "chat" ? cannedReply(text, user.full_name) : null;
  // cost saver: a generic question that already has an approved answer in the bank – served without the model
  let bankAnswer: { id: number; answer: string } | null = null;
  if (!canned && !voice && !attachments.length && activeMode === "chat" && !trivial && isGenericQuestion(text, !body.conversationId)) {
    try {
      const emb = await embed(text, "RETRIEVAL_QUERY");
      preEmb = { text, emb };
      const hit = await lookupBank(emb);
      if (hit) bankAnswer = { id: hit.id, answer: personalize(hit.answer, user.full_name) };
    } catch (e) {
      console.error("bank check failed", e);
    }
  }
  if (bankAnswer) {
    const cid = conversationId;
    const ans = bankAnswer;
    await supabase.from("messages").insert({ conversation_id: cid, role: "user", content: text });
    const { data: saved } = await supabase.from("messages").insert({ conversation_id: cid, role: "assistant", content: ans.answer, cta: false, model: "bank", sources: [{ bank: ans.id }] }).select("id").single();
    after(async () => {
      await supabase.rpc("bank_hit", { bank_id: ans.id });
      await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", cid);
      await supabase.from("users").update({ last_seen_at: new Date().toISOString() }).eq("id", userId);
    });
    return new Response(ans.answer + META_SEP + JSON.stringify({ conversationId: cid, messageId: saved?.id ?? null, cta: null }), {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Conversation-Id": cid },
    });
  }

  if (canned) {
    const cid = conversationId;
    await supabase.from("messages").insert({ conversation_id: cid, role: "user", content: text });
    const { data: saved } = await supabase.from("messages").insert({ conversation_id: cid, role: "assistant", content: canned, cta: false, model: "canned" }).select("id").single();
    after(async () => {
      await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", cid);
      await supabase.from("users").update({ last_seen_at: new Date().toISOString() }).eq("id", userId);
    });
    return new Response(canned + META_SEP + JSON.stringify({ conversationId: cid, messageId: saved?.id ?? null, cta: null }), {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Conversation-Id": cid },
    });
  }

  // the fixed part of the prompt is cached on Google's side (cheaper input); start resolving it now
  const staticPrompt = buildStaticPrompt({ voice, hasAttachments: attachments.length > 0, mode: activeMode });
  const route0 = pickModel({ voice, mode: activeMode, hasAttachments: attachments.length > 0, textLength: text.length });
  const cacheP = cachedPrefix(route0.model, staticPrompt);

  // cost saver: history = a short summary of everything before the checkpoint + the messages since it.
  // The window only grows between checkpoints, so consecutive calls share the same prefix and hit the cache.
  const summaryUpto = conv.summary_upto ?? 0;
  const summary = conv.summary ?? null;
  const historyP = supabase
    .from("messages")
    .select("role, content, cta")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .range(summaryUpto, summaryUpto + HISTORY_HARD_MAX - 1);

  let history: Turn[];
  if (voice) {
    const [{ data: historyRows }] = await Promise.all([historyP, voiceRetrieval]);
    history = (historyRows ?? []) as Turn[];
  } else {
    const { data: historyRows } = await historyP;
    history = (historyRows ?? []) as Turn[];
    if (!trivial) await retrieve([...history.filter((h) => h.role === "user").slice(-2).map((h) => h.content), text].join("\n"));
  }

  // save user message (not awaited – the stream starts right away; awaited before the reply is saved)
  const saveUserMsg = Promise.resolve(supabase.from("messages").insert({
    conversation_id: conversationId,
    role: "user",
    content: text,
    top_similarity: topSimilarity,
    attachments: attachments.map((a) => ({ name: a.name, mime: a.mime, kind: a.data ? (a.mime === "application/pdf" ? "pdf" : "image") : "doc" })),
  }));

  const contextBlock = buildContextBlock({
    voice,
    hasAttachments: attachments.length > 0,
    mode: activeMode,
    userName: user.full_name,
    // a bare greeting gets no stored profile, so the bot doesn't jump to old assumptions
    profile: text.replace(/[^\p{L}]/gu, "").length < 8 ? null : ((user.profile as Record<string, unknown>) ?? null),
    // cost saver: only the most relevant ~700 characters of each passage go to the model
    knowledge: knowledge.map((k) => ({ source: k.source.startsWith("vimeo:") ? `וידאו של ניר: ${k.title ?? ""}` : k.source, content: k.content.length > 700 ? k.content.slice(0, 700) + "…" : k.content })),
    goldenAnswers: golden,
    financials: trivial ? "" : toPrompt(((finRows ?? []) as FinRow[]).slice().reverse()),
    moneyProfile: (user.profile as Record<string, unknown>) ?? null,
    moneyAlways: !trivial,
  });

  const route = route0;
  const historyContents = [
    // cost saver: shorter history, and long old answers are trimmed (the model already wrote them)
    ...(summary
      ? [
          { role: "user", parts: [{ text: `[סיכום השיחה עד עכשיו – נכתב על ידי המערכת]\n${summary}` }] },
          { role: "model", parts: [{ text: "הבנתי, ממשיכים מכאן." }] },
        ]
      : []),
    ...history.slice(-HISTORY_HARD_MAX).map((h) => ({ role: h.role === "assistant" ? "model" : "user", parts: [{ text: h.role === "assistant" && h.content.length > 1500 ? h.content.slice(0, 1500) + "…" : h.content }] })),
    {
      role: "user",
      parts: [
        ...attachments.map((a) =>
          a.data
            ? { inlineData: { mimeType: a.mime, data: a.data } }
            : { text: `📎 קובץ מצורף: ${a.name}\n"""\n${a.text}\n"""` }
        ),
        { text: voice ? `${text}\n\n[שיחה קולית – תענה בדיבור: עד 3 משפטים קצרים, בלי רשימות, בלי כוכביות ובלי כותרות. רעיון אחד חזק ושאלה אחת.]` : text },
      ],
    },
  ];
  const cacheName = await cacheP;
  // with a cache: fixed rules come from the cache, and the per-user context rides in front of the new message
  const withContext = () => {
    const c = historyContents.map((m) => ({ ...m, parts: [...m.parts] }));
    const last = c[c.length - 1];
    last.parts = [{ text: `[הקשר מהמערכת – לא נכתב על ידי המשתמש]\n${contextBlock}\n[סוף ההקשר]` }, ...last.parts];
    return c;
  };

  // ---- CTA rules (deterministic layer on top of the model's own tag) ----
  const assistantTurns = history.filter((h) => h.role === "assistant");
  const lastCtaIdx = assistantTurns.map((t) => t.cta).lastIndexOf(true);
  const turnsSinceCta = lastCtaIdx === -1 ? Infinity : assistantTurns.length - 1 - lastCtaIdx;
  const userTurns = Math.floor(summaryUpto / 2) + history.filter((h) => h.role === "user").length + 1;
  const cooldownOk = turnsSinceCta >= CTA_COOLDOWN && !conv.lead_submitted;

  const encoder = new TextEncoder();
  const convRef = conv;
  let resolveDone: (trigger: string | null) => void = () => {};
  const done = new Promise<string | null>((r) => (resolveDone = r));

  // post-response work (runs after the stream finishes, kept alive by Vercel)
  after(async () => {
    const trigger = await done;
    await saveUserMsg;
    // lifecycle events for the automation engine: first question and "activated" (3rd question)
    const { data: qn } = await supabase.rpc("bump_questions", { uid: userId });
    if (qn === 1) await emit("first_question", userId, { text: text.slice(0, 200) });
    else if (qn === 3) await emit("activated", userId, {});
    await supabase
      .from("conversations")
      .update({
        updated_at: new Date().toISOString(),
        ...(trigger ? { cta_shown_count: convRef.cta_shown_count + 1 } : {}),
      })
      .eq("id", conversationId);
    if (trigger) {
      await supabase.from("events").insert({ user_id: userId, conversation_id: conversationId, type: "cta_shown", meta: { trigger } });
    }
    await supabase.from("users").update({ last_seen_at: new Date().toISOString() }).eq("id", userId);
    // learn the business profile every 3 user turns
    // cost saver: learn the profile on the 2nd turn and then every 8th – and only when there's something concrete to learn
    if (history.length + 2 > HISTORY_ROLL_AT) await rollSummary(conversationId!, summary, summaryUpto, history).catch((e) => console.error("summary", (e as Error).message));
    const concrete = /\d/.test(text) || text.length > 80;
    if (concrete && (userTurns === 2 || userTurns % 8 === 0)) {
      await updateProfile(userId, (user.profile as Record<string, unknown>) ?? {}, [...history, { role: "user", content: text, cta: false }]);
    }
  });

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (t: string) => {
        if (closed || !t) return;
        try {
          controller.enqueue(encoder.encode(t));
        } catch {
          closed = true;
        }
      };
      let full = "";
      let usage: unknown = null;
      try {
        const maxOutputTokens = voice ? 400 : ["workplan", "forecast", "sales_script", "feasibility", "campaign", "financials", "payslip", "vat"].includes(activeMode) ? 8192 : 900;
        const plain = () =>
          gemini().models.generateContentStream({
            model: route.model,
            contents: withContext(),
            config: { systemInstruction: staticPrompt, maxOutputTokens, ...route.thinking },
          });
        let response: Awaited<ReturnType<typeof plain>>;
        if (cacheName) {
          try {
            response = await gemini().models.generateContentStream({
              model: route.model,
              contents: withContext(),
              config: { cachedContent: cacheName, maxOutputTokens, ...route.thinking },
            });
          } catch (e) {
            console.error("cached call failed, retrying without cache", (e as Error).message);
            forgetPrefix(cacheName);
            response = await plain();
          }
        } else {
          response = await plain();
        }
        let pending = "";
        for await (const chunk of response) {
          if (chunk.usageMetadata) usage = chunk.usageMetadata;
          const t = chunk.text ?? "";
          if (!t) continue;
          full += t;
          // hold back a small tail so a split "[[CTA]]" / "[[NEXT: …]]" tag never reaches the client;
          // once a "[[" opens, everything after it waits for the end of the stream
          pending = (pending + t).replace(CTA_TAG, "").replace(NEXT_TAG, "");
          const open = pending.indexOf("[[");
          let cut = open >= 0 ? open : pending.length - 10;
          if (cut > 0) {
            // never split a surrogate pair (emoji) – that turns into "��" on the client
            const c = pending.charCodeAt(cut - 1);
            if (c >= 0xd800 && c <= 0xdbff) cut--;
            send(pending.slice(0, cut));
            pending = pending.slice(cut);
          }
        }
        send(pending.replace(CTA_TAG, "").replace(NEXT_TAG, "").replace(/\[\[NEXT:[^\]]*$/, "").trimEnd());
      } catch (e) {
        console.error("gemini error", e);
        if (!(e instanceof BudgetExceeded)) void alert("gemini_error", "תקלה בתשובות של ה-AI", [`שגיאה: ${(e as Error).message?.slice(0, 300)}`, `מצב: ${activeMode}`], 30);
        const fallback = full ? "\n\n(נקטעתי באמצע – תכתוב לי \"תמשיך\" ואמשיך מאיפה שעצרתי.)" : "משהו נתקע אצלי רגע. תנסה לשלוח שוב.";
        full += fallback;
        send(fallback);
      }

      const modelWantsCta = /\[\[CTA\]\]/.test(full);
      const next = voice ? [] : nextReplies(full);
      const clean = full.replace(CTA_TAG, "").replace(NEXT_TAG, "").replace(/\[\[NEXT:[^\]]*$/, "").trim();
      let trigger: string | null = null;
      if (cooldownOk && !voice) {
        // not on the first answer – earn the right to offer a meeting first
        if (modelWantsCta && userTurns >= 3) trigger = "model";
        else if (PAIN_RE.test(text) && userTurns >= 3) trigger = "pain_keyword";
        else if (userTurns >= 6 && convRef.cta_shown_count === 0) trigger = "depth";
      }

      await saveUserMsg;
      const { data: saved, error: saveErr } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          role: "assistant",
          content: clean,
          cta: !!trigger,
          model: route.model,
          usage,
          sources: knowledge.map((k) => ({ id: k.id, source: k.source, similarity: Number(k.similarity.toFixed(3)) })),
        })
        .select("id")
        .single();
      if (saveErr) console.error("assistant save failed", saveErr.message);

      // a course video where Nir talks about this exact thing, opened at the right minute
      const vk = knowledge.find((k) => k.source.startsWith("vimeo:") && k.similarity >= 0.66);
      const video = vk ? { id: vk.source.slice(6), start: Number(/#t=(\d+)s/.exec(vk.url ?? "")?.[1] ?? 0), title: vk.title ?? "" } : null;
      send(META_SEP + JSON.stringify({ conversationId, messageId: saved?.id ?? null, cta: trigger, next, video }));
      if (!closed) {
        try {
          controller.close();
        } catch {}
      }

      resolveDone(trigger);
    },
    cancel() {
      resolveDone(null);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Conversation-Id": conversationId,
    },
  });
}

/**
 * Folds the older part of the window into the running summary and moves the checkpoint,
 * keeping the last HISTORY_KEEP messages verbatim. Runs after the reply, on the cheap model.
 */
async function rollSummary(conversationId: string, prev: string | null, upto: number, window: Turn[]) {
  const fold = window.slice(0, Math.max(0, window.length - HISTORY_KEEP));
  if (!fold.length) return;
  const transcript = fold.map((t) => `${t.role === "user" ? "משתמש" : "ניר"}: ${t.content.slice(0, 900)}`).join("\n");
  const res = await gemini().models.generateContent({
    model: FAST_MODEL,
    contents: [{ role: "user", parts: [{ text: `סכם בעברית, עד 150 מילים, את השיחה בין בעל עסק לניר דובדבני (יועץ עסקי). שמור: פרטי העסק והמספרים שנאמרו, מה כבר נבנה (תחזית/תוכנית/תסריט ועיקריהם), החלטות, ומה נשאר פתוח. בלי הקדמות.\n\n${prev ? `סיכום קודם:\n${prev}\n\n` : ""}המשך השיחה:\n${transcript}` }] }],
    config: { maxOutputTokens: 400, ...LITE_THINKING },
  });
  const next = (res.text ?? "").trim();
  if (!next) return;
  await db().from("conversations").update({ summary: next.slice(0, 2000), summary_upto: upto + fold.length }).eq("id", conversationId);
}

async function updateProfile(userId: string, current: Record<string, unknown>, turns: Turn[]) {
  try {
    const transcript = turns
      .filter((t) => t.role === "user")
      .slice(-8)
      .map((t) => `משתמש: ${t.content.slice(0, 600)}`)
      .join("\n");
    const res = await gemini().models.generateContent({
      model: FAST_MODEL,
      contents: [{ role: "user", parts: [{ text: `${PROFILE_EXTRACT_PROMPT}\n\nפרופיל קיים: ${JSON.stringify(current)}\n\n${transcript}` }] }],
      config: { responseMimeType: "application/json", ...LITE_THINKING },
    });
    const raw = JSON.parse(res.text ?? "{}") as Record<string, unknown>;
    const KEYS = ["business_type", "business_name", "years_active", "monthly_revenue", "employees", "main_channel", "avg_deal_price", "main_pain", "goal", "city"];
    const extracted: Record<string, string> = {};
    for (const k of KEYS) {
      const v = raw?.[k];
      if ((typeof v === "string" || typeof v === "number") && String(v).trim()) extracted[k] = String(v).trim().slice(0, 160);
    }
    if (Object.keys(extracted).length) {
      // re-read right before writing, so fields saved meanwhile (e.g. the money self-check) are kept
      const { data: fresh } = await db().from("users").select("profile").eq("id", userId).maybeSingle();
      const base = { ...current, ...((fresh?.profile as Record<string, unknown>) ?? {}) };
      await db().from("users").update({ profile: { ...base, ...extracted } }).eq("id", userId);
    }
  } catch (e) {
    console.error("profile update failed", e);
  }
}

/** Fixed answers for messages that don't need the model. Returns null when the model should answer. */
function cannedReply(text: string, fullName: string | null): string | null {
  const t = text.trim().replace(/[!?.,🙂😊👋🙏❤️]+/gu, "").replace(/\s+/g, " ").trim();
  if (t.length > 40) return null;
  const first = (fullName ?? "").trim().split(/\s+/)[0] || "";
  const hi = first ? `היי ${first}` : "היי";
  if (/^(היי+|הי|שלום|אהלן|הלו|מה נשמע|מה קורה|מה המצב|בוקר טוב|ערב טוב|צהריים טובים|שלום ניר|היי ניר)( ניר)?( מה נשמע| מה קורה)?$/.test(t)) {
    return `${hi} 👋 כאן ניר. בלי הקדמות: מה העסק, ומה המספר האחד שתרצה להזיז החודש? מחזור, לקוחות, מחיר, צוות – תזרוק ואני על זה.`;
  }
  if (/^(תודה|תודה רבה|תודה ניר|תודה רבה ניר|סבבה תודה|מעולה תודה|אחלה תודה|תותח|אלוף)$/.test(t)) {
    return "בכיף. רק תזכור: אסטרטגיה בלי ביצוע זה מסמך יפה במגירה 🔥 מה המשימה הראשונה שאתה מבצע השבוע?";
  }
  if (/^(מה אתה יודע לעשות|מה אתה עושה|מה אפשר לעשות פה|מה אפשר לעשות כאן|איך זה עובד|במה אתה יכול לעזור|מי אתה)$/.test(t)) {
    return `${hi}. אני ניר, ובקיצור – אני היועץ שלך 24/6:\n\n- **שאלה עסקית** – תשאל, תקבל תשובה חדה ומה לעשות מחר בבוקר.\n- **תוכנית עבודה, תחזית, תסריט מכירה, רעיונות לקמפיין** – בתפריט הכלים.\n- **דוחות כספיים, תלוש שכר, מע״מ** – תעלה קובץ ואני מפרק לך אותו.\n- **שיחה קולית** – לחיצה על הטלפון ומדברים.\n\nאז מה הכי בוער לך בעסק עכשיו?`;
  }
  return null;
}
