import { db } from "@/lib/supabase";
import { requireMember } from "@/lib/session";
import { focusById } from "@/lib/focus";

export const runtime = "nodejs";

/**
 * The "על מה מתאמנים היום?" popup: shown / pick (with topic) / browse / dismiss.
 * A pick also leaves a note on the person's onboarding lead, so the call center sees today's topic.
 */
export async function POST(req: Request) {
  const m = await requireMember();
  if (m instanceof Response) return m;
  const { action, topic } = (await req.json().catch(() => ({}))) as { action?: string; topic?: string };
  if (!["shown", "pick", "browse", "dismiss"].includes(String(action))) return Response.json({ error: "bad action" }, { status: 400 });
  const f = focusById(topic);
  if (action === "pick" && !f) return Response.json({ error: "bad topic" }, { status: 400 });
  const supabase = db();
  await supabase.from("events").insert({ user_id: m, type: `focus_${action}`, meta: f ? { topic: f.id } : {} });
  if (action === "pick" && f) {
    const { data: lead } = await supabase.from("leads").select("id").eq("user_id", m).eq("meeting_type", "onboarding").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (lead) await supabase.from("lead_activities").insert({ lead_id: lead.id, user_id: m, admin_id: null, kind: "note", meta: { topic: f.id }, body: `מתאמן היום על: ${f.title} (בחר בפופאפ בכניסה). לא ביקש שיחה.` }).then(() => {}, () => {});
  }
  return Response.json({ ok: true });
}
