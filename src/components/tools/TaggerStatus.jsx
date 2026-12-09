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

export default function TaggerStatus({ state }) {
  return (
    <p className="text-[13px] text-slate-600 mt-2" role="status" aria-live="polite">
      {state === "loading" && <span className="inline-block w-2 h-2 mr-1.5 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />}
      {state === "ready" && <span className="inline-block w-2 h-2 mr-1.5 rounded-full bg-emerald-500" aria-hidden="true" />}
      {TEXT[state]}
    </p>
  );
}
