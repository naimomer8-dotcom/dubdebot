import type { Metadata } from "next";
import ConsentGate from "@/components/ConsentGate";
import { consentPending } from "@/lib/consent";
import { getSessionUserId } from "@/lib/session";
import { loadShell } from "@/lib/data";
import PlansClient from "@/components/PlansClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "מסלולים | Duvdevani Platform", description: "דובדבני נטו במתנה, דובדבני פלוס, 1:1 ופרסונל: דובדבוט 24/6, כל הקורסים והספרים של ניר, זום חודשי, סדנאות פיזיות וליווי אישי." };

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ up?: string; buy?: string; billing?: string }> }) {
  const userId = await getSessionUserId();
  if (await consentPending(userId)) return <ConsentGate />;
  const shell = userId ? await loadShell(userId) : null;
  const sp = await searchParams;
  return <PlansClient user={shell?.user ?? null} conversations={shell?.conversations ?? []} focus={sp.up ?? null} autoBuy={sp.buy === "1"} initialBilling={sp.billing === "installments" ? "installments" : "onetime"} />;
}
