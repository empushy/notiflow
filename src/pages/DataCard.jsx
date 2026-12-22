// /data-card: what is in NotiFlow data, in one page (REQUEST-2026-12-20-build-missing-features item 5). DRAFT behind
// VITE_FEATURE_DATA_CARD (off unless "1"). Website push needs Kieran.
// Figures: src/data/dataCard.json, written by hub team/insights/datacard/build_card_json.py (labels only).
// Copy: plain draft by insights; growth polishes every string marked COPY. Rules for this page: never state how data
// is captured; no counts of pushes, apps or brands; never how many brands we track; labels are strong / partial / thin only.
import React, { useEffect, useState } from "react";
import { ToolShell } from "../components/tools/ToolParts";
import CoverageChip from "../components/ui/CoverageChip";
import fig from "../data/dataCard.json";
import { API_URL } from "../flags.js";
import { CHANNELS, LABELS, MAIN_LABELS, MAIN_MARKETS, europeSummary, fetchLabelStatus, fmtDay, spanLine, visibleLabels } from "../utils/dataCard.js";

const h2 = "font-extrabold text-2xl text-slate-950 mb-3";
const CH_SHORT = { "mobile push": "M", "web push": "W", email: "E" };

function Chip({ label }) {
  const l = LABELS[label];
  if (!l) return <span className="text-slate-400" aria-label="not covered yet">–</span>;
  if (label === "strong") return <StrongChip />;
  return <CoverageChip label={l.chip} />;
}

// CoverageChip prints its own label word, so "strong" gets the same chip shape with the green "good" colours.
function StrongChip() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap bg-green-50 text-green-800 ring-green-200">
      <span aria-hidden="true">✓</span>
      <span>strong</span>
    </span>
  );
}

function Cell({ cell }) {
  if (!cell) return <span className="text-slate-400" aria-label="not covered yet">–</span>;
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Chip label={cell.label} />
      <span className="text-[11px] text-slate-500" title={cell.channels.join(", ")}>
        {cell.channels.map((c) => CH_SHORT[c]).join(" ")}
      </span>
    </span>
  );
}

function Section({ title, children }) {
  return (
    <details className="group border-b border-slate-200 py-4">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 py-2">
        <h2 className="text-xl font-bold text-slate-950">{title}</h2>
        <span aria-hidden="true" className="text-slate-500 transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

export default function DataCard() {
  const { coverage, archive_spans: spans, updates } = fig;
  const [validated, setValidated] = useState(null);        // email label status from the API; null = hide email rows
  useEffect(() => {
    let live = true;
    fetchLabelStatus(API_URL).then((v) => live && setValidated(v));
    return () => {
      live = false;
    };
  }, []);
  const labels = visibleLabels(fig.labels, validated);
  const markets = coverage.markets.filter((m) => coverage.rows.some((r) => r.cells[m]));
  const euMarkets = markets.filter((m) => !MAIN_MARKETS.includes(m));
  return (
    <ToolShell
      title="Data card: what we cover and how far to trust it"
      description="Coverage by sector and market, how far back each channel goes, how often it updates, and how accurate each label is."
      path="/data-card"
      skipLabel="Skip to the data card"
      wide
    >
      <header className="pt-2">
        <span className="inline-block text-[13px] font-bold uppercase tracking-wider text-pink-800 bg-pink-100 rounded-full px-3 py-1">
          Data card
        </span>
        {/* COPY (growth): headline + one-line lead */}
        <h1 className="font-extrabold text-[2rem] leading-[1.15] sm:text-5xl sm:leading-tight tracking-tight text-slate-950 mt-3 mb-3">
          What we cover, and how far to trust it
        </h1>
        <p className="text-[17px] leading-normal text-slate-700 sm:text-lg">
          Where our data is strong, how far back it goes, and how often each label is right.
        </p>
        <p className="text-[13px] text-slate-500 mt-2 sm:text-sm">Figures as of {fmtDay(fig.as_of)}.</p>
      </header>

      <section aria-labelledby="cov-h" id="coverage" className="mt-8">
        <h2 id="cov-h" className={h2}>
          Coverage by sector and market
        </h2>
        {/* COPY (growth): one sentence on what strong / partial / thin mean for a buyer */}
        <p className="text-slate-700 mb-3">
          <StrongChip /> a sector figure holds on its own. <CoverageChip label="partial" /> good for direction; compare
          with the wider market. <CoverageChip label="thin" /> a pointer only. M mobile push, W web push, E email.
        </p>
        {/* Fits at 1280 px (and stacks on phones, nf-stack): three markets plus one Rest of Europe summary column. */}
        <table className="nf-stack w-full text-left text-sm max-sm:text-base">
          <thead>
            <tr className="text-slate-500">
              <th className="py-2 pr-3 font-semibold">Sector</th>
              {MAIN_MARKETS.map((m) => (
                <th key={m} className="py-2 pr-3 font-semibold">
                  {MAIN_LABELS[m] || m}
                </th>
              ))}
              <th className="py-2 pr-3 font-semibold">Rest of Europe</th>
            </tr>
          </thead>
          <tbody>
            {coverage.rows.map((r) => {
              const eu = europeSummary(r, markets);
              return (
                <tr key={r.sector} className="border-t border-slate-200 align-top">
                  <td className="py-2 pr-3 font-semibold text-slate-900">{r.sector}</td>
                  {MAIN_MARKETS.map((m) => (
                    <td key={m} className="py-2 pr-3" data-label={MAIN_LABELS[m] || m}>
                      <Cell cell={r.cells[m]} />
                    </td>
                  ))}
                  <td className="py-2 pr-3" data-label="Rest of Europe">
                    {eu ? (
                      <span className="inline-flex flex-col items-start gap-1">
                        <Cell cell={eu} />
                        {/* COPY (growth) */}
                        {eu.mostly && <span className="text-[11px] text-slate-500">most markets</span>}
                      </span>
                    ) : (
                      <Cell cell={null} />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <details className="mt-3 text-sm">
          {/* COPY (growth) */}
          <summary className="cursor-pointer font-semibold text-slate-900">By European market</summary>
          <ul className="mt-2 space-y-2 text-slate-700">
            {coverage.rows
              .filter((r) => euMarkets.some((m) => r.cells[m]))
              .map((r) => (
                <li key={r.sector}>
                  <span className="font-semibold text-slate-900">{r.sector}:</span>{" "}
                  {euMarkets
                    .filter((m) => r.cells[m])
                    .map((m) => `${m} ${r.cells[m].label}`)
                    .join(", ")}
                </li>
              ))}
          </ul>
        </details>
        {/* COPY (growth) 2026-12-20: mailto until the coverage check (item 3) ships, then link /check/coverage */}
        <p className="text-slate-700 mt-3">
          Missing a brand?{" "}
          <a className="font-semibold text-pink-800 underline" href="mailto:hello@empushy.com?subject=Add%20a%20brand">
            Ask us to add it
          </a>
          .
        </p>
      </section>

      <section aria-labelledby="span-h" id="spans" className="mt-10">
        <h2 id="span-h" className={h2}>
          How far back it goes
        </h2>
        <ul className="space-y-2 text-slate-700">
          {CHANNELS.map((c) => (
            <li key={c}>
              <span className="font-semibold text-slate-900 capitalize">{c}:</span> {spanLine(spans[c])}
            </li>
          ))}
        </ul>
        {/* COPY (growth): breaks are shown as gaps in every chart, never as zero */}
        <p className="text-[13px] text-slate-500 mt-2">
          Some channels have gaps. Charts show a gap as a gap, never as a zero; the{" "}
          <a className="underline" href="/methodology">
            methodology page
          </a>{" "}
          explains how gaps are handled.
        </p>
      </section>

      <section aria-labelledby="upd-h" id="updates" className="mt-10">
        <h2 id="upd-h" className={h2}>
          How often it updates
        </h2>
        <ul className="space-y-2 text-slate-700">
          {updates.map((u) => (
            <li key={u.what}>
              <span className="font-semibold text-slate-900">{u.what}:</span> {u.how}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="lab-h" id="labels" className="mt-10">
        <h2 id="lab-h" className={h2}>
          How accurate the labels are
        </h2>
        {/* COPY (growth): one line on precision ("when we say it, how often we are right") and recall ("how many we find") */}
        <p className="text-slate-700 mb-3">
          Every label was checked by hand on messages it had not seen. &ldquo;Right&rdquo;: when we show the label, how
          often it is correct. &ldquo;Finds&rdquo;: of the messages that should carry it, how many we catch.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-slate-500">
                <th className="py-2 pr-3 font-semibold">Label</th>
                <th className="py-2 pr-3 font-semibold">Channel</th>
                <th className="py-2 font-semibold">In plain words</th>
              </tr>
            </thead>
            <tbody>
              {labels.map((l) => (
                <tr key={l.label + l.channel} className="border-t border-slate-200 align-top">
                  <td className="py-2 pr-3 font-semibold text-slate-900">{l.label}</td>
                  <td className="py-2 pr-3 text-slate-600 whitespace-nowrap">{l.channel}</td>
                  <td className="py-2 text-slate-700">{l.plain}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Section title="What the labels do not tell you">
        {/* COPY (growth) */}
        <p className="text-slate-700">
          Labels describe what a message says: its offer, its moment, its wording. NotiFlow shows what brands send, not
          how people respond, so there are no taps, opens or sales, and no personal data. Brands segment and personalise
          their sends: read every figure as directional.
        </p>
      </Section>
    </ToolShell>
  );
}
