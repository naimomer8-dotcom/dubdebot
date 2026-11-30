/** The 8 weekly missions (DP4, 30.11.2026). Same order and links as the Sunday messages in lib/journeys2.ts. */
export type Mission = { key: string; n: number; title: string; sub: string; href: string };

export const MISSION_LIST: Mission[] = [
  { key: "m1", n: 1, title: "תוכנית השיווק שלך ל-2027", sub: "למי מוכרים, מה המסר שמבדל, ו-3 רעיונות לקמפיין. 20 דקות.", href: "/chat?tool=campaign" },
  { key: "m2", n: 2, title: "המספרים של 2027", sub: "הכנסות, הוצאות ורווח ל-12 חודשים, ואיזה חודש לשמור עליו.", href: "/chat?tool=forecast" },
  { key: "m3", n: 3, title: "90 הימים הראשונים של 2027", sub: "3 מהלכים, מפורקים לשבועות. תוכנית שמבצעים מחר בבוקר.", href: "/chat?tool=workplan" },
  { key: "m4", n: 4, title: "תסריט המכירה שלך", sub: "מהפתיח ועד הסגירה, מותאם לעסק שלך.", href: "/chat?tool=sales_script" },
  { key: "m5", n: 5, title: "קודם מתאמנים, אחר כך סוגרים", sub: "10 דקות אימון מול לקוח קשוח: \"יקר לי\", \"אחשוב על זה\".", href: "/chat?tool=objections" },
  { key: "m6", n: 6, title: "תשובות על המספרים שלך", sub: "ממלאים את התיק העסקי ב-2 דקות, וכל תשובה מבוססת על העסק שלך.", href: "/vault" },
  { key: "m7", n: 7, title: "הרעיון שמחכה במגירה", sub: "בודקים כדאיות של מוצר, שירות או סניף לפני שמשקיעים שקל.", href: "/chat?tool=feasibility" },
  { key: "m8", n: 8, title: "בודקים מה זז", sub: "עושים שוב את הצ׳קאפ ורואים איפה הציון עלה.", href: "/checkup" },
];

/** This week's mission = the last one sent; before the first Sunday it is mission 1. */
export function currentMission(sentKeys: string[]): Mission {
  const sent = MISSION_LIST.filter((m) => sentKeys.includes(`dp2:${m.key}`));
  return sent[sent.length - 1] ?? MISSION_LIST[0];
}
