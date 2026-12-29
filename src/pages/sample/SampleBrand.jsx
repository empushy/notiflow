// /sample/:market (audit 2026-12-29, item C1): a public brand page per key market, so a visitor sees what Watchlist
// gives before signing up or paying. A fixed, dated snapshot (src/data/sampleBrands.json, scripts/
// build_sample_brands.mjs) drawn with the brand page's own parts: the daily chart against the brand's average day,
// label shares, and the latest pushes word for word (personalised pushes left out, codes masked). No counts.
// Behind VITE_FEATURE_SAMPLE_BRAND_PAGE (default on). Every sign-up gate and the EUR 99 CTAs link here.
import React from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import { DailyIndexChart, ShareBars } from "../../components/watch/BrandRhythm";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { btn } from "../../components/ui/tokens";
import DATA from "../../data/sampleBrands.json";
import { SAMPLE_MARKETS, dateText, pickSample, quotable, quoteWhen, windowText } from "../../utils/sampleBrand";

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

export default function SampleBrand() {
  const { market = "" } = useParams();
  const [params] = useSearchParams();
  const hit = pickSample(DATA, market, params.get("brand"));
  if (!hit) return <Navigate to={`/sample/${SAMPLE_MARKETS[0].key}`} replace />;
  const { market: m, brand: b } = hit;
  const pushes = (b.pushes || []).map((p) => ({ ...p, text: quotable(p.text) })).filter((p) => p.text);
  const tabs = b.tabs || [];
  const win = windowText(DATA.to);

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

      <div className="space-y-3">
        <Pills label="Market" items={SAMPLE_MARKETS.map((x) => ({ to: `/sample/${x.key}`, label: x.label, current: x.key === market }))} />
        {m.brands.length > 1 ? (
          <Pills label="Brand" items={m.brands.map((x) => ({ to: `/sample/${market}?brand=${x.slug}`, label: x.name, current: x.slug === b.slug }))} />
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile value={pct(b.active_day_share)} label="of days had a push" />
        <Tile value={hh(b.busiest_hour)} label="busiest send hour (Irish time)" />
        <Tile value={b.busiest_day ? dateText(b.busiest_day.date).replace(/ \d{4}$/, "") : "–"} label="busiest day" />
      </div>
      <p className="text-sm text-slate-600">{b.coverage_label}</p>

      <Section title="Timeline" sub={`Each day against ${b.name}'s own average day, ${win}.`}>
        <DailyIndexChart days={b.days} busiest={b.busiest_day} />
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

      {pushes.length ? (
        <Section title="Pushes, word for word" sub={`A few from each week, newest first. Irish time. Codes masked; pushes picked for one person are never shown.`}>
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
        <Link to="/pricing" className={btn.primary}>
          See Watchlist
        </Link>
      </section>

      <p className="text-xs text-slate-600">
        A fixed sample: pushes tracked by NotiFlow over the {win}, Irish time. Brands segment and personalise sends, so read
        every figure as directional.
      </p>
      <NextStep to="/watch">Watch your own rivals</NextStep>
    </AppShell>
  );
}
