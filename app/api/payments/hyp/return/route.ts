import { settleHypOrder } from "@/lib/hypOrders";
import { hypConfigured } from "@/lib/hyp";
import { appUrl } from "@/lib/cardcom";

export const runtime = "nodejs";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Hyp success + error return URL (set both in the Hyp terminal settings to https://<app>/api/payments/hyp/return).
 * Hyp appends Id, CCode, Amount, ACode, Order, Sign (+ MoreData fields). Everything is verified server-to-server
 * before access opens; the customer then lands on /pay/thanks or /pay/failed.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.search.replace(/^\?/, "");
  const orderId = String(url.searchParams.get("Order") ?? "");
  if (!UUID.test(orderId)) return Response.redirect(`${appUrl()}/plans`, 303);
  if (!hypConfigured()) return Response.redirect(`${appUrl()}/pay/thanks?o=${orderId}`, 303);
  let status = "pending";
  try {
    status = (await settleHypOrder(raw)).status;
  } catch (e) {
    console.error("hyp return", (e as Error).message);
  }
  return Response.redirect(`${appUrl()}/pay/${status === "failed" ? "failed" : "thanks"}?o=${orderId}`, 303);
}
