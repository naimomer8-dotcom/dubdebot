"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { FOCUS, focusById, type FocusId } from "@/lib/focus";

const STORE_KEY = "dd.focus";
const MAX_PER_DAY = 4;
const GAP_MS = 2 * 3600_000;
/** While this popup may still open, EventsPopup waits for it (see waitForMeetingPopup). */
const PENDING_FLAG = "__ddMeetPop";
const CLOSED_EVENT = "dd:meetpop-closed";

type W = Window & { [PENDING_FLAG]?: boolean };
type Store = { day: string; shows: number[]; called?: boolean };

/** Runs `go` once the focus popup is out of the way, so two popups never stack. */
export function waitForMeetingPopup(go: () => void) {
  if (typeof window === "undefined" || !(window as W)[PENDING_FLAG]) return go();
  window.addEventListener(CLOSED_EVENT, () => go(), { once: true });
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
function load(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null") as Store | null;
    if (s && s.day === today()) return s;
  } catch {}
  return { day: today(), shows: [] };
}
const save = (s: Store) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch {} };
const send = (action: string, topic?: string) =>
  fetch("/api/focus", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, topic }), keepalive: true }).catch(() => {});

function greeting() {
  const h = Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Jerusalem", hour: "numeric", hour12: false }));
  return h < 12 ? "בוקר טוב" : h < 17 ? "צהריים טובים" : h < 21 ? "ערב טוב" : "לילה טוב";
}

/**
 * "על מה מתאמנים היום?": up to 4 times a day on entering the platform, at least 2 hours apart.
 * The person picks a topic and lands in its tool; after the pick, a soft 10-minute call offer.
 * A call request goes to the call center with the topic, and the popup rests for the rest of the day.
 */
export default function MeetingPopup() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"pick" | "go" | "done">("pick");
  const [topic, setTopic] = useState<FocusId | null>(null);
  const [canCall, setCanCall] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [callAt, setCallAt] = useState<string | null>(null);

  const release = () => {
    (window as W)[PENDING_FLAG] = false;
    window.dispatchEvent(new Event(CLOSED_EVENT));
  };

  useEffect(() => {
    const s = load();
    const last = s.shows[s.shows.length - 1] ?? 0;
    // just signed up from a campaign landing page: they are already on their way into the tool
    const fromLp = /[?&]src=lp_/.test(window.location.search);
    if (s.called || s.shows.length >= MAX_PER_DAY || Date.now() - last < GAP_MS || fromLp) return;
    (window as W)[PENDING_FLAG] = true;
    let alive = true;
    fetch("/api/onboarding", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!alive) return;
        if (j === null) return release(); // not signed in / consent pending
        const o = j?.onboarding as { stage: string; source: string | null } | null | undefined;
        if (o && (o.stage === "booked" || o.stage === "done")) setCanCall(false);
        const pre = focusById(o?.source?.startsWith("lp:") ? o.source.slice(3) : null);
        if (pre) setTopic(pre.id);
        setTimeout(() => {
          if (!alive) return;
          const cur = load();
          cur.shows.push(Date.now());
          save(cur);
          setOpen(true);
          send("shown");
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
  const f = focusById(topic);

  function close() {
    if (step === "pick") send("dismiss");
    setOpen(false);
    release();
  }

  function pick(id: FocusId) {
    setTopic(id);
    setStep("go");
    send("pick", id);
  }

  function browse() {
    send("browse");
    setOpen(false);
    release();
  }

  function start() {
    setOpen(false);
    release();
    if (f) router.push(f.next);
  }

  async function callMe() {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slot: "asap", topic }) }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    setBusy(false);
    if (!j?.ok) return setErr("לא הצלחנו לשמור. נסו שוב בעוד רגע.");
    save({ ...load(), called: true });
    setCallAt(j.callAt ?? null);
    setStep("done");
  }

  const fmt = (iso: string) => new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", weekday: "long", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="evp-wrap" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="evp" role="dialog" aria-modal="true" aria-labelledby="fcp-h">
        <button className="icon-btn evp-x" onClick={close} aria-label="סגירה"><Icon name="close" size={18} /></button>
        {step === "pick" && (
          <>
            <span className="evp-tag">{greeting()} 👋</span>
            <h2 id="fcp-h" className="evp-title">על מה מתאמנים היום?</h2>
            <div className="fcp-tiles">
              {FOCUS.map((x) => (
                <button key={x.id} className={`fcp-tile${topic === x.id ? " on" : ""}`} onClick={() => pick(x.id)}>
                  <b>{x.q}</b>
                  <small>{x.title} · {x.sub}</small>
                </button>
              ))}
            </div>
            <button className="link-btn evp-later" onClick={browse}>רק מסתכל/ת היום</button>
          </>
        )}
        {step === "go" && f && (
          <>
            <span className="evp-ok"><Icon name="check" size={28} /></span>
            <h2 id="fcp-h" className="evp-title" style={{ textAlign: "center" }}>מעולה. פותחים לך את {f.tool}</h2>
            <p className="evp-sub" style={{ textAlign: "center" }}>בסוף תקבל/י תוצאה שאפשר לעבוד איתה כבר היום.</p>
            <button className="btn btn-primary evp-cta" onClick={start}>יאללה, מתחילים ←</button>
            {canCall && (
              <div className="fcp-soft">
                <p>רוצה שמומחה מהצוות של ניר יעבור איתך על התוצאה? <b>שיחה של 10 דקות, בלי מכירה.</b></p>
                {err && <p className="evp-err" role="alert">{err}</p>}
                <button className="btn fcp-call" disabled={busy} onClick={callMe}><Icon name="phone" size={16} /> {busy ? "רגע…" : "כן, שיחזרו אליי היום"}</button>
              </div>
            )}
            <button className="link-btn evp-later" onClick={() => setStep("pick")}>← חזרה</button>
          </>
        )}
        {step === "done" && f && (
          <>
            <span className="evp-ok"><Icon name="check" size={28} /></span>
            <h2 id="fcp-h" className="evp-title" style={{ textAlign: "center" }}>קיבלנו. נדבר על {f.title}</h2>
            <p className="evp-sub" style={{ textAlign: "center" }}>
              {callAt ? <>נציג מהצוות יתקשר אליך {fmt(callAt)}. </> : <>נציג מהצוות יחזור אליך היום. </>}
              כדאי לענות למספר שלא מוכר לך: זה הצוות של ניר. בינתיים, אפשר כבר להתחיל.
            </p>
            <button className="btn btn-primary evp-cta" onClick={start}>פותחים את {f.tool} ←</button>
          </>
        )}
      </div>
    </div>
  );
}
