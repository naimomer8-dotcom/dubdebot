"use client";

import Link from "next/link";
import { useState } from "react";
import Icon from "./Icon";
import { TIER_RANK, type Tier } from "@/lib/plans";

/** Contextual upsell under a finished deliverable: offers the plan that turns this answer into execution. */
const RULES: Record<string, { need: Tier; title: string; text: string }> = {
  workplan: { need: "private", title: "תוכנית בלי הטמעה נשארת במגירה", text: "בדובדבני 1:1 יועץ עסקי בכיר יושב איתך אחד על אחד ומטמיע את התוכנית הזאת בעסק שלך." },
  feasibility: { need: "upgrade", title: "רוצה שניר יעבור על זה איתך?", text: "בדובדבני פרסונל יש פגישת אסטרטגיה אישית עם ניר דובדבני על ההחלטה הגדולה הזאת." },
  forecast: { need: "private", title: "תחזית היא התחלה. עכשיו ביצוע", text: "בדובדבני 1:1 יועץ בכיר בונה איתך את הצעדים שמביאים למספרים האלה." },
  sales_script: { need: "basic", title: "התסריט הזה, ועוד קורס שלם", text: "בדובדבני פלוס נפתחים לך \"פשוט למכור הרבה יותר\" ו\"שפת גוף של כוכב מכירות\", וזום חודשי עם ניר." },
  campaign: { need: "basic", title: "רוצה ללמוד לבנות את זה לבד?", text: "בדובדבני פלוס יש את כל הקורסים של ניר, כולל \"מקצוען ב-AI\" ו\"איך לבנות קורס דיגיטלי\"." },
  financials: { need: "basic", title: "המספרים האלה מקבלים קורס שלם", text: "בדובדבני פלוס נפתח לך \"מקצוענים בכסף\", וזום חודשי עם ניר לשאלות." },
  payslip: { need: "basic", title: "רוצה להבין את הכסף לעומק?", text: "בדובדבני פלוס נפתח לך הקורס \"מקצוענים בכסף\" ועוד 7 קורסים ובונוס." },
};

export default function UpsellInline({ mode, tier, onShown }: { mode: string; tier: Tier | null; onShown?: () => void }) {
  const [hide, setHide] = useState(false);
  const r = RULES[mode];
  if (!r || hide) return null;
  if (tier && TIER_RANK[tier] >= TIER_RANK[r.need]) return null;
  onShown?.();
  return (
    <div className="upsell-inline" role="note">
      <span className="ui-ico" aria-hidden="true"><Icon name="gem" size={18} /></span>
      <div>
        <b>{r.title}</b>
        <p>{r.text}</p>
      </div>
      <Link className="btn btn-primary btn-sm" href={`/plans?up=${r.need}`}>לפרטים</Link>
      <button className="icon-btn" onClick={() => setHide(true)} aria-label="הסתרה"><Icon name="close" size={14} /></button>
    </div>
  );
}
