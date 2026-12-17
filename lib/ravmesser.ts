import { db } from "./supabase";
import { isShabbat } from "./journeys2";

/**
 * Rav Messer subscription forms, one per January-2027 landing page (/lp/<offer>). Each form feeds the list
 * "ינואר 2027 – <offer> (מסע מיילים, כבוי)" whose series (6 designed emails, investor 4) starts on subscribe.
 * Signups on Shabbat are queued as events and pushed by the daily journeys cron.
 */
const FORMS: Record<string, string> = { checkup: "2900643", sales: "2900645", marketing: "2900647", forecast: "2900649", investor: "2900641" };

type Contact = { email: string; name: string; phone: string };

async function post(formId: string, c: Contact) {
  const body = new URLSearchParams({ "fields[subscribers_email]": c.email, "fields[subscribers_name]": c.name, "fields[subscribers_phone]": c.phone, form_id: formId, encoding: "utf-8" });
  const r = await fetch("https://subscribe.responder.co.il", { method: "POST", body, redirect: "manual", signal: AbortSignal.timeout(8000) });
  return r.status < 400;
}

/** Adds a landing-page signup to its offer's list (needs marketing consent: the series is advertising). */
export async function subscribeLp(userId: string, offer: string, c: Contact) {
  const formId = FORMS[offer];
  if (!formId) return { ok: false, reason: "no list" };
  const supabase = db();
  if (isShabbat()) {
    await supabase.from("events").insert({ user_id: userId, type: "ravmesser_pending", meta: { offer, ...c } });
    return { ok: false, reason: "shabbat, queued" };
  }
  const ok = await post(formId, c).catch(() => false);
  await supabase.from("events").insert({ user_id: userId, type: ok ? "ravmesser_lp" : "ravmesser_pending", meta: { offer, ...c } });
  return { ok };
}

/** Pushes signups queued on Shabbat (or after a failed call). Called by the daily cron. */
export async function flushLpPending() {
  if (isShabbat()) return { skipped: "shabbat" };
  const supabase = db();
  const { data } = await supabase.from("events").select("id, user_id, meta").eq("type", "ravmesser_pending").limit(500);
  let done = 0;
  for (const e of data ?? []) {
    const m = e.meta as Contact & { offer: string };
    if (!FORMS[m.offer] || !(await post(FORMS[m.offer], m).catch(() => false))) continue;
    await supabase.from("events").update({ type: "ravmesser_lp" }).eq("id", e.id);
    done++;
  }
  return { done, left: (data?.length ?? 0) - done };
}
