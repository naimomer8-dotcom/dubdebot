"use client";

import { useState } from "react";
import { pixelTrack } from "@/components/MetaPixel";
import { MARKETING_CONSENT_TEXT } from "@/lib/legal";

/** The campaign landing-page signup: name, phone, email, one filter question. No password (the account is claimed later by "forgot password"). */
export default function LpForm({ offer, title, q, opts, btn, under, next }: { offer: string; title: string; q: string; opts: string[]; btn: string; under: string; next: string }) {
  const [f, setF] = useState({ fullName: "", phone: "", email: "" });
  const [answer, setAnswer] = useState("");
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false); // never pre-checked
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [exists, setExists] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => { setF((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const utm: Record<string, string> = { lp: offer };
    new URLSearchParams(window.location.search).forEach((v, k) => {
      if (k.startsWith("utm_") || k === "fbclid" || k === "ad_id") utm[k] = v.slice(0, 120);
    });
    if (answer) utm.lp_answer = answer;
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, lp: offer, lpQuestion: q, lpAnswer: answer, termsAccepted: terms, marketingConsent: marketing, utm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.errors ?? { form: data.error ?? "משהו השתבש, נסו שוב" });
        setExists(!!data.exists);
        setBusy(false);
        return;
      }
      pixelTrack("Lead", { content_name: offer }, data.eventId);
      window.location.href = next;
    } catch {
      setErrors({ form: "אין חיבור כרגע. בדקו את האינטרנט ונסו שוב." });
      setBusy(false);
    }
  }

  const err = (k: string) => (errors[k] ? <small className="olp-err" role="alert">{errors[k]}</small> : null);
  return (
    <form className="olp-form" onSubmit={submit} noValidate>
      <h3>{title}</h3>
      <label>שם מלא<input value={f.fullName} onChange={(e) => set("fullName", e.target.value)} autoComplete="name" required /></label>{err("fullName")}
      <label>טלפון<input value={f.phone} onChange={(e) => set("phone", e.target.value)} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" required /></label>{err("phone")}
      <label>אימייל<input value={f.email} onChange={(e) => set("email", e.target.value)} type="email" autoComplete="email" dir="ltr" required /></label>{err("email")}
      {exists && <p className="olp-err">יש לך כבר חשבון. <a href={`/login?next=${encodeURIComponent(next)}&email=${encodeURIComponent(f.email)}`}>להתחברות</a></p>}
      <fieldset className="olp-q">
        <legend>{q}</legend>
        <div>{opts.map((o) => <button type="button" key={o} dir="ltr" aria-pressed={answer === o} className={answer === o ? "on" : ""} onClick={() => setAnswer(o)}>{o}</button>)}</div>
      </fieldset>
      <label className="olp-check"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /><span>{MARKETING_CONSENT_TEXT}</span></label>{err("marketing")}
      <label className="olp-check"><input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} /><span>קראתי ואני מאשר/ת את <a href="/terms" target="_blank">תנאי השימוש</a> ו<a href="/privacy" target="_blank">מדיניות הפרטיות</a>.</span></label>{err("terms")}
      {err("form")}
      <button className="cx-cta olp-cta" disabled={busy}><span>{busy ? "רגע..." : btn}</span><b aria-hidden>←</b></button>
      <p className="olp-under">{under}</p>
    </form>
  );
}
