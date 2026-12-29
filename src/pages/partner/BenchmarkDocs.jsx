// /partner/benchmark-api: docs for vendors evaluating the benchmark API sandbox and the embeddable widget
// (vendor partner kit, M2). Behind VITE_FEATURE_PARTNER_KIT (src/utils/partnerKit.js). No data in this file: the
// example response uses made-up values and says so; the live demo iframe loads from the API at view time.
// Kieran decision A (2026-12-29, flag BRAND_API): brand endpoints on paid keys, contract in
// marketing/social/queue/REPLY-2026-12-30-run3-api.md (by name only, no list route, up to 25 brands per key, 30-day
// swap lock, sandbox = the sample brands, indices and shares only).
import React, { useState } from "react";
import { Card, Caveat, ToolShell } from "../../components/tools/ToolParts";
import { API_URL, MARKETS, METRICS, WIDGET_ID, WINDOWS, widgetSrc } from "../../utils/partnerKit";
import { CONTACT_EMAIL } from "../../constants.js";
import { BRAND_API, DATA_LICENCE } from "../../flags.js";
import { API_SCOPE_LINE } from "../../utils/pricingPlans.js";

const code = "block whitespace-pre overflow-x-auto max-w-[calc(100vw-4.5rem)] sm:max-w-full rounded-xl bg-slate-900 text-slate-100 text-[13px] leading-relaxed p-4";
const h2 = "font-extrabold text-2xl text-slate-950 mb-3";
const td = "py-2 pr-4 align-top";
const tdCode = "py-2 pr-4 align-top break-all w-2/5";

const STEPS = [
  ["Get a sandbox key", `Email ${CONTACT_EMAIL} from your work address. Sandbox keys are free and return market medians and quartiles${BRAND_API ? ", and the sample brands" : " only"}.`],
  ["Call two endpoints", "List the markets, metrics and windows with /meta, then read one cell, such as Shopping & beauty cadence."],
  ["Compare one of your customers", "Send your customer's own number to /compare and see which part of its market it falls in."],
  ["Drop the widget into a staging page", "Two lines of HTML. Your customer's number stays in the browser."],
  ["Ask for a co-branded sample report", "A short benchmark report with your logo next to ours, for your customers or your blog."],
];

const EXAMPLE = `{
  "tier": "sandbox",
  "market": "retail", "market_label": "Shopping & beauty",
  "metric": "cadence", "unit": "pushes per app per day",
  "window": "28d", "window_start": "2026-11-02", "window_end": "2026-11-29", "source": "live",
  "median": 1.9, "p25": 0.7, "p75": 3.4,
  "suppressed": false, "suppressed_reason": null,
  "coverage": { "label": "partial", "skewed": true },
  "definition": "Pushes per app per active day, ...",
  "standard_line": "NotiFlow tracks the push notifications apps send to their opted-in customers.",
  "caveat": "Benchmarks are medians across the apps NotiFlow tracks in each market. ..."
}`;

const SNIPPET = `<div class="notiflow-bench"
     data-wid="YOUR_WIDGET_ID" data-market="retail" data-metric="cadence"
     data-value="1.4" data-label="Your app"></div>
<script src="${API_URL}/partner/v1/widget.js" async></script>`;

function Demo() {
  const [metric, setMetric] = useState("cadence");
  const [value, setValue] = useState("1.4");
  const [market, setMarket] = useState("retail");
  const widgetMetrics = METRICS.filter((m) => m.key !== "offer_depth");
  return (
    <div>
      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <label className="text-sm font-semibold text-slate-800">
          Market
          <select className="mt-1 w-full rounded-lg border-slate-400" value={market} onChange={(e) => setMarket(e.target.value)}>
            {MARKETS.map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-800">
          Metric
          <select className="mt-1 w-full rounded-lg border-slate-400" value={metric} onChange={(e) => setMetric(e.target.value)}>
            {widgetMetrics.map((m) => (
              <option key={m.key} value={m.key}>{m.key}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-800">
          Your value
          <input className="mt-1 w-full rounded-lg border-slate-400" value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" />
        </label>
      </div>
      <iframe
        title="Benchmark widget demo"
        src={widgetSrc({ market, metric, value })}
        className="w-full max-w-[540px] h-[250px] border-0"
        loading="lazy"
      />
      <p className="text-sm text-slate-600 mt-2">
        Demo widget id <code>{WIDGET_ID}</code>. The value you type is passed to the widget page, which compares it in your browser.
      </p>
    </div>
  );
}

export default function BenchmarkDocs() {
  return (
    <ToolShell
      title="Benchmark API and widget for partners"
      description="Market medians and quartiles for push cadence, timing and copy, as an API and an embeddable widget."
      path="/partner/benchmark-api"
      skipLabel="Skip to the docs"
      wide
    >
      <header className="pt-2">
        <span className="inline-block text-[13px] font-bold uppercase tracking-wider text-pink-800 bg-pink-100 rounded-full px-3 py-1">
          For partners
        </span>
        <h1 className="font-extrabold text-[2rem] leading-tight sm:text-5xl sm:leading-tight tracking-tight text-slate-950 mt-3 mb-3">
          Benchmark API and widget
        </h1>
        <p className="text-lg text-slate-700">
          Show your customers how their push cadence, timing and copy compare with their market. Market medians and quartiles
          from NotiFlow, by app category and time window.{" "}
          {BRAND_API ? "Paid keys add brand figures, looked up by name. Indices and shares only." : "Aggregates only."}
        </p>
      </header>

      <Card>
        <h2 className={h2}>Evaluate it in an afternoon</h2>
        <ol className="space-y-3">
          {STEPS.map(([head, body], i) => (
            <li key={head} className="flex gap-3">
              <span className="flex-none w-7 h-7 rounded-full bg-pink-700 text-white font-bold text-sm flex items-center justify-center">{i + 1}</span>
              <span>
                <b className="text-slate-900">{head}.</b> <span className="text-slate-700">{body}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <h2 className={h2}>Endpoints</h2>
        <p className="text-slate-700 mb-3">
          Base URL <code>{API_URL}</code>. Send your key in the <code>X-API-Key</code> header. {BRAND_API ? "Read-only GET, plus DELETE to free a brand slot." : "Read-only, GET only."}
        </p>
        <div>
          <table className="text-[15px] text-slate-800 w-full table-fixed">
            <tbody>
              <tr className="border-b border-slate-200">
                <td className={tdCode}><code>/bench/v1/meta</code></td>
                <td className={td}>Markets, metrics with definitions, windows with dates, your key's limits.</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className={tdCode}><code>/bench/v1/&#123;market&#125;/&#123;metric&#125;?window=28d</code></td>
                <td className={td}>The market's median app and middle half (p25-p75), with a coverage label.</td>
              </tr>
              <tr>
                <td className={tdCode}><code>/bench/v1/compare/&#123;market&#125;/&#123;metric&#125;?value=1.4</code></td>
                <td className={td}>
                  Where your value sits: <code>below_p25</code>, <code>p25_median</code>, <code>median_p75</code> or{" "}
                  <code>above_p75</code>. The value is compared, not stored.
                </td>
              </tr>
              {BRAND_API ? (
                <>
                  <tr className="border-t border-slate-200">
                    <td className={tdCode}><code>/bench/v1/brands/&#123;name&#125;?window=8w</code></td>
                    <td className={td}>
                      One brand by name, short name or domain (paid keys): send-hour peak and consistency, weekday, offer,
                      emoji and question shares, offer depth, length, quiet hours, tone and a cadence index against its
                      market, its email when ready, and a 12-week index against its own average week. Windows 2w, 4w, 8w.
                      A brand with too little history returns its market view, labelled.
                    </td>
                  </tr>
                  <tr className="border-t border-slate-200">
                    <td className={tdCode}><code>/bench/v1/brands/mine</code></td>
                    <td className={td}>The brands your key has named, the date each was named and when it can be swapped.</td>
                  </tr>
                  <tr className="border-t border-slate-200">
                    <td className={tdCode}><code>DELETE /bench/v1/brands/&#123;name&#125;</code></td>
                    <td className={td}>Frees a brand slot, 30 days after the brand was named.</td>
                  </tr>
                </>
              ) : null}
            </tbody>
          </table>
        </div>
        <pre className={`${code} mt-4`}>{`curl -H "X-API-Key: $NOTIFLOW_KEY" \\
  "${API_URL}/bench/v1/retail/cadence?window=28d"`}</pre>
        <h3 className="font-bold text-lg text-slate-900 mt-5 mb-2">Example response</h3>
        <pre className={code}>{EXAMPLE}</pre>
        <Caveat>Illustrative values, not NotiFlow figures. Your sandbox key returns the real ones.</Caveat>
      </Card>

      <Card>
        <h2 className={h2}>Metrics, and how to compute your side</h2>
        <div className="space-y-4">
          {METRICS.map((m) => (
            <div key={m.key}>
              <p className="font-bold text-slate-900">
                <code>{m.key}</code> <span className="font-normal text-slate-600">({m.unit})</span>
              </p>
              <p className="text-slate-700">{m.definition}</p>
              <p className="text-slate-700">
                <b>Your value:</b> {m.yours}
              </p>
            </div>
          ))}
        </div>
        <h3 className="font-bold text-lg text-slate-900 mt-6 mb-2">Windows</h3>
        <ul className="list-disc pl-5 text-slate-700">
          {WINDOWS.map(([k, label]) => (
            <li key={k}>
              <code>{k}</code>: {label}
            </li>
          ))}
        </ul>
        <h3 className="font-bold text-lg text-slate-900 mt-6 mb-2">Markets</h3>
        <p className="text-slate-700">
          {MARKETS.map(([k, label]) => `${label} (${k})`).join(", ")}, and more: see <code>/meta</code>.
        </p>
      </Card>

      <Card>
        <h2 className={h2}>The widget: your cadence vs your market</h2>
        <p className="text-slate-700 mb-3">
          Paste this where your customer sees their push stats. The script downloads the market's medians and quartiles and
          draws the comparison in the browser, so your customer's number never leaves your page. No cookies, no tracking, no
          dependencies. It also works as an iframe.
        </p>
        <pre className={code}>{SNIPPET}</pre>
        <h3 className="font-bold text-lg text-slate-900 mt-5 mb-3">Try it</h3>
        <Demo />
      </Card>

      <Card>
        <h2 className={h2}>Limits and rules</h2>
        <ul className="list-disc pl-5 space-y-2 text-slate-700">
          <li>Sandbox keys have a daily cap and a per-minute cap; <code>/meta</code> shows both. Over a cap: HTTP 429 with Retry-After.</li>
          <li>{API_SCOPE_LINE}</li>
          {BRAND_API ? (
            <>
              <li>
                Brands are looked up by name only; there is no list of brands. The first call on a brand names it for your key and
                re-reads are free. Over the limit: HTTP 403 <code>brand_limit</code> with <code>next_swap</code>. Swapping early: HTTP
                409 <code>swap_locked</code> with <code>locked_until</code>. An unknown name: HTTP 404.
              </li>
              <li>Sandbox keys read the sample brands only.</li>
            </>
          ) : null}
          <li>
            Small or lopsided cells are withheld: <code>suppressed: true</code> with no numbers, and{' '}
            <code>suppressed_reason</code> says why (<code>too_few_apps</code>, <code>dominance</code> or{' '}
            <code>time_unreliable</code>).
          </li>
          <li>Every live figure carries a coverage label (good, partial or thin). Archive figures are labelled archive.</li>
          <li>Apps segment and personalise sends, so read the benchmarks as directional.</li>
          <li>Errors: 400 bad window or value, 401 no key, 403 key not enabled, 404 unknown market or metric, 503 data loading.</li>
        </ul>
      </Card>

      <Card>
        <h2 className={h2}>Partner terms</h2>
        <p className="text-slate-700">
          Licensed keys add {BRAND_API ? "brand lookups, " : ""}the full send-hour profile and higher limits. Co-branded benchmark reports are available.
          {DATA_LICENCE ? (
            <>
              API responses are covered by our <a href="/terms/data" className="font-semibold text-pink-700 hover:underline">data licence</a> (section 7 for keys and rate limits). Questions: {CONTACT_EMAIL}.
            </>
          ) : (
            <>Terms on request: {CONTACT_EMAIL}.</>
          )}
        </p>
      </Card>
    </ToolShell>
  );
}
