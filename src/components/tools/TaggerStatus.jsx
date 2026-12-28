// The push tagger's state on the tool pages (decision 28: the model runs on our API). useTagger().refine() asks the
// model and hands back its Result if it answers in time. No rule-based labels are shown while waiting or on a failure.
// state: "idle" (no check yet) | "checking" (waiting for the model) | "ready" (model result shown) | "failed" (model unavailable).
import React, { useCallback, useRef, useState } from "react";
import { tagWithModel } from "../../utils/tools/pushTagger.js";

export function useTagger() {
  const [state, setState] = useState("idle");
  const seq = useRef(0);
  // onResult(det) runs only for the latest check, so an older, slower answer never replaces a newer push.
  const refine = useCallback((title, body, ctx, onResult) => {
    const mine = ++seq.current;
    setState("checking");
    tagWithModel(title, body, ctx).then((det) => {
      if (mine !== seq.current) return;
      setState(det ? "ready" : "failed");
      if (det) onResult(det);
    });
  }, []);
  return { state, refine };
}

const TEXT = {
  checking: "Our language model is reading the wording...",
  ready: "Checked by our language model.",
  failed: "Model unavailable right now, so there is no reading of the offer and wording. Please try again in a moment.",
};

// Measured 2026-12-09 for push-tagger-v2.int8.r128.l3 on the API code (onnxruntime CPU, one thread per check) on a
// laptop, 300 checks of varied pushes. Update with the live end-to-end numbers once the API runs it.
export const TAGGER_PERF = {
  rows: [
    ["Where it runs", "On our server; your text is not stored"],
    ["Model time per check", "About 8 ms (95%: under 16 ms)"],
    ["If it takes over 6 s", "We say the model is unavailable; try again"],
  ],
};

export function TaggerPerf() {
  return (
    <table className="mt-2 text-[13px] text-slate-600">
      <caption className="text-left font-medium text-slate-700 mb-1">Performance (measured)</caption>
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
  // the live region is always in the page, so screen readers announce the change from "checking" to the outcome
  return (
    <p className={`text-[13px] mt-2 ${state === "failed" ? "text-slate-900 font-semibold" : "text-slate-600"}`} role="status" aria-live="polite">
      {state === "checking" && <span className="inline-block w-2 h-2 mr-1.5 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />}
      {state === "ready" && <span className="inline-block w-2 h-2 mr-1.5 rounded-full bg-emerald-500" aria-hidden="true" />}
      {state === "failed" && <span className="inline-block w-2 h-2 mr-1.5 rounded-full bg-rose-500" aria-hidden="true" />}
      {TEXT[state] || ""}
    </p>
  );
}
