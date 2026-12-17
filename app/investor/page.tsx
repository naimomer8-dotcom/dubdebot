import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/session";
import { loadShell } from "@/lib/data";
import ConsentGate from "@/components/ConsentGate";
import InvestorClient from "@/components/InvestorClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "שאלון משקיע | Duvdevani Platform" };

export default async function InvestorPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect("/lp/investor");
  const shell = await loadShell(userId);
  if (!shell) redirect("/lp/investor");
  if (!shell.user.consent) return <ConsentGate firstName={shell.user.firstName} />;
  return <InvestorClient first={shell.user.firstName} fullName={shell.user.fullName} phone={shell.user.phone} />;
}
