// /tools/grade: paste a push and compare it with retail benchmarks (length, emoji, % discount, personalised,
// send hour; promo code and seasonal moment noted), plus one neutral suggestion about clarity or length. The grading
// is in utils/tools/gradeCore.js. ?demo fills an example (local review only).
import React, { useEffect, useRef, useState } from "react";
import {
  Banner, Bar, Section, AboutData, Msg, PrivateNote, ToolFooter, ToolHero, ToolShell, btnPrimary, inputClass, labelClass,
} from "../../components/tools/ToolParts";
import { bench, count, directional, isDemo, reveal, useToolData } from "../../utils/tools/toolsCore";
import { grade } from "../../utils/tools/gradeCore";
import HighlightedPush from "../../components/tools/SpanHighlight";
import TaggerStatus, { useTagger } from "../../components/tools/TaggerStatus";
import { signalList } from "../../utils/tools/lmCore";
import SimilarPushes from "../../components/tools/SimilarPushes";

function Grade() {
  const { data: B, error } = useToolData(() => bench.load());
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [time, setTime] = useState("");
  const [msg, setMsg] = useState(null);
  const [res, setRes] = useState(null);
  const bodyRef = useRef(null);
  const resultsRef = useRef(null);
  const demoRan = useRef(false);
  // The push tagger (on our API) reads the push; the grade shows once it answers. No answer = "model unavailable".
  const lm = useTagger();

  const n = Array.from(bench.joined(title.trim(), body.trim())).length;

  const run = (t, b, tm, refined = null) => {
    setMsg(null);
    if (!B) return;
    t = t.trim();
    b = b.trim();
    if (!t && !b) {
      setMsg({ text: "Paste a title or a message first.", err: true });
      bodyRef.current && bodyRef.current.focus();
      return;
    }
    // Same model reading as the Push Decoder (pushTagger.js), with highlighted spans; no rule-based labels.
    const ctx = { personalisedRe: B.re.personalised };
    if (!refined) {
      setRes(null);
      count("grade"); // anonymous, event name only, never the text
      lm.refine(t, b, ctx, (d) => run(t, b, tm, d));
      return;
    }
    const g = grade(B, t, b, tm, refined);
    const det = refined;
    const sig = signalList(det);
    if (sig.length) {
      const row = { key: "signals", head: `Wording: ${sig.map((x) => `${x.name.toLowerCase()} (${x.texts.map((q) => `"${q}"`).join(", ")})`).join("; ")}.` };
      const at = g.rows.findIndex((r) => r.key === "hour" || r.key === "upto");
      g.rows.splice(at < 0 ? g.rows.length : at, 0, row);
    }
    setRes({ ...g, title: t, body: b, time: tm });
  };

  useEffect(() => {
    if (!B || !isDemo() || demoRan.current) return;
    demoRan.current = true;
    const t = "Black Friday is here 🔥", b = "Up to 70% off everything in the app. Shop your favourites today.", tm = "19:00";
    setTitle(t);
    setBody(b);
    setTime(tm);
    run(t, b, tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [B]);

  useEffect(() => {
    if (res) reveal(resultsRef.current);
  }, [res]);

  const caveat = B ? directional({ period: B.period, note: B.caveat, verb: "compared with" }) : null;

  return (
    <ToolShell
      title="Grade your push notification"
      description="Paste a push notification and see how it compares with the retail pushes NotiFlow tracks: length, emoji, offer, wording and send time. Free, no sign-up, nothing you paste is stored."
      path="/tools/grade"
    >
      <ToolHero lead="Paste a push to compare its length, emoji, offer and send time with retail pushes.">
        Grade your <span className="nf-grad">push notification</span>
      </ToolHero>
      <Banner text={B && B.synthetic ? "Preview: these are sample numbers, not real benchmarks yet." : ""} />

      <Section
        as="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          run(title, body, time);
        }}
      >
        <label htmlFor="gr-title" className={labelClass}>
          Title
        </label>
        <input id="gr-title" type="text" maxLength={200} autoComplete="off" placeholder="e.g. Black Friday is here"
          className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="gr-body" className={`${labelClass} mt-4`}>
          Message
        </label>
        <textarea id="gr-body" ref={bodyRef} maxLength={600} autoComplete="off" rows={3}
          placeholder="e.g. 20% off all coats, today only in the app" className={`${inputClass} resize-y min-h-[92px]`}
          value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="text-[13px] text-slate-600 mt-1 text-right">
          {n} {n === 1 ? "character" : "characters"}
        </div>
        <label htmlFor="gr-time" className={`${labelClass} mt-2`}>
          Send time <span className="font-medium text-slate-600">(optional, Irish time)</span>
        </label>
        <input id="gr-time" type="time" step={900} className={`${inputClass} !w-auto min-w-[150px]`} value={time}
          onChange={(e) => setTime(e.target.value)} />
        <div>
          <button type="submit" className={`${btnPrimary} mt-5`} disabled={!B || lm.state === "checking"}>
            {!B && !error ? "Loading benchmarks..." : lm.state === "checking" ? "Reading your push..." : "Grade my push"}
          </button>
        </div>
        <TaggerStatus state={lm.state} />
        <Msg msg={error ? { text: "Sorry, the benchmarks didn't load. Please refresh the page.", err: true } : msg} />
        <PrivateNote>
          <strong>Your push is not stored.</strong> Length, emoji and send time are graded in your browser. To read the
          offer and wording, the title and message are sent to our server, where our own model reads them; they are not
          logged or kept. We only count, anonymously, that the grader was used.
        </PrivateNote>
      </Section>

      {res && (
        <Section ref={resultsRef} tabIndex={-1} aria-labelledby="gr-results-h" className="focus:outline-none">
          <h2 id="gr-results-h" className="text-xl sm:text-2xl font-extrabold text-slate-950 mb-4">
            How it compares
          </h2>
          <div className="flex gap-3 items-start p-3.5 rounded-2xl bg-slate-100 mb-4">
            <div className="flex-none w-9 h-9 rounded-lg bg-gradient-to-br from-pink-500 to-amber-400" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs text-slate-600" aria-hidden="true">{res.time || "now"}</div>
              <HighlightedPush title={res.title} body={res.body} spans={res.spans}
                titleClass="font-bold text-[15px] text-slate-950 [overflow-wrap:anywhere]"
                bodyClass="text-[15px] text-slate-900 [overflow-wrap:anywhere]" />
            </div>
          </div>
          <ul>
            {res.rows.map((r) => (
              <li key={r.key} className="py-3.5 border-b border-slate-200 last:border-b-0">
                <div className="font-bold text-slate-950">{r.head}</div>
                {(r.fill != null || r.mark != null) && <Bar fill={r.fill} mark={r.mark} legend={r.legend} />}
                {r.sub && <div className="text-sm text-slate-600">{r.sub}</div>}
              </li>
            ))}
          </ul>
          <div className="mt-4 p-4 rounded-xl bg-pink-100">
            <div className="text-[13px] font-bold uppercase tracking-wider text-pink-800">One suggestion</div>
            <p className="mt-1 text-slate-900">{res.tip}</p>
          </div>
          <SimilarPushes title={res.title} body={res.body} />
          <AboutData>{caveat}</AboutData>
        </Section>
      )}
      {!res && <AboutData>{caveat}</AboutData>}

      <ToolFooter />
    </ToolShell>
  );
}

export default Grade;
