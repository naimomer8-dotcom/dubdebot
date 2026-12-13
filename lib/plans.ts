/** Duvdevani Platform – subscription tiers. All prices are before VAT; VAT is added on top. */
export const VAT = 0.18;
export type Tier = "basic" | "private" | "upgrade";
export type Billing = "onetime" | "installments";

// order matters: sales first (Nir's "מודל כוכב"); מקצוען בנדל״ן is shown separately as a bonus
export const COURSES = [
  "פשוט למכור הרבה יותר",
  "(לא) פשוט להיות עסק אלפא",
  "שפת גוף של כוכב מכירות",
  "מקצוענים בכסף",
  "מקצוען ב-AI",
  "המבוא לאסטרטגיית הון",
  "פשוט לעשות קורס / מוצר דיגיטלי שיימכר",
  "קורס NLP עסקי",
];
export const BONUS_COURSE = "מקצוען בנדל״ן";
export const BOOKS = ["להיות אלפא בעסקים", "המחיר למשתפן", "בסוף יצא לך ארנב", "האדם מחפש עצמאות"];

/** Physical workshops with Nir for members: one per half-year (Nir, 13.12.2026: don't promise quarterly). */
export const WORKSHOPS_PER_YEAR = 2;
/** Monthly Zoom with Nir: marketed as "זום חודשי (12 זומים בשנה עם ניר דובדבני)". */
export const ZOOM_LINE = "זום חודשי (12 זומים בשנה עם ניר דובדבני)";
/** Built into every account, the free one included: an activation call, not a sales call. */
export const RE_MEETING = "פגישת אסטרטגיית השקעות נדל״ן";

/** What the free דובדבני נטו opens (no credit card, no time limit). */
export const FREE_FEATURES = [
  "דובדבוט 24/6 עם כל 13 הכלים",
  "שיחה חופשית בכל נושא, ושיחה קולית עם ניר",
  `${RE_MEETING}, במתנה`,
];

const BASE_FEATURES = [
  "דובדבוט 24/6 עם כל 13 הכלים",
  `${COURSES.length} קורסים דיגיטליים של ניר + בונוס: ${BONUS_COURSE}`,
  `${BOOKS.length} רבי המכר של ניר בדיגיטל`,
  ZOOM_LINE,
  `${WORKSHOPS_PER_YEAR} סדנאות פיזיות עם ניר בשנה, אחת בכל חציון`,
  RE_MEETING,
];

export type Plan = {
  id: Tier;
  name: string;
  tagline: string;
  price: Record<Billing, number>; // per year, before VAT
  features: string[];
  highlight?: string;
};

/** The free plan, shown next to the paid ones. Not a Tier: anyone signed up and not paid is on it. */
export const FREE_PLAN = { name: "דובדבני נטו", tagline: "דובדבוט, היועץ העסקי של ניר, פתוח לך במתנה", features: FREE_FEATURES };

/** Prices from the Dec 2026 catalog ("קטלוג דובדבני - תמחור חדש"). Internal ids stay as they were (no data migration). */
export const PLANS: Plan[] = [
  {
    id: "basic",
    name: "דובדבני פלוס",
    tagline: "כל האונליין של ניר, וזום חודשי איתו, לשנה שלמה",
    price: { onetime: 4908, installments: 5748 },
    features: BASE_FEATURES,
  },
  {
    id: "private",
    name: "דובדבני 1:1",
    tagline: "הכל, ויועץ עסקי בכיר שמטמיע איתך",
    price: { onetime: 5508, installments: 6348 },
    features: ["כל מה שבדובדבני פלוס", "פגישה של שעה וחצי, אחד על אחד, עם יועץ עסקי בכיר מהצוות של ניר"],
    highlight: "הכי משתלם",
  },
  {
    id: "upgrade",
    name: "דובדבני פרסונל",
    tagline: "הכל, ופגישת אסטרטגיה אישית עם ניר דובדבני בעצמו",
    price: { onetime: 8628, installments: 9468 },
    features: ["כל מה שבדובדבני פלוס", "פגישת אסטרטגיה אישית עם ניר דובדבני, על העסק שלך"],
  },
];

export const RENEWAL_MONTHLY = 69; // after the first year, before VAT

export const planById = (id: string | null | undefined) => PLANS.find((p) => p.id === id) ?? null;
/** Display name for any stored tier, including the retired "pro" (no members held it at the switch). */
export const tierName = (t: string | null | undefined) => planById(t)?.name ?? (t === "pro" ? "Platform Pro (ישן)" : "");
export const TIER_RANK: Record<Tier, number> = { basic: 1, private: 2, upgrade: 3 };

export function priceOf(tier: Tier, billing: Billing) {
  const net = planById(tier)!.price[billing];
  const vat = Math.round(net * VAT * 100) / 100;
  const total = Math.round((net + vat) * 100) / 100;
  return { net, vat, total, perMonth: Math.round((total / 12) * 100) / 100, perMonthNet: Math.round((net / 12) * 100) / 100 };
}

export const ils = (n: number, digits = 0) => `₪${n.toLocaleString("he-IL", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

/** The next tier to offer someone who already owns `tier` (smart upsell). */
export function nextTier(tier: Tier | null): Plan | null {
  if (!tier) return planById("basic");
  if (tier === "basic") return planById("private");
  if (tier === "private") return planById("upgrade");
  return null;
}
