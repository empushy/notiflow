// "Download CSV" for one chart or table view, plus its column dictionary (REQUEST-2026-12-20 item 4).
// Renders nothing unless VITE_FEATURE_CSV_EXPORT is "1", the table has rows, and the caller may have it
// (signed out: never a per-brand table, never a per-brand column; utils/csvExport.js exportable()).
//   <CsvExport table={overviewMarkets(d)} scope="All markets, last 8 weeks" />
import React from "react";
import { useAuth0 } from "@auth0/auth0-react";

import { CSV_EXPORT } from "../../flags.js";
import { dictionaryCsv, download, exportable, fileName, toCsv } from "../../utils/csvExport.js";

export default function CsvExport({ table, scope = "", className = "" }) {
  const { isAuthenticated } = useAuth0();
  if (!CSV_EXPORT) return null;
  const t = exportable(table, { signedIn: isAuthenticated });
  if (!t) return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-3 text-sm ${className}`}>
      <button
        type="button"
        onClick={() => download(toCsv(t), fileName(t.name))}
        className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-pink-700 underline-offset-4 hover:underline"
        aria-label={`Download ${t.title} as CSV`}
      >
        Download CSV
      </button>
      <button
        type="button"
        onClick={() => download(dictionaryCsv(t, { scope }), fileName(t.name, "columns"))}
        className="inline-flex min-h-[44px] items-center text-slate-700 underline-offset-4 hover:underline"
        aria-label={`Download the column guide for ${t.title}`}
      >
        Column guide
      </button>
    </span>
  );
}
