// /demo: the live demo dashboard for sales calls (M5). Behind VITE_FEATURE_DEMO (App.jsx); read-only; needs a demo
// key (src/utils/demo.js). No data in this file: the market aggregates and the approved examples come from the API's
// /demo/v1 routes at view time. Market level only; every number carries its coverage label.
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, ToolShell, btnPrimary, inputClass, labelClass } from "../../components/tools/ToolParts";
import {
  METRIC_LABELS,
  OFFER_TYPES,
  SCREENS,
  coverageText,
  day,
  errorText,
  fetchDemo,
  hour,
  indexText,
  loadKey,
  middleHalf,
  pct,
  range,
  saveKey,
  times,
  withheld,
} from "../../utils/demo";

const h2 = "font-extrabold text-xl sm:text-2xl text-slate-950";
const small = "text-[13px] text-slate-600";

function CoverageBadge({ cov }) {
  const tone =
    cov?.label === "good" ? "bg-emerald-50 text-emerald-800 border-emerald-300" : cov?.label === "thin" ? "bg-rose-50 text-rose-800 border-rose-300" : "bg-amber-50 text-amber-900 border-amber-300";
  return (
    <span className={`inline-block whitespace-nowrap text-[12px] font-semibold border rounded-full px-2 py-0.5 ${tone}`} title={cov?.line || ""}>
      {coverageText(cov)}
    </span>
  );
}

function Panel({ title, cov, beta, children, note, badge }) {
  return (
    <Card className="!p-4 sm:!p-6">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h3 className="font-bold text-[17px] text-slate-950 mr-auto">
          {title}
          {beta && <span className="ml-2 align-middle text-[11px] font-bold uppercase tracking-wider text-pink-800 bg-pink-100 rounded-full px-2 py-0.5">beta</span>}
        </h3>
        {badge ? (
          <span className="inline-block whitespace-nowrap text-[12px] font-semibold border rounded-full px-2 py-0.5 bg-slate-50 text-slate-700 border-slate-300">{badge}</span>
        ) : (
          <CoverageBadge cov={cov} />
        )}
      </div>
      {children}
      {cov?.line && <p className={`${small} mt-3`}>{cov.line}</p>}
      {note && <p className={`${small} mt-1`}>{note}</p>}
    </Card>
  );
}

function Stat({ label, value, sub, compare }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <div className="text-[13px] font-semibold text-slate-700">{label}</div>
      <div className="text-2xl font-extrabold text-slate-950 mt-0.5">{value}</div>
      {sub && <div className="text-[12px] text-slate-600">{sub}</div>}
      {compare && <div className="text-[12px] text-slate-500 mt-1">{compare}</div>}
    </div>
  );
}

function ShareBars({ rows }) {
  const max = Math.max(...rows.map((r) => r.share || 0), 0.0001);
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-2 text-sm">
          <span className="text-slate-800">{r.label}</span>
          <span className="h-3 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
            <span className="block h-full bg-pink-600 rounded-full" style={{ width: `${Math.max(1, (100 * (r.share || 0)) / max)}%` }} />
          </span>
          <span className="text-right tabular-nums text-slate-900">{pct(r.share)}</span>
        </li>
      ))}
    </ul>
  );
}

function HourProfile({ hours, peak }) {
  if (!hours) return null;
  const max = Math.max(...hours, 0.0001);
  return (
    <div>
      <div className="flex items-end gap-[2px] h-24" role="img" aria-label={`Send-hour profile, busiest hour ${hour(peak)} Dublin time`}>
        {hours.map((s, h) => (
          <div key={h} className={`flex-1 rounded-t ${h === peak ? "bg-pink-700" : "bg-slate-300"}`} style={{ height: `${Math.max(2, (100 * s) / max)}%` }} title={`${hour(h)}: ${pct(s)}`} />
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-slate-500 mt-1">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>23:00</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ screens
function Pulse({ snap, market }) {
  const o = snap.overview?.[market];
  const ref = snap.overview?.[snap.reference?.key];
  if (!o) return <Missing />;
  const keys = Object.keys(METRIC_LABELS).filter((k) => o.metrics?.[k]);
  const sh = o.metrics?.send_hour;
  return (
    <div className="space-y-4">
      <Panel title="How this market sends" cov={o.coverage} note={`Each tile is the median app; the reference is ${snap.reference?.label?.toLowerCase()}.`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {keys.map((k) => {
            const c = o.metrics[k];
            const r = ref?.metrics?.[k];
            const f = METRIC_LABELS[k].fmt;
            return (
              <Stat
                key={k}
                label={METRIC_LABELS[k].title}
                value={c.suppressed ? "withheld" : f(c.median)}
                sub={k === "length" && !c.suppressed ? `middle half ${Math.round(c.p25)}-${Math.round(c.p75)} characters` : middleHalf(c, f)}
                compare={r && !r.suppressed ? `${snap.reference.label}: ${f(r.median)}` : null}
              />
            );
          })}
        </div>
      </Panel>
      {sh?.hours && (
        <Panel title="When the average app sends (Dublin time)" cov={o.coverage} note={`Busiest hour: ${hour(sh.peak_hour)}. Each app counts equally.`}>
          <HourProfile hours={sh.hours} peak={sh.peak_hour} />
        </Panel>
      )}
    </div>
  );
}

function Offers({ snap, market }) {
  const o = snap.offers?.[market];
  if (!o) return <Missing />;
  if (!o.available) return <Panel title="Offers" cov={o.coverage}><p className="text-slate-800">{o.reason}</p></Panel>;
  const types = Object.entries(OFFER_TYPES).map(([k, label]) => ({ label, share: o.type_share?.[k] || 0 }));
  const depth = o.discount_depth || {};
  return (
    <div className="space-y-4">
      <Panel title="Offers in this market's pushes" cov={o.coverage} note="Shares of the market's pushes, pooled; larger senders weigh more. Promo codes are never shown.">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <Stat label="Pushes naming an offer" value={pct(o.offer_share, 1)} />
          <Stat label="Offers stating an end date" value={pct(o.end_stated_share_of_offers)} />
          <Stat label="Offers with a code" value={pct(o.code_share_of_offers)} />
        </div>
        <h4 className="font-semibold text-slate-900 mb-2">Share of pushes by offer type</h4>
        <ShareBars rows={types} />
      </Panel>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {["28d", "2025-26"].map((w) =>
          depth[w] ? (
            <Panel key={w} title={`Discount depth, ${range(depth[w].window_start, depth[w].window_end)}`} cov={depth[w].coverage}>
              {depth[w].suppressed ? (
                <p className="text-slate-800">{withheld(depth[w].suppressed_reason)}</p>
              ) : (
                <Stat label="Median % off named" value={`${depth[w].median}%`} sub={`middle half ${depth[w].p25}% to ${depth[w].p75}%`} />
              )}
            </Panel>
          ) : null
        )}
      </div>
    </div>
  );
}

function Patterns({ snap, market }) {
  const t = snap.templates?.[market];
  const c = snap.campaigns?.[market];
  if (!t) return <Missing />;
  const ts = t.templated_share || {};
  return (
    <div className="space-y-4">
      <Panel title="Templates" cov={t.coverage} note="A template is wording an app reuses with only names, numbers, prices, products or dates changed.">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Stat label="Pushes from a template (median app)" value={ts.suppressed ? "withheld" : pct(ts.median)} sub={middleHalf(ts, (v) => pct(v))} />
          <Stat label="Pushes repeating a template word for word" value={pct(t.verbatim_share_median)} sub="median app" />
          <Stat label="Distinct templates per push" value={t.templates_per_100_median == null ? "-" : (t.templates_per_100_median / 100).toFixed(2)} sub="median app" />
        </div>
      </Panel>
      {c && (
        <Panel title="Campaigns" beta cov={c.coverage} note="Beta: campaigns are grouped automatically and the grouping misses some, so read these as lower bounds.">
          {c.available ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Stat label="Pushes per campaign" value={c.touches_median?.toFixed(1)} sub="median campaign" />
              <Stat label="Campaign length" value={`${c.duration_days_median?.toFixed(1)} days`} sub="median campaign" />
              <Stat label="Gap between pushes" value={`${c.spacing_h_median?.toFixed(0)} h`} sub="median campaign" />
              <Stat label="Campaigns tied to an event" value={pct(c.event_campaign_share)} sub="such as Black Friday" />
              <Stat label="Apps testing copy variants" value={pct(c.apps_with_copy_variants_share)} sub="share of apps" />
              <Stat label="Campaigns using variants" value={pct(c.variant_campaign_share_median)} sub="median app" />
            </div>
          ) : (
            <p className="text-slate-800">{c.reason}</p>
          )}
        </Panel>
      )}
    </div>
  );
}

function IndexChart({ index, rule }) {
  const max = Math.max(...index.map((d) => d.index), rule.spike_at_or_above + 10);
  return (
    <div>
      <div className="relative flex items-end gap-[3px] h-32 border-b border-slate-300" role="img" aria-label="Each day against a normal day">
        <div className="absolute inset-x-0 border-t border-dashed border-pink-500" style={{ bottom: `${(100 * rule.spike_at_or_above) / max}%` }} />
        <div className="absolute inset-x-0 border-t border-slate-400" style={{ bottom: `${(100 * 100) / max}%` }} />
        {index.map((d) => {
          const hit = d.index >= rule.spike_at_or_above || d.index <= rule.drop_at_or_below;
          return <div key={d.date} className={`relative flex-1 rounded-t ${hit ? "bg-pink-700" : "bg-slate-300"}`} style={{ height: `${(100 * d.index) / max}%` }} title={`${day(d.date)}: ${indexText(d.index)}`} />;
        })}
      </div>
      <div className="flex justify-between text-[11px] text-slate-500 mt-1">
        <span>{day(index[0]?.date, false)}</span>
        <span>{day(index[index.length - 1]?.date, false)}</span>
      </div>
    </div>
  );
}

function Alerts({ snap, market }) {
  const a = snap.alerts?.[market];
  if (!a) return <Missing />;
  if (!a.available) return <Panel title="Market alerts"><p className="text-slate-800">{a.reason}</p></Panel>;
  return (
    <div className="space-y-4">
      <Panel
        title={`Market alerts, ${range(a.window_start, a.window_end)}`}
        cov={a.coverage}
        note={`Each day of like-for-like apps against a normal day (the average day, ${range(a.baseline_start, a.baseline_end)}). An alert fires at ${indexText(a.rule.spike_at_or_above)} or above, or ${indexText(a.rule.drop_at_or_below)} or below.`}
      >
        <IndexChart index={a.index} rule={a.rule} />
        <h4 className="font-semibold text-slate-900 mt-4 mb-2">Alerts this month</h4>
        {a.alerts.length ? (
          <ul className="divide-y divide-slate-200">
            {a.alerts.map((x) => (
              <li key={x.date} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className={`text-[11px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5 ${x.kind === "spike" ? "bg-pink-100 text-pink-800" : "bg-sky-100 text-sky-800"}`}>{x.kind}</span>
                <span className="font-semibold text-slate-900">{day(x.date)}</span>
                <span className="text-slate-700">{times(x.index)} ({indexText(x.index)})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-800">No day crossed the alert lines this month.</p>
        )}
      </Panel>
      <p className={small}>Subscribers also get alerts on the brands they track. The demo shows the market level only.</p>
    </div>
  );
}

function Example({ e }) {
  const [original, setOriginal] = useState(false);
  const chips = [];
  if (e.offer?.pct_off) chips.push(`${e.offer.up_to ? "up to " : ""}${e.offer.pct_off}% off`);
  if (e.offer?.free_delivery) chips.push("free delivery");
  if (e.offer?.code_named) chips.push("code");
  if (e.offer?.price_named) chips.push("price named");
  if (e.event) chips.push(e.event);
  const translated = e.text !== e.text_original;
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-baseline gap-x-2 text-[13px] text-slate-600">
        <span className="font-bold text-slate-900">{e.brand}</span>
        <span>
          {e.date}, {e.local_time}
        </span>
        <span className="ml-auto uppercase font-semibold">{e.lang}</span>
      </div>
      <p className="text-slate-950 mt-1">{original ? e.text_original : e.text}</p>
      <div className="flex flex-wrap items-center gap-1.5 mt-2">
        {chips.map((c) => (
          <span key={c} className="text-[12px] bg-slate-100 text-slate-800 rounded-full px-2 py-0.5">
            {c}
          </span>
        ))}
        {e.repeat_label && <span className="text-[12px] bg-amber-100 text-amber-900 rounded-full px-2 py-0.5">{e.repeat_label}</span>}
        {translated ? (
          <button type="button" className="ml-auto text-[13px] font-semibold text-pink-700 hover:underline" onClick={() => setOriginal((v) => !v)} aria-pressed={original}>
            {original ? "Show English" : "Show original"}
          </button>
        ) : (
          <span className="ml-auto text-[12px] text-slate-500">sent in English</span>
        )}
      </div>
    </li>
  );
}

function Language({ snap, examples, market }) {
  const l = snap.language?.[market];
  return (
    <div className="space-y-4">
      {l && (
        <Panel title="Languages in this market" cov={l.coverage} note="Text is shown in English by default, with the original one tap away.">
          <ShareBars rows={(l.mix || []).map((x) => ({ label: x.name, share: x.share }))} />
          {l.english_text_share != null && <p className="text-slate-800 mt-3">Pushes readable in English, original or translated: <b>{pct(l.english_text_share)}</b></p>}
        </Panel>
      )}
      <Panel title="Example pushes" badge="approved example set" note={examples.examples_note}>
        <p className="text-sm text-slate-700 mb-3 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">{examples.repeat_labels?.note}</p>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(examples.examples || []).map((e) => (
            <Example key={e.id} e={e} />
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function Missing() {
  return <Card>This market is not in the demo data.</Card>;
}

// ------------------------------------------------------------------ page
function Login({ onKey, error, busy }) {
  const [value, setValue] = useState("");
  return (
    <Card className="max-w-md">
      <h1 className="font-extrabold text-2xl text-slate-950 mb-2">NotiFlow demo</h1>
      <p className="text-slate-700 mb-4">Enter the demo key you were sent. Keys are read-only and expire.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) onKey(value.trim());
        }}
      >
        <label htmlFor="demo-key" className={labelClass}>
          Demo key
        </label>
        <input id="demo-key" type="password" autoComplete="off" className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} />
        {error && (
          <p className="text-rose-700 text-sm mt-2" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className={`${btnPrimary} mt-4`} disabled={busy}>
          {busy ? "Opening" : "Open the demo"}
        </button>
      </form>
    </Card>
  );
}

export default function Demo() {
  const [params, setParams] = useSearchParams();
  const [key, setKey] = useState(() => loadKey());
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const screen = Math.min(5, Math.max(1, Number(params.get("screen")) || 1));

  useEffect(() => {
    // A sales tool, not a landing page: keep it out of search results.
    const m = document.createElement("meta");
    m.setAttribute("name", "robots");
    m.setAttribute("content", "noindex, nofollow");
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
  const markets = data?.snapshot?.markets || [];
  const market = markets.some((m) => m.key === params.get("market")) ? params.get("market") : markets[0]?.key;

  useEffect(() => {
    if (!key) return;
    let live = true;
    setBusy(true);
    fetchDemo(key)
      .then((d) => live && (setData(d), setErr(null)))
      .catch((e) => {
        if (!live) return;
        setErr(e);
        if (e.status === 401) {
          saveKey(null);
          setKey(null);
        }
      })
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [key]);

  const set = (k, v) => {
    const p = new URLSearchParams(params);
    p.set(k, v);
    setParams(p, { replace: true });
  };
  const signOut = () => {
    saveKey(null);
    setKey(null);
    setData(null);
  };
  const snap = data?.snapshot;
  const Screen = useMemo(() => [Pulse, Offers, Patterns, Alerts, Language][screen - 1], [screen]);

  return (
    <ToolShell title="Live demo" description="NotiFlow live demo for sales calls." path="/demo" skipLabel="Skip to the demo" wide>
      {!data ? (
        key && busy ? (
          <Card>Loading the demo</Card>
        ) : (
          <Login
            busy={busy}
            error={errorText(err)}
            onKey={(k) => {
              saveKey(k);
              setErr(null);
              setKey(k);
            }}
          />
        )
      ) : (
        <>
          <header className="flex flex-wrap items-end gap-3">
            <div className="mr-auto">
              <span className="inline-block text-[13px] font-bold uppercase tracking-wider text-pink-800 bg-pink-100 rounded-full px-3 py-1">Live demo, read-only</span>
              <h1 className="font-extrabold text-3xl sm:text-4xl tracking-tight text-slate-950 mt-2">Push notifications, market by market</h1>
              <p className="text-slate-700 mt-1">
                {snap.standard_line} Data {range(snap.window.start, snap.window.end)}.
              </p>
            </div>
            <div className="text-right text-[13px] text-slate-600">
              <div>
                {data.session.label}, key expires {data.session.expires_at?.slice(0, 10)}
              </div>
              <button type="button" onClick={signOut} className="font-semibold text-pink-700 hover:underline">
                Sign out
              </button>
            </div>
          </header>

          <nav aria-label="Market" className="flex flex-wrap gap-2">
            {markets.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => set("market", m.key)}
                aria-pressed={m.key === market}
                className={`px-3 py-1.5 rounded-full text-sm font-semibold border ${m.key === market ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-800 border-slate-300 hover:border-slate-500"}`}
              >
                {m.label}
              </button>
            ))}
          </nav>

          <nav aria-label="Screens" className="grid grid-cols-5 gap-1 rounded-xl bg-slate-100 p-1">
            {SCREENS.map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => set("screen", String(s.n))}
                aria-current={s.n === screen ? "page" : undefined}
                className={`rounded-lg px-1 sm:px-2 py-2 text-[12px] sm:text-sm font-semibold leading-tight ${s.n === screen ? "bg-white text-slate-950 shadow" : "text-slate-700 hover:text-slate-950"}`}
              >
                <span className="block text-pink-700">{s.n}</span>
                {s.title}
              </button>
            ))}
          </nav>

          <section aria-labelledby="screen-title" className="space-y-4">
            <h2 id="screen-title" className={h2}>
              {SCREENS[screen - 1].title}: {markets.find((m) => m.key === market)?.label}
            </h2>
            <Screen snap={snap} market={market} examples={data.examples} />
          </section>

          <p className={small}>{snap.caveat}</p>
        </>
      )}
    </ToolShell>
  );
}
