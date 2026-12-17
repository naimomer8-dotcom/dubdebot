import { db } from "@/lib/supabase";
import { getSession } from "@/lib/session";
import { alert } from "@/lib/alerts";
import { logActivity, openOnboardingLead } from "@/lib/crm";
import { SLOTS, asapAt, nextAt, whenLabel } from "@/lib/callSlots";
import { focusById } from "@/lib/focus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in user's 15-minute explanation call: waiting (and the window they picked), or booked. */
export async function GET() {
  const sess = await getSession();
  if (!sess) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { data } = await db().from("leads").select("status, meeting_at, next_call_at, created_at, trigger").eq("user_id", sess.userId).eq("meeting_type", "onboarding").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return Response.json({ onboarding: null }, { headers: { "Cache-Control": "no-store" } });
  const stage = data.status === "met" || data.status === "sold" ? "done" : data.status === "scheduled" && data.meeting_at ? "booked" : data.status === "not_relevant" ? "closed" : "waiting";
  return Response.json({ onboarding: { stage, meetingAt: data.meeting_at, callAt: data.next_call_at, since: data.created_at, source: data.trigger ?? null } }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * The person picks morning / noon / evening for the call: "לחזור אליו" at that window, a CRM note and a team alert.
 * slot "asap" = the "תיאום שיחת הטמעה" popup shown on every visit: makes sure the person has an onboarding lead
 * (older members may have none), and asks the rep to call as soon as possible.
 */
export async function POST(req: Request) {
  const sess = await getSession();
  if (!sess) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { slot, topic } = (await req.json().catch(() => ({}))) as { slot?: string; topic?: string };
  if (slot === "asap") return requestAsap(sess.userId, focusById(topic));
  const s = SLOTS.find((x) => x.id === slot);
  if (!s) return Response.json({ error: "bad slot" }, { status: 400 });
  const supabase = db();
  const { data: lead } = await supabase.from("leads").select("id, user_id, full_name, phone, email, status").eq("user_id", sess.userId).eq("meeting_type", "onboarding").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!lead) return Response.json({ error: "no lead" }, { status: 404 });
  if (["scheduled", "met", "sold"].includes(lead.status)) return Response.json({ ok: true, unchanged: true });
  const at = nextAt(s.hour);
  await supabase.from("leads").update({ next_call_at: at.toISOString(), status: "callback", updated_at: new Date().toISOString() }).eq("id", lead.id);
  const body = `בחר מועד באתר: ביקש את שיחת ההסבר (רבע שעה) ב${s.label}. נקבע "לחזור אליו" ל-${whenLabel(at)}.`;
  await logActivity({ leadId: lead.id, userId: lead.user_id, adminId: null, kind: "note", body, contact: { phone: lead.phone, full_name: lead.full_name, email: lead.email }, status: "callback" });
  await alert(`call_pick:${lead.id}`, `ביקש שיחת הסבר: ${lead.full_name}`, [`${lead.full_name} · ${lead.phone}`, body], 30);
  return Response.json({ ok: true, callAt: at.toISOString() });
}

async function requestAsap(userId: string, f: ReturnType<typeof focusById> = null) {
  const supabase = db();
  const { data: u } = await supabase.from("users").select("full_name, phone, email").eq("id", userId).maybeSingle();
  if (!u) return Response.json({ error: "no user" }, { status: 404 });
  const leadId = await openOnboardingLead({ userId, fullName: (u.full_name as string) ?? "", phone: (u.phone as string) ?? null, email: (u.email as string) ?? null, source: "onboarding_popup" });
  if (!leadId) return Response.json({ error: "no lead" }, { status: 500 });
  const { data: lead } = await supabase.from("leads").select("id, user_id, full_name, phone, email, status").eq("id", leadId).maybeSingle();
  if (!lead) return Response.json({ error: "no lead" }, { status: 500 });
  await supabase.from("events").insert({ user_id: userId, type: "onboarding_requested", meta: { via: "popup", lead_status: lead.status, topic: f?.id ?? null } });
  if (["scheduled", "met", "sold"].includes(lead.status)) return Response.json({ ok: true, unchanged: true });
  const at = asapAt();
  await supabase.from("leads").update({ next_call_at: at.toISOString(), status: "callback", updated_at: new Date().toISOString() }).eq("id", lead.id);
  const body = f
    ? `🔥 חם: מתאמן היום על ${f.title} וביקש שיחה של 10 דקות (פופאפ "על מה מתאמנים היום"). לחזור אליו בהקדם: ${whenLabel(at)}.\nפתיח מומלץ: ${f.opener}`
    : `ביקש שיחת הטמעה לפלטפורמה (לחץ על הפופאפ בכניסה). לחזור אליו בהקדם: ${whenLabel(at)}.`;
  await logActivity({ leadId: lead.id, userId: lead.user_id, adminId: null, kind: "note", body, contact: { phone: lead.phone, full_name: lead.full_name, email: lead.email }, status: "callback" });
  await alert(`onb_request:${lead.id}`, f ? `ביקש שיחה על ${f.title}: ${lead.full_name}` : `ביקש שיחת הטמעה: ${lead.full_name}`, [`${lead.full_name} · ${lead.phone}`, body], 30);
  return Response.json({ ok: true, callAt: at.toISOString() });
}
