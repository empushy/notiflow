// Redesign screen 2b: Brand profile (artboard DashBrand), one template for any brand at /brands/<slug>.
// Live sources only:
// - Header: /web/coverage/brand?slug= (name, industry, channels, tracked since, how sure we are) + /web/explore/brands?key=
//   (icon). Switch brand: the server typeahead. "Others in <industry>": /web/cohort/similar (similar brands we track).
// - Signed in: /web/brand-profile (api BRAND_PROFILE_ENABLED, explore build brandprof docs): a one-line summary built
//   from computed facts (Inferred; no model at run time), stat cards against industry peers with band words, the
//   brand's own hour × weekday grid + its 24-hour curve against its industry's average, a 52-week offers calendar;
//   /web/brand-profile/pair -> a before/after pair; /web/brand-profile/pushes -> any tracked brand's latest pushes.
//   /web/explore/brand -> tone vs peers (1.0× = same as peers); /web/explore/pace -> 8 weeks against its usual week.
// - Signed out: the industry's timing (/web/explore/when?sector=) and a sign-in panel; brand figures are an account
//   feature (decision 36).
// No tone label per push: there is no deployed tone classifier, and rules or a runtime LLM are not allowed.
import React, { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell, { useIndustry } from "../Shell.jsx";
import { BrandMark, Card, Chip, Heatmap, HighlightBars, Label, LoadError, Locked, PushCard, Skeleton, Spark, cardCls, useGet, useTags } from "../ui.jsx";
import { BeforeAfter, CurveCompare, LevelHeatmap, OffersCalendar, PeerStat } from "../brandViz.jsx";
import { canonicalSlug, dayName, hourBand, hourCurve, pct, ptsDelta, shortDate, signed, statusWord, sureWord, YOY_ROUGH_NOTE } from "../lib.js";
import { GAPS_WEB, R9_RIVALS, RUN7_WEB, RUN8_WEB, STRONGYES_WEB, TONE_HELD, WEBPUSH_CHANNEL } from "../../flags.js";
import { figuresEmpty, isThinBrandR8, sureShown } from "../run8.js";
import { noWeeksText, oneSure, windowNote } from "../run9.js";
import { BEING_ASSIGNED } from "../webpush.js";
import { InfoTip } from "../syui.jsx";
import NotTracked from "../NotTracked.jsx";
import { isThinBrand } from "../strongyes.js";
import StarButton from "../../components/watch/StarButton";
import { btn } from "../../components/ui/tokens";

const TABS = ["Overview", "Timing", "Offers", "Tone & triggers", "Notifications"];
// Run 7 (bug 22): the tabs did nothing. Signed in they are now links to their sections on this one page.
const SECTIONS = [
  { id: "bp-overview", label: "Overview" },
  { id: "bp-timing", label: "Timing" },
  { id: "bp-offers", label: "Offers" },
  { id: "bp-recent", label: "Notifications" },
];

function Switcher() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const hits = useGet(q.trim().length >= 2 ? `/web/explore/brands?q=${encodeURIComponent(q.trim())}` : "", { auth: true, skip: q.trim().length < 2 });
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:border-slate-400">
        Switch brand {"\u25be"}
      </button>
      {open ? (
        <div className="absolute left-0 z-20 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <label className="block">
            <span className="sr-only">Find a brand</span>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a brand" className="w-full rounded-lg border-slate-300 text-sm focus:border-pink-700 focus:ring-pink-700" />
          </label>
          <ul className="mt-2 max-h-64 overflow-auto">
            {(hits.data?.brands || []).map((b) => (
              <li key={b.key}>
                <button type="button" onClick={() => { setOpen(false); setQ(""); nav(`/brands/${b.key}`); }} className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-slate-50">
                  <BrandMark src={b.icon} name={b.name} size={22} /> {b.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

// Tone vs peers: each family's share for the brand over its industry's average brand, as a ratio around 1.0×.
function ToneVsPeers({ F, M, families }) {
  const keys = Object.keys(F.tone || {}).filter((k) => Number.isFinite(F.tone[k]) && Number.isFinite(M.tone?.[k]) && M.tone[k] > 0);
  if (!keys.length) return <p className="text-sm text-slate-600">Tone figures for this brand are still building.</p>;
  const rows = keys.map((k) => ({ k, label: (families.find((f) => f.key === k) || {}).label || k, x: F.tone[k] / M.tone[k] })).sort((a, b) => b.x - a.x);
  const max = Math.max(2, ...rows.map((r) => r.x));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const right = r.x >= 1;
        const w = Math.min(50, (Math.abs(Math.log2(Math.max(r.x, 0.01))) / Math.log2(max)) * 50);
        return (
          <li key={r.k} className="grid grid-cols-[8rem_1fr_3.5rem] items-center gap-3 text-sm">
            <span className="truncate text-slate-700">{r.label}</span>
            <span className="relative h-4 rounded bg-slate-100" aria-hidden="true">
              <span className="absolute inset-y-0 left-1/2 w-px bg-slate-400" />
              <span className={`absolute inset-y-0 rounded ${right ? "bg-pink-500" : "bg-slate-400"}`} style={right ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
            </span>
            <span className="text-right font-semibold tabular-nums text-slate-900">{r.x.toFixed(1)}{"\u00d7"}</span>
          </li>
        );
      })}
    </ul>
  );
}

// Signed out: the industry's 24-hour curve (dashed), from its share grid.
function IndustryCurve({ heat, label }) {
  return <CurveCompare brand={null} industry={hourCurve(heat)} name="" industryLabel={label} />;
}

function Recent({ slug, name }) {
  // Any tracked brand's latest pushes (GET /web/brand-profile/pushes; free 4, Watchlist 10), word for word.
  const r = useGet(`/web/brand-profile/pushes?brand=${encodeURIComponent(slug)}`, { auth: true });
  const rows = r.data?.notifications || [];
  const tags = useTags(rows, 8);
  if (r.loading) return <Skeleton h={160} />;
  if (r.error) return <p className="text-sm text-slate-600">Latest notifications are loading slowly; please try again in a minute.</p>;
  if (!rows.length) return <p className="text-sm text-slate-600">No notifications from {name} in the last 30 days.</p>;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{rows.map((n) => <PushCard key={n.id} n={{ ...n, brand: n.brand || name }} tags={tags[n.id]} />)}</div>
      {r.data?.tier !== "paid" ? <p className="mt-3 text-[12px] text-slate-500">Watchlist shows the latest 10, and each week{"\u2019"}s pushes in your Monday brief.</p> : null}
    </>
  );
}

function SummaryCard({ prof, pair, name }) {
  const s = prof?.summary;
  return (
    <Card className="mb-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">{name} in one line</h2>
        <span className="flex items-center gap-2">
          {s?.sure ? <span className="inline-flex items-center text-[12px] text-slate-600">How sure we are: {s.sure}<InfoTip tip="sure" label="What how sure means" /></span> : null}
          <Label kind="Inferred" />
        </span>
      </div>
      {s ? (
        <p className="text-lg font-semibold leading-snug text-slate-950">{s.text}</p>
      ) : (
        <p className="text-sm text-slate-600">{prof?.withheld === "not_built_yet" ? `${name}\u2019s summary appears after the next nightly build.` : STRONGYES_WEB ? `A one-line summary of ${name} appears here once its last 8 weeks can be set against its industry.` : `${name} sent too little in the last 8 weeks for a summary; its industry\u2019s figures are below.`}</p>
      )}
      {s?.basis ? <p className="mt-1 text-[12px] text-slate-500">From its {s.basis}, worked out from the figures on this page.</p> : null}
      {pair ? (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">Before and after</p>
            <span className="flex items-center gap-2"><span className="text-[12px] text-slate-600">{pair.caption}</span><Label kind="Observed" /></span>
          </div>
          <BeforeAfter pair={pair} />
        </div>
      ) : null}
    </Card>
  );
}

function ThinBrand({ name, slug, ind, M }) {
  const rows = [["Pushes with an offer", M.offer], ["Pushes with an emoji", M.emoji], ["Sent overnight", M.quiet_share]].filter(([, v]) => Number.isFinite(v));
  return (
    <>
      <Card className="mb-4" title={`About ${name}\u2019s figures`} action={<Label kind="Observed" />}>
        <p className="text-[15px] text-slate-800">
          Averages of offers, timing and emoji need a steady flow of pushes across 8 weeks, or a handful of pushes would swing them. Until {name} has that, this page leads with what {name} actually sent, word for word, beside the average {ind.toLowerCase()} brand.
        </p>
        <p className="mt-2 text-sm text-slate-700">Its own figures switch on by themselves once it has sent across enough of the last 8 weeks. Starring it keeps it on your dashboard in the meantime.</p>
        {rows.length ? (
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {rows.map(([l, v]) => (
              <div key={l} className="rounded-xl bg-slate-50 p-3">
                <dt className="text-[13px] text-slate-600">{l}, average {ind.toLowerCase()} brand</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{pct(v)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Card>
      <Card className="scroll-mt-24" title={<span id="bp-recent">What {name} sent recently</span>} action={<Label kind="Observed" />}>
        <Recent slug={slug} name={name} />
      </Card>
    </>
  );
}

// Run 7 bug 22 (STRONGYES_WEB): tabs that switch what the page shows, kept in the URL hash (#timing).
const TAB_LIST = [
  { id: "overview", label: "Overview" },
  { id: "timing", label: "Timing" },
  { id: "offers", label: "Offers" },
  { id: "notifications", label: "Notifications" },
];
function useTab() {
  const { hash } = useLocation();
  const nav = useNavigate();
  const t = String(hash || "").replace(/^#/, "");
  const tab = TAB_LIST.some((x) => x.id === t) ? t : "overview";
  return [tab, (id) => nav({ hash: id === "overview" ? "" : `#${id}` }, { replace: true })];
}

function Tabs({ tab, setTab }) {
  const refs = React.useRef({});
  const move = (e, i) => {
    const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!n) return;
    e.preventDefault();
    const next = TAB_LIST[(i + n + TAB_LIST.length) % TAB_LIST.length];
    setTab(next.id);
    refs.current[next.id]?.focus();
  };
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Brand views">
      {TAB_LIST.map((x, i) => (
        <button key={x.id} ref={(el) => (refs.current[x.id] = el)} type="button" role="tab" id={`tab-${x.id}`} aria-selected={tab === x.id} aria-controls="bp-view" tabIndex={tab === x.id ? 0 : -1}
          onClick={() => setTab(x.id)} onKeyDown={(e) => move(e, i)}
          className={`inline-flex min-h-[44px] items-center whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold ${tab === x.id ? "border-pink-700 text-pink-800" : "border-transparent text-slate-600 hover:border-pink-300 hover:text-pink-800"}`}>
          {x.label}
        </button>
      ))}
    </div>
  );
}

function SignedInPanels({ slug, name, families, industryLabel, tab = "", setTab = null }) {
  const fig = useGet(`/web/explore/brand?brand=${encodeURIComponent(slug)}`, { auth: true });
  const pace = useGet(`/web/explore/pace?brand=${encodeURIComponent(name)}`, { auth: true });
  const prof = useGet(`/web/brand-profile?brand=${encodeURIComponent(slug)}`, { auth: true });
  const hasPairs = !!prof.data?.has_pairs;
  const pairQ = useGet(hasPairs ? `/web/brand-profile/pair?brand=${encodeURIComponent(slug)}` : "", { auth: true, skip: !hasPairs });
  if (fig.loading || prof.loading) return <Skeleton h={300} />;
  const F = fig.data?.figures || {};
  const M = fig.data?.market?.figures || {};
  const P = prof.data || (prof.error ? { withheld: "not_built_yet" } : {});
  const ind = P.industry?.label || industryLabel || "Industry";
  const indLow = ind.toLowerCase();
  const weeks = (pace.data?.weeks || []).slice(-8).filter((w) => Number.isFinite(w.pct));
  const change = Number.isFinite(pace.data?.pace?.pct) ? pace.data.pace.pct : null;
  const stats = Object.fromEntries((P.peers?.stats || []).map((r) => [r.key, r]));
  const fallback = (key, label) => ({ label, unit: "share", value: F.withheld ? null : F[key], industry: M[key] });
  const t = P.timing || {};
  const offers = P.offers?.weeks || [];
  const pair = pairQ.data?.pair;
  if (STRONGYES_WEB && (RUN8_WEB ? isThinBrandR8(fig.data?.figures, prof.data) : isThinBrand(fig.data?.figures, prof.data))) return <ThinBrand name={name} slug={slug} ind={ind} M={M} />;
  // with tabs: show only the chosen view (STRONGYES_WEB); without: everything, as before
  const show = (id) => !tab || tab === id;
  const body = (
    <>
      {show("overview") ? (
      <>
      <div id="bp-overview" className="scroll-mt-24" />
      <SummaryCard prof={P} pair={pair} name={name} />

      <div className="mb-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={`${cardCls} !p-4`}>
          <p className="text-sm text-slate-600">Sending vs its usual week</p>
          <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-slate-950">{change == null ? "\u2013" : signed(change)}</p>
          <div className="mt-2"><Chip status={statusWord(change, { isNew: pace.data?.status === "new" })} /></div>
          {weeks.length > 1 ? <Spark values={weeks.map((w) => 100 + w.pct)} w={180} h={36} className="mt-2 w-full" label={`${name}: last ${weeks.length} weeks against its usual week`} /> : null}
        </div>
        <PeerStat row={stats.offer || fallback("offer", "Pushes with an offer")} />
        <PeerStat row={stats.emoji || fallback("emoji", "Pushes with an emoji")} />
        <PeerStat row={stats.quiet_share || fallback("quiet_share", "Sent overnight")} />
      </div>
      <p className="mb-4 flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
        <span>{windowNote(fig.data)} The dark tick is the average {indLow} brand{!R9_RIVALS || stats.offer ? `; the chip says where ${name} sits among ${indLow} brands` : ""}.</span>
        <Label kind="Observed" />
      </p>
      </>
      ) : null}

      {!show("timing") || (RUN7_WEB && !t.levels && P.withheld !== "not_built_yet" && !tab) ? null : (
      <Card className="mb-4 scroll-mt-24" labelledBy="bp-timing-h" title={<span id="bp-timing">{`When ${name} sends, against ${indLow}`}</span>} action={<Label kind="Observed" />}>
        {t.levels ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <LevelHeatmap levels={t.levels} label={`${name}: pushes by hour and weekday, last 8 weeks`} />
              {t.busiest ? <p className="mt-2 text-sm text-slate-700">Busiest: <b className="text-slate-950">{dayName(t.busiest.weekday, true)}</b>, around <b className="text-slate-950">{hourBand(t.busiest.hour)}</b></p> : null}
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold text-slate-900">Share of the day{"\u2019"}s pushes, by hour</p>
              <CurveCompare brand={t.curve} industry={t.industry_curve} name={name} industryLabel={ind} />
              {t.industry_busiest ? <p className="mt-2 text-sm text-slate-700">{ind} is busiest on <b>{dayName(t.industry_busiest.weekday, true)}</b>, {hourBand(t.industry_busiest.hour)}.</p> : null}
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600">{P.withheld === "not_built_yet" ? `${name}\u2019s own timing appears after the next nightly build.` : STRONGYES_WEB ? `${name}\u2019s own grid appears here once it has sent across enough of the last 8 weeks; its industry\u2019s timing is on the industry page.` : `${name} sent too little in the last 8 weeks for its own grid.`}</p>
        )}
      </Card>
      )}

      {show("overview") ? (
      <div className={`mb-4 grid gap-4 ${TONE_HELD ? "" : "lg:grid-cols-2"}`}>
        <Card title={STRONGYES_WEB ? <span className="inline-flex items-center gap-1">8 weeks against its usual week<InfoTip tip="usual" label="What the usual week means" /></span> : "8 weeks against its usual week"} action={<Label kind="Observed" />}>
          {weeks.length ? (
            <HighlightBars label={`${name}: each week against its usual week`} rows={weeks.map((w) => ({ label: w.week, short: shortDate(w.week).split(" ")[0], value: Math.max(0, 100 + w.pct), text: signed(w.pct) }))} usual={100} usualLabel="its usual week" />
          ) : <p className="text-sm text-slate-600">{R9_RIVALS ? noWeeksText(name) : "Weekly figures start after three full weeks of history."}</p>}
        </Card>
        {TONE_HELD ? null : (
          <Card title={`Tone vs ${indLow} peers`} action={<Label kind="Inferred" />}>
            {F.withheld ? <p className="text-sm text-slate-600">Tone figures for this brand are still building.</p> : <ToneVsPeers F={F} M={M} families={families} />}
            <p className="mt-3 text-[12px] text-slate-500">1.0{"\u00d7"} = the same share as its industry{"\u2019"}s average brand, over the last 8 weeks.</p>
          </Card>
        )}
      </div>
      ) : null}

      {show("offers") ? (
      <Card className="mb-4 scroll-mt-24" title={<span id="bp-offers">Offers, week by week · last 52 weeks</span>} action={<Label kind="Observed" />}>
        {offers.length && P.offers?.enough ? (
          <>
            <OffersCalendar weeks={offers} name={name} />
            {P.offers.now != null ? (
              <p className="mt-3 text-sm text-slate-700">
                Last 8 weeks: <b className="text-slate-950">{pct(P.offers.now)}</b> of pushes named a price, % off or code
                {P.offers.year_ago != null ? <>, against <b className="text-slate-950">{pct(P.offers.year_ago)}</b> in the same weeks a year ago ({ptsDelta(P.offers.now, P.offers.year_ago)}{GAPS_WEB && P.offers.year_ago_basis?.like_for_like === false ? ", a rough guide" : ""})</> : null}.
                {P.offers.year_ago != null && GAPS_WEB && P.offers.year_ago_basis?.like_for_like === false ? <span className="mt-1 block text-[13px] text-slate-600">{YOY_ROUGH_NOTE}</span> : null}
              </p>
            ) : null}
          </>
        ) : <p className="text-sm text-slate-600">{name}{"\u2019"}s offer calendar fills in as weeks with enough pushes build up.</p>}
      </Card>
      ) : null}

      {show("notifications") ? (
      <Card className="scroll-mt-24" title={<span id="bp-recent">Recent notifications</span>} action={<span className="flex items-center gap-2"><Label kind="Observed" />{RUN7_WEB ? null : <StarButton brand={name} />}</span>}>
        <Recent slug={slug} name={name} />
      </Card>
      ) : null}
    </>
  );
  if (!tab) return body;
  return (
    <>
      <Tabs tab={tab} setTab={setTab} />
      <div id="bp-view" role="tabpanel" aria-labelledby={`tab-${tab}`}>{body}</div>
    </>
  );
}

export default function BrandProfile() {
  const { slug = "" } = useParams();
  const industry = useIndustry();
  const { isAuthenticated, isLoading } = useAuth0();
  const cov = useGet(`/web/coverage/brand?slug=${encodeURIComponent(slug)}`);
  const icon = useGet(`/web/explore/brands?key=${encodeURIComponent(slug)}`);
  const sim = useGet(`/web/cohort/similar?q=${encodeURIComponent(slug)}`);
  const meta = useGet("/web/explore/meta");
  const b = cov.data?.brand;
  const mk = b?.market?.key || "";
  const signedOut = !isLoading && !isAuthenticated;
  const when = useGet(mk && signedOut ? `/web/explore/when?sector=${mk}` : "", { skip: !mk || !signedOut });
  const name = b?.name || slug;
  const webOnly = WEBPUSH_CHANNEL && (b?.channels || []).length > 0 && (b?.channels || []).every((c) => c.channel === "web_push");
  // web push is a channel: a site's industry is its assigned one, else "being assigned" (never "Web push")
  const indLabel = WEBPUSH_CHANNEL && b?.market?.key === "web" ? BEING_ASSIGNED : b?.market?.label || (webOnly ? BEING_ASSIGNED : "");
  // run 8 (R8-7): no "How sure" word on a page with no figures (signed in: the same brand and profile calls the panels make)
  const r8In = RUN8_WEB && isAuthenticated;
  const figH = useGet(r8In ? `/web/explore/brand?brand=${encodeURIComponent(slug)}` : "", { auth: true, skip: !r8In });
  const profH = useGet(r8In ? `/web/brand-profile?brand=${encodeURIComponent(slug)}` : "", { auth: true, skip: !r8In });
  const thinH = r8In && Boolean(figH.loading || profH.loading || (figH.data && (figuresEmpty(figH.data.figures) || isThinBrandR8(figH.data.figures, profH.data))));
  // run 9 (R9-7): the API's one word for the brand (coverage/brand brand.sure), the same word its summary carries
  const sure = R9_RIVALS ? oneSure(b, b?.history, { thin: thinH }) : RUN8_WEB ? sureShown(sureWord(b?.history), { thin: thinH }) : sureWord(b?.history);
  const chans = (b?.channels || []).map((c) => (c.channel === "mobile_push" ? (WEBPUSH_CHANNEL ? "App push" : "Mobile") : c.channel === "web_push" ? (WEBPUSH_CHANNEL ? "Web push" : "Web") : c.label)).join(" · ");
  const ico = icon.data?.brands?.[0]?.icon;
  const live = when.data?.live;
  // Run 7 (bug 6): an alias (/brands/rte, /brands/thejournal) opens the tracked brand's own page; the API names it.
  const canon = RUN7_WEB ? canonicalSlug(slug, cov.data, icon.data) : "";
  const [tab, setTab] = useTab();

  if (canon) return <Navigate to={`/brands/${canon}`} replace />;
  if (cov.loading) return <Shell title="Brand" industry={industry}><Skeleton h={400} /></Shell>;
  if (RUN7_WEB && cov.error)
    return (
      <Shell title="Brand" industry={industry} meta={{ title: "Brand", noindex: true }}>
        <LoadError r={cov} />
      </Shell>
    );
  if (cov.error)
    return (
      <Shell title="Brand" industry={industry} meta={{ title: "Brand", noindex: true }}>
        <Card><p className="text-slate-800">This brand couldn{"\u2019"}t be loaded just now. Please try again in a few minutes.</p></Card>
      </Shell>
    );
  if (STRONGYES_WEB && (!cov.data?.found || !b))
    return (
      <Shell title="Brand not tracked yet" subtitle={`We don\u2019t track \u201c${slug.replace(/-/g, " ")}\u201d yet. Here are similar brands we do, and a way to ask for it.`} industry={industry} meta={{ title: "Brand", noindex: true }}>
        <Card><NotTracked q={slug} /></Card>
      </Shell>
    );
  if (!cov.data?.found || !b)
    return (
      <Shell title="Brand not tracked yet" subtitle={`We don\u2019t track \u201c${slug}\u201d yet.`} industry={industry} meta={{ title: "Brand", noindex: true }}>
        <Card>
          <p className="text-slate-800">We{"\u2019"}ll show similar brands we do track.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(sim.data?.members || []).slice(0, 8).map((m) => (
              <Link key={m.key} to={`/brands/${m.key}`} className="inline-flex min-h-[40px] items-center rounded-full border border-slate-200 px-3 text-sm font-semibold hover:border-pink-700">{m.name}</Link>
            ))}
          </div>
          <Link to={`/coverage?q=${encodeURIComponent(slug)}`} className={`${btn.cta} mt-3`}>Request this brand {"\u2192"}</Link>
        </Card>
      </Shell>
    );

  return (
    <Shell
      title={name}
      industry={industry}
      meta={{ title: `${name} notifications`, path: `/brands/${slug}` }}
      subtitle={[indLabel, chans, b.since_label ? `Tracked since ${b.since_label}` : "", sure ? `How sure we are: ${sure}` : ""].filter(Boolean).join(" \u00b7 ")}
      subtitleTip={sure ? <InfoTip tip="sure" label="What how sure means" /> : null}
      filters={<Switcher />}
      actions={
        <>
          {RUN7_WEB && isAuthenticated ? <StarButton brand={name} /> : null}
          <Link to={`/explore/compare?brands=${encodeURIComponent(slug)}`} className={btn.secondary}>+ Compare</Link>
          <Link to={`/watch/${slug}`} className={btn.primary}>Watch {name}</Link>
        </>
      }
    >
      <nav className="-mt-3 mb-4 text-sm text-slate-600" aria-label="Breadcrumb">
        <Link to="/brands" className={btn.link}>Brands</Link> <span aria-hidden="true">/</span> {indLabel} <span aria-hidden="true">/</span> <span className="text-slate-900">{name}</span>
      </nav>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <BrandMark src={ico} name={name} size={44} />
        {(sim.data?.members || []).length ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-600">Others in {indLabel.toLowerCase() || "this industry"}:</span>
            {sim.data.members.slice(0, 5).map((m) => (
              <Link key={m.key} to={`/brands/${m.key}`} className="inline-flex min-h-[36px] items-center rounded-full border border-slate-200 bg-white px-3 font-semibold text-slate-800 hover:border-pink-700">{m.name}</Link>
            ))}
          </div>
        ) : null}
      </div>
      {STRONGYES_WEB ? null : RUN7_WEB ? (
        isAuthenticated ? (
          <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="On this page">
            {SECTIONS.map((x) => (
              <a key={x.id} href={`#${x.id}`} className="inline-flex min-h-[44px] items-center whitespace-nowrap border-b-[3px] border-transparent px-3 text-sm font-semibold text-slate-600 hover:border-pink-300 hover:text-pink-800">{x.label}</a>
            ))}
          </nav>
        ) : null
      ) : (
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Brand views">
        {TABS.map((t, i) => (
          <span key={t} role="tab" aria-selected={i === 0} className={`inline-flex min-h-[44px] items-center whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold ${i === 0 ? "border-pink-700 text-pink-800" : "border-transparent text-slate-500"}`}>{t}</span>
        ))}
      </div>
      )}

      {isLoading ? <Skeleton h={300} /> : isAuthenticated ? (
        <SignedInPanels slug={slug} name={name} families={meta.data?.families || []} industryLabel={indLabel} tab={STRONGYES_WEB ? tab : ""} setTab={setTab} />
      ) : (
        <>
          <div className="mb-4">
            <Locked title={`${name} against its industry`} text={`Sign in free to see ${name} in one line, when it sends against ${indLabel.toLowerCase() || "its industry"}, its offers week by week for a year, a before-and-after of its pushes and its latest notifications word for word.`} />
          </div>
          <Card className="mt-4" title={`When ${indLabel.toLowerCase() || "its industry"} sends`} action={<Label kind="Observed" />}>
            {when.loading ? <Skeleton h={170} /> : live?.heat ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <Heatmap heat={live.heat} label={`${indLabel}: share of pushes by hour and weekday`} />
                <div>
                  <IndustryCurve heat={live.heat} label={indLabel || "Industry"} />
                  {live.busiest ? <p className="mt-2 text-sm text-slate-700">Industry busiest: <b>{hourBand(live.busiest.hour)}</b></p> : null}
                </div>
              </div>
            ) : <p className="text-sm text-slate-600">Timing for this industry is still building.</p>}
          </Card>
        </>
      )}
    </Shell>
  );
}
