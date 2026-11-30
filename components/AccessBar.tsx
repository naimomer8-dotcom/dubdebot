"use client";

import { useState } from "react";
import Icon from "./Icon";
import RenewalPanel from "./RenewalPanel";
import type { ShellUser } from "@/lib/data";

/** Thin bar when a paid year is about to end (last 14 days). Free users never see a countdown. */
export default function AccessBar({ user }: { user: ShellUser }) {
  const a = user.access;
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const warn = a.status === "paid" && a.daysLeft <= 14; // free users never see a countdown
  if (!warn || hidden) return null;
  const text = `המנוי השנתי שלך מסתיים בעוד ${a.daysLeft} ימים`;
  return (
    <>
      <div className="access-bar" role="status">
        <Icon name="clock" size={16} />
        <span className="ab-long">{text}</span>
        <span className="ab-short">{`עוד ${a.daysLeft} ימים למנוי`}</span>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>{a.renewalRequestedAt ? "הבקשה התקבלה" : "להמשיך גם אחרי"}</button>
        <button className="icon-btn" onClick={() => setHidden(true)} aria-label="הסתרה"><Icon name="close" size={14} /></button>
      </div>
      {open && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="המשך מנוי" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="modal" style={{ maxWidth: 560 }}>
            <button className="icon-btn x-btn" onClick={() => setOpen(false)} aria-label="סגירה"><Icon name="close" size={18} /></button>
            <RenewalPanel access={a} firstName={user.firstName} phone={user.phone} compact />
          </div>
        </div>
      )}
    </>
  );
}
