import { NextResponse } from "next/server";
import { capiCheckup, capiCtx } from "@/lib/metaCapi";

export const runtime = "nodejs";
const APP = process.env.PUBLIC_APP_URL ?? "https://dubdebot.vercel.app";

/** Server copy of the browser PageView in the checkup funnel, sent only to Allmo's dataset, with the same
 *  event_id as the browser event so Meta keeps one. No personal data: ip / user agent / _fbc / _fbp only. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const eventId = String(body.eventId ?? "");
  const path = String(body.path ?? "");
  if (!/^pv_[A-Za-z0-9_-]{8,40}$/.test(eventId)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  if (!(path === "/checkup2027" || path === "/checkup" || path.startsWith("/checkup/"))) return NextResponse.json({ error: "bad path" }, { status: 400 });
  const r = await capiCheckup("PageView", eventId, { ...capiCtx(req, body) }, {}, `${APP}${path}`, true, { nir: false });
  return NextResponse.json({ ok: true, allmo: r.allmo });
}
