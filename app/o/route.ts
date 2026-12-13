import { NextResponse } from "next/server";
import { planById } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** /o?p=<tier>: the old 72h "12 installments at the one-time price" link. The offer was retired with the Dec 2026 plans; the link still opens that plan's checkout at the regular price. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const tier = planById(url.searchParams.get("p"))?.id ?? "upgrade";
  const pass = new URLSearchParams({ up: tier, billing: "installments", buy: "1", utm_source: url.searchParams.get("utm_source") || "offer", utm_medium: url.searchParams.get("utm_medium") || "link", utm_campaign: url.searchParams.get("utm_campaign") || "12_at_1" });
  return NextResponse.redirect(new URL(`/plans?${pass}`, url));
}
