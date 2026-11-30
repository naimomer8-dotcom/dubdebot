"use client";

import Link from "next/link";
import Icon from "./Icon";
import { nextTier, planById } from "@/lib/plans";
import type { Access } from "@/lib/session";

/** Always-on subscription strip at the top of the app: "free forever" note + the best next plan (no countdown). */
export default function PlanCube({ access, compact = false }: { access: Access; compact?: boolean }) {
  const up = nextTier(access.tier);
  if (!up || access.status === "expired") return <div className="plan-cube-slot" />;
  const trial = access.plan !== "paid";
  const mine = planById(access.tier);
  return (
    <div className={`plan-cube ${compact ? "compact" : ""}`} role="region" aria-label="מנוי">
      <span className="pc-ico" aria-hidden="true"><Icon name="gem" size={16} /></span>
      <span className="pc-text">
        {trial ? (
          <>
            <b>הפלטפורמה פתוחה לך בחינם</b>
            <span className="pc-sub"> · רוצה גם קורסים, סדנה וזום חודשי עם ניר? זה במסלולים</span>
          </>
        ) : (
          <>
            <b>{mine?.name}</b>
            <span className="pc-sub"> · שדרוג ל-{up.name}: {up.tagline}</span>
          </>
        )}
      </span>
      <Link href={`/plans${trial ? "" : `?up=${up.id}`}`} className="btn btn-primary btn-sm pc-btn">
        {trial ? "מה במסלולים" : "לשדרוג"}
      </Link>
    </div>
  );
}
