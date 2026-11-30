/**
 * Journey (DP2 channel). Since 30.11.2026 the content is DP4 "value first" (see STAGES2). History: v2 (23.11) offered "30 days gift" plus a free 15-minute
 * personal explanation call (morning / noon / evening). Self-checkout comes FIRST in every message; the call is
 * the second option. No webinar. Spec: the "פלואו אוטומציות · Duvdevani Platform" doc.
 *
 * WhatsApp goes out as ManyChat flows ("DP2 | dp2_*") through the Make scenario "Duvdevani Platform –
 * DP2 Journeys" (DP2_WEBHOOK_URL); emails ride the same scenario into Rav Messer (no emojis there).
 * `wa` is the WhatsApp template (null = email only); `email` is the email body (null = WhatsApp only).
 */
export type Stage2 = {
  key: string;
  kind: "service" | "marketing";
  wa: string | null;
  subject: string;
  email: string | null;
};

const SIGN = "\n\nניר דובדבני";

/**
 * DP4 · value-first (30.11.2026, approved by Omer after Nir's call). Spec: the Docs artifact "פלואו חדש: ערך קודם".
 * No countdown, no plans links or prices in any automated message, no upsell to paying members.
 * Every user gets one weekly mission on Sunday 10:00 (the next one they have not received). Hot leads go to a
 * rep (alert + CRM note), never a sales message. WhatsApp footer: "להסרה השיבו הסר" (in the ManyChat templates).
 * `wa` = ManyChat template name; until DP4_WHATSAPP=1 (templates approved by Meta) the new stages go out by email only.
 */
export const STAGES2: Stage2[] = [
  { key: "welcome", kind: "marketing", wa: "dp4_welcome", subject: "הפלטפורמה שלך פתוחה. מתחילים מהצ׳קאפ", email: "{{first_name}}, ניר כאן.\nנרשמת לפלטפורמה להצלחה בעסקים, והיא שלך בלי הגבלת זמן: הבוט שעובד לפי השיטה שלי, הרנטגן העסקי והתיק שמחזיק את המספרים שלך.\nמאיפה מתחילים? מהצ׳קאפ העסקי 2027. 10 דקות, ויוצאים עם ציון לעסק, כמה כסף בורח לך, ותוכנית כתובה ל-2027:\n{{app_url}}/checkup\nומיום ראשון הקרוב, כל שבוע אני שולח לך משימה אחת שבונה את העסק ל-2027. בלי תיאוריה, עם תוצר ביד.\nרוצה שמישהו מהצוות שלי יראה לך הכל על העסק שלך? רבע שעה, בחינם. בוחרים מתי נוח:\n{{app_url}}/home" + SIGN },
  { key: "d1", kind: "marketing", wa: "dp4_d1", subject: "משפט אחד, ויש לך צעד ראשון", email: "{{first_name}}, משפט אחד.\nתכתוב לבוט מה הכי מציק לך בעסק עכשיו, ותוך 30 שניות יש לך צעד ראשון שאפשר לעשות כבר היום:\n{{app_url}}/chat" + SIGN },

  // weekly missions (Sunday 10:00, in order, one per week)
  { key: "m1", kind: "marketing", wa: "dp4_m1", subject: "משימת השבוע: תוכנית השיווק שלך ל-2027", email: "{{first_name}}, ניר כאן. משימת השבוע.\nרוב העסקים נכנסים לשנה חדשה עם השיווק של השנה שעברה. אותו קהל, אותו מסר, אותן תוצאות.\nהשבוע בונים את תוכנית השיווק שלך ל-2027: למי אתה מוכר, מה המסר שמבדל אותך, ו-3 רעיונות לקמפיין שמוכנים לעלות.\n20 דקות עם הבוט, והתוכנית נשמרת לך בתיק:\n{{app_url}}/chat?tool=campaign" + SIGN },
  { key: "m2", kind: "marketing", wa: "dp4_m2", subject: "משימת השבוע: המספרים של 2027", email: "{{first_name}}, ניר כאן. משימת השבוע.\nמי שמנהל עסק לפי תחושה בבטן לא מנהל תזרים. הוא מקווה.\nהשבוע שמים מספרים: הכנסות, הוצאות ורווח ל-12 החודשים הקרובים, ואיזה חודש צריך לשמור עליו במיוחד.\nהבוט בונה איתך את התחזית צעד אחרי צעד:\n{{app_url}}/chat?tool=forecast" + SIGN },
  { key: "m3", kind: "marketing", wa: "dp4_m3", subject: "משימת השבוע: 90 הימים הראשונים של 2027", email: "{{first_name}}, ניר כאן. משימת השבוע.\nאסטרטגיה מנצחת טקטיקה, אבל רק כשהיא הופכת למשימות ביומן.\nהשבוע בוחרים 3 מהלכים ל-90 הימים הראשונים של 2027, ומפרקים אותם לשבועות. יוצאים עם תוכנית עבודה שאפשר לבצע מחר בבוקר:\n{{app_url}}/chat?tool=workplan" + SIGN },
  { key: "m4", kind: "marketing", wa: "dp4_m4", subject: "משימת השבוע: תסריט המכירה שלך", email: "{{first_name}}, ניר כאן. משימת השבוע.\nהכסף הכי קרוב שלך נמצא בשיחות המכירה. לא בעוד קמפיין.\nהשבוע בונים תסריט מכירה שמותאם לעסק שלך, מהפתיח ועד הסגירה:\n{{app_url}}/chat?tool=sales_script" + SIGN },
  { key: "m5", kind: "marketing", wa: "dp4_m5", subject: "משימת השבוע: קודם מתאמנים, אחר כך סוגרים", email: "{{first_name}}, ניר כאן. משימת השבוע.\n\"יקר לי\". \"אחשוב על זה\". \"אדבר עם השותף\". מי שלא התאמן על ההתנגדויות האלה, מפסיד עליהן כסף.\nהשבוע 10 דקות של אימון מול לקוח קשוח, לפני שהלקוח האמיתי מגיע:\n{{app_url}}/chat?tool=objections" + SIGN },
  { key: "m6", kind: "marketing", wa: "dp4_m6", subject: "משימת השבוע: תשובות על המספרים שלך", email: "{{first_name}}, ניר כאן. משימת השבוע.\nשאלה כללית מקבלת תשובה כללית. מי שמכניס את המספרים שלו מקבל תשובה על העסק שלו.\nהשבוע ממלאים את התיק העסקי: 2 דקות, ומשם כל תשובה של הבוט מבוססת על העסק שלך:\n{{app_url}}/vault" + SIGN },
  { key: "m7", kind: "marketing", wa: "dp4_m7", subject: "משימת השבוע: הרעיון שמחכה במגירה", email: "{{first_name}}, ניר כאן. משימת השבוע.\nלכל בעל עסק יש רעיון שמחכה במגירה: מוצר חדש, שירות חדש, סניף.\nהשבוע בודקים אותו: האם הוא כדאי, כמה הוא עולה ומתי הוא מחזיר את עצמו. לפני שמשקיעים שקל:\n{{app_url}}/chat?tool=feasibility" + SIGN },
  { key: "m8", kind: "marketing", wa: "dp4_m8", subject: "משימת השבוע: בודקים מה זז", email: "{{first_name}}, ניר כאן. משימת השבוע.\n8 שבועות עבדנו על העסק. עכשיו בודקים מה זז.\nעושים שוב את הצ׳קאפ העסקי ורואים איפה הציון עלה ואיפה עוד בורח כסף:\n{{app_url}}/checkup" + SIGN },

  // calls (ManyChat flows stay as they are; email has no plans link)
  { key: "no_answer", kind: "marketing", wa: "dp3_no_answer", subject: "", email: null },
  { key: "meeting_set", kind: "marketing", wa: "dp3_meeting_set", subject: "נקבע: {{meeting_when}}", email: "{{first_name}}, נקבע.\nרבע שעה בטלפון: {{meeting_when}}, עם {{rep_name}}.\nתגיע עם שאלה אחת שבוערת לך בעסק. יוצאים משם עם צעד ברור." + SIGN },
  { key: "reminder", kind: "service", wa: "dp3_reminder", subject: "", email: null },
  { key: "no_show", kind: "marketing", wa: "dp3_no_show", subject: "", email: null },
  { key: "after_meeting", kind: "marketing", wa: "dp3_after_meeting", subject: "עכשיו מתחיל החלק החשוב", email: "{{first_name}}, ניר כאן.\nדיברת עם {{rep_name}}, ועכשיו מתחיל החלק שמבדיל בין מי שמדבר למי שעושה: ביצוע.\nהצעד הראשון שלך לשבוע הקרוב: {{next_step}}\nהבוט עובד איתך על הצעד הזה, מתי שנוח לך:\n{{app_url}}/chat" + SIGN },
];

export const MISSIONS = ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8"];

/** DP2 stages (23.11 "30 days gift" flow). Retired 30.11 by the value-first flow, kept as a disabled backup. */
export const STAGES2_LEGACY: Stage2[] = [
  { key: "welcome", kind: "marketing", wa: "dp3_welcome", subject: "30 יום ייעוץ עסקי במתנה. מתחילים", email: "{{first_name}}, ניר כאן.\nנרשמת ל-30 יום ייעוץ עסקי במתנה. מהרגע הזה השיטה שלי זמינה לך 24/6: הבוט שעובד כמו שאני עובד, הרנטגן העסקי שמראה איפה העסק חלש, והתיק העסקי שמחזיק את המספרים שלך.\nמי שרוצה לעבוד איתי ברצינות, בלי הפסקה אחרי 30 הימים, מצטרף כבר עכשיו בכמה קליקים:\n{{plans_url}}\nומגיעה לך גם רבע שעה של הסבר אישי במתנה: מישהו מהצוות שלי יראה לך הכל בלייב, על העסק שלך. בחר מתי נוח שנתקשר:\n{{app_url}}/home" + SIGN },
  { key: "no_answer", kind: "marketing", wa: "dp3_no_answer", subject: "", email: null },
  { key: "h24", kind: "marketing", wa: "dp3_h24", subject: "", email: null },
  { key: "h72", kind: "marketing", wa: "dp3_72h_nir", subject: "למה בניתי את הייעוץ הזה", email: "{{first_name}}, ניר כאן.\n22 שנה אני פוגש בעלי עסקים, והבעיה כמעט אף פעם היא לא ידע. היא בהירות: מה הצעד הבא, ואיפה הכסף בורח.\nבשביל זה בניתי את הייעוץ הזה: הבוט שעובד לפי השיטה שלי, רנטגן שמראה איפה העסק חלש, ותיק שמחזיק את המספרים שלך.\nמי שרציני מצטרף לבד, בשתי דקות:\n{{plans_url}}\nמעדיף לדבר קודם? בחר כאן מתי נוח שנתקשר:\n{{app_url}}/home" + SIGN },
  { key: "meeting_set", kind: "marketing", wa: "dp3_meeting_set", subject: "נקבע: {{meeting_when}}", email: "{{first_name}}, נקבע.\nרבע שעה של הסבר אישי: {{meeting_when}}, עם {{rep_name}}.\nתגיע עם שאלה אחת שבוערת לך בעסק. יוצאים משם עם צעד ברור.\nלא רוצה לחכות לשיחה? מצטרפים כבר עכשיו, בכמה קליקים:\n{{plans_url}}" + SIGN },
  { key: "reminder", kind: "service", wa: "dp3_reminder", subject: "", email: null },
  { key: "no_show", kind: "marketing", wa: "dp3_no_show", subject: "", email: null },
  { key: "after_meeting", kind: "marketing", wa: "dp3_after_meeting", subject: "עכשיו מתחיל החלק החשוב", email: "{{first_name}}, ניר כאן.\nדיברת עם {{rep_name}}, ועכשיו מתחיל החלק שמבדיל בין מי שמדבר למי שעושה: ביצוע.\nהצעד הראשון שלך לשבוע הקרוב: {{next_step}}\nממשיכים לעבוד איתי גם אחרי 30 הימים? מצטרפים כאן:\n{{plans_url}}\nרוצה לבנות את זה לעומק, אחד על אחד? השב למייל הזה ונקבע פגישת אסטרטגיה." + SIGN },
  { key: "d1", kind: "marketing", wa: "dp3_d1", subject: "", email: null },
  { key: "d3_xray", kind: "marketing", wa: "dp3_d3_xray", subject: "12 השאלות שאני שואל כשאני נכנס לעסק", email: "{{first_name}}, ניר כאן.\nכשאני נכנס לעסק, אני שואל 12 שאלות. שמתי אותן ב\"רנטגן העסקי\": 3 דקות, ואתה רואה בדיוק איפה העסק שלך חלש:\n{{app_url}}/xray\nמי שכבר יודע שהוא ממשיך איתי, מצטרף כאן:\n{{plans_url}}" + SIGN },
  { key: "d7_active", kind: "marketing", wa: "dp3_d7_active", subject: "", email: null },
  { key: "d7_quiet", kind: "marketing", wa: "dp3_d7_quiet", subject: "", email: null },
  { key: "d10_vault", kind: "marketing", wa: "dp3_d10_vault", subject: "תשובה כללית או תשובה עם המספרים שלך", email: "{{first_name}}, ניר כאן.\nשאלה כללית מקבלת תשובה כללית. מי שמכניס את המספרים שלו מקבל תשובה שמזיזה כסף.\n2 דקות בתיק העסקי:\n{{app_url}}/vault\nולהמשך איתי אחרי 30 הימים, כל המסלולים כאן:\n{{plans_url}}" + SIGN },
  { key: "d14", kind: "marketing", wa: "dp3_d14", subject: "שבועיים. מה עכשיו", email: "{{first_name}}, שבועיים של ייעוץ.\nעד עכשיו בנית: {{built_summary}}.\nעכשיו החלק שמבדיל בין מי שמדבר למי שעושה: לבחור דבר אחד ולהביא אותו לביצוע.\nממשיכים איתי גם אחרי 30 הימים? מצטרפים כאן:\n{{plans_url}}\nרוצה לבנות את זה אחד על אחד בפגישת אסטרטגיה? השב למייל הזה." + SIGN },
  { key: "d21", kind: "marketing", wa: "dp3_d21", subject: "שלושה שבועות. מה ממשיך כשממשיכים", email: "{{first_name}}, ניר כאן.\nשלושה שבועות. בנית: {{built_summary}}.\nמי שממשיך איתי לא מתחיל מאפס: הבוט זוכר את העסק שלך, התכניות נשמרות, וכל חודש נכנסים כלים ותכנים חדשים שלי.\nמצטרפים בכמה קליקים:\n{{plans_url}}\nשאלה לפני? השב למייל הזה ומישהו מהצוות שלי יחזור אליך." + SIGN },
  { key: "d25", kind: "marketing", wa: "dp3_d25", subject: "", email: null },
  { key: "d27_faq", kind: "marketing", wa: null, subject: "4 שאלות ששואלים אותי לפני שמחליטים", email: "{{first_name}}, ניר כאן. ריכזתי את השאלות ששואלים אותי הכי הרבה בשלב הזה.\nכמה זה עולה? כל המסלולים והמחירים בעמוד המסלולים, עם מה שכלול בכל אחד.\nמה ההבדל בין המסלולים? כולם כוללים את הבוט, התיק העסקי והתכנים. הגבוהים מוסיפים פגישות אחד על אחד עם הצוות שלי, או איתי.\nמה קורה לנתונים? הכל נשמר. מי שמצטרף ממשיך מאותה נקודה.\nאיך מבטלים? בלחיצה, מעמוד המסלולים.\nמצטרפים כאן:\n{{plans_url}}\nרוצה לדבר עם מישהו מהצוות? השב למייל הזה." + SIGN },
  { key: "d29", kind: "service", wa: "dp3_d29", subject: "", email: null },
  { key: "d30", kind: "marketing", wa: "dp3_d30", subject: "30 ימי הייעוץ הסתיימו. הכל שמור", email: "{{first_name}}, ניר כאן.\n30 ימי הייעוץ הסתיימו. השיחות, התכניות והתיק שמורים ומחכים לך.\nחוזרים בכמה קליקים:\n{{plans_url}}\nמשהו היה חסר לך? השב למייל הזה ותגיד לי." + SIGN },
  { key: "lost_d3", kind: "marketing", wa: "dp3_lost_d3", subject: "כל מה שבנית שמור", email: "{{first_name}}, ניר כאן.\nכל מה שבנית אצלי שמור. העסק שלך לא מחכה, והייעוץ שלך לא צריך לחכות.\nחוזרים מאותה נקודה, בכמה קליקים:\n{{plans_url}}" + SIGN },
  { key: "lost_d10", kind: "marketing", wa: null, subject: "אסטרטגיה מנצחת טקטיקה", email: "{{first_name}}, ניר כאן.\nרוב בעלי העסקים מחפשים את הטקטיקה הבאה: עוד קמפיין, עוד כלי, עוד הנחה. העסקים שגדלים באמת מתחילים מהשאלה האסטרטגית: איפה הכסף בורח, ומה הדבר האחד שאם תשנה אותו, כל השאר יזוז.\nהשבוע, תכתוב במשפט אחד מה הדבר הזה אצלך. זה כבר חצי מהדרך.\nרוצה לעבוד על זה איתי, עם המספרים שלך? חוזרים כאן:\n{{plans_url}}" + SIGN },
  { key: "lost_d30", kind: "marketing", wa: "dp3_lost_d30", subject: "", email: null },
  { key: "lost_d60", kind: "marketing", wa: null, subject: "הדלת פתוחה", email: "{{first_name}}, ניר כאן. זו ההודעה האחרונה שלי בנושא.\nהייעוץ ממשיך לגדול, כל חודש נכנסים כלים ותכנים חדשים, וכל מה שבנית אצלי עדיין שמור.\nכשתרצה לחזור, הכל ממשיך מאותה נקודה:\n{{plans_url}}" + SIGN },
];

export const stage2 = (key: string) => STAGES2.find((s) => s.key === key) ?? null;

/** New DP4 WhatsApp templates are sent only once Meta approved them in ManyChat (DP4_WHATSAPP=1). */
export const dp4Wa = () => process.env.DP4_WHATSAPP === "1";
const DP4_KEYS = new Set(["welcome", "d1", ...["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8"]]);
export const waTemplate = (st: Stage2) => (DP4_KEYS.has(st.key) && !dp4Wa() ? null : st.wa);

const D = 86400_000;
export type Person2 = {
  createdAt: number;
  accessUntil: number | null;
  paid: boolean;
  questions: number;
  hasFinancials: boolean;
  hasXray: boolean;
  leadStatus: string | null; // onboarding lead status
  meetingAt: number | null;
  /** the person picked a time for the 15-minute call (WhatsApp button or the home card) */
  callPicked?: boolean;
};

/**
 * DP4 day stage due now. Day 1 (only if no question yet), then a weekly mission on Sunday from 10:00:
 * the next mission this person has not received, in order. Paying members get the missions too
 * (no welcome/day-1). Nothing while a call is on the calendar; nothing to "not relevant" leads.
 */
export function dueDayStage(p: Person2, sent: Set<string>, now = Date.now()): string | null {
  if (p.leadStatus === "not_relevant") return null;
  const meetingPending = p.leadStatus === "scheduled" && (p.meetingAt ?? 0) > now - 3600_000;
  if (meetingPending) return null;
  const age = (now - p.createdAt) / D;
  if (!p.paid && age >= 1 && age < 3 && p.questions === 0 && !sent.has("dp2:d1")) return "d1";
  // missions: Sundays only, and not in the first 2 days after signup (the welcome already landed)
  if (ilParts(now).day !== "Sun" || age < 2) return null;
  // one mission per Sunday: the cron caps day messages at one per 20 hours already
  for (const k of MISSIONS) if (!sent.has(`dp2:${k}`)) return k;
  return null;
}

/** Israel clock helpers: quiet hours 21:00–08:30, Shabbat Fri 14:00 – Sat 20:00. */
export function ilParts(t = Date.now()) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(t));
  const g = (k: string) => f.find((p) => p.type === k)?.value ?? "";
  const h = Number(g("hour")) % 24;
  return { day: g("weekday"), min: h * 60 + Number(g("minute")) };
}
export function isShabbat(t = Date.now()) {
  const { day, min } = ilParts(t);
  return (day === "Fri" && min >= 14 * 60) || (day === "Sat" && min < 20 * 60);
}
export function isQuiet(t = Date.now()) {
  const { min } = ilParts(t);
  return min >= 21 * 60 || min < 8 * 60 + 30;
}
/** The next moment a customer message may go out (10-minute steps, good enough for the tick). */
export function nextSendable(t = Date.now()) {
  let x = t;
  for (let i = 0; i < 24 * 6 * 3 && (isShabbat(x) || isQuiet(x)); i++) x += 10 * 60_000;
  return x;
}

export function render2(text: string, vars: Record<string, string>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");
}
