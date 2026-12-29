// Persona re-run 2026-12-29 item 1 (S1, COVERAGE_SEARCH): under a Search miss, what /coverage says about the term,
// from the same source (GET /web/coverage/search): a tracked brand with channel + since, its alias and thin-history
// line; or "We don't track X yet." with the similar brands we track. Nothing while the route 404s (api not deployed).
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { btn } from "../ui/tokens";
import { API_URL, BRAND_PREVIEW, COVERAGE_SEARCH } from "../../flags.js";
import { coverageResults, searchCoverage } from "../../utils/coverage.js";
import { coverageHref } from "../../utils/searchMiss";

export default function CoverageLine({ term, showSimilar = true }) {
  const [res, setRes] = useState(null);
  useEffect(() => {
    let live = true;
    setRes(null);
    if (!COVERAGE_SEARCH || !term) return undefined;
    searchCoverage(API_URL, term).then((body) => live && body && setRes(coverageResults(body, term, { brandPages: BRAND_PREVIEW })));
    return () => {
      live = false;
    };
  }, [term]);
  if (!res) return null;
  const b = res.brands[0];
  if (b)
    return (
      <div className="space-y-1 text-base text-slate-800" data-coverage-line>
        <p>
          <span className="font-semibold">Yes, we track {b.name}.</span> {b.channels}
        </p>
        {b.alias ? <p className="text-sm text-slate-600">{b.alias}</p> : null}
        {b.history ? <p className="text-sm text-slate-700">{b.history}</p> : null}
        <Link to={b.to} className={btn.link}>
          {b.key ? `Open ${b.name}` : `${b.name} on Coverage`}&nbsp;→
        </Link>
      </div>
    );
  if (!res.miss) return null;
  return (
    <div className="space-y-2 text-base text-slate-800" data-coverage-line>
      <p className="font-semibold">{res.miss.headline}</p>
      {showSimilar && res.miss.similar.length > 0 && (
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>Similar brands we track:</span>
          {res.miss.similar.map((h) => (
            <Link key={h.slug || h.name} to={h.key ? `/watch/${h.slug || h.key}` : coverageHref(h.name)} className={btn.link}>
              {h.name}
            </Link>
          ))}
        </p>
      )}
    </div>
  );
}
