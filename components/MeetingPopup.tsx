"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { CallPicker } from "./OnboardingCard";

const SEEN_KEY = "dd.meetpop.seen";
/** While this popup may still open, EventsPopup waits for it (see waitForMeetingPopup). */
const PENDING_FLAG = "__ddMeetPop";
const CLOSED_EVENT = "dd:meetpop-closed";

type W = Window & { [PENDING_FLAG]?: boolean };

/** Runs `go` once the onboarding-call popup is out of the way, so two popups never stack. */
export function waitForMeetingPopup(go: () => void) {
  if (typeof window === "undefined" || !(window as W)[PENDING_FLAG]) return go();
  window.addEventListener(CLOSED_EVENT, () => go(), { once: true });
}

const track = (type: string) =>
  fetch("/api/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }), keepalive: true }).catch(() => {});

/**
 * "לתיאום שיחת הטמעה לפלטפורמה": opens on every visit (once per browser session: a login, a signup, a new tab),
 * until the person has asked for the call, booked it, or had it. One click opens the request for the reps.
 */
export default function MeetingPopup() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"ask" | "done">("ask");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [callAt, setCallAt] = useState<string | null>(null);

  const release = () => {
    (window as W)[PENDING_FLAG] = false;
    window.dispatchEvent(new Event(CLOSED_EVENT));
  };

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(SEEN_KEY) === "1"; } catch {}
    if (seen) return;
    (window as W)[PENDING_FLAG] = true;
    let alive = true;
    fetch("/api/onboarding", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive) return;
        const o = j?.onboarding as { stage: string; callAt: string | null } | null | undefined;
        if (j === null) return release(); // not signed in / consent pending
        // already asked (a call window ahead), booked, or done: nothing to offer
        const requested = o?.stage === "waiting" && o.callAt && new Date(o.callAt).getTime() > Date.now() - 24 * 3600_000;
        if (o && (o.stage === "booked" || o.stage === "done" || requested)) return release();
        try { sessionStorage.setItem(SEEN_KEY, "1"); } catch {}
        setTimeout(() => {
          if (!alive) return;
          setOpen(true);
          track("onboarding_popup_shown");
        }, 900);
      })
      .catch(() => release());
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  if (!open) return null;

  function close() {
    if (state === "ask") track("onboarding_popup_dismissed");
    setOpen(false);
    release();
  }

  async function request() {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slot: "asap" }) }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    setBusy(false);
    if (!j?.ok) return setErr("לא הצלחנו לשמור. נסו שוב בעוד רגע.");
    setCallAt(j.callAt ?? null);
    setState("done");
  }

  const fmt = (iso: string) => new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", weekday: "long", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="evp-wrap" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="evp" role="dialog" aria-modal="true" aria-labelledby="mtp-h">
        <button className="icon-btn evp-x" onClick={close} aria-label="סגירה"><Icon name="close" size={18} /></button>
        {state === "ask" ? (
          <>
            <span className="evp-tag">🎁 במתנה לכל משתמש</span>
            <h2 id="mtp-h" className="evp-title">שיחת הטמעה אישית לפלטפורמה</h2>
            <p className="evp-sub">מישהו מהצוות של ניר דובדבני עובר איתך רבע שעה על הפלטפורמה ומראה לך בדיוק איך להפעיל אותה על העסק שלך: שיווק, מכירות וכסף. בלי לחץ ובלי התחייבות.</p>
            <ul className="mtp-list">
              <li><Icon name="check" size={16} /> מאיפה להתחיל כדי לראות תוצאה כבר השבוע</li>
              <li><Icon name="check" size={16} /> הכלים שהכי מתאימים לעסק שלך</li>
              <li><Icon name="check" size={16} /> תשובה לשאלה אחת שבוערת לך</li>
            </ul>
            {err && <p className="evp-err" role="alert">{err}</p>}
            <button className="btn btn-primary evp-cta mtp-cta" disabled={busy} onClick={request}>
              <Icon name="phone" size={18} /> {busy ? "רגע…" : "לתיאום שיחת הטמעה לפלטפורמה לחצו כאן"}
            </button>
            <button className="link-btn evp-later" onClick={close}>לא עכשיו</button>
          </>
        ) : (
          <>
            <span className="evp-ok"><Icon name="check" size={28} /></span>
            <h2 id="mtp-h" className="evp-title">קיבלנו, נדבר בקרוב</h2>
            <p className="evp-sub" style={{ textAlign: "center" }}>
              {callAt ? <>נציג מהצוות יתקשר אליך {fmt(callAt)}. </> : <>נציג מהצוות יחזור אליך בהקדם. </>}
              כדאי לענות למספר שלא מוכר לך: זה הצוות של ניר.
            </p>
            <div className="mtp-pick">
              <small className="muted">מעדיפים זמן אחר? בחרו חלון:</small>
              <CallPicker compact onPicked={(at) => setCallAt(at)} />
            </div>
            <button className="btn btn-primary evp-cta" onClick={close}>מעולה, תודה</button>
          </>
        )}
      </div>
    </div>
  );
}
