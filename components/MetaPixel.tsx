"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

/** Meta pixel (dataset "ניר דובדבני חברה's Pixel"). Browser events carry an eventID so the
 *  server copy (lib/metaCapi.ts) is deduplicated by Meta. Never sends personal data from the browser. */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "454361155165301";
/** Allmo's pixel: only for visitors who entered through Allmo's landing page (/checkup2027), and then
 *  through the rest of that checkup visit (/checkup, /checkup/r/...). Organic /checkup visits never load it. */
export const ALLMO_PIXEL_ID = process.env.NEXT_PUBLIC_ALLMO_PIXEL_ID || "2225058641556418";
const isCheckup = (p: string | null) => !!p && (p === "/checkup2027" || p === "/checkup" || p.startsWith("/checkup/"));
const ALLMO_KEY = "dd_partner";
/** true when this browser session came in through Allmo's landing page */
export function viaAllmo(): boolean {
  try { return sessionStorage.getItem(ALLMO_KEY) === "allmo"; } catch { return false; }
}

type Fbq = (...args: unknown[]) => void;
declare global {
  interface Window {
    fbq?: Fbq;
  }
}

export function pixelTrack(event: string, params: Record<string, unknown> = {}, eventId?: string) {
  try {
    if (typeof window === "undefined" || !window.fbq) return;
    if (eventId) window.fbq("track", event, params, { eventID: eventId });
    else window.fbq("track", event, params);
  } catch {}
}

export default function MetaPixel() {
  const path = usePathname();
  // one PageView per client-side navigation (the base snippet sends the first one)
  useEffect(() => {
    const w = window as unknown as { __fbFirst?: boolean; __fbAllmo?: boolean };
    if (path === "/checkup2027") { try { sessionStorage.setItem(ALLMO_KEY, "allmo"); } catch {} }
    const allmo = !!ALLMO_PIXEL_ID && isCheckup(path) && (path === "/checkup2027" || viaAllmo());
    // later navigations: Nir's PageView only to Nir (Allmo gets its own, deduplicated copy below)
    if (window.fbq && w.__fbFirst) {
      if (w.__fbAllmo) window.fbq("trackSingle", META_PIXEL_ID, "PageView");
      else window.fbq("track", "PageView");
    }
    w.__fbFirst = true;
    if (!allmo) return;
    // Allmo: browser PageView with an eventID + the same event from the server (/api/px), one per page
    const eventId = `pv_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const go = () => {
      if (!window.fbq) return false;
      if (!w.__fbAllmo) { window.fbq("init", ALLMO_PIXEL_ID); w.__fbAllmo = true; }
      window.fbq("trackSingle", ALLMO_PIXEL_ID, "PageView", {}, { eventID: eventId });
      return true;
    };
    if (!go()) { const t = setInterval(() => { if (go()) clearInterval(t); }, 300); setTimeout(() => clearInterval(t), 8000); }
    fetch("/api/px", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, path }), keepalive: true }).catch(() => {});
  }, [path]);
  if (!META_PIXEL_ID) return null;
  return (
    <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}</Script>
  );
}

/** Fires one event once when mounted (used on server-rendered pages such as /pay/thanks). */
export function PixelEvent({ event, params, eventId }: { event: string; params?: Record<string, unknown>; eventId?: string }) {
  useEffect(() => {
    const key = `px_${event}_${eventId ?? ""}`;
    try {
      if (eventId && sessionStorage.getItem(key)) return;
      if (eventId) sessionStorage.setItem(key, "1");
    } catch {}
    const t = setTimeout(() => pixelTrack(event, params ?? {}, eventId), 600);
    return () => clearTimeout(t);
  }, [event, eventId, params]);
  return null;
}
