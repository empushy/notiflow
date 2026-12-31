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
import GuideLink from "../../components/ui/GuideLink";
import { API_PRICES, BRAND_API, DATA_LICENCE, EMAIL_LIVE, RUN4_WEB, RUN5_WEB, RUN6_WEB } from "../../flags.js";
import { API_KEY_PATH, API_PRICE_LINE, API_SCOPE_LINE, HISTORY_CSV_URL, SAMPLE_CSV_PATH, SAMPLE_README_PATH, TEST_KEY_REPLY } from "../../utils/pricingPlans.js";

const code = "block whitespace-pre overflow-x-auto max-w-[calc(100vw-4.5rem)] sm:max-w-full rounded-xl bg-slate-900 text-slate-100 text-[13px] leading-relaxed p-4";
const h2 = "font-extrabold text-2xl text-slate-950 mb-3";
const td = "py-2 pr-4 align-top";
const tdCode = "py-2 pr-4 align-top break-all w-2/5";

// Run 6 item 13: the one cadence definition (api app/services/bench_spec.py CADENCE_LINE says the same).
const CADENCE_ONE_LINE =
  "Cadence: market cells are an index (100 = the median app across all markets). Send your own pushes per active day as value (for example 1.4); the answer gives value_index on the same scale. The widget takes the same number and draws it on the same index.";

const STEPS = [
  [
    "Get a sandbox key",
    RUN6_WEB
      ? `${API_KEY_PATH.replace("email us", `email ${CONTACT_EMAIL}`)} ${TEST_KEY_REPLY}`
      : API_PRICES
      ? `Email ${CONTACT_EMAIL} from your work address. Test keys are free for 14 days and return market medians and quartiles, and the sample brands.${RUN5_WEB ? ` ${TEST_KEY_REPLY}` : ""}`
      : `Email ${CONTACT_EMAIL} from your work address. Sandbox keys are free and return market medians and quartiles${BRAND_API ? ", and the sample brands" : " only"}.`,
  ],
  ["Call two endpoints", "List the markets, metrics and windows with /meta, then read one cell, such as Shopping & beauty cadence."],
  ["Compare one of your customers", "Send your customer's own number to /compare and see which part of its market it falls in."],
  ["Drop the widget into a staging page", "Two lines of HTML. Your customer's number stays in the browser."],
  ["Ask for a co-branded sample report", "A short benchmark report with your logo next to ours, for your customers or your blog."],
];

const EXAMPLE = `{
  "tier": "sandbox",
  "market": "retail", "market_label": "Shopping & beauty",
  "metric": "emoji_share", "unit": "share of pushes",
  "window": "28d", "window_start": "2026-11-02", "window_end": "2026-11-29", "source": "live",
  "median": 0.42, "p25": 0.18, "p75": 0.66,
  "suppressed": false,
  "coverage": { "label": "partial", "skewed": true },
  "definition": "Share of pushes with at least one emoji, ...",
  "standard_line": "NotiFlow tracks the push notifications apps send to their opted-in customers.",
  "caveat": "Benchmarks are medians across the apps NotiFlow tracks in each market. ..."
}`;

// One example request and response per endpoint (growth docs audit 2026-12-29). Illustrative values: indices, shares
// and bands only, sample brands only, never counts. `id` is the anchor the guide links to (/guide#api).
const curl = (path, extra = "") => `curl ${extra}-H "X-API-Key: $NOTIFLOW_KEY" \\\n  "${API_URL}${path}"`;
const post = (path, body) => `curl -X POST -H "X-API-Key: $NOTIFLOW_KEY" -H "Content-Type: application/json" \\\n  "${API_URL}${path}" \\\n  -d '${body}'`;

const BENCH_EXAMPLES = [
  {
    id: "ex-meta",
    title: "GET /bench/v1/meta",
    what: "Start here: the markets, metrics (with definitions) and windows your key can read, and its limits.",
    req: curl("/bench/v1/meta"),
    res: `{
  "tier": "sandbox",
  "default_window": "28d",
  "markets": { "retail": { "label": "Shopping & beauty" }, "...": {} },
  "metrics": { "emoji_share": { "unit": "share of pushes", "definition": "..." }, "...": {} },
  "windows": { "28d": { "start": "2026-11-02", "end": "2026-11-29" }, "...": {} },
  "limits": { "per_day": "...", "per_minute": "..." }
}`,
  },
  {
    id: "ex-cell",
    title: "GET /bench/v1/{market}/{metric}",
    what: "One market and one metric: the median and the middle half, with a coverage label.",
    req: curl("/bench/v1/retail/emoji_share?window=28d"),
    res: `{
  "market": "retail", "market_label": "Shopping & beauty",
  "metric": "emoji_share", "unit": "share of pushes", "window": "28d",
  "median": 0.42, "p25": 0.18, "p75": 0.66,
  "suppressed": false,
  "coverage": { "label": "good" }
}`,
  },
  {
    id: "ex-compare",
    title: "GET /bench/v1/compare/{market}/{metric}?value=",
    what: RUN6_WEB
      ? `Where one of your own values sits in its market. The value is compared, not stored. ${CADENCE_ONE_LINE}`
      : "Where one of your own values sits in its market. The value is compared, not stored.",
    req: RUN6_WEB ? curl("/bench/v1/compare/retail/cadence?value=1.4") : curl("/bench/v1/compare/retail/emoji_share?value=0.55"),
    res: RUN6_WEB
      ? `{
  "value": 1.4,
  "value_index": 117,
  "band": "median_p75",
  "band_label": "in the upper middle of the market (between the median and p75)",
  "market_cell": { "unit": "index (100 = the median app)", "median": 104, "p25": 71, "p75": 139, "...": "..." }
}`
      : `{
  "value": 0.55,
  "band": "median_p75",
  "band_label": "in the upper middle of the market (between the median and p75)",
  "market_cell": { "median": 0.42, "p25": 0.18, "p75": 0.66, "...": "..." }
}`,
  },
];

// Run 5 (EMAIL_LIVE): the brand answer's email block as schema 1.6 sends it (CONTRACT-2026-12-30-run5 s2 + s5; api
// services/bench_brands.email_block = the sample-brand email shape plus status / condition / expected_from). Made-up
// values. Schema line: BENCH_SCHEMA.
export const BENCH_SCHEMA = EMAIL_LIVE ? "1.6" : "1.5";
const EMAIL_BLOCK = EMAIL_LIVE
  ? `"email": {
    "status": "live", "ready": true, "condition": "...", "expected_from": null,
    "window": "4w", "from": "2026-12-02", "to": "2026-12-29",
    "timezone": "local", "hours_basis": "market_local", "timezone_label": "each sender's local time",
    "busiest_hour": 9,
    "dayparts": [ { "label": "Morning (6-12)", "share": 0.6 }, { "label": "Afternoon (12-18)", "share": 0.4 } ],
    "offer_share": 0.1, "offer_depth": "50% or more",
    "cadence": "1-2 a week",
    "traits": [ { "label": "Emoji", "share": 0.65 }, { "label": "A % figure", "share": 0.1 } ]
  }`
  : `"email": { "ready": true, "...": "..." }`;

const BRAND_EXAMPLES = [
  {
    id: "brands",
    title: "GET /bench/v1/brands/{name}",
    what: "One brand, by name, short name or web address. The first call names it for your key.",
    req: curl("/bench/v1/brands/etsy?window=8w"),
    res: `{
  "brand": { "name": "Etsy", "market": "retail", "channels": "...", "since_label": "..." },
  "window": "8w",
  "push": {
    "source": "brand",
    "figures": { "peak_hour": 19, "offer": 0.31, "emoji": 0.48, "question": 0.07, "quiet_share": 0.04, "cadence_index": 115 },
    "market": { "label": "Shopping & beauty", "figures": { "peak_hour": 18, "offer": 0.38, "emoji": 0.42, "...": "..." } },
    "cadence_index_note": "..."
  },
  "weekly_index": [ { "week": "2026-11-02", "index": 92 }, { "week": "2026-11-09", "index": 108 } ],
  ${EMAIL_BLOCK}
}`,
  },
  {
    id: "brands-mine",
    title: "GET /bench/v1/brands/mine",
    what: "The brands your key has named, and when each can be swapped.",
    req: curl("/bench/v1/brands/mine"),
    res: `{
  "brands": [ { "slug": "etsy", "named_on": "2026-12-01", "swap_from": "2026-12-31" } ],
  "max_brands": 25
}`,
  },
  {
    id: "brands-delete",
    title: "DELETE /bench/v1/brands/{name}",
    what: "Frees a brand slot, 30 days after the brand was named.",
    req: curl("/bench/v1/brands/etsy", "-X DELETE "),
    res: `{ "freed": "etsy" }

// Too early: HTTP 409
{ "error": "swap_locked", "locked_until": "2026-12-31" }`,
  },
];

const EMAIL_EXAMPLE = {
  id: "email",
  title: "GET /bench/v1/email/{sector}",
  what: "Market-level email for a sector (or all): day parts, weekday, offers and subject-line traits. Sandbox keys get the overview.",
  req: curl("/bench/v1/email/retail?window=8w"),
  res: `{
  "channel": "email", "sector": "retail", "window": "8w",
  "overview": { "ready": true, "dayparts": [ { "label": "Morning (6-12)", "share": 0.41 }, { "label": "Evening (18-24)", "share": 0.22 } ],
                "weekend_share": 0.18, "cadence": { "typical": "1-2 a week" } },
  "mix": { "ready": true, "percent_share": 0.27, "depth": [ { "label": "30-49%", "share": 0.34 } ] },
  "subjects": { "ready": true, "typical_length": "31 to 50", "preheader_share": 0.71 }
}`,
};

const ML_EXAMPLES = [
  {
    id: "ml-lookalikes",
    title: "POST /v1/brands/lookalikes",
    what: "Brands whose pushes behave most like a given brand (copy, timing, offers, cadence). For a brand we do not track, send 10 or more of its recent pushes instead of a name.",
    req: post("/v1/brands/lookalikes", `{"brand": "Zara", "k": 3}`),
    res: `{
  "model": "brand-embed-v1",
  "lookalikes": [ { "rank": 1, "brand": "Example Fashion", "sector": "retail", "sub_market": "retail.fashion", "similarity": 0.61 } ],
  "definition": "Brands whose recent pushes behave most like the pushes you sent ..."
}`,
  },
  {
    id: "ml-send-profile",
    title: "POST /v1/brands/send-profile",
    what: "Next week's weekday by hour forecast for a brand, from its send times. Shares that add up to 1.",
    req: post("/v1/brands/send-profile", `{"tz": "Europe/London", "pushes": [{"sent_at": "2026-12-14T18:05:00Z"}, {"sent_at": "2026-12-16T12:00:00Z"}, "..."]}`),
    res: `{
  "model": "send-time-v1", "week_of": "2026-12-28", "tz": "Europe/London",
  "weekday_shares": [0.16, 0.15, 0.14, 0.15, 0.14, 0.13, 0.13],
  "likely_slots": [ { "weekday": "Tue", "hour": 18, "share": 0.041 } ],
  "profile": "7 x 24 shares, Monday first"
}`,
  },
  {
    id: "ml-typicality",
    title: "POST /v1/copy/typicality",
    what: "How standard a push is for its sector, as a percentile from 0 (unlike anything) to 100 (the most common style). Mobile and web push.",
    req: post("/v1/copy/typicality", `{"title": "Black Friday starts now", "body": "40% off everything", "channel": "mobile", "sector": "retail"}`),
    res: `{
  "model": "copy-typicality-v1",
  "typicality": 72, "novelty": 28,
  "reads_like": [ { "sector": "retail", "typicality": 72 } ],
  "norms": { "emoji_share": 0.62, "percent_sign_share": 0.17, "question_share": 0.1 }
}`,
  },
  {
    id: "ml-labels",
    title: "POST /v1/copy/labels",
    what: "Labels for one message: marketing or service/editorial, an offer ending within 24 hours, and moments (Christmas on email; back to school and Black Friday on mobile push).",
    req: post("/v1/copy/labels", `{"title": "Last chance", "body": "Our winter sale ends tonight", "channel": "mobile"}`),
    res: `{
  "channel": "mobile",
  "labels": { "message_type": "marketing", "ends_within_24h": true, "christmas": null, "back_to_school": false, "black_friday": false }
}`,
  },
];

function Example({ ex }) {
  return (
    <details id={ex.id} className="scroll-mt-24 border-t border-slate-200 py-3">
      <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-slate-900">
        <code>{ex.title}</code>
      </summary>
      <p className="text-slate-700 mt-1 mb-2">{ex.what}</p>
      <pre className={code}>{ex.req}</pre>
      <pre className={`${code} mt-2`}>{ex.res}</pre>
    </details>
  );
}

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
        <GuideLink id={BRAND_API ? "bench-brands" : "bench-market"} />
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
        {API_PRICES ? (
          <p className="mt-4 text-slate-700" data-api-prices>
            <b className="text-slate-900">Pricing.</b> {API_PRICE_LINE}{" "}
            <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NotiFlow API")}`} className="font-semibold text-pink-700 hover:underline">
              Email us to start
            </a>
          </p>
        ) : null}
        {RUN4_WEB ? (
          <p className="mt-3 text-slate-700" data-api-csv>
            <b className="text-slate-900">Data files.</b>{" "}
            <a href={SAMPLE_CSV_PATH} download className="font-semibold text-pink-700 hover:underline">Sample dataset (CSV)</a> and its{" "}
            <a href={SAMPLE_README_PATH} className="font-semibold text-pink-700 hover:underline">README</a>;{" "}
            <a href={HISTORY_CSV_URL} download className="font-semibold text-pink-700 hover:underline">weekly market index since 2020 (CSV)</a>, archive and live eras labelled.
          </p>
        ) : null}
      </Card>

      <Card id="endpoints" className="scroll-mt-24">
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
                  {RUN6_WEB ? <span data-cadence-def>{" "}For cadence, <code>value</code> is your pushes per active day and the answer adds <code>value_index</code> (100 = the median app).</span> : null}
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
  "${API_URL}/bench/v1/retail/emoji_share?window=28d"`}</pre>
        <h3 className="font-bold text-lg text-slate-900 mt-5 mb-2">Example response</h3>
        <pre className={code}>{EXAMPLE}</pre>
        <Caveat>Illustrative values, not NotiFlow figures. Your sandbox key returns the real ones.</Caveat>
      </Card>

      <Card id="examples" className="scroll-mt-24">
        <h2 className={h2}>Examples, endpoint by endpoint</h2>
        <p className="text-slate-700 mb-2">One request and one response for each. Open the one you need.</p>
        {BENCH_EXAMPLES.map((ex) => (
          <Example key={ex.id} ex={ex} />
        ))}
        {BRAND_API ? BRAND_EXAMPLES.map((ex) => <Example key={ex.id} ex={ex} />) : null}
        <Example ex={EMAIL_EXAMPLE} />
        <Caveat>Illustrative values, not NotiFlow figures. &quot;...&quot; marks fields left out here.</Caveat>
      </Card>

      <Card id="ml" className="scroll-mt-24">
        <h2 className={h2}>Model endpoints</h2>
        <p className="text-slate-700 mb-2">
          Our own models on your data: POST JSON with your NotiFlow API key (Settings, API keys) on a paid plan. Each call counts
          against your plan&apos;s daily limit. What you send is not stored.
        </p>
        {ML_EXAMPLES.map((ex) => (
          <Example key={ex.id} ex={ex} />
        ))}
        <Caveat>Illustrative values. Errors: 400 bad body, 402 needs a paid plan, 404 unknown brand, 422 channel not supported yet, 429 over a limit.</Caveat>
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

      <Card id="widget" className="scroll-mt-24">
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
            Some cells carry no figure: <code>suppressed: true</code> with no numbers, plus a short reason code in{' '}
            <code>suppressed_reason</code>. Try a longer window or another market.
            {RUN4_WEB ? (
              <>
                {' '}The codes are <code>small_cell</code> (the cell is too small to show), <code>dominance</code> (one sender
                would drive the figure) and <code>time_unreliable</code> (clock times not usable in that window).
              </>
            ) : null}
          </li>
          {RUN4_WEB ? (
            <li data-schema-version>
              Every response carries <code>schema_version</code>, now <code>{BENCH_SCHEMA}</code>: <code>small_cell</code> replaces an
              older code with the same meaning, and cadence is an index (100 = the median app across all markets in the
              same window; <code>/compare</code> answers with <code>value_index</code> on the same scale).
              {EMAIL_LIVE ? (
                <>
                  {" "}New in 1.6: brand answers always carry an <code>email</code> object. <code>status</code> is{" "}
                  <code>live</code>, <code>being_added</code> (being added now;{" "}
                  <code>expected_from</code> gives the date its figures should start) or <code>none</code>; <code>condition</code> says what figures
                  need. When <code>ready</code> is true it adds <code>dayparts</code>, <code>busiest_hour</code>,{" "}
                  <code>offer_share</code>, the <code>offer_depth</code> band, the <code>cadence</code> band and subject-line{" "}
                  <code>traits</code>, all shares or bands. Email hours are each market's local time (<code>timezone_label</code>).
                  Markets list their email status, and <code>/bench/v1/email/&#123;sector&#125;?market=FR</code> gives one
                  country.
                </>
              ) : null}
            </li>
          ) : null}
          <li>Every live figure carries a coverage label (good, partial or thin). Archive figures are labelled archive.</li>
          <li>Apps segment and personalise sends, so read the benchmarks as directional.</li>
          <li>Errors: 400 bad window or value, 401 no key, 403 key not enabled, 404 unknown market or metric, 503 data loading.</li>
        </ul>
      </Card>

      <Card>
        <h2 className={h2}>Partner terms</h2>
        <p className="text-slate-700">
          Licensed keys add {BRAND_API ? "brand lookups, " : ""}the full send-hour profile and higher limits. Co-branded benchmark reports are available.
          {DATA_LICENCE ? " " : null}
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
