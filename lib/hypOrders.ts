import { db } from "./supabase";
import { verifyHypReturn, getHypToken } from "./hyp";
import { activateSubscription } from "./subscription";
import { notifyPayment } from "./paymentAlerts";
import { alert } from "./alerts";
import { capi } from "./metaCapi";
import { planById, type Billing, type Tier } from "./plans";

export type HypSettle = { status: "paid" | "pending" | "failed" | "not_found"; orderId?: string };

/**
 * Settles an order from the Hyp return redirect. The params are verified with Hyp (APISign VERIFY)
 * before anything opens. Safe to call many times: the order is claimed once via `notified_at`.
 * `rawQuery` = the exact query string Hyp sent back (its signature covers the original order of params).
 */
export async function settleHypOrder(rawQuery: string): Promise<HypSettle> {
  const p = Object.fromEntries(new URLSearchParams(rawQuery)) as Record<string, string>;
  const orderId = String(p.Order ?? "");
  const supabase = db();
  const { data: order } = await supabase
    .from("orders")
    .select("id, user_id, tier, billing, kind, status, amount_total, amount_net, customer_name, customer_phone, customer_email, installments, invoice_tax_id, notified_at")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { status: "not_found" };
  if (order.status === "paid") return { status: "paid", orderId };

  if (p.CCode !== "0") {
    // declined / cancelled on the payment page: tell the team so a rep closes it (once per order)
    await supabase.from("orders").update({ provider: "hyp", provider_error: `return ${p.CCode ?? "?"}` }).eq("id", order.id);
    await alert(`hyp_failed:${order.id}`, "תשלום נכשל באשראי, לסגור דרך נציג", [`${order.customer_name ?? ""} · ${order.customer_phone ?? ""} · ${order.customer_email ?? ""}`, `מסלול: ${planById(order.tier)?.name ?? order.tier} · ₪${order.amount_total}`, `הייפ: CCode ${p.CCode ?? "?"}`, "הלקוח רצה לקנות. לחזור אליו היום עם קישור תשלום."], 60 * 24 * 30).catch(() => {});
    return { status: "failed", orderId };
  }

  const v = await verifyHypReturn(rawQuery);
  if (!v.ok) {
    await alert(`hyp_verify:${order.id}`, "אימות תשלום מול הייפ נכשל", [`הזמנה ${order.id}`, `VERIFY CCode: ${v.code}`, "המנוי לא נפתח אוטומטית. לבדוק בממשק הייפ ולפתוח ידנית מדשבורד התשלומים."], 1);
    return { status: "pending", orderId };
  }
  const paid = Number(p.Amount ?? 0);
  if (Math.abs(paid - Number(order.amount_total)) > 0.01) {
    await alert(`hyp_amount:${order.id}`, "סכום ששולם לא תואם להזמנה", [`הזמנה ${order.id}`, `בהזמנה: ₪${order.amount_total}`, `שולם בהייפ: ₪${paid}`, "המנוי לא נפתח אוטומטית. לבדוק ידנית בדשבורד התשלומים."], 1);
    return { status: "pending", orderId };
  }

  // claim once
  const { data: claimed } = await supabase.from("orders").update({ notified_at: new Date().toISOString() }).eq("id", order.id).is("notified_at", null).select("id").maybeSingle();
  if (!claimed) return { status: "pending", orderId };

  const transId = String(p.Id ?? "");
  const last4 = p.L4digit || null;
  const payments = Number(p.Payments || order.installments || 1);
  const docNumber = p.Hesh && p.Hesh !== "0" ? String(p.Hesh) : null;
  await supabase
    .from("orders")
    .update({ provider: "hyp", provider_ref: transId, method: "credit", doc_number: docNumber, card_last4: last4, num_payments: payments, provider_error: null })
    .eq("id", order.id);

  // keep a card token for the monthly renewal after the year (needs tokenization enabled on the terminal)
  if (transId) {
    const tk = await getHypToken(transId).catch(() => null);
    if (tk) {
      const exp = p.Tmonth && p.Tyear ? `${String(p.Tmonth).padStart(2, "0")}${String(p.Tyear).slice(-2)}` : tk.tokef ? `${tk.tokef.slice(2, 4)}${tk.tokef.slice(0, 2)}` : null;
      await supabase.from("users").update({ card_token: tk.token, card_exp: exp, card_last4: last4, card_provider: "hyp" }).eq("id", order.user_id);
    }
  }

  try {
    await activateSubscription({ userId: order.user_id, tier: order.tier as Tier, billing: order.billing as Billing, channel: "self", orderId: order.id });
  } catch (e) {
    await alert(`hyp_activate:${order.id}`, "תשלום עבר אבל פתיחת המנוי נכשלה", [`הזמנה ${order.id}`, `שגיאה: ${(e as Error).message}`, "לפתוח ידנית מדשבורד התשלומים."], 1);
  }

  await capi("Purchase", `pur_${order.id}`, { email: order.customer_email, phone: order.customer_phone, userId: order.user_id }, { value: Number(order.amount_total), currency: "ILS", content_name: order.tier, content_type: "product" });

  await notifyPayment({
    orderId: order.id,
    name: order.customer_name ?? "",
    phone: order.customer_phone,
    email: order.customer_email,
    plan: planById(order.tier)?.name ?? order.tier,
    kind: String(order.kind ?? "annual").startsWith("upgrade") ? "upgrade" : "annual",
    payments,
    total: Number(order.amount_total),
    net: Number(order.amount_net),
    docNumber,
    docUrl: null,
    provider: "Hyp",
    ref: transId,
  }).catch((e) => console.error("notify payment", (e as Error).message));

  return { status: "paid", orderId };
}
