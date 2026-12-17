/** "על מה מתאמנים היום?": the five January 2027 topics, the tool each one opens, and the rep's opening line for it. */
export type FocusId = "checkup" | "sales" | "marketing" | "forecast" | "investor";

export const FOCUS: { id: FocusId; q: string; title: string; sub: string; tool: string; next: string; opener: string }[] = [
  { id: "checkup", q: "איפה העסק מדמם כסף", title: "צ'ק אפ עסקי 2027", sub: "12 שאלות · ציון על 6 צירים", tool: "הצ'ק אפ העסקי", next: "/checkup?src=focus&go=1", opener: "ראיתי שעשית את הצ'ק אפ. יש בתוכנית שלך דבר אחד שהייתי מתחיל ממנו כבר השבוע." },
  { id: "sales", q: "לסגור יותר עסקאות", title: "אימון מכירות", sub: "מתאמנים מול לקוח קשה", tool: "מאמן ההתנגדויות", next: "/chat?tool=objections", opener: "ראיתי שהתאמנת על מכירות. בוא נעשה סיבוב אחד עכשיו: אני הלקוח, אתה מוכר לי." },
  { id: "marketing", q: "להביא לקוחות חדשים", title: "תוכנית שיווק 2027", sub: "קהל, ערוץ, תקציב, מסר", tool: "בונים קמפיין מאפס", next: "/rooms/marketing/campaign", opener: "תוכנית השיווק שלך מוכנה. לפני ששמים עליה שקל, בוא נבדוק מה מפעילים קודם." },
  { id: "forecast", q: "כמה ארוויח ב-2027", title: "תחזית עסקית", sub: "מחזור, רווח, תזרים", tool: "התחזית העסקית", next: "/chat?tool=forecast", opener: "התחזית שלך מולי. בוא נראה מאיפה סוגרים את הפער בין היעד לקצב של היום." },
  { id: "investor", q: "הון לעסק מעל 5 מיליון", title: "משקיע לעסק", sub: "שאלון דיסקרטי", tool: "שאלון המשקיע", next: "/investor", opener: "קיבלנו את הפנייה לגבי משקיע. ניר עובר אישית על העסקים המתאימים, יש לי שתי שאלות." },
];

export const focusById = (id: unknown) => FOCUS.find((f) => f.id === id) ?? null;
