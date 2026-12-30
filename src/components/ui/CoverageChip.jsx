// The one coverage-label chip (data-viz.md 0.2 / ui.md change 10). Status colours, never the brand pink, and always
// an icon plus the word, so the label never relies on colour alone.
//   <CoverageChip label="good" />  <CoverageChip label="partial" skewed />  <CoverageChip label="thin" prefix="Coverage" />
import React from "react";

export const COVERAGE_STYLES = Object.freeze({
  good: { cls: "bg-green-50 text-green-800 ring-green-200", icon: "✓" },
  partial: { cls: "bg-gold-100 text-yellow-800 ring-gold-300", icon: "◐" },
  thin: { cls: "bg-red-50 text-red-800 ring-red-200", icon: "!" },
  none: { cls: "bg-slate-100 text-slate-700 ring-slate-300", icon: "–" },
});

export function coverageStyle(label) {
  return COVERAGE_STYLES[label] || COVERAGE_STYLES.none;
}

// Market readiness uses the same chip shape (one chip style everywhere), with the www /tracker wording.
const READINESS = {
  watchlist: { word: "In Watchlist", ...COVERAGE_STYLES.good },
  ready: { word: "Pilot-ready", ...COVERAGE_STYLES.good },
  building: { word: "Building", ...COVERAGE_STYLES.partial },
  waitlist: { word: "Waitlist", cls: "bg-pink-50 text-pink-800 ring-pink-200", icon: "…" },
  none: { word: "Not covered yet", ...COVERAGE_STYLES.none },
  // Persona re-run 2026-12-29: the per-channel words on /methodology.
  live: { word: "Live", ...COVERAGE_STYLES.good },
  thin: { word: "Thin history: market view", ...COVERAGE_STYLES.partial },
  soon: { word: "Coming soon", ...COVERAGE_STYLES.none },
  // Run 5 (EMAIL_LIVE): push brands tracked, market push figures not built yet (API /web/explore/markets push.status)
  tracked: { word: "Brands tracked", ...COVERAGE_STYLES.partial },
};

export function ReadinessChip({ status }) {
  const s = READINESS[status] || READINESS.none;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap ${s.cls}`}>
      <span aria-hidden="true">{s.icon}</span>
      <span>{s.word}</span>
    </span>
  );
}

export default function CoverageChip({ label, skewed = false, prefix = "", className = "" }) {
  const s = coverageStyle(label);
  const word = label ? `${label}${skewed ? ", skewed" : ""}` : "not graded";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap ${s.cls} ${className}`}
    >
      <span aria-hidden="true">{s.icon}</span>
      <span>
        {prefix ? `${prefix}: ` : ""}
        {word}
      </span>
    </span>
  );
}
