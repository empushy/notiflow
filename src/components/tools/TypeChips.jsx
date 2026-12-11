// "Reads as:" on Check (campaign-type model v2.1, 2026-12-11): up to 3 chips, one per confident label the API allows
// (names from the model file's serving block). Selecting a chip highlights the words behind it in the pasted push
// (the page swaps the preview's highlights for that label's evidence spans) and says so in one line.
// Nothing renders when there is no confident label.
import React from "react";

export default function TypeChips({ labels, selected, onSelect }) {
  if (!labels || !labels.length) return null;
  const cur = labels.find((x) => x.label === selected) || null;
  return (
    <div className="mt-3 space-y-2" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-slate-950">Reads as:</span>
        {labels.map((x) => {
          const on = cur && cur.label === x.label;
          return (
            <button
              key={x.label}
              type="button"
              aria-pressed={!!on}
              onClick={() => onSelect(on ? null : x.label)}
              className={`min-h-[36px] rounded-full border px-3 text-sm font-semibold transition ${
                on ? "border-pink-700 bg-pink-200 text-pink-950" : "border-slate-400 bg-white text-slate-900 hover:border-slate-900"
              }`}
            >
              {x.display}
            </button>
          );
        })}
      </div>
      <p className="text-sm text-slate-700">
        {cur
          ? cur.spans.length
            ? `These words point to: ${cur.display.toLowerCase()}.`
            : `No single words stand out for ${cur.display.toLowerCase()}; it comes from the push as a whole.`
          : "Tap a label to see the words behind it. Our campaign-type model shows a label only when it is confident."}
      </p>
    </div>
  );
}
