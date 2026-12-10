// Check (decision 33, structure B): "check a push before you send it". Free, no sign-up. Also the signed-out landing
// page (/), where signed-in users go on to /watch.
// One input runs every free check at once: where phones cut it off (Preview), how it compares with retail pushes,
// including the offer and wording it names (Grade + the Decoder's detector), emoji (Emoji check) and similar real
// pushes. Each check keeps its own page for the detail; the lead at the end goes to Watch.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import AppShell from "../../components/layout/AppShell";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { Bar, Msg, PrivateNote, btnPrimary, inputClass, labelClass } from "../../components/tools/ToolParts";
import HighlightedPush from "../../components/tools/SpanHighlight";
import TaggerStatus, { useTagger } from "../../components/tools/TaggerStatus";
import SimilarPushes from "../../components/tools/SimilarPushes";
import { MAIN_NAV } from "../../nav.js";
import { bench, count, directional, loadData, pctText, reveal, useToolData } from "../../utils/tools/toolsCore";
import { grade } from "../../utils/tools/gradeCore";
import { runDetector } from "../../utils/tools/detectors";
import { signalList } from "../../utils/tools/lmCore";
import { SURF, fit } from "../tools/Preview";
import { BUCKET_TEXT, EMOJI_RE, bare, bucketOf, graphemes, isPlainArrow } from "../tools/EmojiCheck";
import { ToolList } from "../tools/ToolsHub";

const h2 = "text-lg font-extrabold text-slate-950";
const more = "text-sm font-semibold text-pink-700 hover:text-pink-800 hover:underline";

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

function Emoji({ found, lookup, maxShare }) {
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
                  <div className="font-semibold text-slate-900">{BUCKET_TEXT[bucketOf(hit)]}</div>
                  {hit && <Bar fill={Math.max(2, Math.round((hit.share / (maxShare || 1)) * 100))} />}
                  {hit && <div className="text-sm text-slate-600">In {pctText(hit.share)} of retail pushes.</div>}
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

export default function Check({ home = false }) {
  const { isAuthenticated } = useAuth0();
  const navigate = useNavigate();
  useEffect(() => {
    if (home && isAuthenticated) navigate("/watch", { replace: true });
  }, [home, isAuthenticated, navigate]);

  const { data: B, error } = useToolData(() => bench.load());
  const { data: E } = useToolData(() => loadData("emoji.json"));
  const idx = useMemo(() => {
    if (!E) return null;
    const MAP = {};
    let maxShare = 0;
    Object.keys(E.emoji || {}).forEach((k) => {
      MAP[k] = E.emoji[k];
      if (!MAP[bare(k)]) MAP[bare(k)] = E.emoji[k];
      if (E.emoji[k].share > maxShare) maxShare = E.emoji[k].share;
    });
    return { MAP, maxShare };
  }, [E]);
  const lookup = (g) => (idx && (idx.MAP[g] || idx.MAP[bare(g)])) || null;

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [time, setTime] = useState("");
  const [msg, setMsg] = useState(null);
  const [res, setRes] = useState(null);
  const bodyRef = useRef(null);
  const resultsRef = useRef(null);
  const lm = useTagger();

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
    const det = refined || (await runDetector(t, b, ctx));
    const g = grade(B, t, b, tm, det);
    const sig = signalList(det);
    if (sig.length) {
      const row = { key: "signals", head: `Wording: ${sig.map((x) => `${x.name.toLowerCase()} (${x.texts.map((q) => `"${q}"`).join(", ")})`).join("; ")}.` };
      const at = g.rows.findIndex((r) => r.key === "hour" || r.key === "upto");
      g.rows.splice(at < 0 ? g.rows.length : at, 0, row);
    }
    const seen = new Set();
    const found = [];
    graphemes(`${t} ${b}`).forEach((x) => {
      if (!EMOJI_RE.test(x) || isPlainArrow(x) || seen.has(bare(x))) return;
      seen.add(bare(x));
      found.push(x);
    });
    setRes({ ...g, title: t, body: b, time: tm, found });
    if (!refined) {
      count("check"); // anonymous, event name only, never the text
      lm.refine(t, b, ctx, (d) => run(t, b, tm, d));
    }
  };

  useEffect(() => {
    if (res) reveal(resultsRef.current);
  }, [res]);

  const n = Array.from(bench.joined(title.trim(), body.trim())).length;
  const caveat = B ? directional({ period: B.period, note: B.caveat, verb: "compared with" }) : null;

  return (
    <AppShell
      title="Check a push before you send it"
      description="Paste a push notification and run every free check at once: where phones cut it off, how it compares with retail pushes, its offer and wording, emoji, and similar real pushes. Free, no sign-up."
      path={home ? "/" : "/check"}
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
          <button type="submit" className={`${btnPrimary} mt-5`} disabled={!B}>
            {!B && !error ? "Loading benchmarks..." : "Check my push"}
          </button>
        </div>
        <TaggerStatus state={lm.state} />
        <Msg msg={error ? { text: "Sorry, the benchmarks didn't load. Please refresh the page.", err: true } : msg} />
        <PrivateNote>
          <strong>Your push is not stored.</strong> The checks run on this page; our language model reads the wording on
          our server and keeps nothing.
        </PrivateNote>
      </form>

      {res && (
        <div ref={resultsRef} tabIndex={-1} aria-label="Results" className="space-y-8 rounded-2xl border border-slate-200 bg-white p-5 focus:outline-none sm:p-6">
          <section aria-labelledby="ck-grade-h">
            <h2 id="ck-grade-h" className={h2}>
              How it compares with retail pushes
            </h2>
            <div className="mt-3 flex items-start gap-3 rounded-2xl bg-slate-100 p-3.5">
              <div className="h-9 w-9 flex-none rounded-lg bg-gradient-to-br from-pink-500 to-amber-400" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs text-slate-600" aria-hidden="true">{res.time || "now"}</div>
                <HighlightedPush title={res.title} body={res.body} spans={res.spans}
                  titleClass="font-bold text-[15px] text-slate-950 [overflow-wrap:anywhere]"
                  bodyClass="text-[15px] text-slate-900 [overflow-wrap:anywhere]" />
              </div>
            </div>
            <ul>
              {res.rows.map((r) => (
                <li key={r.key} className="border-b border-slate-200 py-3 last:border-b-0">
                  <div className="font-semibold text-slate-950">{r.head}</div>
                  {(r.fill != null || r.mark != null) && <Bar fill={r.fill} mark={r.mark} legend={r.legend} />}
                  {r.sub && <div className="text-sm text-slate-600">{r.sub}</div>}
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-xl bg-pink-100 p-4">
              <div className="text-[13px] font-bold uppercase tracking-wider text-pink-800">One suggestion</div>
              <p className="mt-1 text-slate-900">{res.tip}</p>
            </div>
            <Link to="/tools/decoder" className={`${more} mt-3 inline-block`}>
              Read the offer and wording in detail →
            </Link>
          </section>
          <Cutoffs title={res.title} body={res.body} />
          <Emoji found={res.found} lookup={lookup} maxShare={idx ? idx.maxShare : 0} />
          <SimilarPushes title={res.title} body={res.body} />
          {caveat && <p className="text-xs text-slate-600">{caveat}</p>}
        </div>
      )}

      <section className="rounded-2xl bg-slate-900 p-5 text-white sm:p-6" aria-labelledby="ck-watch-h">
        <h2 id="ck-watch-h" className="text-lg font-extrabold">
          Now see what your rivals sent this week
        </h2>
        <p className="mt-1 text-sm text-slate-200">Pick up to five brands. Watch shows what changed and alerts you when a sale or campaign starts.</p>
        <Link to="/watch" className="mt-3 inline-block rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-pink-50">
          Watch your rivals →
        </Link>
      </section>

      <details className="group">
        <summary className="cursor-pointer text-sm font-semibold text-slate-800">Each check on its own page</summary>
        <div className="mt-3">
          <ToolList />
        </div>
      </details>
      <NextStep to="/explore">See what is normal in your market</NextStep>
    </AppShell>
  );
}

// "/": signed-out visitors land on Check (decision 33); signed-in users go on to /watch.
export function CheckHome() {
  return <Check home />;
}
