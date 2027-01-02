import React, { useEffect, useState } from "react";
import {
  OFFER_LABELS,
  TOOLS_PREVIEW,
  fetchCopyCheckMarkets,
  fmtHour,
  pct,
  runCopyCheck,
} from "../../utils/trackerTools";
import { btn, small } from "../ui/tokens";

// Copy check (VITE_FEATURE_COPY_CHECK): paste a draft push, pick a market, see how it compares.
// The draft stays in this component's state only: it is sent once to the API and never stored or logged there.

const CUTS = ["40", "60", "90"];

// Synthetic numbers for `npm run dev` ?preview=1 only (layout review; not market data).
const PREVIEW_MARKETS = [
  { key: "retail", label: "Shopping & beauty" },
  { key: "news", label: "News & weather" },
];
const PREVIEW_HOURS = [1, 1, 0, 0, 0, 0, 1, 2, 4, 5, 6, 6, 7, 6, 6, 7, 7, 8, 8, 9, 7, 5, 3, 1].map((v) => v / 101);
const previewResult = (title, body) => {
  const chars = [...`${title} ${body}`.trim()].length;
  return {
    market: { key: "retail", label: "Shopping & beauty" },
    length: { chars, percentile: Math.min(99, Math.round(chars / 1.6)), band: "typical", market_median: 90, market_p25: 60,
      market_p75: 120, window: "sample", fits: { 40: chars <= 40, 60: chars <= 60, 90: chars <= 90 } },
    offer: { type: "pct_off", types: ["pct_off"], beta: [], pct_max: 30, up_to: true, promo_code_present: false,
      visible: { 40: true, 60: true, 90: true }, visible_in_first_40: true, market_visible: { 40: 0.6, 60: 0.85, 90: 0.95 },
      market_window: "sample", rules: "offer fields v2.1, original text" },
    emoji: { count: 1, has_emoji: true, market: { median_share: 0.45, p25_share: 0.3, p75_share: 0.6 },
      band: "some", market_text: "used in some pushes (typical app: 45%)", verdict: "within this market's usual range" },
    windows: { length: "sample", emoji: "sample", send_times: "sample" }, windows_mixed: false,
    send_times: { hours: PREVIEW_HOURS, peak_hour: 19, top_hours: [17, 18, 19], tz: "Irish time" },
    caveat: "Pushes tracked by NotiFlow. Brands segment and personalise sends, so treat every figure as directional.",
    checked_at: "2026-12-06",
  };
};

function Card({ title, children, tone = "slate" }) {
  const ring = tone === "good" ? "border-emerald-200" : tone === "warn" ? "border-amber-200" : "border-slate-200";
  return (
    <section className={`rounded-2xl border ${ring} bg-white/90 p-4 shadow-sm`}>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <div className="mt-2 text-sm text-slate-700">{children}</div>
    </section>
  );
}

function Scale({ value }) {
  // 0-100 percentile track with the middle half shaded.
  return (
    <div className="relative mt-3 h-2 rounded-full bg-slate-100" aria-hidden="true">
      <div className="absolute inset-y-0 left-1/4 right-1/4 rounded-full bg-pink-100" />
      <div className="absolute -top-1 h-4 w-1.5 rounded bg-pink-600" style={{ left: `calc(${value}% - 3px)` }} />
    </div>
  );
}

function HourBars({ hours, top }) {
  const max = Math.max(...hours, 0.0001);
  return (
    <div>
      <div className="mt-3 flex h-16 items-end gap-[2px]" role="img"
        aria-label={`Busiest hours in this market: ${top.map(fmtHour).join(", ")} (Irish time)`}>
        {hours.map((v, h) => (
          <div key={h} title={`${fmtHour(h)}: ${pct(v, 1)}`}
            className={`flex-1 rounded-t ${top.includes(h) ? "bg-pink-600" : "bg-pink-200"}`}
            style={{ height: `${Math.max(2, (v / max) * 100)}%` }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-500">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
      </div>
    </div>
  );
}

export function CopyCheckResult({ r }) {
  const L = r.length;
  const O = r.offer;
  const E = r.emoji;
  const S = r.send_times;
  const noOffer = O.type === "none";
  // The model can find an offer whose position in the text it did not read (type "other"): say so, no Yes/No.
  const posUnread = !noOffer && O.visible_in_first_40 == null;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card title="Length">
        <p>
          <span className="text-2xl font-bold text-slate-950 tabular-nums">{L.chars}</span> characters, longer than{" "}
          <span className="font-semibold">{L.percentile}%</span> of pushes in {r.market.label} ({L.band}).
        </p>
        <Scale value={L.percentile} />
        <p className="mt-2 text-xs text-slate-600">
          Market median {L.market_median} characters; the middle half runs {L.market_p25} to {L.market_p75}.
        </p>
        <p className="mt-2 flex gap-3 text-xs">
          {CUTS.map((c) => (
            <span key={c} className={L.fits[c] ? "text-emerald-700" : "text-slate-500"}>
              {L.fits[c] ? "Fits" : "Cut"} at {c}
            </span>
          ))}
        </p>
      </Card>

      <Card title="Offer in the first 40 characters" tone={noOffer || posUnread ? "slate" : O.visible_in_first_40 ? "good" : "warn"}>
        {noOffer ? (
          <p>No offer found in this draft.</p>
        ) : posUnread ? (
          <p>This draft names an offer, but its position in the text was not read.</p>
        ) : (
          <p className="text-base font-semibold text-slate-950">
            {O.visible_in_first_40 ? "Yes, the offer shows within 40 characters." : "No, the offer comes after 40 characters."}
          </p>
        )}
        {!noOffer && !posUnread && O.visible && (
          <p className="mt-2 flex gap-3 text-xs">
            {CUTS.map((c) => (
              <span key={c} className={O.visible[c] ? "text-emerald-700" : "text-amber-800"}>
                {O.visible[c] ? "Visible" : "Hidden"} at {c}
              </span>
            ))}
          </p>
        )}
        {O.market_visible && (
          <p className="mt-2 text-xs text-slate-600">
            In {r.market.label}, the median app shows its offer within 40 characters in {pct(O.market_visible["40"])} of
            its offer pushes ({pct(O.market_visible["60"])} within 60, {pct(O.market_visible["90"])} within 90).
          </p>
        )}
      </Card>

      <Card title="Offer type">
        <p className="text-base font-semibold text-slate-950">{OFFER_LABELS[O.type] || O.type}</p>
        {O.pct_max != null && (
          <p className="mt-1">
            {O.up_to ? "Up to " : ""}
            {O.pct_max}% off
          </p>
        )}
        {O.types.length > 1 && (
          <p className="mt-1 text-xs text-slate-600">Also named: {O.types.slice(1).map((t) => OFFER_LABELS[t] || t).join(", ")}</p>
        )}
        {O.promo_code_present && <p className="mt-1 text-xs text-slate-600">Asks for a promo code.</p>}
        {/* Persona run 9 (R9-2): the offer is read by the offer model (classifiers are models, never "rules"). */}
        <p className="mt-2 text-xs text-slate-500">Inferred: read by NotiFlow&rsquo;s offer model from your original wording.</p>
      </Card>

      <Card title="Emoji">
        <p>
          Your draft has <span className="font-semibold">{E.count}</span> emoji
          {E.market ? `, ${E.verdict}.` : "."}
        </p>
        {E.market && (
          <p className="mt-2 text-xs text-slate-600">
            {E.market_text
              ? `In ${r.market.label}, emoji are ${E.market_text}; the middle half of apps put one in ${pct(E.market.p25_share)} to ${pct(E.market.p75_share)} of their pushes.`
              : `The median app in ${r.market.label} puts an emoji in ${pct(E.market.median_share)} of its pushes (middle half of apps: ${pct(E.market.p25_share)} to ${pct(E.market.p75_share)}).`}
          </p>
        )}
      </Card>

      {S && (
        <div className="md:col-span-2">
          <Card title={`Typical send times in ${r.market.label} (Irish time)`}>
            <p>
              Busiest hours: <span className="font-semibold">{S.top_hours.map(fmtHour).join(", ")}</span>
              {S.peak_hour != null ? `; peak ${fmtHour(S.peak_hour)}.` : "."}
            </p>
            <HourBars hours={S.hours} top={S.top_hours} />
          </Card>
        </div>
      )}
      <p className="md:col-span-2 text-xs text-slate-600">
        {r.caveat} Checked {r.checked_at}. Your draft is checked in memory and never stored.
        {r.windows_mixed && r.windows
          ? ` Market figures cover different periods: length ${r.windows.length}` +
            `${r.windows.emoji ? `; emoji ${r.windows.emoji}` : ""}` +
            `${r.windows.send_times ? `; send times ${r.windows.send_times}` : ""}` +
            `${r.windows.offer_visible ? `; offer position ${r.windows.offer_visible}` : ""}.`
          : ""}
      </p>
    </div>
  );
}

export default function CopyCheck({ getToken }) {
  const [markets, setMarkets] = useState(TOOLS_PREVIEW ? PREVIEW_MARKETS : []);
  const [market, setMarket] = useState("retail");
  const [title, setTitle] = useState(TOOLS_PREVIEW ? "Black Friday starts now" : "");
  const [body, setBody] = useState(TOOLS_PREVIEW ? "Up to 30% off coats and knitwear \u{1F9E5} Today only, shop the edit" : "");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (TOOLS_PREVIEW) {
      setResult(previewResult(title, body)); // dev preview shows a sample result straight away
      return undefined;
    }
    let alive = true;
    fetchCopyCheckMarkets(getToken)
      .then((r) => {
        if (!alive) return;
        if (r.status !== 200) setError(r.status === 403 ? "Copy check comes with the paid plan." : "Copy check is unavailable right now.");
        setMarkets(r.markets);
        if (r.markets.length && !r.markets.some((m) => m.key === "retail")) setMarket(r.markets[0].key);
      })
      .catch(() => alive && setError("Copy check is unavailable right now."));
    return () => {
      alive = false;
    };
  }, [getToken]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult(TOOLS_PREVIEW ? previewResult(title, body) : await runCopyCheck(getToken, { title, body, market }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const input = `w-full rounded-xl border-slate-300 ${small} focus:border-pink-500 focus:ring-pink-500`;
  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm space-y-3" autoComplete="off">
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">Title</span>
          <input className={input} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">Body</span>
          <textarea className={input} rows={3} value={body} maxLength={1000} onChange={(e) => setBody(e.target.value)} />
        </label>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="text-sm font-semibold text-slate-800">Market</span>
            <select className={`${input} pr-8`} value={market} onChange={(e) => setMarket(e.target.value)}>
              {markets.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={busy || !(title.trim() || body.trim()) || !markets.length} className={btn.primary}>
            {busy ? "Checking..." : "Check copy"}
          </button>
          <span className="text-xs text-slate-500">The offer is read by NotiFlow&rsquo;s offer model. Your draft is never stored.</span>
        </div>
        {error && <p className="text-sm text-amber-800">{error}</p>}
      </form>
      {result && <CopyCheckResult r={result} />}
    </div>
  );
}

