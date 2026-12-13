import { hasCurrentConsent } from "@/lib/legal";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { db } from "./supabase";

const COOKIE = "dd_session";
const MAX_AGE = 60 * 60 * 24 * 90; // 90 days

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET missing or too short");
  return s;
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

/** Cookie = userId.sessionVersion.signature. Bumping users.session_version logs out every device. */
export async function setSession(userId: string, sessionVersion = 1) {
  const store = await cookies();
  const v = `${userId}.${sessionVersion}`;
  store.set(COOKIE, `${v}.${sign(v)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  const store = await cookies();
  store.set(COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}

/**
 * Access model (value-first, 30.11.2026): the bot, x-ray, vault and checkup are free forever.
 * "paid" = an active subscription (courses, zoom, workshop). "free" = everyone else, with no expiry.
 * "expired" now means only a user the back office blocked (access_until set to the BLOCKED sentinel).
 */
export type Access = { status: "free" | "paid" | "expired"; plan: "free" | "paid"; tier: "basic" | "private" | "upgrade" | null; accessUntil: string; daysLeft: number; renewalRequestedAt: string | null; renewalMode: string };

/** Back-office "block" writes this date. Anything before 2001 = blocked (no real access date is that old). */
export const BLOCKED_UNTIL = "1970-01-02T00:00:00.000Z";
const BLOCK_CUTOFF = Date.UTC(2001, 0, 1);

export function accessOf(row: { plan?: string | null; tier?: string | null; access_until?: string | null; renewal_requested_at?: string | null; renewal_mode?: string | null }): Access {
  const until = row.access_until ? new Date(row.access_until).getTime() : Date.now() + 30 * 86400_000;
  const ms = until - Date.now();
  const blocked = until < BLOCK_CUTOFF;
  const paid = row.plan === "paid" && ms > 0;
  return {
    status: blocked ? "expired" : paid ? "paid" : "free",
    plan: paid ? "paid" : "free",
    // "pro" was retired with the Dec 2026 plans (no member held it); read it as the top tier
    tier: paid ? (row.tier === "pro" ? "upgrade" : ((row.tier as Access["tier"]) ?? "basic")) : null,
    renewalMode: row.renewal_mode ?? "none",
    accessUntil: new Date(until).toISOString(),
    daysLeft: Math.max(0, Math.ceil(ms / 86400_000)),
    renewalRequestedAt: row.renewal_requested_at ?? null,
  };
}

/** Verifies the cookie and returns the user id + subscription access in one DB round trip. */
export async function getSession(): Promise<{ userId: string; access: Access; consent: boolean } | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [id, ver, sig] = parts;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(`${id}.${ver}`));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await db().from("users").select("session_version, plan, tier, access_until, renewal_requested_at, renewal_mode, marketing_consent, marketing_consent_text_version").eq("id", id).maybeSingle();
  if (!data || String(data.session_version) !== ver) return null;
  return { userId: id, access: accessOf(data), consent: hasCurrentConsent(data) };
}

export async function getSessionUserId(): Promise<string | null> {
  return (await getSession())?.userId ?? null;
}

/** For paid features: the user id if logged in AND the subscription is active, otherwise a ready error Response. */
export async function requireActive(): Promise<{ userId: string; access: Access; consent: boolean } | Response> {
  const s = await getSession();
  if (!s) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
  if (!s.consent) return consentRequired();
  if (s.access.status === "expired")
    return new Response(JSON.stringify({ error: "expired", message: "הגישה לחשבון הזה נחסמה. אפשר לפנות לצוות." }), { status: 402, headers: { "Content-Type": "application/json" } });
  return s;
}

/** Any member feature: the user id if logged in AND marketing consent is approved, otherwise a ready 401/403 Response. */
export async function requireMember(): Promise<string | Response> {
  const s = await getSession();
  if (!s) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
  if (!s.consent) return consentRequired();
  return s.userId;
}

/** 403 for members who have not approved the marketing consent yet (they see the consent gate). */
export const consentRequired = () =>
  new Response(JSON.stringify({ error: "consent_required", message: "צריך לאשר קבלת דיוור כדי להמשיך." }), { status: 403, headers: { "Content-Type": "application/json" } });
