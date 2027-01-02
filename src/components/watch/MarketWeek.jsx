// "This week in your market": the first thing on the signed-in Watch home (Kieran 2026-12-14). One headline sentence,
// the PACE of this week so far against the usual week on the same weekdays (GET /web/explore/pace, whole days to its
// data_to, stated under the headline); on Monday and early Tuesday the last complete week instead, with its dates.
// Below: full weeks as bars against the line marked "usual", this week so far hatched, three figures against all
// markets (Explore aggregates, their own dates) and the market's "what changed" finding. Changes, shares and hours
// only: no index numbers, no counts (decision 47). The market is picked with a plain select, remembered locally.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Spark, Tile } from "../explore/parts";
import { useExplore } from "../explore/Sections";
import Intents from "./Intents";
import PaceBars from "./PaceBars";
import { API_URL } from "../../flags.js";
import { WEEKDAYS, hh, loadMeta, pct, writeFilters } from "../../utils/explore";
import { MARKET_KEY, headline, homeMarkets, pickWindow, weekSummary } from "../../utils/marketWeek";
import { MARKET_PICKERS, MARKET_TEASERS, RUN6_WEB } from "../../flags.js";
import { MarketTeaser } from "../explore/MarketTeaser";
import { COMING_SOON, pickerMarkets, watchOptions } from "../../utils/marketList.js";
import { loadCanonMarkets } from "../../utils/trending.js";
import { cutOff, dateSpan, paceSentence, sparkLabel } from "../../utils/pace";
import { BUSIEST_HOUR_LABEL, BUSIEST_SLOT_LABEL, windowFoot } from "../../utils/metricHeadline.js";
import { yearAgoCaveat } from "../../redesign/lib.js";

const stored = () => {
  try {
    return localStorage.getItem(MARKET_KEY) || "";
  } catch {
    return "";
  }
};

function Body({ meta, market }) {
  const win = pickWindow(meta, market);
  const ov = useExplore("overview", { window: win }, { auth: true });
  // the default look-back's weekly line; when the market's window IS the default, the call above already has it
  const dw = meta.default_window || "8w";
  const ov8own = useExplore("overview", { window: dw }, { skip: win === dw });
  const ov8 = win === dw ? ov : ov8own;
  const when = useExplore("when", { market, window: win }, { auth: true });
  const pace = useExplore("pace", { market }, { auth: true });
  if (ov.loading || ov8.loading || pace.loading) return <p className="text-sm max-sm:text-base text-slate-600">Loading the week…</p>;
  if (ov.error && ov8.error && pace.error) return <p className="text-sm max-sm:text-base text-slate-700">The market figures are being rebuilt. Please look again in a moment.</p>;
  const overview = ov.data || ov8.data;
  const s = overview ? weekSummary({ meta, overview, when: when.data || null, market }) : null;
  const P = pace.data && pace.data.pace ? pace.data : null;
  const label = P?.label || s?.label || market;
  // the pace when there is one; else the last FULL week from Explore, with its dates
  const head = P ? paceSentence(P.pace, label) : headline(s);
  const line = (ov8.data?.markets || []).find((m) => m.key === market)?.weekly_index || s?.weekly;
  const span = meta.windows?.[win];
  // same words as Explore (utils/metricHeadline): no clear hour -> the busiest weekday + hour slot, named as such
  const peak = s?.peak
    ? s.peak.clear
      ? { value: hh(s.peak.hour), foot: windowFoot(span) }
      : { value: "No single hour leads", foot: `${BUSIEST_SLOT_LABEL.toLowerCase()} ${WEEKDAYS[s.peak.weekday] || ""} ${hh(s.peak.hour)} · ${windowFoot(span)}` }
    : null;
  const q = writeFilters({ market, window: meta.default_window || "8w", compare: true, brand: "" }, meta);
  if (!head && !s) return <p className="text-sm max-sm:text-base text-slate-700">No figures for this market this week. Pick another market.</p>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-1">
          {head && <p className="text-lg leading-snug text-slate-900">{head}</p>}
          {P && (
            <p className="text-xs text-slate-600">
              {cutOff(P)} Usual = the median of the last {P.weeks.length} full weeks on the same weekdays.
            </p>
          )}
        </div>
        {P && P.weeks.length ? (
          <PaceBars weeks={P.weeks} pace={P.pace} n={8} size="md" label={label} />
        ) : line?.length ? (
          <div className="text-right">
            <Spark rows={line} label={sparkLabel(label, line)} />
            <p className="text-xs text-slate-600">Last 8 full weeks; dashed line = usual</p>
          </div>
        ) : null}
      </div>
      {s && (s.offer || s.emoji || peak) && (
        <div className="space-y-1">
          <div className="grid gap-3 sm:grid-cols-3">
            {s.offer && (
              <Tile label="Pushes naming a price, % off or code" value={pct(s.offer.value)} foot={s.offer.all != null ? `All markets ${pct(s.offer.all)}` : null} />
            )}
            {s.emoji && <Tile label="Pushes with an emoji" value={pct(s.emoji.value)} foot={s.emoji.all != null ? `All markets ${pct(s.emoji.all)}` : null} />}
            {peak && <Tile label={BUSIEST_HOUR_LABEL} value={peak.value} foot={peak.foot} />}
          </div>
          {span?.from && span?.to && <p className="text-xs text-slate-600">These three: {dateSpan(span.from, span.to)}.</p>}
        </div>
      )}
      {s?.finding && (
        <p className="rounded-xl border-l-4 border-pink-700 bg-pink-50/60 px-4 py-3 text-base text-slate-900">
          <span className="mr-2 text-xs font-bold uppercase tracking-wider text-pink-800">What changed</span>
          {yearAgoCaveat(s.finding)}
        </p>
      )}
      <Intents meta={meta} market={market} label={label} when={when.data || null} summary={s} />
      <p className="text-base sm:text-sm">
        <Link to={`/explore${q}`} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline">
          {label} against every market&nbsp;→
        </Link>
      </p>
    </div>
  );
}

// onMarket(key, label): told the market on show and on every change (Watch passes it to Latest pushes).
export default function MarketWeek({ defaultMarket = "", onMarket }) {
  const [meta, setMeta] = useState(null);
  const [failed, setFailed] = useState(false);
  const [market, setMarket] = useState(stored);
  const [canon, setCanon] = useState(null);
  useEffect(() => {
    if (!RUN6_WEB) return undefined;
    let live = true;
    loadCanonMarkets(API_URL).then((c) => live && setCanon(c));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    let live = true;
    loadMeta(API_URL).then((m) => live && setMeta(m), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);
  // one market list (utils/marketList.js, audit 2026-12-29 C10): its names and order; "coming soon" shown, not picked
  const listed = meta ? (MARKET_PICKERS ? pickerMarkets(homeMarkets(meta)) : homeMarkets(meta)) : [];
  // Persona re-run 2026-12-29 (item 10, MARKET_TEASERS): a market the weekly digest does not carry yet (Games, Lifestyle &
  // health) is still offered; picking it shows its Explore market view (API /web/explore/markets: watch.digest false).
  const digest = MARKET_TEASERS ? listed.map((m) => (m.soon ? { ...m, soon: false, exploreOnly: true } : m)) : listed;
  // Run 6 item 5 (RUN6_WEB, Claire): the one canonical list (GET /web/explore/markets), so Travel & experiences and the
  // other markets are named here as on every page; an email-only market links to its email view
  const options = RUN6_WEB && meta ? watchOptions(canon, digest) : digest;
  const markets = options.filter((m) => !m.soon);
  const pick = markets.some((m) => m.key === market) ? market : markets.some((m) => m.key === defaultMarket) ? defaultMarket : markets.find((m) => m.key === "retail")?.key || markets[0]?.key;
  const pickOpt = markets.find((m) => m.key === pick) || null;
  const pickLabel = pickOpt?.label || "";
  useEffect(() => {
    if (pick && onMarket) onMarket(pick, pickLabel);
  }, [pick, pickLabel, onMarket]);
  if (failed) return null;
  const choose = (k) => {
    setMarket(k);
    try {
      localStorage.setItem(MARKET_KEY, k);
    } catch {
      /* private mode */
    }
  };
  return (
    <section aria-labelledby="mw-h" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="mw-h" className="text-lg font-semibold text-slate-900">This week in</h2>
        {meta ? (
          <label className="inline-flex items-center">
            <span className="sr-only">Your market</span>
            <select
              value={pick || ""}
              onChange={(e) => choose(e.target.value)}
              className="min-h-[44px] rounded-lg border-slate-300 py-1.5 pl-3 pr-9 text-base font-semibold text-pink-800 focus:border-pink-700 focus:ring-pink-700"
            >
              {options.map((m) => (
                <option key={m.key} value={m.key} disabled={m.soon || undefined}>
                  {m.soon ? `${m.label} (${COMING_SOON.toLowerCase()})` : m.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {meta && pick && pickOpt?.emailOnly ? (
        <div className="space-y-3" data-email-only-market={pick}>
          <p className="text-base text-slate-700">{pickOpt.status_line || "Push figures start once enough brands have history."}</p>
          <p className="text-base sm:text-sm">
            <Link to={`/explore/email?sector=${encodeURIComponent(pickOpt.email_key || pick)}`} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline">
              {pickLabel}: email figures in Explore&nbsp;→
            </Link>
          </p>
        </div>
      ) : meta && pick && markets.find((m) => m.key === pick)?.exploreOnly ? (
        <div className="space-y-3">
          <MarketTeaser market={pick} label={pickLabel} />
          <p className="text-base sm:text-sm">
            <Link to={`/explore?sector=${encodeURIComponent(pick)}`} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline">
              {pickLabel} in Explore&nbsp;→
            </Link>
          </p>
        </div>
      ) : meta && pick ? (
        <Body meta={meta} market={pick} />
      ) : (
        <p className="text-sm max-sm:text-base text-slate-600">Loading the week…</p>
      )}
    </section>
  );
}
