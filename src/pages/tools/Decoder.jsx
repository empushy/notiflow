// /tools/decoder: paste a push; the rules and the old TF-IDF word model answer on the page at once, then our push tagger
// (a small transformer on the API, POST /web/tools/tag via pushTagger.js; decision 28) refines the highlights and labels:
// offer, discount, promo code, personalised, seasonal, urgency, call to action and more. No answer in 2 s = rules stay.
// ?selftest shows the word model's test-vector check; ?demo fills an example (local review only).
import React, { useEffect, useRef, useState } from "react";
import {
  Banner, Bar, Section, AboutData, Msg, PrivateNote, ToolFooter, ToolHero, ToolShell, btnPrimary, inputClass, labelClass,
} from "../../components/tools/ToolParts";
import { bench, count, isDemo, isSelfTest, loadData, pct, reveal, useToolData } from "../../utils/tools/toolsCore";
import { predict, selfTest } from "../../utils/tools/decoderCore";
import { decodePush } from "../../utils/tools/pushSignals";
import { runDetector } from "../../utils/tools/detectors";
import HighlightedPush from "../../components/tools/SpanHighlight";
import TaggerStatus, { TaggerPerf, useTagger } from "../../components/tools/TaggerStatus";
import { signalList } from "../../utils/tools/lmCore";
import { MODEL_DETECTOR_ID } from "../../utils/tools/pushTagger";
import SimilarPushes from "../../components/tools/SimilarPushes";

// Display names for the model's class labels when the file has no `display`. Unknown labels are tidied.
const NAMES = {
  offer_type: {
    none: "No offer", no_offer: "No offer", percent_off: "% off", pct_off: "% off", percent: "% off", pct: "% off",
    free_shipping: "Free shipping", free_delivery: "Free shipping", flat: "Flat amount off", flat_off: "Flat amount off",
    loyalty: "Loyalty or points", loyalty_points: "Loyalty or points", percentage: "% off", bogo: "Buy one, get one",
  },
  discount: {
    none: "No discount named", no: "No discount named", false: "No discount named", 0: "No discount named",
    named: "Names a discount", yes: "Names a discount", true: "Names a discount", 1: "Names a discount",
    up_to: '"Up to" a discount', upto: '"Up to" a discount',
  },
};
const MODEL_TITLES = { offer_type: "Offer type", discount: "Discount" };

function nice(M, model, label) {
  const disp = M && M.display && M.display[model];
  if (disp && disp[label]) return disp[label];
  const k = String(label).toLowerCase();
  if (NAMES[model] && NAMES[model][k]) return NAMES[model][k];
  const s = String(label).replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function Says({ k, v, proba, alts }) {
  const sure = proba != null ? Math.min(99, Math.round(proba * 100)) : null;
  return (
    <div>
      <div className="text-[13px] font-bold uppercase tracking-wider text-slate-600">{k}</div>
      <div className="text-2xl font-extrabold tracking-tight text-slate-950">{v}</div>
      {proba != null && (
        <>
          <div className="flex items-center gap-2.5 text-sm text-slate-600">
            <div className="flex-1">
              <Bar fill={Math.max(2, Math.round(proba * 100))} label={`Confidence ${sure}%`} />
            </div>
            <span>{sure}% sure</span>
          </div>
          {proba < 0.5 && <p className="text-sm text-slate-600 mt-1.5">The model isn't sure about this one.</p>}
        </>
      )}
      {alts && <p className="text-sm text-slate-600 mt-1.5">{alts}</p>}
    </div>
  );
}

function Decoder() {
  const { data, error } = useToolData(() =>
    Promise.all([loadData("decoder-model.json"), bench.load().catch(() => null)]).then(([M, B]) => ({ M, B }))
  );
  const M = data && data.M;
  const B = data && data.B;
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState(null);
  const [out, setOut] = useState(null);
  const [banner, setBanner] = useState("");
  const bodyRef = useRef(null);
  const resultsRef = useRef(null);
  const demoRan = useRef(false);
  const lm = useTagger();

  // refined = the model's Result for the same push (from lm.refine); otherwise the rules answer and the model is asked.
  const decode = async (t, b, refined = null) => {
    setMsg(null);
    if (!M) return;
    t = t.trim();
    b = b.trim();
    if (!t && !b) {
      setMsg({ text: "Paste a title or a message first.", err: true });
      bodyRef.current && bodyRef.current.focus();
      return;
    }
    const text = bench.joined(t, b);
    const p = predict(M, text);
    // Discount, offer, promo code, personalised and seasonal (with highlighted spans) come from the active
    // detector (detectors.js; the rules by default), the same reading Grade your push uses. An offer found in
    // the text wins over the word model's guess.
    const ctx = B ? { personalisedRe: B.re.personalised } : {};
    const det = refined || (await runDetector(t, b, ctx));
    const f = B ? bench.features(B, t, b, det) : null;
    const d = decodePush(M, p, f || { discountInfo: { named: !!det.labels.discount, offerType: det.labels.offer_type || "none" } });
    setOut({ p, f, d, ev: det.labels.seasonal || [], spans: det.spans, t, b, chars: Array.from(text).length, det });
    if (!refined) {
      count("decoder");
      lm.refine(t, b, ctx, (d) => decode(t, b, d));
    }
  };

  useEffect(() => {
    if (!M) return;
    if (M.synthetic) setBanner("Preview: these are sample numbers, not real data yet.");
    if (isSelfTest()) {
      const st = selfTest(M);
      setBanner(
        `Self-test: ${st.passed} of ${st.total} test-vector checks pass` +
          (st.failures.length ? `. First failure: ${JSON.stringify(st.failures[0])}` : ".")
      );
    }
    if (isDemo() && !demoRan.current) {
      demoRan.current = true;
      const t = "Black Friday starts now 🔥";
      const b = "40% off everything in the app with code BF40. Today only.";
      setTitle(t);
      setBody(b);
      decode(t, b);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [M]);

  useEffect(() => {
    if (out) reveal(resultsRef.current);
  }, [out]);

  const note =
    out && out.det.detector === MODEL_DETECTOR_ID
      ? "A small language model trained on real retail pushes reads the wording and marks what it found. It runs on our server, doesn't keep your text and can still be wrong, so treat it as a second opinion."
      : (M && M.note) || "It reads words, not meaning, so it can be wrong; treat it as a second opinion.";
  const loading = !M && !error;

  let lenText = null;
  if (out && out.f && B && B.chars && bench.le(B.chars, out.f.chars) != null) {
    const longer = 1 - bench.le(B.chars, out.f.chars);
    lenText =
      `${out.f.chars} characters, ` +
      (longer >= 0.5 ? `shorter than ${pct(longer)}% of retail pushes` : `longer than ${pct(bench.le(B.chars, out.f.chars - 1))}%`);
  } else if (out) {
    lenText = `${out.chars} characters`;
  }

  return (
    <ToolShell
      title="Push Decoder: what offer is this push?"
      description="Paste a push notification and a small model trained on retail pushes reads its offer type, discount and seasonal event. Free, no sign-up, nothing you paste is stored."
      path="/tools/decoder"
    >
      <ToolHero lead="Paste a push to see its offer type, discount and any seasonal event.">
        Push <span className="nf-grad">Decoder</span>
      </ToolHero>
      <Banner text={banner} />

      <Section
        as="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          decode(title, body);
        }}
      >
        <label htmlFor="dec-title" className={labelClass}>
          Title
        </label>
        <input id="dec-title" type="text" maxLength={200} autoComplete="off" placeholder="e.g. Black Friday starts now"
          className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="dec-body" className={`${labelClass} mt-4`}>
          Message
        </label>
        <textarea id="dec-body" ref={bodyRef} maxLength={600} autoComplete="off" rows={3}
          placeholder="e.g. 40% off everything in the app, today only" className={`${inputClass} resize-y min-h-[92px]`}
          value={body} onChange={(e) => setBody(e.target.value)} />
        <button type="submit" className={`${btnPrimary} mt-5`} disabled={!M}>
          {loading ? "Loading the model..." : "Decode my push"}
        </button>
        <TaggerStatus state={lm.state} />
        <Msg msg={error ? { text: "Sorry, the model didn't load. Please refresh the page.", err: true } : msg} />
        <PrivateNote>
          <strong>Your push is not stored.</strong> Simple rules read it on this page; our language model then checks
          the wording on our server and keeps nothing. We only count, anonymously, that the decoder was used.
        </PrivateNote>
      </Section>

      {out && (
        <Section ref={resultsRef} tabIndex={-1} aria-labelledby="dec-results-h" className="focus:outline-none">
          <h2 id="dec-results-h" className="text-xl sm:text-2xl font-extrabold text-slate-950 mb-4">
            Our model says
          </h2>
          {out.spans && out.spans.length > 0 && (
            <div className="mb-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[13px] font-bold uppercase tracking-wider text-slate-600 mb-1">What we found</div>
              <HighlightedPush title={out.t} body={out.b} spans={out.spans}
                titleClass="font-bold text-[15px] text-slate-950 [overflow-wrap:anywhere]"
                bodyClass="text-[15px] text-slate-900 [overflow-wrap:anywhere]" />
            </div>
          )}
          <div className="grid gap-5">
            {out.det.detector === MODEL_DETECTOR_ID ? (
              <>
                <Says k="Offer type" v={nice(M, "offer_type", out.det.labels.offer_type || "none")} />
                <Says k="Discount" v={out.det.labels.discount ? "Names a discount" : "No discount named"} />
              </>
            ) : Object.keys(M.models).map((name) => {
              const p = out.p[name];
              // The offer or discount is written in the push but the model missed it: say what the text says.
              const fromText =
                (name === "offer_type" && out.d.offerFromText && out.d.offerType) ||
                (name === "discount" && out.d.discountFromText && "yes");
              if (fromText) {
                return (
                  <Says key={name} k={MODEL_TITLES[name] || nice(M, "", name)} v={nice(M, name, fromText)}
                    alts={`Found in the text. The model on its own guessed ${nice(M, name, p.label)} (${Math.round(p.proba * 100)}%).`} />
                );
              }
              const alts = p.probs
                .slice(1, 3)
                .filter((a) => a.proba >= 0.1)
                .map((a) => `${nice(M, name, a.label)} ${Math.round(a.proba * 100)}%`);
              return (
                <Says key={name} k={MODEL_TITLES[name] || nice(M, "", name)} v={nice(M, name, p.label)} proba={p.proba}
                  alts={alts.length ? `Next most likely: ${alts.join(", ")}.` : null} />
              );
            })}
            {out.f && out.f.headlinePct != null && (
              <Says k="Headline discount" v={`${out.f.upTo ? "Up to " : ""}${out.f.headlinePct}%`} />
            )}
            <Says k="Seasonal event mentioned" v={out.ev.length ? out.ev.join(", ") : "None"} />
            {signalList(out.det).length > 0 && (
              <div>
                <div className="text-[13px] font-bold uppercase tracking-wider text-slate-600">Wording signals</div>
                <ul className="mt-1 text-slate-900">
                  {signalList(out.det).map((x) => (
                    <li key={x.label}>
                      <strong>{x.name}:</strong> {x.texts.map((t) => `"${t}"`).join(", ")}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {out.det.detector !== MODEL_DETECTOR_ID && out.p.matched_terms === 0 && (
              <p className="text-sm text-slate-600">
                None of these words are in the model's vocabulary, so it is guessing from what is most common.
              </p>
            )}
          </div>
          <h3 className="text-lg font-extrabold text-slate-950 mt-6 mb-2">Also in this push</h3>
          <dl className="grid grid-cols-2 gap-2.5">
            {[
              ["Length", lenText],
              ...(out.f
                ? [
                    ["Emoji", out.f.emoji ? "Yes" : "No"],
                    ["Personalised", out.f.personalised ? `Yes: ${out.f.personalReasons.join(", ")}` : "No"],
                    ["Promo code", out.f.promoCode ? (out.f.code ? `Yes: ${out.f.code}` : "Yes") : "No"],
                  ]
                : []),
            ].map(([k, v]) => (
              <div key={k} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
                <dt className="text-[13px] text-slate-600">{k}</dt>
                <dd className="font-bold text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
          <SimilarPushes title={out.t} body={out.b} />
          <AboutData summary="Our model's best guess; treat as directional. About this model" extra={<TaggerPerf />}>{`Directional only: ${note.charAt(0).toLowerCase()}${note.slice(1)}`}</AboutData>
        </Section>
      )}
      {!out && M && <AboutData summary="Our model's best guess; treat as directional. About this model" extra={<TaggerPerf />}>{`Directional only: ${note.charAt(0).toLowerCase()}${note.slice(1)}`}</AboutData>}

      <ToolFooter />
    </ToolShell>
  );
}

export default Decoder;
