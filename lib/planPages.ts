/**
 * Per-plan landing pages (/plans/basic = פלוס, /plans/private = 1:1, /plans/upgrade = פרסונל).
 * Copy lives here; prices and inclusions always come from lib/plans.ts.
 */
import type { Billing, Tier } from "./plans";

export type PlanPage = {
  id: Tier;
  eyebrow: string;
  title: string;
  gold: string;
  promise: string;
  forWho: string[];
  extras: { t: string; d: string }[];
  steps: { t: string; d: string }[];
  faq: { q: string; a: string }[];
  og: string;
};

const BASE_STEPS = [
  { t: "הכל נפתח מיד", d: "דובדבוט, הכלים, 8 הקורסים, קורס הבונוס ו-4 הספרים נפתחים תוך דקות מהסליקה, עם המייל שנרשמת איתו." },
  { t: "מתחילים לעבוד", d: "שאלה ראשונה לניר, רנטגן עסקי של 3 דקות, ואחר כך תחזית ותוכנית עבודה שנשמרות בתיק העסקי שלך." },
  { t: "נפגשים", d: "ההזמנות לזום החודשי עם ניר ולסדנאות הפיזיות מגיעות בוואטסאפ ובמייל, ונציג מתאם איתך את פגישת אסטרטגיית השקעות הנדל״ן." },
];

export const PLAN_PAGES: Record<Tier, PlanPage> = {
  basic: {
    id: "basic",
    eyebrow: "דובדבני פלוס",
    title: "כל האונליין של ניר.",
    gold: "לשנה שלמה.",
    promise: "השיטה של ניר דובדבני, 22 שנה של ליווי עסקים, בתוך פלטפורמה אחת: דובדבוט 24/6, 8 קורסים, 4 ספרים, זום חודשי עם ניר ו-2 סדנאות פיזיות בשנה.",
    forWho: ["בעל עסק שרוצה את כל השיטה של ניר ואת דובדבוט", "מי שרוצה לעבוד עליה בקצב שלו", "מי שרוצה סדר: תחזית, תוכנית עבודה ומשימות במקום אחד"],
    extras: [],
    steps: BASE_STEPS,
    faq: [
      { q: "זה מתאים לעסק קטן?", a: "כן. רוב החברים הם עסקים קטנים ובינוניים. דובדבוט עונה על העסק שלך, במספרים שלך, ולא באופן כללי." },
      { q: "אפשר לשדרג אחר כך?", a: "כן. בכל רגע עוברים לדובדבני 1:1 או לדובדבני פרסונל ומשלמים רק את ההפרש. השנה ממשיכה מאותו תאריך." },
    ],
    og: "דובדבוט 24/6, 8 קורסים, 4 ספרים, זום חודשי עם ניר דובדבני ו-2 סדנאות פיזיות בשנה.",
  },
  private: {
    id: "private",
    eyebrow: "דובדבני 1:1",
    title: "הכל, ויועץ בכיר",
    gold: "שמטמיע איתך.",
    promise: "כל מה שבדובדבני פלוס, ועוד פגישה אחד על אחד עם יועץ עסקי בכיר מהצוות של ניר, על העסק שלך. לא רק ללמוד את השיטה, אלא להכניס אותה לעסק.",
    forWho: ["מי שרוצה שמישהו ישב איתו ויכניס את השיטה לעסק", "מי שיודע מה צריך לעשות ורוצה שזה סוף סוף יקרה", "בעלי עסקים שעובדים טוב יותר מול בן אדם"],
    extras: [{ t: "פגישה של שעה וחצי עם יועץ עסקי בכיר", d: "יועץ בכיר מהצוות של ניר יושב איתך על העסק: התחזית, התוכנית והמספרים, ויוצאים עם צעדים ברורים." }],
    steps: [...BASE_STEPS.slice(0, 2), { t: "הפגישה עם היועץ", d: "נציג מתאם איתך את הפגישה עם היועץ הבכיר ואת פגישת אסטרטגיית השקעות הנדל״ן. ובמקביל ההזמנות לזום החודשי ולסדנאות." }],
    faq: [
      { q: "מי היועץ שאפגוש?", a: "יועץ עסקי בכיר מהצוות של ניר, שעובד לפי אותה שיטה. הוא מכיר את הכלים של הפלטפורמה ומטמיע אותם על העסק שלך." },
      { q: "מתי מתקיימת הפגישה?", a: "נציג מתאם איתך מועד אחרי הסליקה. כדאי לקבוע אותה בחודשים הראשונים, כדי שהתוכנית תתחיל לרוץ מוקדם." },
    ],
    og: "כל מה שבדובדבני פלוס, ועוד פגישה אחד על אחד עם יועץ עסקי בכיר מהצוות של ניר דובדבני.",
  },
  upgrade: {
    id: "upgrade",
    eyebrow: "דובדבני פרסונל",
    title: "הכל, וניר דובדבני",
    gold: "על ההחלטה הגדולה.",
    promise: "כל מה שבדובדבני פלוס, ועוד פגישת אסטרטגיה אישית עם ניר דובדבני בעצמו, על העסק שלך. 22 שנה של ליווי עסקים, יושבות איתך על ההחלטה.",
    forWho: ["מי שעומד לפני החלטה גדולה: התרחבות, גיוס, העלאת מחירים או שוק חדש", "מי שרוצה את ניר מולו", "מי שרוצה מבט מבחוץ של מי שראה הכל"],
    extras: [{ t: "פגישת אסטרטגיה אישית עם ניר", d: "פגישה אחד על אחד עם ניר דובדבני. מגיעים עם ההחלטה הכי גדולה שלך, ויוצאים עם כיוון ברור." }],
    steps: [...BASE_STEPS.slice(0, 2), { t: "הפגישה עם ניר", d: "נציג מתאם איתך את הפגישה האישית עם ניר ואת פגישת אסטרטגיית השקעות הנדל״ן. ובמקביל ההזמנות לזום החודשי ולסדנאות." }],
    faq: [
      { q: "הפגישה היא באמת עם ניר?", a: "כן. פגישת אסטרטגיה אישית עם ניר דובדבני בעצמו." },
      { q: "איך מתכוננים לפגישה?", a: "כדאי להגיע עם רנטגן עסקי ותחזית מהפלטפורמה. ככה ניר רואה את המספרים מראש והפגישה הולכת ישר לעיקר." },
    ],
    og: "כל מה שבדובדבני פלוס, ועוד פגישת אסטרטגיה אישית אחד על אחד עם ניר דובדבני.",
  },
};

export const COMMON_FAQ = [
  { q: "מה ההבדל בין תשלום אחד ל-12 תשלומים?", a: "מקבלים בדיוק את אותו דבר. בתשלום אחד המחיר נמוך יותר, וב-12 תשלומים מחלקים בכרטיס אשראי." },
  { q: "מה קורה אחרי השנה?", a: "המנוי ממשיך אוטומטית ב-₪69 + מע״מ לחודש, בלי לסלוק מחדש. אפשר לבטל את החידוש בכל רגע, והחיוב נעצר מהחודש הבא." },
  { q: "אפשר לבטל אחרי הרכישה?", a: "כן, בתוך 14 יום מהרכישה, לפי חוק הגנת הצרכן: שולחים מייל ל-info@rnd.org.il ומקבלים החזר בניכוי דמי ביטול (5% או 100 ₪, הנמוך מביניהם). אחרי זה אפשר לעצור את החידוש בכל עת. ורוצה לנסות קודם? דובדבני נטו פתוח לך במתנה." },
];

// ---------- links that keep the campaign params ----------
const PASS = /^(utm_[a-z]+|fbclid|gclid|ref)$/;

/** Only the params worth carrying to checkout (UTM, click ids, referral). */
export function carried(params: URLSearchParams | Record<string, string | string[] | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  const entries = params instanceof URLSearchParams ? [...params.entries()] : Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v] as [string, string | undefined]);
  for (const [k, v] of entries) if (v && PASS.test(k)) out[k] = String(v).slice(0, 120);
  return out;
}

export function checkoutPath(tier: Tier, billing: Billing, extra: Record<string, string> = {}) {
  const q = new URLSearchParams({ up: tier, buy: "1", billing, ...extra });
  return `/plans?${q.toString()}`;
}

/** Where the plan CTA goes: straight to checkout when signed in, otherwise signup that returns to checkout. */
export function ctaHref(tier: Tier, billing: Billing, signedIn: boolean, extra: Record<string, string> = {}) {
  if (signedIn) return checkoutPath(tier, billing, extra);
  const q = new URLSearchParams({ plan: tier, billing, ...extra });
  return `/?${q.toString()}#signup`;
}

/** A safe "next" for /login: only our own checkout path. */
export function safeNext(next: string | undefined | null): string | null {
  if (!next || next.length > 600) return null;
  return /^\/plans\?[A-Za-z0-9_=&%.\-+]*$/.test(next) ? next : null;
}
