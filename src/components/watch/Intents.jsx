// Watch intents (feat/dashboard-wow, 2026-12-19): the three questions buyers come with, answered in one line from the
// picked market's figures, each card one click into the Explore view that answers it in full (filters in the URL).
//   When should I send?        the busiest hour MarketWeek's tile shows (utils/marketWeek sendLine) + the map's quiet hour
//   How do my rivals push?     the market's leading brands side by side (/web/explore/rankings, top rows only)
//   What offers do rivals run? who names an offer most, and the deepest % off named (same rankings answer)
// Rankings are signed-in (free sees the top 3); on any failure a card keeps its question and link, without the answer.
import React from "react";
import { Link } from "react-router-dom";

import { useExplore } from "../explore/Sections";
import { pct, rankValue, writeFilters } from "../../utils/explore";
import { leadingBrands } from "../../utils/vizInsights";
import { sendLine as sendLineOf } from "../../utils/marketWeek";

function Card({ to, q, answer, cta }) {
  return (
    <li>
      <Link
        to={to}
        className="group flex h-full flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-pink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-700"
      >
        <span className="text-base font-semibold text-slate-950">{q}</span>
        <span className="text-sm leading-snug text-slate-700">{answer}</span>
        <span className="mt-auto pt-1 text-sm font-semibold text-pink-700 group-hover:underline">{cta}&nbsp;→</span>
      </Link>
    </li>
  );
}

export default function Intents({ meta, market, label, when, summary = null }) {
  const win = meta?.default_window || "8w";
  const rk = useExplore("rankings", { market, window: win }, { auth: true });
  const q = writeFilters({ market, window: win, compare: true, brand: "" }, meta);
  const R = rk.data || null;
  const name = (k) => R?.brands?.[k]?.name || k;
  const lead = R ? leadingBrands(R) : [];
  const offer = R?.tables?.offer?.rows?.[0];
  const deep = R?.tables?.deepest_off?.rows?.[0];
  // one field with the Busiest hour tile beside it (MarketWeek's summary peak; audit 2026-12-29 row 7)
  const sendLine = sendLineOf(summary, when, label) || `See the busiest hours and days in ${label.toLowerCase()}.`;
  const rivalsLine = lead.length >= 2 ? `Start with ${name(lead[0])} and ${name(lead[1])}, side by side with their market.` : "Put any brands side by side with their market.";
  const offerLine = offer
    ? `${name(offer.key)} names a price, % off or code in ${pct(offer.value)} of its pushes.${deep ? ` Deepest named: ${rankValue("pct_off", deep)} (${name(deep.key)}).` : ""}`
    : `Who names a price, % off or code most often in ${label.toLowerCase()}.`;
  const compareTo = `/explore/compare${q}${lead.length >= 2 ? `${q ? "&" : "?"}brands=${lead.slice(0, 2).map(encodeURIComponent).join(",")}` : ""}`;
  return (
    <section aria-labelledby="in-h" className="space-y-2">
      <h3 id="in-h" className="text-sm font-semibold text-slate-700">Ask about {label.toLowerCase()}</h3>
      <ul className="grid gap-3 md:grid-cols-3">
        <Card to={`/explore/when${q}`} q="When should I send?" answer={sendLine} cta="Send-time map" />
        <Card to={compareTo} q="How do my rivals push?" answer={rivalsLine} cta="Compare brands" />
        <Card to={`/explore/rankings${q}`} q="What offers do rivals run?" answer={offerLine} cta="Offer rankings" />
      </ul>
    </section>
  );
}
