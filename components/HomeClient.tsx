"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import Icon from "./Icon";
import { MoreSheet } from "./BottomNav";
import { RoomsGrid } from "./Rooms";
import TextSize from "./TextSize";
import type { ConvItem, ShellUser } from "@/lib/data";
import type { Step } from "@/lib/home";
import type { Mission } from "@/lib/missions";
import OnboardingCard from "./OnboardingCard";

const DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const MONTHS = ["בינואר", "בפברואר", "במרץ", "באפריל", "במאי", "ביוני", "ביולי", "באוגוסט", "בספטמבר", "באוקטובר", "בנובמבר", "בדצמבר"];

/** Real questions owners ask, rotated in the ask bar and offered as one-tap chips. */
const HINTS = [
  "איך מעלים מחירים בלי לאבד לקוחות?",
  "למה יש מחזור ואין רווח?",
  "תבנה לי תכנית שיווק לחודש הקרוב",
  "איך סוגרים יותר בשיחת מכירה?",
  "כמה באמת נשאר לי בסוף החודש?",
];
const CHIPS = [
  { b: "להעלות מחירים", t: "איך אני מעלה מחירים בעסק שלי בלי לאבד לקוחות?" },
  { b: "מחזור בלי רווח", t: "יש לי מחזור טוב אבל לא נשאר לי כסף. איפה הכסף בורח?" },
  { b: "תכנית שיווק", t: "תבנה לי תכנית שיווק ל-30 הימים הקרובים לעסק שלי." },
  { b: "לסגור יותר", t: "איך אני סוגר יותר עסקאות בשיחת מכירה?" },
];

function RotatingHint() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % HINTS.length), 3200);
    return () => clearInterval(t);
  }, []);
  return <span className="ask-hint" key={i}>{HINTS[i]}</span>;
}

function greeting(h: number) {
  if (h >= 5 && h < 12) return "בוקר טוב";
  if (h >= 12 && h < 17) return "צהריים טובים";
  if (h >= 17 && h < 22) return "ערב טוב";
  return "לילה טוב";
}

/** Hand a question to the chat; ChatClient picks it up on load. */
function ask(text: string) {
  try { sessionStorage.setItem("dd_ask", text); } catch {}
  window.location.href = "/chat?new=1";
}

export default function HomeClient({ user, conversations, quote, mission, checkup }: { user: ShellUser; conversations: ConvItem[]; steps: Step[]; xrayScore: number | null; quote: string; webinarDate: string; mission: Mission; checkup: { total: number; token: string } | null }) {
  const [side, setSide] = useState(false);
  const [more, setMore] = useState(false);
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));
  return (
    <div className="app home-app">
      <Sidebar active="home" conversations={conversations} user={user} open={side} onClose={() => setSide(false)} />
      <main className="main home-main">
        <div className="home">
          <header className="home-top">
            <button className="icon-btn mobile-only home-ibtn" onClick={() => setSide(true)} aria-label="תפריט"><Icon name="menu" size={19} /></button>
            <img className="home-logo" src="/logo-duvdevani-white.png" alt="קבוצת דובדבני" />
            <TextSize />
            <button className="home-avatar" onClick={() => setMore(true)} aria-label="החשבון והכלים">{user.firstName.slice(0, 1)}</button>
          </header>

          <div className="home-hello">
            <p>יום {DAYS[now.getDay()]} · {now.getDate()} {MONTHS[now.getMonth()]}</p>
            <h1>{greeting(now.getHours())}, <em>{user.firstName}</em></h1>
          </div>


          <Link className="home-ask home-ask-top" href="/chat?new=1" aria-label="שאלו את ניר כל דבר על העסק">
            <span className="ask-face"><img src="/nir/talk-face.jpg" alt="" /><em aria-hidden="true" /></span>
            <RotatingHint />
            <i><Icon name="mic" size={17} /></i>
          </Link>
          <div className="home-chips" role="group" aria-label="שאלות מהירות לניר">
            {CHIPS.map((c) => <button key={c.b} className="home-chip" onClick={() => ask(c.t)}>{c.b}</button>)}
          </div>

          <OnboardingCard />

          {/* KISS home (30.11.2026): ask box → this week's mission → checkup → the tools. Nothing else. */}
          <Link className="home-card home-next home-mission" href={mission.href} aria-label={`משימת השבוע: ${mission.title}`}>
            <div className="home-next-row">
              <span className="home-next-ico"><Icon name="target" size={22} /></span>
              <div className="home-next-txt">
                <small>משימת השבוע · {mission.n} מתוך 8</small>
                <b>{mission.title}</b>
                <span>{mission.sub}</span>
              </div>
              <span className="home-go">להתחיל</span>
            </div>
          </Link>

          <Link className="home-card ck-home" href={checkup ? `/checkup/r/${checkup.token}` : "/checkup"} aria-label="הצ׳קאפ העסקי 2027">
            <span className="ck-home-ring" aria-hidden>{checkup ? checkup.total : "?"}<small>/10</small></span>
            <span className="ck-home-txt">
              <small>{checkup ? "הצ׳קאפ שלך · התוכנית ל-2027" : "חינם · כ-10 דקות"}</small>
              <b>{checkup ? "לפתוח את התוכנית שלך ל-2027" : "הצ׳קאפ העסקי 2027"}</b>
              <span className="muted">{checkup ? "הציון, המהלכים והתוכנית שבנית. אפשר גם לעשות שוב ולראות מה זז." : "ציון לעסק, כמה כסף בורח, ותוכנית כתובה לשנה הקרובה."}</span>
            </span>
            <Icon name="arrowLeft" size={20} className="ico-move" />
          </Link>

          <h2 className="home-q">הכלים</h2>
          <RoomsGrid />

          <section className="home-hero home-hero-sm" aria-label="המשפט של ניר להיום">
            <img src="/nir/home-suit.webp" alt="ניר דובדבני" />
            <div className="home-hero-scrim" aria-hidden="true" />
            <div className="home-hero-txt">
              <span className="home-pill">המשפט של ניר להיום</span>
              <p className="home-quote">{quote}</p>
              <button className="home-hero-btn" onClick={() => ask(`ניר, המשפט שלך להיום: "${quote}". איך אני מיישם את זה השבוע בעסק שלי?`)}>
                <Icon name="chat" size={15} /> איך מיישמים את זה אצלי?
              </button>
            </div>
          </section>
        </div>
      </main>
      <MoreSheet open={more} onClose={() => setMore(false)} />
    </div>
  );
}
