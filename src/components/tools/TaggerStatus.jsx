// Loads the in-browser push tagger on the tool pages (lazy: only these pages import it) and shows its state.
// useTagger(onReady) -> "loading" | "ready" | "failed"; onReady runs once the model is the active detector, so a
// result already on screen (from the rules) can be refined.
import React, { useEffect, useRef, useState } from "react";

export function useTagger(onReady) {
  const [state, setState] = useState("loading");
  const cb = useRef(onReady);
  cb.current = onReady;
  useEffect(() => {
    let live = true;
    import("../../utils/tools/pushTagger.js")
      .then((m) => m.activateTagger())
      .then(() => {
        if (!live) return;
        setState("ready");
        if (cb.current) cb.current();
      })
      .catch(() => live && setState("failed"));
    return () => {
      live = false;
    };
  }, []);
  return state;
}

const TEXT = {
  loading: "Loading our language model (runs in your browser). Results use simple rules until it's ready.",
  ready: "Our language model is ready. It runs in your browser.",
  failed: "Our language model couldn't load here, so results use simple rules.",
};

// Measured 2026-12-09 for push-tagger-v2.int8.r128.l3 in headless Chromium: page CPU slowed 4x (a mid-range
// mobile), DevTools Fast 4G / Slow 4G network presets, empty cache vs repeat visit, 100 varied pushes per check.
// "Ready" counts from opening the page; results show from the rules straight away. Update with the model.
export const TAGGER_PERF = {
  rows: [
    ["Download (one time)", "About 11 MB"],
    ["Ready, first visit, fast 4G", "15 to 17 s"],
    ["Ready, first visit, slow 4G", "About 70 s"],
    ["Ready, repeat visit", "2 to 3 s"],
    ["Each check", "Under 70 ms (95%)"],
  ],
};

export function TaggerPerf() {
  return (
    <table className="mt-2 text-[13px] text-slate-600">
      <caption className="text-left font-medium text-slate-700 mb-1">Performance (measured, mid-range mobile)</caption>
      <tbody>
        {TAGGER_PERF.rows.map(([k, v]) => (
          <tr key={k}>
            <th scope="row" className="font-normal text-left pr-4 py-0.5">{k}</th>
            <td className="py-0.5 tabular-nums">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function TaggerStatus({ state }) {
  return (
    <p className="text-[13px] text-slate-600 mt-2" role="status" aria-live="polite">
      {state === "loading" && <span className="inline-block w-2 h-2 mr-1.5 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />}
      {state === "ready" && <span className="inline-block w-2 h-2 mr-1.5 rounded-full bg-emerald-500" aria-hidden="true" />}
      {TEXT[state]}
    </p>
  );
}
