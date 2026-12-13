import { getSession, consentRequired } from "@/lib/session";
import { db } from "@/lib/supabase";
import { limited } from "@/lib/ratelimit";
import { emit } from "@/lib/automation";
import { PLANS, priceOf, TIER_RANK, type Billing, type Tier } from "@/lib/plans";
import { offersFor } from "@/lib/offers";
import { cardcomReady, createPaymentPage } from "@/lib/cardcom";
import { hypReady, createHypPaymentPage } from "@/lib/hyp";
import { alert } from "@/lib/alerts";
import { parseInvoice } from "@/lib/invoice";

export const runtime = "nodejs";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/**
 * Starts a purchase. Creates a pending order and:
 * - when Cardcom is configured (CARDCOM_TERMINAL + CARDCOM_API_NAME) → returns its hosted payment URL;
 * - until then → opens a "purchase" lead so a rep sends a payment link within 24h.
 * Body: { tier, billing, via?: "self" | "rep", invoice?: { name, taxId, address, city } }
 * Self-checkout requires invoice details (ת.ז / ח.פ) for the Cardcom tax invoice; they are saved on the user for next time.
 */
export async function GET() {
  const s = await getSession();
  if (!s) return json({ error: "unauthorized" }, 401);
  const { data: u } = await db().from("users").select("full_name, invoice_name, invoice_tax_id, invoice_address, invoice_city").eq("id", s.userId).maybeSingle();
  return json({ name: u?.invoice_name || u?.full_name || "", taxId: u?.invoice_tax_id || "", address: u?.invoice_address || "", city: u?.invoice_city || "" });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return json({ error: "unauthorized" }, 401);
  if (!s.consent) return consentRequired();
  if (await limited(`u:${s.userId}`, "checkout", 10, 60)) return json({ error: "יותר מדי ניסיונות. נסה שוב בעוד כמה דקות." }, 429);
  const b = await req.json().catch(() => ({}));
  const tier = String(b.tier) as Tier;
  const billing = (b.billing === "installments" ? "installments" : "onetime") as Billing;
  const via = b.via === "rep" ? "rep" : "self";
  if (!PLANS.some((p) => p.id === tier)) return json({ error: "מסלול לא קיים" }, 400);
  const inv = b.invoice ? parseInvoice(b.invoice) : null;
  if (via === "self" && !inv?.ok) return json({ error: inv && !inv.ok ? inv.error : "צריך למלא פרטים לחשבונית." }, 422);
  const invoice = inv?.ok ? inv.value : null;

  const supabase = db();
  const { data: u } = await supabase.from("users").select("id, full_name, phone, email, plan, tier").eq("id", s.userId).single();
  if (!u) return json({ error: "unauthorized" }, 401);

  // upgrade: pay only the difference
  const owned = u.plan === "paid" ? (u.tier as Tier | null) : null;
  if (owned && TIER_RANK[tier] <= TIER_RANK[owned]) return json({ error: "המסלול הזה כבר כלול במנוי שלך." }, 400);
  const offers = owned ? {} : await offersFor(s.userId);
  const target = priceOf(tier, billing, offers);
  const base = owned ? priceOf(owned, billing) : null;
  let net = Math.round((target.net - (base?.net ?? 0)) * 100) / 100;
  let vat = Math.round(net * 0.18 * 100) / 100;
  let total = Math.round((net + vat) * 100) / 100;
  // live payment test: only for accounts listed in PAYMENT_TEST_EMAILS (or the older CARDCOM_TEST_EMAILS) (1 ₪, or 12 ₪ = 12 × 1 ₪ for installments)
  const testers = (process.env.PAYMENT_TEST_EMAILS || process.env.CARDCOM_TEST_EMAILS || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  const tester = !!u.email && testers.includes(String(u.email).toLowerCase());
  if (tester) {
    total = billing === "installments" ? 12 : 1;
    net = Math.round((total / 1.18) * 100) / 100;
    vat = Math.round((total - net) * 100) / 100;
  }

  const { data: order, error } = await supabase
    .from("orders")
    .insert({ user_id: s.userId, tier, billing, amount_net: net, vat, amount_total: total, status: "pending", channel: via, installments: billing === "installments" ? 12 : 1, customer_name: u.full_name, customer_phone: u.phone, customer_email: u.email, invoice_name: invoice?.name ?? null, invoice_tax_id: invoice?.taxId ?? null, invoice_address: invoice?.address || null, invoice_city: invoice?.city || null, source: "checkout", kind: Object.keys(offers).length ? `annual:offer:${Object.keys(offers).join("+")}` : "annual" })
    .select("id")
    .single();
  if (error || !order) return json({ error: "משהו השתבש. נסה שוב." }, 500);
  if (invoice) await supabase.from("users").update({ invoice_name: invoice.name, invoice_tax_id: invoice.taxId, invoice_address: invoice.address || null, invoice_city: invoice.city || null }).eq("id", s.userId);

  // campaign params from the plan page link (utm_*, fbclid, gclid, ref), kept for attribution
  const utm: Record<string, string> = {};
  for (const [k, v] of Object.entries((b.utm ?? {}) as Record<string, unknown>)) if (/^(utm_[a-z]+|fbclid|gclid|ref)$/.test(k) && typeof v === "string") utm[k] = v.slice(0, 120);
  await emit("checkout_started", s.userId, { order_id: order.id, tier, billing, via, upgrade_from: owned, amount_total: total, utm });
  if (Object.keys(utm).length) await supabase.from("events").insert({ user_id: s.userId, type: "checkout_utm", meta: { order_id: order.id, tier, ...utm } });

  if (hypReady({ tester }) && via === "self") {
    const planName = PLANS.find((p) => p.id === tier)!.name;
    try {
      const page = await createHypPaymentPage({
        orderId: order.id,
        amount: total,
        payments: billing === "installments" ? 12 : 1,
        productName: `${planName} · ${owned ? "שדרוג מנוי" : "מנוי שנתי"} · Duvdevani Platform`,
        customer: { name: u.full_name ?? "", email: u.email ?? null, phone: u.phone ?? null },
        invoice,
      });
      if (page.ok) {
        await supabase.from("orders").update({ provider: "hyp" }).eq("id", order.id);
        return json({ status: "redirect", orderId: order.id, total, url: page.url });
      }
      await supabase.from("orders").update({ provider: "hyp", provider_error: `sign ${page.code}` }).eq("id", order.id);
      await alert("hyp_create", "דף התשלום של הייפ לא נוצר", [`קוד: ${page.code}`, "הלקוח הועבר לנציג במקום."], 30);
    } catch (e) {
      await alert("hyp_create", "הייפ לא זמין", [`שגיאה: ${(e as Error).message.slice(0, 200)}`, "הלקוח הועבר לנציג במקום."], 30);
    }
    // fall through: a rep closes it with a payment link
  } else if (cardcomReady() && via === "self") {
    const planName = PLANS.find((p) => p.id === tier)!.name;
    const payments = billing === "installments" ? 12 : 1;
    try {
      const lp = await createPaymentPage({
        orderId: order.id,
        amount: total,
        payments,
        productName: `${planName} · ${owned ? "שדרוג מנוי" : "מנוי שנתי"} · Duvdevani Platform`,
        customer: { name: u.full_name ?? "", email: u.email ?? null, phone: u.phone ?? null },
        invoice,
      });
      if (lp.ResponseCode === 0 && lp.Url && lp.LowProfileId) {
        await supabase.from("orders").update({ lp_id: lp.LowProfileId, provider: "cardcom" }).eq("id", order.id);
        return json({ status: "redirect", orderId: order.id, total, url: lp.Url });
      }
      await supabase.from("orders").update({ provider_error: `create ${lp.ResponseCode}: ${String(lp.Description ?? "").slice(0, 200)}` }).eq("id", order.id);
      await alert("cardcom_create", "דף התשלום של קארדקום לא נוצר", [`קוד: ${lp.ResponseCode}`, `תיאור: ${String(lp.Description ?? "").slice(0, 200)}`, "הלקוח הועבר לנציג במקום."], 30);
    } catch (e) {
      await alert("cardcom_create", "קארדקום לא זמין", [`שגיאה: ${(e as Error).message.slice(0, 200)}`, "הלקוח הועבר לנציג במקום."], 30);
    }
    // fall through: a rep closes it with a payment link
  }

  // no provider yet (or the user asked for a rep): a rep closes it with a payment link
  const planName = PLANS.find((p) => p.id === tier)!.name;
  await supabase.from("leads").insert({
    user_id: s.userId,
    meeting_type: "purchase",
    full_name: u.full_name,
    phone: u.phone,
    email: u.email,
    note: `${owned ? `שדרוג מ-${owned} ל-` : "רכישת "}${planName}${offers.privateHalf && tier === "private" ? " · בונוס Private בחצי מחיר" : ""}${offers.installmentsAtOnetime && billing === "installments" ? " · הצעת 72 שעות: תשלומים במחיר תשלום אחד" : ""} · ${billing === "installments" ? "12 תשלומים" : "תשלום אחד"} · ₪${total.toLocaleString("he-IL")} כולל מע״מ · הזמנה ${order.id.slice(0, 8)}${invoice ? ` · חשבונית: ${invoice.name}, ${invoice.taxId}` : ""}`,
    trigger: via === "rep" ? "rep_requested" : "checkout_no_provider",
  });
  await supabase.from("users").update({ renewal_requested_at: new Date().toISOString() }).eq("id", s.userId);
  if (via === "rep") await emit("rep_requested", s.userId, { order_id: order.id, tier, billing });

  return json({ status: "rep", orderId: order.id, total });
}
