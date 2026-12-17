import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/session";
import { offerById } from "@/lib/offers";
import LpForm from "@/components/LpForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ offer: string }> }): Promise<Metadata> {
  const o = offerById((await params).offer);
  return o ? { title: o.title, description: o.sub, openGraph: { title: o.title, description: o.sub, locale: "he_IL", type: "website" } } : {};
}

export default async function OfferLanding({ params }: { params: Promise<{ offer: string }> }) {
  const o = offerById((await params).offer);
  if (!o) notFound();
  // already a member: skip the form, straight into the tool
  if (await getSessionUserId()) redirect(o.next);
  return (
    <div className="olp">
      <header className="olp-top">
        <img src="/logo-duvdevani-white.png" alt="קבוצת דובדבני" />
        <a href={`/login?next=${encodeURIComponent(o.next)}`}>כניסה</a>
      </header>
      <p className="olp-kick">{o.kick}</p>
      <h1>{o.h1}<span>{o.h2}</span></h1>
      <p className="olp-sub">{o.sub}</p>
      <div className="olp-art">
        <img src={o.img} alt="ניר דובדבני" />
        <div className="olp-stats">
          <div><b dir="ltr">22</b><small>שנות ניסיון</small></div>
          <div><b dir="ltr">23,000+</b><small>עסקים ליווה</small></div>
          <div><b dir="ltr">24/6</b><small>זמין לך</small></div>
        </div>
      </div>
      <LpForm offer={o.id} title={o.formTitle} q={o.q} opts={o.opts} btn={o.btn} under={o.under} next={o.next} />
      <h2>מה תקבלו</h2>
      <ul className="olp-get">{o.get.map((g) => <li key={g}>{g}</li>)}</ul>
      <blockquote className="olp-quote">״22 שנה אני יושב מול בעלי עסקים. בניתי את זה כדי שתקבלו את התשובה עכשיו, לא בעוד חודש.״<cite>ניר דובדבני</cite></blockquote>
    </div>
  );
}
