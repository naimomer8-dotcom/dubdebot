import { createHash } from "crypto";

/**
 * Meta Conversions API (server events). Same dataset as the browser pixel; event_id matches the
 * browser eventID so Meta keeps one copy. No-op until META_CAPI_TOKEN is set in Vercel.
 * Email / phone are SHA-256 hashed here and never leave the server in plain text.
 */
const PIXEL = process.env.NEXT_PUBLIC_META_PIXEL_ID || "454361155165301";
const sha = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

export type CapiUser = { email?: string | null; phone?: string | null; name?: string | null; userId?: string; vid?: string | null; ip?: string | null; ua?: string | null; fbc?: string | null; fbp?: string | null };

/** Partner pixel for the checkup campaign run by Allmo (their ad account). Token lives only in Vercel: META_CAPI_TOKEN_ALLMO (Production, added 2.12.2026). */
export const ALLMO_PIXEL = process.env.NEXT_PUBLIC_ALLMO_PIXEL_ID || "2225058641556418";

export async function capi(event: string, eventId: string, user: CapiUser, custom: Record<string, unknown> = {}, sourceUrl?: string): Promise<boolean> {
  return capiTo(PIXEL, process.env.META_CAPI_TOKEN, event, eventId, user, custom, sourceUrl);
}

/** Checkup funnel events: Nir's dataset (if its token is set) + Allmo's dataset (if META_CAPI_TOKEN_ALLMO is set). */
export async function capiCheckup(event: string, eventId: string, user: CapiUser, custom: Record<string, unknown> = {}, sourceUrl?: string, allmo = false, opts: { nir?: boolean } = {}): Promise<{ nir: boolean; allmo: boolean }> {
  if (allmo && !process.env.META_CAPI_TOKEN_ALLMO) console.error("capi allmo: META_CAPI_TOKEN_ALLMO missing in this deployment");
  const [n, a] = await Promise.all([
    opts.nir === false ? Promise.resolve(false) : capiTo(PIXEL, process.env.META_CAPI_TOKEN, event, eventId, user, custom, sourceUrl),
    allmo ? capiTo(ALLMO_PIXEL, process.env.META_CAPI_TOKEN_ALLMO, event, eventId, user, custom, sourceUrl) : Promise.resolve(false),
  ]).catch(() => [false, false]);
  return { nir: n, allmo: a };
}

async function capiTo(pixel: string, token: string | undefined, event: string, eventId: string, user: CapiUser, custom: Record<string, unknown>, sourceUrl?: string): Promise<boolean> {
  if (!token || !pixel) return false;
  const ud: Record<string, unknown> = {};
  if (user.email) ud.em = [sha(user.email)];
  if (user.phone) ud.ph = [sha(String(user.phone).replace(/\D/g, "").replace(/^0/, "972"))];
  // external_id: our visitor id (dd_vid cookie), sent as-is so it equals the browser pixel's external_id; members without one fall back to their hashed user id
  if (user.vid) ud.external_id = [user.vid];
  else if (user.userId) ud.external_id = [sha(user.userId)];
  if (user.name) {
    const [fn, ...rest] = user.name.trim().split(/\s+/);
    if (fn) ud.fn = [sha(fn)];
    if (rest.length) ud.ln = [sha(rest.join(" "))];
  }
  if (user.phone || user.email) ud.country = [sha("il")];
  if (user.ip) ud.client_ip_address = user.ip;
  if (user.ua) ud.client_user_agent = user.ua;
  if (user.fbc) ud.fbc = user.fbc;
  if (user.fbp) ud.fbp = user.fbp;
  const body = {
    data: [{ event_name: event, event_time: Math.floor(Date.now() / 1000), event_id: eventId, action_source: "website", event_source_url: sourceUrl ?? process.env.PUBLIC_APP_URL ?? "https://dubdebot.vercel.app", user_data: ud, custom_data: custom }],
    ...(process.env.META_CAPI_TEST_CODE ? { test_event_code: process.env.META_CAPI_TEST_CODE } : {}),
  };
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) {
      // log Meta's error (no token, no personal data) so a failing dataset shows up in Vercel logs
      const err = await r.json().catch(() => ({}));
      console.error(`capi ${pixel} ${event} failed ${r.status}`, JSON.stringify((err as { error?: unknown }).error ?? {}).slice(0, 400));
    }
    return r.ok;
  } catch (e) {
    console.error(`capi ${pixel} ${event} error`, (e as Error).message);
    return false;
  }
}

/** Pull ip / user agent / _fbc / _fbp / dd_vid from an incoming request. `body` (the client's own read of
 *  the same cookies, plus fbclid) fills in when a cookie is missing from the request. */
export function capiCtx(req: Request, body?: Record<string, unknown>): Pick<CapiUser, "ip" | "ua" | "fbc" | "fbp" | "vid"> {
  const h = req.headers;
  const cookie = h.get("cookie") ?? "";
  const ck = (n: string) => cookie.match(new RegExp(`(?:^|; )${n}=([^;]+)`))?.[1] ?? null;
  const fromBody = (k: string, re: RegExp) => { const v = body?.[k]; return typeof v === "string" && re.test(v) ? v : null; };
  return {
    ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null,
    ua: h.get("user-agent"),
    fbc: ck("_fbc") ?? fromBody("fbc", /^fb\.1\.\d+\.[\w-]{10,300}$/),
    fbp: ck("_fbp") ?? fromBody("fbp", /^fb\.1\.\d+\.\d+$/),
    vid: ck("dd_vid") ?? fromBody("vid", /^v[a-z0-9]{8,30}$/),
  };
}
