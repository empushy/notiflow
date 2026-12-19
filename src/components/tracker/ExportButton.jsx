import React, { useState } from "react";
import { FEATURE_TRACKER_EXPORT, downloadExport } from "../../utils/trackerTools";
import { small, tap } from "../ui/tokens";

// One-click export of a tracker view as PDF or CSV (on with the tracker; VITE_FEATURE_TRACKER_EXPORT=0 hides it). `doc` is an export document from
// utils/trackerExport.js (or a function returning one, so big views are only built on click).
// Renders nothing while the flag is off.
export default function ExportButton({ getToken, doc, label = "Export", className = "" }) {
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  if (!FEATURE_TRACKER_EXPORT) return null;

  const run = async (format) => {
    setBusy(format);
    setMsg(null);
    try {
      const d = typeof doc === "function" ? doc() : doc;
      const r = await downloadExport(getToken, d, format);
      if (Number.isFinite(r.remaining) && r.remaining <= 3) {
        setMsg({ ok: true, text: `${r.remaining} export${r.remaining === 1 ? "" : "s"} left today.` });
      }
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(null);
    }
  };

  // 44 px tall: a standalone control (UX round 2 tap rule, components/ui/tokens.js `tap`).
  const btn =
    `${tap} gap-1.5 rounded-lg border border-pink-200 bg-white px-4 py-2 ${small} font-semibold ` +
    "text-pink-700 hover:bg-pink-50 disabled:opacity-60 disabled:cursor-wait";
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className={`${small} text-slate-600`}>{label}:</span>
      <button type="button" className={btn} disabled={!!busy} onClick={() => run("pdf")}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
          <path d="M10 3a1 1 0 0 1 1 1v7.59l2.3-2.3a1 1 0 1 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.42L9 11.6V4a1 1 0 0 1 1-1Zm-6 13a1 1 0 0 1 1-1h10a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1Z" />
        </svg>
        {busy === "pdf" ? "Preparing PDF..." : "PDF"}
      </button>
      <button type="button" className={btn} disabled={!!busy} onClick={() => run("csv")}>
        {busy === "csv" ? "Preparing CSV..." : "CSV"}
      </button>
      {msg && (
        <span role="status" className={`text-xs ${msg.ok ? "text-slate-600" : "text-amber-800"}`}>
          {msg.text}
        </span>
      )}
    </div>
  );
}
