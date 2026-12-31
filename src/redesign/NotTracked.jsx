// A brand we don't track yet (STRONGYES_WEB; run 7 bug 25, Tom and Claire): good similar brands we do track, and a
// clear request flow on the same page instead of a hop to the old /coverage page.
// Similar brands: the coverage search's own list first (GET /web/coverage/search?q=<name>, retried without a country
// word: "sephora uk" -> "sephora"), then /web/cohort/similar with push brands before email-only shops.
// Request: POST /web/coverage/request through AskToAdd, the signed-in email filled in, one or more countries.
import React from "react";
import { Link } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import AskToAdd from "../components/coverage/AskToAdd";
import { useGet } from "./ui.jsx";
import { pickSimilar, similarQueries } from "./strongyes.js";

export function useSimilar(slugOrName, { miss = null } = {}) {
  const qs = similarQueries(slugOrName);
  const first = useGet(!miss && qs[0] ? `/web/coverage/search?q=${encodeURIComponent(qs[0])}` : "", { skip: !!miss || !qs[0] });
  const firstMiss = miss || first.data?.miss || null;
  const needSecond = !!qs[1] && !(firstMiss?.similar || []).length && !first.loading;
  const second = useGet(needSecond ? `/web/coverage/search?q=${encodeURIComponent(qs[1])}` : "", { skip: !needSecond });
  const cohort = useGet(qs[0] ? `/web/cohort/similar?q=${encodeURIComponent(String(slugOrName))}` : "", { skip: !qs[0] });
  const list = pickSimilar([firstMiss, second.data?.miss], cohort.data, 6);
  // a second query that found the brand itself ("sephora uk" -> Sephora is tracked): offer it first
  const found = (second.data?.brands || first.data?.brands || [])[0] || null;
  return { list, found, loading: (first.loading && !miss) || second.loading || cohort.loading };
}

export default function NotTracked({ q, miss = null, compact = false }) {
  const { user, isAuthenticated } = useAuth0();
  const sim = useSimilar(q, { miss });
  const name = String(q || "").replace(/[-_]+/g, " ").trim();
  return (
    <div className="space-y-5">
      {sim.found?.key ? (
        <p className="rounded-xl border border-pink-200 bg-pink-50 p-3 text-slate-900">
          Did you mean <Link to={`/brands/${sim.found.key}`} className="font-semibold text-pink-800 underline underline-offset-2">{sim.found.name}</Link>? We track it.
        </p>
      ) : null}
      <section aria-labelledby="nt-sim">
        <h2 id="nt-sim" className="text-base font-semibold text-slate-900">Similar brands we track</h2>
        {sim.loading ? (
          <div className="mt-2 flex gap-2" aria-hidden="true">{[0, 1, 2, 3].map((i) => <span key={i} className="h-11 w-28 animate-pulse rounded-full bg-slate-100" />)}</div>
        ) : sim.list.length ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {sim.list.map((m) => (
              <li key={m.key}>
                <Link to={`/brands/${m.key}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:border-pink-700">
                  {m.name}{m.market ? <span className="font-normal text-slate-600">{m.market}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-slate-700">Browse <Link to="/industries" className="font-semibold text-pink-800 underline underline-offset-2">industries</Link> to find brands like it.</p>
        )}
      </section>
      <AskToAdd
        initial={name}
        page="brand-page"
        idPrefix={compact ? "ntc" : "nt"}
        title={`Ask us to track ${name || "this brand"}`}
        button="Send the request"
        initialEmail={isAuthenticated ? user?.email || "" : ""}
        multi
      />
    </div>
  );
}
