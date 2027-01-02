// /sample/:market (audit 2026-12-29, item C1): a public brand page per key market, so a visitor sees what Watchlist
// gives before signing up or paying. A fixed, dated snapshot (src/data/samples/, scripts/
// build_sample_brands.mjs; one lazy-loaded file per market) drawn with the brand page's own parts: the daily chart against the brand's average day,
// label shares, and the latest pushes word for word (personalised pushes left out, codes masked). No counts.
// Behind VITE_FEATURE_SAMPLE_BRAND_PAGE (default on). Every sign-up gate and the EUR 99 CTAs link here.
import React, { useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import { DailyIndexChart, ShareBars } from "../../components/watch/BrandRhythm";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { btn } from "../../components/ui/tokens";
import { LoadingState } from "../../components/ui/States";
import DATA from "../../data/samples/meta.json";
import { API_URL, EMAIL_LIVE, RUN4_WEB, RUN6_WEB, RUN8_WEB, SAMPLE_PAGES_V2, SAMPLES_RUN3 } from "../../flags.js";
import { SAMPLE_VALIDATED_TRIGGERS, busiestHourNote, emailPeakPhrase, emailTzText, sampleCoverage, sampleLabelViews, toneHeading } from "../../utils/sampleBrand.js";
import {
  SAMPLE_BRIEF_PATH,
  SAMPLE_MARKETS,
  busiestDay,
  cleanTabs,
  emailSource,
  recentSince,
  sampleAlias,
  steadyTile,
  dateText,
  daypartOf,
  pickSample,
  possessive,
  quotable,
  quoteWhen,
  windowText,
} from "../../utils/sampleBrand";
import SampleBrief from "./SampleBrief";
import GuideLink from "../../components/ui/GuideLink";
import InferredChip from "../../components/explore/InferredChip";

// One chunk per market file (no bundle file lists more than a few brands: check_panel_size).
const MARKET_FILES = import.meta.glob(["../../data/samples/*.json", "!../../data/samples/meta.json"]);
const loadMarket = (key) => {
  const load = MARKET_FILES[`../../data/samples/${key}.json`];
  return load ? load().then((mod) => mod.default || mod) : Promise.resolve(null);
};

const hh = (h) => (h == null ? "–" : `${String(h).padStart(2, "0")}:00`);
const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)}%`);

function Tile({ value, label }) {
  return (
    <div className="rounded-xl bg-pink-50 px-3.5 py-3">
      <p className="text-2xl font-extrabold leading-none tracking-tight text-pink-700">{value}</p>
      <p className="mt-1.5 text-sm leading-snug text-slate-700">{label}</p>
    </div>
  );
}

function Section({ title, sub, children }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {sub ? <p className="mt-0.5 text-xs text-slate-600">{sub}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Pills({ label, items }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((i) => (
        <Link
          key={i.to}
          to={i.to}
          aria-current={i.current ? "page" : undefined}
          className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-base font-semibold sm:min-h-[40px] sm:text-sm ${
            i.current ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-300 bg-white text-slate-800 hover:border-slate-600"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

// Tone teaser (persona D, Mei): the three leading tones to the nearest 5 points; the full mix is Watchlist.
function ToneTeaser({ items }) {
  return (
    <>
      <ul className="flex flex-wrap gap-2">
        {items.map((t) => (
          <li key={t.label} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-800">
            {t.label} <span className="tabular-nums font-medium text-slate-600">{t.points}%</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-slate-600 max-sm:text-base">
        The full tone mix, week by week and against the market, comes with{" "}
        <Link to="/pricing" className={btn.link}>
          Watchlist
        </Link>
        .
      </p>
    </>
  );
}

// Email next to the pushes (persona item 4). The brand's own email figures when the snapshot has them (shares, an
// hour and bands only); otherwise the public all-market email day-part mix against this brand's push peak.
// Persona run 3 item 7 (SAMPLES_RUN3): the block says whose email it is: "<brand> by email" (its own), "<market> by
// email" (its market's, while its own builds) or "All markets by email". Never the all-market mix under a brand heading.
function EmailFigures({ e }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile value={hh(e.busiest_hour)} label={RUN6_WEB ? "single busiest email hour" : "busiest email hour"} />
        <Tile value={pct(e.offer_share)} label="of emails state a % off" />
        <Tile value={e.offer_depth || "–"} label="most common offer depth" />
        {/* run 4 item 8: no "– sending pace" tile when the pace is not known */}
        {e.cadence || !RUN4_WEB ? <Tile value={e.cadence || "–"} label="sending pace" /> : null}
      </div>
      {(e.dayparts || []).length ? (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">When the emails land</h3>
          <ShareBars items={e.dayparts} />
          {RUN6_WEB && busiestHourNote(e.busiest_hour, e.dayparts) ? <p className="mt-2 text-sm text-slate-600">{busiestHourNote(e.busiest_hour, e.dayparts)}</p> : null}
        </div>
      ) : null}
      {(e.traits || []).length ? (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Subject lines with</h3>
          <ShareBars items={e.traits} />
        </div>
      ) : null}
    </>
  );
}

// Run 6 item 7 (RUN6_WEB): the all-markets block reads the same public GET /web/email/overview as /explore/email when
// the page loads (same consumer-sender basis, same dates); the dated snapshot only when the API does not answer.
function useLiveOverview(on) {
  const [live, setLive] = useState(null);
  useEffect(() => {
    if (!on || !API_URL) return undefined;
    let alive = true;
    fetch(`${API_URL}/web/email/overview`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && Array.isArray(d.dayparts) && d.dayparts.length && d.from && d.to)
          setLive({ from: d.from, to: d.to, dayparts: d.dayparts.map((x) => ({ label: x.label, share: x.share })) });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [on]);
  return live;
}

const rangeText = (e, fallback = "") => (e && e.from && e.to ? `${dateText(e.from)} to ${dateText(e.to)}` : fallback);

function EmailSectionRun3({ b, file, market }) {
  const src0 = emailSource(b, file, DATA);
  const live = useLiveOverview(RUN6_WEB && src0?.kind === "all");
  if (!src0) return null;
  const src = live && src0.kind === "all" ? { ...src0, data: live } : src0;
  const e = src.data;
  if (src.kind === "brand")
    return (
      <Section title={src.title} sub={`${possessive(b.name)} marketing emails, ${RUN6_WEB ? rangeText(e, windowText(DATA.to)) : windowText(DATA.to)}. Shares to the nearest 5 points. ${EMAIL_LIVE ? emailTzText(e) : "UTC."}`}>
        <EmailFigures e={e} />
      </Section>
    );
  const push = daypartOf(b.busiest_hour);
  const peak = [...(e.dayparts || [])].sort((x, y) => y.share - x.share)[0];
  return (
    <Section
      title={src.title}
      sub={
        src.kind === "market"
          ? `${src.sub}${RUN6_WEB && rangeText(e) ? ` ${rangeText(e)}.` : ""} ${EMAIL_LIVE ? emailTzText(e) : "UTC."}`
          : RUN4_WEB
            ? `Every market's marketing emails together, not ${possessive(b.name)} own: ${dateText(e.from)} to ${dateText(e.to)}.${RUN6_WEB ? " Consumer senders, the same figures as Explore > Email." : ""} ${EMAIL_LIVE ? emailTzText(e) : "UTC."}`
            : `When brands' marketing emails land, every market, ${dateText(e.from)} to ${dateText(e.to)}. UTC.`
      }
    >
      {push && peak && !b.email_only ? (
        <p className="mb-3 text-sm text-slate-800 max-sm:text-base">
          {EMAIL_LIVE && e.summary ? e.summary : EMAIL_LIVE ? (
            <>{possessive(b.name)} pushes peak in the {push.replace(/ \(.*\)$/, "").toLowerCase()}; {emailPeakPhrase(e.dayparts)}.</>
          ) : (
            <>
              {possessive(b.name)} pushes peak in the {push.replace(/ \(.*\)$/, "").toLowerCase()}; most of these emails land in the{" "}
              {peak.label.replace(/ \(.*\)$/, "").toLowerCase()}.
            </>
          )}
        </p>
      ) : null}
      {src.kind === "market" ? <EmailFigures e={e} /> : <ShareBars items={e.dayparts} />}
      {src.kind === "all" ? (
        <p className="mt-3 text-sm text-slate-600 max-sm:text-base">
          <Link to={`/explore/email`} className={btn.link}>
            Email by market and language
          </Link>{" "}
          is free with an account; Watchlist puts each rival's own email next to its pushes.
        </p>
      ) : null}
    </Section>
  );
}

function EmailSection({ b, file, market }) {
  if (SAMPLES_RUN3) return <EmailSectionRun3 b={b} file={file} market={market} />;
  const e = b.email;
  if (e) {
    return (
      <Section title="Email" sub={`${possessive(b.name)} marketing emails over the same 4 weeks. UTC.`}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile value={hh(e.busiest_hour)} label="busiest email hour" />
          <Tile value={pct(e.offer_share)} label="of emails state a % off" />
          <Tile value={e.offer_depth || "–"} label="most common offer depth" />
          <Tile value={e.cadence || "–"} label="sending pace" />
        </div>
        {(e.traits || []).length ? (
          <div className="mt-5">
            <h3 className="mb-2 text-sm font-semibold text-slate-700">Subject lines with</h3>
            <ShareBars items={e.traits} />
          </div>
        ) : null}
      </Section>
    );
  }
  const m = DATA.email_market;
  if (!m || !(m.dayparts || []).length) return null;
  const push = daypartOf(b.busiest_hour);
  const peak = [...m.dayparts].sort((x, y) => y.share - x.share)[0];
  return (
    <Section title="Email, next to the pushes" sub={`When brands' marketing emails land, all markets, ${dateText(m.from)} to ${dateText(m.to)}. UTC.`}>
      {push && peak ? (
        <p className="mb-3 text-sm text-slate-800 max-sm:text-base">
          {possessive(b.name)} pushes peak in the {push.replace(/ \(.*\)$/, "").toLowerCase()}; most brand emails land in the{" "}
          {peak.label.replace(/ \(.*\)$/, "").toLowerCase()}.
        </p>
      ) : null}
      <ShareBars items={m.dayparts} />
      <p className="mt-3 text-sm text-slate-600 max-sm:text-base">
        Watchlist puts each rival&apos;s own email next to its pushes: send times, offer depth and subject-line traits.
      </p>
    </Section>
  );
}

export default function SampleBrand() {
  const { market = "" } = useParams();
  const known = SAMPLE_MARKETS.some((x) => x.key === market) && DATA.markets?.[market];
  const [state, setState] = useState({ key: null, data: null });

  useEffect(() => {
    let live = true;
    if (!known) return undefined;
    loadMarket(market)
      .then((data) => live && setState({ key: market, data }))
      .catch(() => live && setState({ key: market, data: null }));
    return () => {
      live = false;
    };
  }, [market, known]);

  if (SAMPLE_PAGES_V2 && market === "brief") return <SampleBrief />;
  if (RUN4_WEB && !known && sampleAlias(market)) return <Navigate to={`/sample/${sampleAlias(market)}${window.location.search}`} replace />;
  if (!known) return <Navigate to={`/sample/${SAMPLE_MARKETS[0].key}`} replace />;
  if (state.key !== market) return <LoadingState label="Loading the sample…" />;
  if (!state.data) return <Navigate to={`/sample/${SAMPLE_MARKETS[0].key}`} replace />;
  return <SampleView market={market} data={state.data} />;
}

function SampleView({ market, data }) {
  const [params] = useSearchParams();
  const hit = pickSample({ markets: { [market]: data } }, market, params.get("brand"));
  if (!hit) return <Navigate to={`/sample/${SAMPLE_MARKETS[0].key}`} replace />;
  const { market: m, brand: b } = hit;
  const pushes = (b.pushes || []).map((p) => ({ ...p, text: quotable(p.text) })).filter((p) => p.text);
  // run 8 R8-2: no tone and no unvalidated label views on the sample (utils/sampleBrand sampleLabelViews)
  const { tabs, tone } = sampleLabelViews(b);
  const win = windowText(DATA.to);
  // run 3 item 17: a busiest day only when one stands out (recomputed at render, so old snapshots are fixed too)
  const busy = SAMPLES_RUN3 ? busiestDay(b.days) : b.busiest_day;
  // run 4 item 8: the first tile already says "Every day", so the third says "Steady" (never "Every day" twice)
  const steady = RUN4_WEB && b.active_day_share === 1 ? steadyTile(0) : steadyTile(b.active_day_share);
  // run 6 items 6, 8, 15: the first tile and the coverage line come from one rule (utils/sampleBrand sampleCoverage)
  const cov = RUN6_WEB ? sampleCoverage(b, DATA.to) : null;
  if (SAMPLES_RUN3 && b.email_only) return <EmailOnlyView market={market} m={m} b={b} data={data} />;

  return (
    <AppShell
      title={`Sample brand page: ${b.name}`}
      description={`A real NotiFlow brand page for ${b.name} (${m.label.toLowerCase()}): its pushes over the ${win}, when it sends, what it leads with.`}
      path={`/sample/${market}`}
      width="max-w-5xl"
      className="space-y-6"
      index
    >
      <PageHead
        kicker={`Sample brand page · ${m.label}`}
        title={b.name}
        purpose={`${m.market_label} · ${win}. What a Watchlist customer sees for each rival.`}
      />
      <GuideLink id="sample-pages" />

      <div className="space-y-3">
        <Pills label="Market" items={SAMPLE_MARKETS.map((x) => ({ to: `/sample/${x.key}`, label: x.label, current: x.key === market }))} />
        {m.brands.length > 1 ? (
          <Pills label="Brand" items={m.brands.map((x) => ({ to: `/sample/${market}?brand=${x.slug}`, label: x.name, current: x.slug === b.slug }))} />
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cov ? (
          <Tile value={cov.tile.value} label={cov.tile.label} />
        ) : (
          <Tile value={b.active_day_share === 1 ? "Every day" : pct(b.active_day_share)} label={b.active_day_share === 1 ? "a push on each of the 28 days" : "of days had a push"} />
        )}
        <Tile value={hh(b.busiest_hour)} label="busiest send hour (Irish time)" />
        {busy || !SAMPLES_RUN3 ? (
          <Tile value={busy ? dateText(busy.date).replace(/ \d{4}$/, "") : "–"} label="busiest day" />
        ) : (
          <Tile value={steady.value} label={steady.label} />
        )}
      </div>
      <p className="text-sm text-slate-600">
        {cov ? cov.label : b.coverage_label}
        {!cov && SAMPLES_RUN3 && recentSince(b.since_label, DATA.to) ? ` Tracked since ${b.since_label}: its own weeks fill in as history builds.` : ""}
      </p>

      <Section title="Timeline" sub={`Each day against ${possessive(b.name)} own average day, ${win}.`}>
        <DailyIndexChart days={b.days} busiest={busy} />
      </Section>

      {tabs.length ? (
        <Section title="Offer mix" sub="Share of the brand's pushes with each label, top 3 per view.">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {tabs.map((t) => (
              <div key={t.key} className="min-w-0">
                <h3 className="mb-2 text-sm font-semibold text-slate-700">{t.label}</h3>
                <ShareBars items={t.items} atLeast={t.at_least} />
              </div>
            ))}
          </div>
        </Section>
      ) : null}

      {RUN8_WEB ? (
        <Section title="Triggers" sub="Read by NotiFlow's validated trigger models; week by week for each rival in Watchlist.">
          <ul className="flex flex-wrap items-center gap-2" data-validated-triggers>
            {SAMPLE_VALIDATED_TRIGGERS.map((t) => (
              <li key={t} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-800">
                {t}
              </li>
            ))}
            <li>
              <InferredChip kind="push" />
            </li>
          </ul>
          <p className="mt-3 text-sm text-slate-600 max-sm:text-base">
            The share of each rival's pushes with each trigger, against the market, comes with{" "}
            <Link to="/pricing" className={btn.link}>
              Watchlist
            </Link>
            .
          </p>
        </Section>
      ) : null}

      {tone.length ? (
        <Section title="Tone" sub={RUN6_WEB ? toneHeading(tone.length) : "The three leading tones in the brand's pushes, to the nearest 5 points."}>
          <ToneTeaser items={tone} />
        </Section>
      ) : null}

      {SAMPLE_PAGES_V2 ? <EmailSection b={b} file={data} market={market} /> : null}

      {pushes.length ? (
        <Section title="Pushes, word for word" sub={`A few from each week, newest first. Times in UTC. Codes masked; pushes picked for one person are never shown.`}>
          <ul className="grid gap-3">
            {pushes.map((p) => (
              <li key={p.at + p.text} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="mb-1 text-xs text-slate-500">{quoteWhen(p.at)}</p>
                <p className="text-sm text-slate-800 max-sm:text-base">{p.text}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <section className="flex flex-col gap-4 rounded-2xl border border-pink-200 bg-pink-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <p className="text-base font-semibold text-slate-900">Get this page for up to five rivals, every week</p>
          <p className="text-sm text-slate-700 max-sm:text-base">Watchlist: €99 a month, live data, each brand against its own usual week.</p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <Link to="/pricing" className={btn.primary}>
            See Watchlist
          </Link>
          {SAMPLE_PAGES_V2 ? (
            <Link to={SAMPLE_BRIEF_PATH} className={btn.cta}>
              See a sample weekly brief&nbsp;→
            </Link>
          ) : null}
        </div>
      </section>

      <p className="text-xs text-slate-600">
        A fixed sample: pushes tracked by NotiFlow over the {win}, Irish time. Brands segment and personalise sends, so read
        every figure as directional.
      </p>
      <NextStep to="/watch">Watch your own rivals</NextStep>
    </AppShell>
  );
}

// Persona run 3 (Claire, SAMPLES_RUN3): a brand we follow by email only (gift boxes: Smartbox, Wonderbox). Its own
// email figures lead; no push sections. Same market and brand pills as the push samples.
function EmailOnlyView({ market, m, b, data }) {
  const win = windowText(DATA.to);
  return (
    <AppShell
      title={`Sample brand page: ${b.name}`}
      description={`A real NotiFlow brand page for ${b.name} (${m.label.toLowerCase()}): when its emails land and what they offer, ${win}.`}
      path={`/sample/${market}`}
      width="max-w-5xl"
      className="space-y-6"
      index
    >
      <PageHead kicker={`Sample brand page · ${m.label}`} title={b.name} purpose={`${m.market_label} · ${win}. Followed by email.`} />
      <div className="space-y-3">
        <Pills label="Market" items={SAMPLE_MARKETS.map((x) => ({ to: `/sample/${x.key}`, label: x.label, current: x.key === market }))} />
        <Pills label="Brand" items={m.brands.map((x) => ({ to: `/sample/${market}?brand=${x.slug}`, label: x.name, current: x.slug === b.slug }))} />
      </div>
      <EmailSectionRun3 b={b} file={data} market={market} />
      <section className="flex flex-col gap-4 rounded-2xl border border-pink-200 bg-pink-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <p className="text-base font-semibold text-slate-900">Follow up to five rivals by push and email, every week</p>
          <p className="text-sm text-slate-700 max-sm:text-base">Watchlist: €99 a month, live data, each brand against its own usual week.</p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <Link to="/pricing" className={btn.primary}>
            See Watchlist
          </Link>
          <Link to={SAMPLE_BRIEF_PATH} className={btn.cta}>
            See a sample weekly brief&nbsp;→
          </Link>
        </div>
      </section>
      <p className="text-xs text-slate-600">
        A fixed sample: marketing emails tracked by NotiFlow over the {win}, {EMAIL_LIVE ? "in each sender's local time" : "UTC"}. Shares to the nearest 5 points;
        brands segment their lists, so read every figure as directional.
      </p>
      <NextStep to="/watch">Watch your own rivals</NextStep>
    </AppShell>
  );
}
