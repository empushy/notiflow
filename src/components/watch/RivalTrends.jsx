// Watchlist cards on a watched brand's page (REQUEST-2026-12-30; flags TRENDING / MENTIONS):
//   "Terms this rival adopted"  trending terms it started using, early / on time / late against its market
//   "What this rival names"     entities it names more than its market (its share of messages vs its market's)
// Data: GET /web/watchlist/trending|mentions?brand= (paid, picked brands only). Draws nothing while the API has the
// feature off, the brand has no doc yet (404) or the caller has no access (403).
import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link } from "react-router-dom";

import { API_URL, MENTIONS, TRENDING } from "../../flags.js";
import { Card } from "../../pages/Watchlist";
import StatusChip from "../explore/StatusChip";
import { CHANNEL_LABELS, VS_MARKET, dayText, entityHref, liftText, listJoin, pctText, termHref, watchTrend } from "../../utils/trending";

function useWatchTrend(kind, brand, on) {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!on || !isAuthenticated || !brand) return undefined;
    let live = true;
    (async () => watchTrend(API_URL, kind, brand, { token: await getAccessTokenSilently() }))().then(
      (d) => live && setData(d),
      () => live && setData(null),
    );
    return () => {
      live = false;
    };
  }, [kind, brand, on, isAuthenticated, getAccessTokenSilently]);
  return data;
}

export default function RivalTrends({ brand, name = "" }) {
  const terms = useWatchTrend("trending", brand, TRENDING);
  const ments = useWatchTrend("mentions", brand, MENTIONS);
  const who = name || "This rival";
  return (
    <>
      {terms?.adopted?.length ? (
        <Card title={`Terms ${who} adopted`} subtitle="Trending terms it started using, against when its market started">
          <ul className="space-y-2">
            {terms.adopted.slice(0, 8).map((t) => (
              <li key={t.term_id} className="flex flex-wrap items-center gap-2 text-sm text-slate-800">
                <Link to={termHref(t.term_id)} className="font-semibold text-slate-900 hover:text-pink-700 hover:underline">{t.term}</Link>
                <StatusChip status={t.status} label={t.status_label} />
                <span className="text-xs text-slate-600">
                  {[t.vs_market ? VS_MARKET[t.vs_market] : null, t.first_used ? `from ${dayText(t.first_used)}` : null,
                    t.channels?.length ? listJoin(t.channels.map((c) => CHANNEL_LABELS[c] || c)) : null].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {ments?.entities?.length ? (
        <Card title={`What ${who} names`} subtitle="Its share of messages naming each one, next to its market, last 12 weeks">
          <ul className="space-y-2">
            {ments.entities.slice(0, 8).map((e) => (
              <li key={e.entity_id} className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-800">
                <Link to={entityHref(e.entity_id)} className="font-semibold text-slate-900 hover:text-pink-700 hover:underline">{e.label}</Link>
                <span className="text-xs text-slate-600">
                  {[e.brand_share_pct != null ? `${pctText(e.brand_share_pct)} vs ${pctText(e.market_share_pct)}` : null, liftText(e.lift_index)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
