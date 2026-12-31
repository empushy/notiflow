// Redesign screen 7: website /insights (artboard WebInsights). Two kinds of story only:
// - "From NotiFlow's 2026 review": the four figures Kieran approved for outward use (queue post "2026 in four
//   numbers", re-approved 8 Dec): 1 in 6 overnight, 1.9x emoji, 1.2x Black Friday, 4.6/day news.
// - "This week": the findings the API itself publishes per industry after its checks (/web/explore/overview
//   ?sector=<key> findings: this period against the same weeks last year), with the two shares it states.
// - "From NotiFlow data": story cards the API writes from stored builds (/web/redesign/stories): an industry's offer,
//   emoji or overnight share against the same weeks last year (only when that cell is sure enough and the change is
//   5+ points) and the seasonal moments with a high-confidence lift. Each carries its build doc and date (source), so
//   every figure traces to a stored, reproducible query.
// Nothing else is published here until it is checked. Credit line "Source: NotiFlow".
import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import WebShell from "../WebShell.jsx";
import { Spark, useGet } from "../ui.jsx";
import { shortDate } from "../lib.js";
import { TONE_HELD } from "../../flags.js";
import { btn } from "../../components/ui/tokens";

const CATS = ["All", "Timing", "Words", "Offers", "Moments", "Industries"];
const KIND_CAT = { offers: "Offers", wording: "Words", timing: "Timing", tone: "Words" };

const REVIEW = [
  { id: "r-night", cat: "Timing", big: "1 in 6", share: 1 / 6, head: "One in six app pushes lands between 11pm and 7am", sum: "Quiet hours are not so quiet: a sixth of pushes arrive overnight." },
  { id: "r-emoji", cat: "Words", big: "1.9\u00d7", head: "The teaser emoji nearly doubled in a year", sum: "Pushes using \ud83d\udc40 ran at 1.9 times the year before." },
  { id: "r-bf", cat: "Moments", big: "1.2\u00d7", head: "Black Friday lifts every app industry, a little", sum: "Across every app industry, Black Friday ran at 1.2 times a normal day." },
  { id: "r-news", cat: "Industries", big: "4.6/day", head: "News apps push more than any other kind of app", sum: "The typical news app sends 4.6 pushes a day." },
];

// "...in 34% of its pushes, against 15% the same weeks last year." -> [0.34, 0.15]
export function findingShares(text) {
  const m = /(\d+(?:\.\d+)?)%[^%]*?against (\d+(?:\.\d+)?)%/.exec(text || "");
  return m ? [Number(m[1]) / 100, Number(m[2]) / 100] : null;
}

function Pair({ shares }) {
  if (!shares) return null;
  const [now, before] = shares;
  return (
    <div className="mt-3 space-y-1.5" aria-hidden="true">
      {[["This year", now, "bg-pink-500"], ["Last year", before, "bg-slate-300"]].map(([l, v, c]) => (
        <div key={l} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-2 text-[12px] text-slate-600">
          <span>{l}</span>
          <span className="h-2.5 rounded bg-slate-100"><span className={`block h-2.5 rounded ${c}`} style={{ width: `${Math.min(100, v * 100)}%` }} /></span>
          <span className="text-right tabular-nums">{Math.round(v * 100)}%</span>
        </div>
      ))}
    </div>
  );
}

function StoryCard({ s }) {
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-pink-800">{s.cat}{s.date ? ` \u00b7 ${s.date}` : ""}</p>
      <p className="mt-2 text-4xl font-extrabold tabular-nums tracking-tight text-slate-950">{s.big}</p>
      <Pair shares={s.shares} />
      {s.curve ? <Spark values={s.curve} w={300} h={56} className="mt-3 w-full" label={s.head} /> : null}
      <h3 className="mt-3 text-lg font-semibold text-slate-900">{s.head}</h3>
      <p className="mt-1 text-[15px] text-slate-700">{s.sum}</p>
      <p className="mt-auto pt-3 text-[12px] text-slate-500">{s.label}</p>
      {s.source ? <p className="mt-1 text-[11px] text-slate-500">Observed {"\u00b7"} {s.source}</p> : null}
    </article>
  );
}

function useFindings() {
  const markets = useGet("/web/explore/markets");
  const keys = (markets.data?.markets || []).filter((m) => m.status === "live").map((m) => m.key).slice(0, 6);
  const a = useGet(keys[0] ? `/web/explore/overview?sector=${keys[0]}` : "", { skip: !keys[0] });
  const b = useGet(keys[1] ? `/web/explore/overview?sector=${keys[1]}` : "", { skip: !keys[1] });
  const c = useGet(keys[2] ? `/web/explore/overview?sector=${keys[2]}` : "", { skip: !keys[2] });
  const meta = useGet("/web/explore/meta");
  return useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const st of [a, b, c]) {
      for (const f of (st.data?.findings || []).filter((x) => !(TONE_HELD && x.kind === "tone"))) {
        if (seen.has(f.text)) continue;
        seen.add(f.text);
        const shares = findingShares(f.text);
        out.push({
          id: f.text,
          cat: KIND_CAT[f.kind] || "Industries",
          big: shares ? `${Math.round(shares[0] * 100)}%` : "",
          shares,
          head: f.text.split(",")[0],
          sum: f.text,
          date: meta.data?.data_to ? `to ${shortDate(meta.data.data_to)}` : "",
          label: "This week \u00b7 checked against the same weeks last year",
        });
      }
    }
    return out;
  }, [a, b, c, meta.data]);
}

// Story cards from the API's stored builds (validated cells only); each keeps the build it came from.
function useBuiltStories() {
  const r = useGet("/web/redesign/stories");
  return useMemo(
    () =>
      (r.data?.stories || []).map((x) => ({
        id: x.id,
        cat: x.cat,
        big: x.big,
        shares: x.chart?.kind === "pair" ? [x.chart.now, x.chart.before] : null,
        curve: x.chart?.kind === "curve" ? (x.chart.points || []).map((p) => p.index) : null,
        head: x.head,
        sum: x.sum,
        date: x.source?.data_to ? `to ${shortDate(x.source.data_to)}` : "",
        label: x.cat === "Moments" ? "From NotiFlow data \u00b7 past years, how sure: high" : `From NotiFlow data \u00b7 how sure: ${x.sure}`,
        source: x.source?.data_to ? `built from NotiFlow data to ${shortDate(x.source.data_to)}` : "",
      })),
    [r.data],
  );
}

export default function Insights() {
  const [cat, setCat] = useState("All");
  const live = useFindings();
  const built = useBuiltStories();
  const builtText = new Set(built.map((b) => b.sum));
  const stories = [...REVIEW.slice(1).map((s) => ({ ...s, label: "From NotiFlow\u2019s 2026 review" })), ...built, ...live.filter((f) => !builtText.has(f.sum) && !(built.length && ["Offers", "Words"].includes(f.cat)))];
  const shown = stories.filter((s) => cat === "All" || s.cat === cat);
  const feat = REVIEW[0];
  return (
    <WebShell meta={{ title: "Insights: what brands send", description: "Stories from NotiFlow data: timing, words, offers, moments and industries.", path: "/insights" }}>
      <section className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6">
        <p className="text-[13px] font-bold uppercase tracking-wider text-pink-800">Insights</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">What brands send, in numbers</h1>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Category">
          {CATS.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
              className={`min-h-[40px] rounded-full border px-4 text-sm font-semibold ${cat === c ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}>
              {c}
            </button>
          ))}
        </div>
      </section>

      {cat === "All" || cat === feat.cat ? (
        <section className="mx-auto mt-6 max-w-[1200px] px-4 sm:px-6" aria-labelledby="feat">
          <div className="grid items-center gap-8 rounded-3xl bg-slate-900 p-6 text-white sm:p-10 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-pink-200">Featured {"\u00b7"} {feat.cat}</p>
              <h2 id="feat" className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">{feat.head}</h2>
              <p className="mt-4 max-w-lg text-slate-200">{feat.sum}</p>
              <p className="mt-6 text-[12px] text-slate-400">From NotiFlow{"\u2019"}s 2026 review {"\u00b7"} Source: NotiFlow</p>
            </div>
            <div>
              <p className="text-7xl font-extrabold tabular-nums">{feat.big}</p>
              <div className="mt-4 h-6 rounded bg-white/10" aria-hidden="true"><div className="h-6 rounded bg-[#FDC12A]" style={{ width: `${feat.share * 100}%` }} /></div>
              <p className="mt-2 text-sm text-slate-300">of app pushes arrive 23:00 to 07:00</p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="mx-auto mt-6 grid max-w-[1200px] gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3" aria-label="Stories">
        {shown.map((s) => <StoryCard key={s.id} s={s} />)}
        {!shown.length && !(cat === feat.cat) ? <p className="text-slate-700">No checked story in this category yet.</p> : null}
      </section>

      <section className="mx-auto mt-10 flex max-w-[1200px] flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white px-6 py-6 sm:px-10" aria-labelledby="sub">
        <div>
          <h2 id="sub" className="text-xl font-bold text-slate-950">New stories by email</h2>
          <p className="text-slate-700">One short email when a new story is checked. No spam.</p>
        </div>
        <Link to="/newsletter" className={btn.primary}>Subscribe</Link>
      </section>
      <p className="mx-auto mt-4 max-w-[1200px] px-4 text-[12px] text-slate-500 sm:px-6">Source: NotiFlow. Shares and multiples only, never counts.</p>
    </WebShell>
  );
}
