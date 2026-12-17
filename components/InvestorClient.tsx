"use client";

import { useState } from "react";
import Link from "next/link";

const UNDER = "עד 5 מיליון";
const QS: { q: string; opts?: string[] }[] = [
  { q: "מה המחזור השנתי של העסק?", opts: [UNDER, "5–10 מיליון", "10–50 מיליון", "מעל 50 מיליון"] },
  { q: "האם העסק רווחי היום?", opts: ["כן", "על האפס", "עוד לא"] },
  { q: "מה מחפשים?", opts: ["משקיע", "שותף", "מימון", "מכירת העסק"] },
  { q: "כמה כסף נדרש, ולאיזו מטרה?" },
  { q: "תוך כמה זמן?", opts: ["מיידי", "עד 3 חודשים", "עד חצי שנה", "שנה ומעלה"] },
];

/** /investor: 5 questions → a meeting request with Nir (lead, meetingType nir). Under 5M a year goes to the business checkup instead. */
export default function InvestorClient({ first, fullName, phone }: { first: string; fullName: string; phone: string }) {
  const [i, setI] = useState(0);
  const [a, setA] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [state, setState] = useState<"q" | "sending" | "done" | "under">("q");
  const [err, setErr] = useState("");

  async function answer(v: string) {
    const all = [...a.slice(0, i), v];
    setA(all);
    if (i === 0 && v === UNDER) return setState("under");
    if (i < QS.length - 1) return setI(i + 1);
    setState("sending");
    setErr("");
    const note = "שאלון משקיע\n" + QS.map((x, k) => `${x.q} ${all[k]}`).join("\n");
    const res = await fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meetingType: "nir", fullName, phone, note, trigger: "investor" }) }).catch(() => null);
    if (res?.ok) return setState("done");
    setErr((await res?.json().catch(() => null))?.error ?? "משהו השתבש. נסו שוב.");
    setState("q");
  }

  if (state === "under") return (
    <div className="olp olp-tool">
      <p className="olp-kick">שאלון משקיע</p>
      <h1>{first}, נתחיל<span>מהבסיס.</span></h1>
      <p className="olp-sub">המשקיעים שניר פוגש מחפשים עסקים מעל 5 מיליון ₪ בשנה. מה שיקדם אותך עכשיו: צ׳ק אפ עסקי, ציון לכל תחום ותוכנית עבודה ל-2027.</p>
      <Link href="/checkup?src=investor_under5&go=1" className="cx-cta olp-cta"><span>לצ׳ק אפ העסקי</span><b aria-hidden>←</b></Link>
    </div>
  );
  if (state === "done") return (
    <div className="olp olp-tool">
      <p className="olp-kick">שאלון משקיע</p>
      <h1>תודה {first}.<span>קיבלנו.</span></h1>
      <p className="olp-sub">ניר עובר בעצמו על כל פנייה. אם יש התאמה, הצוות שלו יחזור אליך לתאם פגישה. הכל בדיסקרטיות מלאה.</p>
      <Link href="/home" className="cx-cta olp-cta"><span>לפלטפורמה</span><b aria-hidden>←</b></Link>
    </div>
  );
  const cur = QS[i];
  return (
    <div className="olp olp-tool">
      <p className="olp-kick">שאלון משקיע · {i + 1} מתוך {QS.length}</p>
      <div className="olp-bar"><i style={{ width: `${((i + 1) / QS.length) * 100}%` }} /></div>
      <h2>{cur.q}</h2>
      {cur.opts ? (
        <div className="olp-opts">{cur.opts.map((o) => <button key={o} type="button" disabled={state === "sending"} className={a[i] === o ? "on" : ""} onClick={() => answer(o)}>{o}</button>)}</div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim().length > 1) answer(text.trim().slice(0, 300)); }}>
          <textarea className="olp-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="למשל: 3 מיליון לפתיחת סניף שני" />
          <button className="cx-cta olp-cta"><span>הבא</span><b aria-hidden>←</b></button>
        </form>
      )}
      {err && <p className="olp-err" role="alert">{err}</p>}
      {i > 0 && state === "q" && <button type="button" className="olp-back" onClick={() => setI(i - 1)}>→ חזרה</button>}
      <p className="olp-under">בדיסקרטיות מלאה · מילוי השאלון אינו התחייבות להשקעה</p>
    </div>
  );
}
