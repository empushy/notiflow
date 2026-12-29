// Check (decision 33, structure B): "check a push before you send it". Free, no sign-up.
// One input runs every free check at once: where phones cut it off (Preview), how it compares with pushes in its
// market, including the offer and wording it names (Grade + the Decoder's detector), emoji (Emoji check) and similar
// real pushes. Each check keeps its own page for the detail; the lead at the end goes to Watch.
// Markets (2026-12-10, Kieran): the API guesses the market from the paste (checkMarket.js); "Compared with:" lets the
// visitor change it (kept in ?market= and localStorage) and every comparison recomputes from that market's baseline.
// Thin markets compare with all markets and say so. Without the market baselines the page keeps the retail file.
// Campaign type (2026-12-11, checkType.js + TypeChips): "Reads as:" with up to 3 chips under the preview, only for
// labels the API returns (confident and allowed by the model file); refetched when the market changes. Selecting a
// chip swaps the preview's highlights for that label's evidence spans (title or body), in the Decoder's style.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import AppShell from "../../components/layout/AppShell";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { Bar, Msg, PrivateNote, btnPrimary, inputClass, labelClass } from "../../components/tools/ToolParts";
import HighlightedPush from "../../components/tools/SpanHighlight";
import TaggerStatus, { useTagger } from "../../components/tools/TaggerStatus";
import SimilarPushes from "../../components/tools/SimilarPushes";
import MarketPicker from "../../components/tools/MarketPicker";
import { MAIN_NAV } from "../../nav.js";
import { MARKET_PICKERS } from "../../flags.js";
import { isComingSoon, marketName } from "../../utils/marketList.js";
import { bench, count, directional, loadData, pctText, reveal, useToolData } from "../../utils/tools/toolsCore";
import { grade } from "../../utils/tools/gradeCore";
import { signalList } from "../../utils/tools/lmCore";
import { ALL, fetchBaselines, guessMarket, labelOf, marketBench, pickMarket, readStored, validKey, writeStored } from "../../utils/tools/checkMarket";
import { evidenceSpans, fetchType } from "../../utils/tools/checkType";
import TypeChips from "../../components/tools/TypeChips";
import { SURF, fit } from "../tools/Preview";
import { EMOJI_RE, bare, bucketOf, graphemes, isPlainArrow } from "../tools/EmojiCheck";
import { ToolGrid } from "../tools/ToolsHub";

const h2 = "text-lg font-extrabold text-slate-950";
const more = "text-sm font-semibold text-pink-700 hover:text-pink-800 hover:underline";
const chip = "rounded-full border border-slate-400 bg-white px-3 py-1 text-sm font-semibold text-slate-900 hover:border-slate-900";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthOf = (d) => (d && /^\d{4}-\d{2}/.test(d) ? `${MONTHS[parseInt(d.slice(5, 7), 10) - 1]} ${d.slice(0, 4)}` : "");

function Cutoffs({ title, body }) {
  const rows = Object.entries(SURF).map(([key, s]) => ({ key, name: s.name, t: fit(title, s.title), b: fit(body, s.body) }));
  const part = (label, r) => (!r.total ? `no ${label}` : r.cut ? `${label} cut after about ${r.shown} of ${r.total} characters` : `${label} fits`);
  return (
    <section aria-labelledby="ck-cut-h">
      <h2 id="ck-cut-h" className={h2}>
        Where phones cut it off
      </h2>
      <ul className="mt-2 divide-y divide-slate-200">
        {rows.map((r) => (
          <li key={r.key} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
            <span className="font-semibold text-slate-900">{r.name}</span>
            <span className={`text-sm ${r.t.cut || r.b.cut ? "text-slate-900" : "text-slate-600"}`}>
              {part("Title", r.t)}; {part("message", r.b)}
            </span>
          </li>
        ))}
      </ul>
      <Link to="/tools/preview" className={more}>
        See it on the phones →
      </Link>
    </section>
  );
}

const BUCKET = { common: "Common in", uncommon: "Uncommon in", rare: "Rare in" };

function Emoji({ found, lookup, maxShare, what }) {
  return (
    <section aria-labelledby="ck-emoji-h">
      <h2 id="ck-emoji-h" className={h2}>
        Emoji
      </h2>
      {!found.length ? (
        <p className="mt-2 text-sm text-slate-600">No emoji in this push.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-200">
          {found.map((g) => {
            const hit = lookup(g);
            return (
              <li key={g} className="flex items-center gap-3 py-2.5">
                <span className="w-8 text-2xl leading-none" aria-hidden="true">
                  {g}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">
                    {BUCKET[bucketOf(hit)]} {what}
                  </div>
                  {hit && <Bar fill={Math.max(2, Math.round((hit.share / (maxShare || 1)) * 100))} />}
                  {hit && <div className="text-sm text-slate-600">In {pctText(hit.share)} of {what}.</div>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Link to="/tools/emoji" className={more}>
        Emoji detail and rendering notes →
      </Link>
    </section>
  );
}

function emojiIndex(map) {
  const MAP = {};
  let maxShare = 0;
  Object.keys(map || {}).forEach((k) => {
    const v = map[k];
    MAP[k] = v;
    if (!MAP[bare(k)]) MAP[bare(k)] = v;
    if (v.share > maxShare) maxShare = v.share;
  });
  return { MAP, maxShare };
}

export default function Check() {
  const { isAuthenticated } = useAuth0();
  const [params, setParams] = useSearchParams();

  const { data: B, error } = useToolData(() => bench.load());
  const { data: E } = useToolData(() => loadData("emoji.json"));
  const [S, setS] = useState({ data: null, done: false }); // market baselines from the API (null = retail file only)
  useEffect(() => {
    let live = true;
    fetchBaselines().then((data) => live && setS({ data, done: true }));
    return () => {
      live = false;
    };
  }, []);
  // one market list (utils/marketList.js, audit 2026-12-29 C10): its names; "coming soon" markets are not offered
  const markets = useMemo(
    () => (S.data ? (MARKET_PICKERS ? S.data.markets.filter((m) => !isComingSoon(m.key)).map((m) => ({ ...m, label: marketName(m.key, m.label) })) : S.data.markets) : []),
    [S.data],
  );

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [time, setTime] = useState("");
  const [msg, setMsg] = useState(null);
  const [res, setRes] = useState(null); // the checked push: {title, body, time, det, found}; det = the model's Result or null
  const [guess, setGuess] = useState(null);
  const [market, setMarket] = useState({ key: ALL, why: "unsure" });
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef(null);
  const resultsRef = useRef(null);
  const lm = useTagger();

  const choose = (key) => {
    setMarket({ key, why: "choice" });
    writeStored(key);
    const next = new URLSearchParams(params);
    next.set("market", key);
    setParams(next, { replace: true });
  };

  const run = async (t, b, tm, refined = null) => {
    setMsg(null);
    if (!B) return;
    t = t.trim();
    b = b.trim();
    if (!t && !b) {
      setMsg({ text: "Paste a title or a message first.", err: true });
      bodyRef.current && bodyRef.current.focus();
      return;
    }
    const ctx = { personalisedRe: B.re.personalised };
    if (refined) {
      setRes((r) => (r && r.title === t && r.body === b ? { ...r, det: refined } : r));
      return;
    }
    setBusy(true);
    // the offer and wording come only from the push tagger (lm.refine below); the other checks don't need it
    const g = S.data ? await guessMarket(t, b) : null;
    setBusy(false);
    if (S.data) {
      setGuess(g);
      setMarket(pickMarket({ urlKey: params.get("market"), storedKey: readStored(), guess: g, markets }));
    }
    const seen = new Set();
    const found = [];
    graphemes(`${t} ${b}`).forEach((x) => {
      if (!EMOJI_RE.test(x) || isPlainArrow(x) || seen.has(bare(x))) return;
      seen.add(bare(x));
      found.push(x);
    });
    setRes({ title: t, body: b, time: tm, det: null, found });
    count("check"); // anonymous, event name only, never the text
    lm.refine(t, b, ctx, (d) => run(t, b, tm, d));
  };

  // the benchmark for the compared market (or the retail file when the market baselines are unavailable)
  const mb = useMemo(() => {
    if (!B) return null;
    if (!S.data) return { B, used: null, thin: false, label: "", retail: true };
    const p = S.data.period;
    const period = p.from && p.to ? `${monthOf(p.from)} to ${monthOf(p.to)}` : "";
    return marketBench(S.data, validKey(market.key, markets) ? market.key : ALL, B.re, period);
  }, [B, S.data, market.key, markets]);

  const out = useMemo(() => {
    if (!res || !res.det || !mb) return null;
    const g = grade(mb.B, res.title, res.body, res.time, res.det);
    const sig = signalList(res.det);
    if (sig.length) {
      const row = { key: "signals", head: `Wording: ${sig.map((x) => `${x.name.toLowerCase()} (${x.texts.map((q) => `"${q}"`).join(", ")})`).join("; ")}.` };
      const at = g.rows.findIndex((r) => r.key === "hour" || r.key === "upto");
      g.rows.splice(at < 0 ? g.rows.length : at, 0, row);
    }
    return g;
  }, [res, mb]);

  const emo = useMemo(() => {
    if (mb && !mb.retail) {
      const m = {};
      Object.entries(mb.B.emoji || {}).forEach(([k, share]) => (m[k] = { share }));
      return emojiIndex(m);
    }
    return E ? emojiIndex(E.emoji) : null;
  }, [mb, E]);
  const lookup = (g) => (emo && (emo.MAP[g] || emo.MAP[bare(g)])) || null;

  const resKey = res ? `${res.title}\u0000${res.body}` : null;
  const [ctype, setCtype] = useState(null); // {key, labels} for the checked push + market
  const typeMarket = market.key && market.key !== ALL ? market.key : null;
  useEffect(() => {
    if (!res) return undefined;
    let live = true;
    let retry;
    const key = `${resKey}\u0000${typeMarket || ""}`;
    const ask = (again) =>
      fetchType(res.title, res.body, typeMarket).then((d) => {
        if (!live) return;
        if (d && d.status === "warming" && again) retry = setTimeout(() => ask(false), 4000);
        setCtype(d && d.status === "ok" ? { key, labels: d.labels } : { key, labels: [] });
      });
    ask(true);
    return () => {
      live = false;
      clearTimeout(retry);
    };
  }, [resKey, typeMarket]); // eslint-disable-line react-hooks/exhaustive-deps
  const typeLabels = ctype && ctype.key === `${resKey}\u0000${typeMarket || ""}` ? ctype.labels : [];
  const [chip, setChip] = useState(null); // the selected "Reads as" label, or null
  const chipLabel = typeLabels.find((x) => x.label === chip) || null;
  useEffect(() => setChip(null), [resKey, typeMarket]);
  useEffect(() => {
    if (resKey) reveal(resultsRef.current);
  }, [resKey]);

  const n = Array.from(bench.joined(title.trim(), body.trim())).length;
  const what = mb ? (mb.retail ? "retail pushes" : mb.B.what) : "";
  const hoursNote = mb && !mb.retail && res && res.time ? (S.data && (mb.used === ALL ? S.data.all : S.data.by[mb.used]).hoursWindow === "8w" ? " Send hours are from the last 8 weeks." : "") : "";
  const caveat = mb
    ? mb.retail
      ? directional({ period: B.period, note: B.caveat, verb: "compared with" })
      : directional({ period: mb.B.period, what, verb: "compared with", note: `Each app counts equally.${hoursNote} Brands segment and personalise sends, so treat this as directional.` })
    : null;
  const chosenLabel = labelOf(market.key, markets);
  const sureGuess = guess && guess.confidence === "high" && guess.market && validKey(guess.market, markets) ? guess.market : null;
  const suggestions = guess ? guess.suggestions.filter((k) => k !== market.key && validKey(k, markets)).slice(0, 3) : [];

  return (
    <AppShell
      title="Check a push before you send it"
      description="Paste a push notification and run every free check at once: where phones cut it off, how it compares with pushes in your market, its offer and wording, emoji, and similar real pushes. Free, no sign-up."
      path="/check"
      width="max-w-3xl"
      className="space-y-6"
      index={!isAuthenticated}
    >
      <PageHead kicker="Check" title="Check a push before you send it" purpose={MAIN_NAV[2].purpose} />

      <form
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          run(title, body, time);
        }}
      >
        <label htmlFor="ck-title" className={labelClass}>
          Title
        </label>
        <input id="ck-title" type="text" maxLength={200} autoComplete="off" placeholder="e.g. Black Friday is here"
          className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="ck-body" className={`${labelClass} mt-4`}>
          Message
        </label>
        <textarea id="ck-body" ref={bodyRef} maxLength={600} autoComplete="off" rows={3}
          placeholder="e.g. 20% off all coats, today only in the app" className={`${inputClass} min-h-[92px] resize-y`}
          value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="mt-1 text-right text-[13px] text-slate-600">
          {n} {n === 1 ? "character" : "characters"}
        </div>
        <label htmlFor="ck-time" className={`${labelClass} mt-2`}>
          Send time <span className="font-medium text-slate-600">(optional, Irish time)</span>
        </label>
        <input id="ck-time" type="time" step={900} className={`${inputClass} !w-auto min-w-[150px]`} value={time}
          onChange={(e) => setTime(e.target.value)} />
        <div>
          <button type="submit" className={`${btnPrimary} mt-5`} disabled={!B || !S.done || busy}>
            {(!B || !S.done) && !error ? "Loading benchmarks..." : busy ? "Checking..." : "Check my push"}
          </button>
        </div>
        <TaggerStatus state={lm.state} />
        <Msg msg={error ? { text: "Sorry, the benchmarks didn't load. Please refresh the page.", err: true } : msg} />
        <PrivateNote>
          {/* audit 2026-12-29: say exactly what leaves the page. The API's /web/tools/{tag,similar,check/market,check/type}
              routes read the text in memory and never log or store it (each route's docstring, notiflow-api). */}
          <strong>Your push is not stored.</strong> The length, cut-off and emoji checks run in your browser. To read the
          offer, wording and market and to find similar pushes, the title and message you paste are sent to our server,
          where our own model reads them; they are not logged or kept.
        </PrivateNote>
      </form>

      {res && mb && (
        <div ref={resultsRef} tabIndex={-1} aria-label="Results" className="space-y-8 rounded-2xl border border-slate-200 bg-white p-5 focus:outline-none sm:p-6">
          <section aria-labelledby="ck-grade-h">
            {mb.retail ? (
              <p className="mb-3 text-sm text-slate-700">Compared with retail pushes. Other markets are not available right now.</p>
            ) : (
              <div className="mb-4 space-y-2">
                <MarketPicker markets={markets} value={market.key} why={market.why} onChange={choose} />
                {market.why === "unsure" && (
                  <div className="rounded-xl bg-amber-50 p-3 text-sm text-slate-900">
                    <p>We couldn't tell which market this push is from, so it is compared with every market. Pick yours for a closer comparison.</p>
                    {suggestions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {suggestions.map((k) => (
                          <button key={k} type="button" className={chip} onClick={() => choose(k)}>
                            {labelOf(k, markets)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {market.why === "choice" && sureGuess && sureGuess !== market.key && (
                  <p className="text-sm text-slate-700">
                    This push reads like {labelOf(sureGuess, markets)}.{" "}
                    <button type="button" className={`${more} underline`} onClick={() => choose(sureGuess)}>
                      Compare with {labelOf(sureGuess, markets)}
                    </button>
                  </p>
                )}
                {mb.thin && (
                  <p className="text-sm text-slate-700">
                    Too little data for {chosenLabel} yet, so these figures compare with every market.
                  </p>
                )}
              </div>
            )}
            <h2 id="ck-grade-h" className={h2}>
              How it compares with {mb.retail ? "retail pushes" : mb.used === ALL ? "apps in every market" : `apps in ${mb.label}`}
            </h2>
            <div className="mt-3 flex items-start gap-3 rounded-2xl bg-slate-100 p-3.5">
              <div className="h-9 w-9 flex-none rounded-lg bg-gradient-to-br from-pink-500 to-amber-400" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs text-slate-600" aria-hidden="true">{res.time || "now"}</div>
                <HighlightedPush title={res.title} body={res.body} spans={chipLabel ? evidenceSpans([chipLabel]) : (out && out.spans) || []}
                  titleClass="font-bold text-[15px] text-slate-950 [overflow-wrap:anywhere]"
                  bodyClass="text-[15px] text-slate-900 [overflow-wrap:anywhere]" />
              </div>
            </div>
            <TypeChips labels={typeLabels} selected={chip} onSelect={setChip} />
            {out ? (
              <>
                <ul>
                  {out.rows.map((r) => (
                    <li key={r.key} className="border-b border-slate-200 py-3 last:border-b-0">
                      <div className="font-semibold text-slate-950">{r.head}</div>
                      {(r.fill != null || r.mark != null) && <Bar fill={r.fill} mark={r.mark} legend={r.legend} />}
                      {r.sub && <div className="text-sm text-slate-600">{r.sub}</div>}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 rounded-xl bg-pink-100 p-4">
                  <div className="text-[13px] font-bold uppercase tracking-wider text-pink-800">One suggestion</div>
                  <p className="mt-1 text-slate-900">{out.tip}</p>
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-700">
                {lm.state === "failed"
                  ? "Model unavailable right now, so the offer and wording comparison isn't shown. The other checks below still apply. Please try again in a moment."
                  : "Our language model is reading the offer and wording..."}
              </p>
            )}
            <Link to="/tools/decoder" className={`${more} mt-3 inline-block`}>
              Read the offer and wording in detail →
            </Link>
          </section>
          <Cutoffs title={res.title} body={res.body} />
          <Emoji found={res.found} lookup={lookup} maxShare={emo ? emo.maxShare : 0} what={what} />
          <SimilarPushes title={res.title} body={res.body} scale={false}
            market={mb.retail || mb.used === ALL ? null : mb.used} marketLabel={mb.label} />
          {caveat && <p className="text-xs text-slate-600">{caveat}</p>}
        </div>
      )}

      <section className="rounded-2xl bg-slate-900 p-5 text-white sm:p-6" aria-labelledby="ck-watch-h">
        <h2 id="ck-watch-h" className="text-lg font-extrabold">
          Now see what your rivals sent this week
        </h2>
        <p className="mt-1 text-sm text-slate-200 max-sm:text-base">With Watchlist, pick up to five brands. Watch shows what changed against each one's usual week.</p>
        <Link to="/watch" className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-white px-4 py-2.5 text-base font-bold text-slate-900 hover:bg-pink-50 sm:text-sm">
          Watch your rivals →
        </Link>
      </section>

      <section aria-labelledby="ck-tools-h" className="space-y-3">
        <h2 id="ck-tools-h" className="text-base font-semibold text-slate-800">Each check on its own page</h2>
        <ToolGrid labelledBy="ck-tools-h" />
      </section>
      <NextStep to="/explore">See what is normal in your market</NextStep>
    </AppShell>
  );
}
