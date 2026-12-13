/**
 * Hyp Pay (formerly YaadPay) — https://developers.hyp.co.il/pay
 * - APISign What=SIGN: our server signs the payment-page params; the customer is redirected to pay.hyp.co.il (card data never touches our servers)
 * - APISign What=VERIFY: the only source of truth for a payment result (the redirect params are never trusted on their own)
 * - getToken / soft Token=True: stored-card charges (monthly renewal)
 * Keys come from Vercel env: HYP_MASOF, HYP_KEY, HYP_PASSP (never logged).
 * Success / error return URLs are set in the Hyp terminal settings → https://<app>/api/payments/hyp/return
 */
const BASE = "https://pay.hyp.co.il/p/";

/** Hyp keys are set (return URL + renewals can talk to Hyp). */
export function hypConfigured() {
  return !!(process.env.HYP_MASOF && process.env.HYP_KEY && process.env.HYP_PASSP);
}

/**
 * New payment pages go to Hyp when PAYMENT_PROVIDER=hyp, or, before the switch, only for the
 * test accounts (PAYMENT_TEST_EMAILS) so a live test runs in production without touching customers.
 */
export function hypReady(opts?: { tester?: boolean }) {
  return hypConfigured() && (process.env.PAYMENT_PROVIDER === "hyp" || !!opts?.tester);
}

function creds() {
  const Masof = process.env.HYP_MASOF;
  const KEY = process.env.HYP_KEY;
  const PassP = process.env.HYP_PASSP;
  if (!Masof || !KEY || !PassP) throw new Error("hyp not configured");
  return { Masof, KEY, PassP };
}

async function call(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`${BASE}?${qs}`, { method: "GET", signal: AbortSignal.timeout(20000), cache: "no-store" });
  const text = (await r.text()).trim();
  if (!r.ok) throw new Error(`hyp http ${r.status}`);
  return text;
}

/** Hyp answers with a URL-encoded string (not JSON). */
export function parseHyp(text: string) {
  return Object.fromEntries(new URLSearchParams(text.replace(/^\?/, ""))) as Record<string, string>;
}

const clean = (s: string, n: number) => String(s ?? "").replace(/[~\[\]&=]/g, " ").trim().slice(0, n);

/** Signs a payment page for an order. Amount includes VAT. Returns the URL to redirect the customer to. */
export async function createHypPaymentPage(o: {
  orderId: string;
  amount: number;
  payments: number; // 1 or 12
  productName: string;
  customer: { name: string; email: string | null; phone: string | null };
  invoice?: { name: string; taxId: string; address?: string; city?: string } | null;
}): Promise<{ ok: true; url: string } | { ok: false; code: string; raw: string }> {
  const { Masof, KEY, PassP } = creds();
  const pay = Math.max(1, Math.min(12, Math.round(o.payments)));
  const amount = o.amount.toFixed(2);
  const [first, ...rest] = String(o.invoice?.name || o.customer.name || "לקוח").trim().split(/\s+/);
  const params: Record<string, string> = {
    action: "APISign",
    What: "SIGN",
    Sign: "True",
    KEY,
    PassP,
    Masof,
    Amount: amount,
    Order: o.orderId,
    Info: clean(o.productName, 120),
    ClientName: clean(first || "לקוח", 40),
    ClientLName: clean(rest.join(" "), 40),
    UserId: o.invoice?.taxId || "000000000",
    email: o.customer.email ?? "",
    cell: (o.customer.phone ?? "").replace(/\D/g, ""),
    street: clean(o.invoice?.address ?? "", 60),
    city: clean(o.invoice?.city ?? "", 40),
    Coin: "1",
    Tash: String(pay),
    FixTash: "True",
    UTF8: "True",
    UTF8out: "True",
    PageLang: "HEB",
    MoreData: "True",
    sendemail: "True",
    // tax invoice-receipt (EZcount module on the terminal), emailed to the customer
    SendHesh: "True",
    Pritim: "True",
    heshDesc: `[0~${clean(o.productName, 100)}~1~${amount}]`,
  };
  if (process.env.HYP_TMP) params.tmp = process.env.HYP_TMP;
  const text = await call(params);
  const p = parseHyp(text);
  if (p.CCode && p.CCode !== "0") return { ok: false, code: p.CCode, raw: text.slice(0, 200) };
  if (!/(^|&)signature=/.test(text) && !p.signature) return { ok: false, code: "no-signature", raw: text.replace(/KEY=[^&]*|PassP=[^&]*/g, "").slice(0, 200) };
  return { ok: true, url: `${BASE}?${text}` };
}

/**
 * Verifies the return params server-to-server. `rawQuery` = the query string Hyp appended to our return URL,
 * passed through in its original order (Hyp checks the signature over it). CCode=0 → authentic.
 */
export async function verifyHypReturn(rawQuery: string) {
  const { Masof, KEY, PassP } = creds();
  const own = new URLSearchParams({ action: "APISign", What: "VERIFY", KEY, PassP, Masof }).toString();
  const r = await fetch(`${BASE}?${own}&${rawQuery.replace(/^\?/, "")}`, { signal: AbortSignal.timeout(20000), cache: "no-store" });
  const p = parseHyp((await r.text()).trim());
  return { ok: p.CCode === "0", code: p.CCode ?? "?" };
}

/** Card token for a paid transaction (needs the tokenization permission on the terminal). */
export async function getHypToken(transId: string) {
  const { Masof, PassP } = creds();
  const p = parseHyp(await call({ action: "getToken", Masof, PassP, TransId: transId }));
  return p.CCode === "0" && p.Token ? { token: p.Token, tokef: p.Tokef ?? null } : null;
}

/** Charges a stored token (monthly renewal). expMMYY = card expiry. */
export async function chargeHypToken(o: { token: string; expMMYY: string; amount: number; productName: string; customer: { name: string; email: string | null; phone: string | null }; taxId?: string | null }) {
  const { Masof, PassP } = creds();
  const amount = o.amount.toFixed(2);
  const p = parseHyp(
    await call({
      action: "soft",
      Masof,
      PassP,
      Token: "True",
      CC: o.token,
      Tmonth: o.expMMYY.slice(0, 2),
      Tyear: o.expMMYY.slice(2, 4),
      Amount: amount,
      Coin: "1",
      Info: clean(o.productName, 120),
      ClientName: clean(o.customer.name || "לקוח", 40),
      UserId: o.taxId || "000000000",
      email: o.customer.email ?? "",
      cell: (o.customer.phone ?? "").replace(/\D/g, ""),
      UTF8: "True",
      UTF8out: "True",
      MoreData: "True",
      SendHesh: "True",
      Pritim: "True",
      heshDesc: `[0~${clean(o.productName, 100)}~1~${amount}]`,
    }),
  );
  return { ok: p.CCode === "0", code: p.CCode, id: p.Id ?? null, hesh: p.Hesh ?? null, amount: Number(p.Amount ?? 0) };
}
