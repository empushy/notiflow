// "We don't track X yet. Here are similar brands we do track" (REQUEST-2026-12-29 B; VITE_FEATURE_COHORT). Shown on
// /coverage after a "no" and on a Search miss. Names the similar brands (no count, no figures) and links to the
// cohort's charts on /cohort?q=. When the API cannot tell what kind of brand it is, a sector picker asks.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { btn } from "../ui/tokens";
import { API_URL } from "../../flags.js";
import { COHORT_PROMISE, cohortHeadline, cohortHref, fetchSimilar, fewLine, marketLabel } from "../../utils/cohort.js";

export default function SimilarBrands({ query, showHeadline = true }) {
  const [sector, setSector] = useState("");
  const [state, setState] = useState({ status: "idle" });
  const q = String(query || "").trim();

  useEffect(() => {
    if (!q) return undefined;
    let live = true;
    setState({ status: "loading" });
    fetchSimilar(API_URL, q, { sector }).then(
      (body) => live && setState({ status: "done", body }),
      () => live && setState({ status: "error" }),
    );
    return () => {
      live = false;
    };
  }, [q, sector]);

  const b = state.body;
  if (state.status !== "done" || !b || b.tracked) return null;
  const members = b.members || [];
  const under = !members.length && b.market_view?.key; // run 4 item 13: under 5 brands, say so and offer the market view
  if (!members.length && !under && !(b.basis === "none" && b.categories?.length)) return null;
  const href = `${cohortHref(q)}${sector ? `&sector=${encodeURIComponent(sector)}` : ""}`;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3" aria-label="Similar brands we track">
      {members.length > 0 ? (
        <>
          {showHeadline && <h2 className="text-xl font-semibold text-slate-900">{cohortHeadline(q)}</h2>}
          <p className="text-base text-slate-700">
            {b.label ? `${b.label}, a similar-brands cohort` : "A similar-brands cohort"}. {COHORT_PROMISE}
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Similar brands">
            {members.map((m) => (
              <li key={m.key} className="inline-flex min-h-[36px] items-center rounded-full border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-800">
                {m.name}
                {m.kind && <span className="ml-1 font-normal text-slate-600">· {m.kind}</span>}
              </li>
            ))}
          </ul>
          <Link to={href} className={btn.primary}>
            See the cohort&apos;s charts&nbsp;→
          </Link>
        </>
      ) : under ? (
        <>
          <h2 className="text-lg font-semibold text-slate-900">{b.label || "Similar brands"}</h2>
          <p className="text-base text-slate-700">{fewLine("push")}</p>
          <Link to={href} className={btn.primary}>
            See the {marketLabel(b.market_view.key)} market view&nbsp;→
          </Link>
        </>
      ) : b.basis === "none" && b.categories?.length ? (
        <>
          <h2 className="text-lg font-semibold text-slate-900">What kind of brand is {q}?</h2>
          <p className="text-base text-slate-700">Pick its sector and we show similar brands we track.</p>
          <div className="flex flex-wrap gap-2">
            {b.categories.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSector(s.key)}
                className="inline-flex min-h-[40px] items-center rounded-full border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:border-slate-900"
              >
                {s.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
