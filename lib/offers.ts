/** January 2027 campaign offers: one landing page each (/lp/<id>) → signup → straight into the tool (next). Copy from the campaign plan. */
export type OfferId = "checkup" | "sales" | "marketing" | "forecast" | "investor";
export type Offer = {
  id: OfferId; next: string; img: string;
  kick: string; h1: string; h2: string; sub: string; get: string[];
  q: string; opts: string[]; btn: string; formTitle: string; under: string;
  title: string;
};

export const OFFERS: Record<OfferId, Offer> = {
  checkup: {
    id: "checkup", next: "/checkup?src=lp_checkup&go=1", img: "/nir/alarm.webp",
    kick: "צ'ק אפ עסקי 2027 · במתנה", h1: "איפה העסק שלך", h2: "מדמם כסף?",
    sub: "12 שאלות של ניר דובדבני. בסוף: ציון לכל תחום בעסק ותוכנית עבודה ל-2027.",
    get: ["ציון על 6 צירים: חזון, תמחור, שיווק, מכירות, תזרים, צוות", "שלוש נקודות הדימום הגדולות בעסק", "תוכנית עבודה ל-2027, מחולקת לרבעונים"],
    q: "מה המחזור החודשי?", opts: ["עד 30K", "30–100K", "100–300K", "מעל 300K"], btn: "להתחיל את הצ'ק אפ",
    formTitle: "פרטים ומתחילים. לוקח 20 שניות.", under: "🎁 במתנה · בלי כרטיס אשראי",
    title: "צ'ק אפ עסקי 2027 במתנה | ניר דובדבני",
  },
  sales: {
    id: "sales", next: "/chat?tool=objections", img: "/nir/leads.webp",
    kick: "אימון מכירות · במתנה", h1: "הלקוח אמר", h2: "״יקר לי״. מה עונים?",
    sub: "בוחרים מה מוכרים, והמאמן של ניר משחק את הלקוח הכי קשה שלכם. עד שהתשובה יוצאת בלי לחשוב.",
    get: ["אימון על ההתנגדויות שאתם שומעים כל יום", "משוב מיידי על כל תשובה", "תסריט שיחת מכירה לעסק שלכם"],
    q: "כמה שיחות מכירה יש לך בשבוע?", opts: ["עד 5", "5–20", "מעל 20"], btn: "להתחיל להתאמן",
    formTitle: "פרטים ומתחילים. לוקח 20 שניות.", under: "🎁 במתנה · בלי כרטיס אשראי",
    title: "אימון מכירות עם ניר דובדבני במתנה",
  },
  marketing: {
    id: "marketing", next: "/rooms/marketing/campaign", img: "/nir/point-down.webp",
    kick: "תוכנית שיווק 2027 · במתנה", h1: "תוכנית השיווק", h2: "שלך ל-2027.",
    sub: "מספרים על העסק, ומקבלים תוכנית: למי פונים, באילו ערוצים, כמה תקציב, ומה עושים בכל חודש.",
    get: ["קהל יעד מדויק ומסר לכל קהל", "ערוצים ותקציב חודשי", "לוח עבודה ל-12 חודש"],
    q: "מה תקציב השיווק החודשי?", opts: ["אין", "עד 3K", "3–10K", "מעל 10K"], btn: "לבנות את התוכנית",
    formTitle: "פרטים ומתחילים. לוקח 20 שניות.", under: "🎁 במתנה · בלי כרטיס אשראי",
    title: "תוכנית שיווק 2027 במתנה | ניר דובדבני",
  },
  forecast: {
    id: "forecast", next: "/chat?tool=forecast", img: "/nir/hourglass.webp",
    kick: "תחזית עסקית · במתנה", h1: "כמה העסק שלך", h2: "ירוויח ב-2027?",
    sub: "מזינים הכנסות והוצאות, ומקבלים תחזית חודש אחרי חודש. רואים מראש איפה הכסף נתקע.",
    get: ["רווח צפוי לכל חודש ב-2027", "החודשים שבהם התזרים נתקע", "הפער בין היעד שלך לקצב של היום"],
    q: "מה ההכנסה החודשית הממוצעת?", opts: ["עד 30K", "30–100K", "100–300K", "מעל 300K"], btn: "לבנות את התחזית",
    formTitle: "פרטים ומתחילים. לוקח 20 שניות.", under: "🎁 במתנה · בלי כרטיס אשראי",
    title: "תחזית עסקית ל-2027 במתנה | ניר דובדבני",
  },
  investor: {
    id: "investor", next: "/investor", img: "/nir/suit-point.webp",
    kick: "שאלון משקיע · בדיסקרטיות", h1: "העסק שלך טוב.", h2: "חסר לו הון?",
    sub: "ניר פוגש משקיעים שמחפשים עסקים רווחיים מעל 5 מיליון ₪ בשנה. 5 שאלות, וניר עובר על כל פנייה בעצמו.",
    get: ["שיחה אישית עם הצוות של ניר, אם יש התאמה", "כיוון: משקיע, שותף, מימון או מכירה", "פגישת אסטרטגיה עם ניר לעסקים מתאימים"],
    q: "מה המחזור השנתי?", opts: ["עד 5M", "5–10M", "10–50M", "מעל 50M"], btn: "לשאלון",
    formTitle: "פרטים, ועוברים לשאלון.", under: "בדיסקרטיות מלאה",
    title: "שאלון משקיע לעסק | ניר דובדבני",
  },
};

export const offerById = (id: string | null | undefined): Offer | null => (id && id in OFFERS ? OFFERS[id as OfferId] : null);
