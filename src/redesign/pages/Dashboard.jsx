// Redesign screen 1: Dashboard (artboard DashHome). Every figure comes from a live API route:
// - Insights for you: the industry's validated findings (/web/explore/overview?sector=) + its sending vs usual by week.
// - KPI cards: sending vs usual (8 weeks, overview weekly_index); offer, emoji and overnight shares with their real
//   8-week lines and the same weeks last year (+ how sure) from /web/redesign/industry/<key> (gaps 6 + 7). Without
//   that route (API flag off) the cards fall back to the overview / when figures.
// - Coming up: the next seasonal moment for this industry from past years (/web/redesign/moments, gap 16).
// - Your brands: the signed-in user's starred brands, each with its pace (/web/explore/pace) and figures
//   (/web/explore/brand). Signed out: one sign-in line, never sample rows.
// - Heatmap: /web/explore/when?sector= heat (share by hour and weekday).
// - Trending in: /web/explore/trending (status, growth vs a year ago, sparkline).
// - Latest: /web/recent-notifications?market= with the push tagger's Offer / Trigger rows (Inferred).
// - Signed in with followed brands (api BRAND_PROFILE_ENABLED): each row's busiest time from /web/brand-profile, a
//   "Your brands in one line" card (deterministic summary, Inferred) with a before/after pair (/web/brand-profile/pair),
//   and "Latest from your brands" (/web/brand-profile/pushes: any tracked brand, not only the first three stars).
// - Channel picker (WEBPUSH_CHANNEL): App push (default) / Web push / Email (opens Promotions). Web push shows the
//   industry's web push shares (/web/webpush/industry/<key>) and newest web pushes in browser frames
//   (/web/webpush/latest); blocks without web push figures yet say "Web push: being added".
import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell, { FilterPill, useIndustry } from "../Shell.jsx";
import { LoadError, BrandMark, Card, Chip, Eyebrow, Heatmap, HighlightBars, Label, Locked, PushCard, Skeleton, Spark, useGet, useIndustryData, useTags } from "../ui.jsx";
import { BeforeAfter } from "../brandViz.jsx";
import { dayName, daysUntil, findingsBeside, freshFirst, growthText, hourBand, hourText, latestIndex, liftText, mainTone, momentRow, noveltyReady, pct, ptsDelta, sameWindowKpis, shortDate, signed, statusWord, vsUsual, weekSeries, yearAgoText, yoyNote } from "../lib.js";
import { GAPS_WEB, RUN7_WEB, RUN8_WEB, RUN9_WEB, STRONGYES_WEB, TONE_HELD, WEBPUSH_CHANNEL } from "../../flags.js";
import { dayName, daysUntil, findingsBeside, growthText, hourBand, hourText, latestIndex, liftText, mainTone, momentRow, noveltyReady, pct, ptsDelta, sameWindowKpis, shortDate, signed, statusWord, vsUsual, weekSeries, yearAgoText, yoyNote } from "../lib.js";
import { GAPS_WEB, R9_RIVALS, RUN7_WEB, RUN8_WEB, STRONGYES_WEB, TONE_HELD, WEBPUSH_CHANNEL } from "../../flags.js";
import { QUIET_ROW_LINE, brandRowBlank } from "../run8.js";
import { longMark, noSummaryText, thinRowText } from "../run9.js";
import { CountryNote, CountrySelect, InfoTip, useBrandName, useClients, useCountry, useTier } from "../syui.jsx";
import { TZ_LABEL, withCountry } from "../strongyes.js";
import { useStarred } from "../../components/watch/useStarred";
import { brandSlug } from "../../nav.js";
import { btn } from "../../components/ui/tokens";
import { BeingAdded, ChannelPicker, WebFigures, WebLatest } from "../WebPush.jsx";
import { channelOf } from "../webpush.js";

function Kpi({ label, value, delta, deltaTone = "text-slate-600", spark, note, tip }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <p className="flex items-center gap-1 text-sm text-slate-600">{label}{tip ? <InfoTip tip={tip} label={`What ${label.toLowerCase()} means`} /> : null}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div>
          <p className="text-3xl font-bold tabular-nums tracking-tight text-slate-950">{value}</p>
          {delta ? <p className={`mt-1 text-[13px] font-semibold tabular-nums ${deltaTone}`}>{delta}</p> : null}
        </div>
        {spark ? <Spark values={spark} w={110} h={40} label={`${label}, last 8 weeks`} /> : null}
      </div>
      {note ? <p className="mt-2 text-[12px] text-slate-500">{note}</p> : null}
    </div>
  );
}

// AA figures (run 7 bug 36): green-800 / red-800 (5.6:1); the retired 700s were 3.4:1 and 4.2:1.
const toneOf = (n) => (n > 0 ? (STRONGYES_WEB ? "text-green-800" : "text-green-700") : n < 0 ? (STRONGYES_WEB ? "text-red-800" : "text-red-700") : "text-slate-600");

// "Your brands in one line": the first followed brand with a summary, its sentence and a before/after pair.
function BrandSummary({ names }) {
  const key = brandSlug(names[0] || "");
  const shown = useBrandName(names[0] || "");     // run 7 gaps: a client's key reads as the brand's name
  const prof = useGet(key ? `/web/brand-profile?brand=${encodeURIComponent(key)}` : "", { auth: true, skip: !key });
  const pairQ = useGet(prof.data?.has_pairs ? `/web/brand-profile/pair?brand=${encodeURIComponent(key)}` : "", { auth: true, skip: !prof.data?.has_pairs });
  const s = prof.data?.summary;
  if (prof.loading) return <Skeleton h={120} />;
  if (!s && R9_RIVALS) return <p className="mt-3 text-[15px] text-slate-700">{noSummaryText(GAPS_WEB ? shown : names[0])} <Link to={`/brands/${key}`} className={btn.link}>Open {GAPS_WEB ? shown : names[0]}</Link></p>;
  if (!s) return <p className="mt-3 text-[15px] text-slate-700">A one-line summary of {GAPS_WEB ? shown : names[0]} appears once it has sent enough in the last 8 weeks. <Link to={`/brands/${key}`} className={btn.link}>Open {GAPS_WEB ? shown : names[0]}</Link></p>;
  return (
    <div className="mt-3">
      <p className="text-[15px] font-semibold text-slate-950">
        <Link to={`/brands/${key}`} className="hover:text-pink-700">{prof.data.brand?.name || (GAPS_WEB ? shown : names[0])}</Link>: {s.text}
      </p>
      {pairQ.data?.pair ? <div className="mt-3"><BeforeAfter pair={pairQ.data.pair} /></div> : null}
    </div>
  );
}

// Summary card with no finding (STRONGYES_WEB, run 7 MOM-3): the same weeks last year in plain lines, the
// figures the tiles below show; a line is left out when last year's figure is not sure enough.
function yoyLines(K) {
  if (!K?.window || !K?.year_ago) return [];
  return [["offer", "Pushes with an offer"], ["emoji", "Pushes with an emoji"], ["overnight", "Sent overnight"]]
    .map(([k, label]) => ({ label, value: pct(K.window[k]), delta: yearAgoText(K.window[k], K.year_ago, k, { quiet: true, basis: GAPS_WEB }) }))
    .filter((l) => l.delta && l.value !== "\u2013");
}

function Insights({ overview, market, label, followed = [], K = null }) {
  if (overview.loading) return <div className="grid gap-4 lg:grid-cols-2"><Skeleton h={220} /><Skeleton h={220} /></div>;
  if (RUN7_WEB && overview.error) return <LoadError r={overview} />;
  const all = (overview.data?.findings || []).filter((f) => !f.market || f.market === market?.key);
  const finds = RUN7_WEB ? findingsBeside(all, K, { toneHeld: TONE_HELD }) : all;
  const weeks = (market?.weekly_index || []).filter((w) => Number.isFinite(w.index));
  const last = latestIndex(weeks);
  const ch = last ? vsUsual(last.index) : null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="flex flex-col">
        <div className="flex items-center justify-between gap-2">
          <Eyebrow>NotiFlow pick · sending</Eyebrow>
          <Label kind="Observed" />
        </div>
        <p className="mt-3 text-lg font-semibold text-slate-950">
          {last
            ? `${label} sent ${ch === 0 ? "about its usual amount" : `${Math.abs(ch)}% ${ch > 0 ? "more" : "less"} than in a usual week`} in the week of ${shortDate(last.week)}.`
            : `${label}: weekly figures are still building.`}
        </p>
        {weeks.length ? (
          <div className="mt-4">
            <HighlightBars
              label={`${label}: sending against the usual week, last ${weeks.length} weeks`}
              rows={weeks.map((w) => ({ label: w.week, short: shortDate(w.week).split(" ")[0], value: w.index, text: signed(vsUsual(w.index)) + " vs usual" }))}
              usual={100}
            />
            <p className="mt-2 flex items-center gap-1 text-[12px] text-slate-600">Each bar is a week; the dashed line is the industry{"\u2019"}s usual week. Highlighted: the latest.<InfoTip tip="usual" label="What the usual week means" /></p>
          </div>
        ) : null}
        <Link to={`/industries/${market?.key || ""}`} className={`${btn.cta} mt-auto`}>Open the industry {"\u2192"}</Link>
      </Card>
      <Card className="flex flex-col">
        <div className="flex items-center justify-between gap-2">
          <Eyebrow>{followed.length ? "Summary · your brands" : "Summary · vs last year"}</Eyebrow>
          <Label kind={followed.length ? "Inferred" : "Observed"} />
        </div>
        {followed.length ? <BrandSummary names={followed} /> : null}
        {followed.length ? null : finds.length ? (
          <ul className="mt-3 space-y-3">
            {finds.slice(0, 2).map((f) => (
              <li key={f.text} className="rounded-xl bg-slate-50 p-3 text-[15px] text-slate-800">{f.text}</li>
            ))}
          </ul>
        ) : STRONGYES_WEB && yoyLines(K).length ? (
          <ul className="mt-3 space-y-2">
            {yoyLines(K).map((l) => (
              <li key={l.label} className="rounded-xl bg-slate-50 p-3 text-[15px] text-slate-800"><span className="font-semibold text-slate-950">{l.label}:</span> {l.value}, {l.delta}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[15px] text-slate-700">{RUN7_WEB && all.length ? `The figures below set ${label.toLowerCase()}\u2019s last 8 weeks against the same weeks last year.` : `No change against the same weeks last year passed our checks for ${label.toLowerCase()} this period.`}</p>
        )}
        <Link to="/trends" className={`${btn.cta} mt-auto`}>See what{"\u2019"}s trending {"\u2192"}</Link>
      </Card>
    </div>
  );
}

function BrandRow({ name, families }) {
  const key = brandSlug(name);
  const pace = useGet(`/web/explore/pace?brand=${encodeURIComponent(name)}`, { auth: true });
  const fig = useGet(`/web/explore/brand?brand=${encodeURIComponent(key)}`, { auth: true });
  const weeks = (pace.data?.weeks || []).slice(-8);
  const p = pace.data?.pace;
  const change = Number.isFinite(p?.pct) ? p.pct : null;
  const status = statusWord(change, { isNew: pace.data?.status === "new" });
  const prof = useGet(`/web/brand-profile?brand=${encodeURIComponent(key)}`, { auth: true });
  const F = fig.data?.figures || {};
  const busy = prof.data?.timing?.busiest;
  const label = useBrandName(name);
  const shown = GAPS_WEB ? fig.data?.brand?.name || prof.data?.brand?.name || label : name;
  // run 8 (R8-6): a quiet brand (no figures in the last 8 weeks) gets one plain line, never "– – – –"
  const quiet = RUN8_WEB && !pace.loading && !fig.loading && !prof.loading && brandRowBlank({ figures: F, change, busy });
  // run 9 (R9-5): a brand thin even over 26 weeks shows the thin-brand line with its latest push, word for word
  const latest = useGet(quiet && R9_RIVALS ? `/web/brand-profile/pushes?brand=${encodeURIComponent(key)}&limit=1` : "", { auth: true, skip: !(quiet && R9_RIVALS) });
  const mark = longMark(fig.data);
  if (quiet && R9_RIVALS)
    return (
      <tr className="border-t border-slate-100" data-thin-brand>
        <th scope="row" className="py-2.5 pr-3 text-left font-medium">
          <Link to={`/brands/${key}`} className="inline-flex items-center gap-2 hover:text-pink-700">
            <BrandMark src={fig.data?.brand?.icon} name={shown} size={28} />
            <span className="truncate">{shown}</span>
          </Link>
        </th>
        <td colSpan={TONE_HELD ? 5 : 6} className="py-2.5 text-[13px] text-slate-700">
          {latest.loading ? null : thinRowText(shown, latest.data?.notifications?.[0])}{" "}
          <Link to={`/brands/${key}#notifications`} className={btn.link}>See what it sent</Link>
        </td>
      </tr>
    );
  if (quiet)
    return (
      <tr className="border-t border-slate-100" data-quiet-brand>
        <th scope="row" className="py-2.5 pr-3 text-left font-medium">
          <Link to={`/brands/${key}`} className="inline-flex items-center gap-2 hover:text-pink-700">
            <BrandMark src={fig.data?.brand?.icon} name={shown} size={28} />
            <span className="truncate">{shown}</span>
          </Link>
        </th>
        <td colSpan={TONE_HELD ? 5 : 6} className="py-2.5 text-[13px] text-slate-700">
          {QUIET_ROW_LINE}{" "}
          <Link to={`/brands/${key}`} className={btn.link}>See its latest pushes</Link>
        </td>
      </tr>
    );
  return (
    <tr className="border-t border-slate-100">
      <th scope="row" className="py-2.5 pr-3 text-left font-medium">
        <Link to={`/brands/${key}`} className="inline-flex items-center gap-2 hover:text-pink-700">
          <BrandMark src={fig.data?.brand?.icon} name={shown} size={28} />
          <span className="truncate">{shown}</span>
        </Link>
      </th>
      <td className="py-2.5 pr-3"><Spark values={weeks.map((w) => (Number.isFinite(w.pct) ? 100 + w.pct : null))} w={90} h={24} area={false} /></td>
      <td className={`py-2.5 pr-3 text-right tabular-nums font-semibold ${toneOf(change)}`}>{change == null ? "\u2013" : signed(change)}</td>
      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums">{busy ? `${dayName(busy.weekday)} ${hourText(busy.hour)}` : "\u2013"}</td>
      <td className="py-2.5 pr-3 text-right tabular-nums">{F.withheld ? "\u2013" : pct(F.offer)}{mark && !F.withheld ? <span className="block text-[11px] font-normal text-slate-500" title="This brand sends now and then: its figures cover the last 26 weeks (how sure we are: low)">{mark}, how sure: low</span> : null}</td>
      {TONE_HELD ? null : <td className="py-2.5 pr-3">{(!F.withheld && mainTone(F.tone, families)) || "\u2013"}</td>}
      <td className="py-2.5"><Chip status={status} /></td>
    </tr>
  );
}

function YourBrands({ families, clientBrands = null }) {
  const { isAuthenticated, isLoading } = useAuth0();
  const starred = useStarred();
  if (isLoading) return <Skeleton h={180} />;
  if (!isAuthenticated)
    return <Locked title="Follow your rivals here" text={`Sign in free and star up to three brands: each gets its week against its usual, offer share${TONE_HELD ? "" : ", main tone"} and a status.`} />;
  if (!clientBrands && starred.loading) return <Skeleton h={180} />;
  const list = clientBrands || starred.brands || [];
  if (clientBrands && !list.length)
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-700">
        No brands in this client yet. <Link to="/clients" className={btn.link}>Add up to five</Link>.
      </div>
    );
  if (!list.length)
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-700">
        No brands followed yet. <Link to="/brands" className={btn.link}>Find a brand</Link> and tap its star.
      </div>
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="text-left text-[12px] font-semibold uppercase tracking-wide text-slate-500">
            <th className="pb-2 pr-3 font-semibold">Brand</th>
            <th className="pb-2 pr-3 font-semibold">8 weeks</th>
            <th className="pb-2 pr-3 text-right font-semibold">vs usual</th>
            <th className="pb-2 pr-3 font-semibold">Busiest</th>
            <th className="pb-2 pr-3 text-right font-semibold">Offers</th>
            {TONE_HELD ? null : <th className="pb-2 pr-3 font-semibold">Main tone</th>}
            <th className="pb-2 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {list.slice(0, 8).map((n) => (
            <BrandRow key={n} name={n} families={families} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Trending({ industry, cc = "" }) {
  // Rising and seasonal terms (tab=trending). The novelty list joins only once its detector is validated (noveltyReady).
  // STRONGYES_WEB: the country filter goes to trending's own country parameter (`market`).
  const mk = cc ? `&market=${cc}` : "";
  // Persona run 9 (R9-19): the last 14 days (to the data date), not the last full week, so a passed moment never leads.
  const win = RUN9_WEB ? "&window=day" : "";
  const tr = useGet(`/web/explore/trending?tab=trending${win}${mk}`);
  const sectors = tr.data?.filters?.sectors?.map((s) => s.key) || [];
  const inIndustry = sectors.includes(industry.key);
  const tr2 = useGet(`/web/explore/trending?tab=trending&sector=${industry.key}${win}${mk}`, { skip: !inIndustry });
  // an industry with no last-14-days slice yet keeps its last full week
  const needWeek = !!win && inIndustry && !!tr2.data && !(tr2.data.items || []).length;
  const tr2w = useGet(`/web/explore/trending?tab=trending&sector=${industry.key}${mk}`, { skip: !needWeek });
  const nov = useGet(`/web/explore/trending?tab=new${inIndustry ? `&sector=${industry.key}` : ""}${mk}`);
  const d = inIndustry ? (needWeek ? tr2w.data : tr2.data) : tr.data;
  const items = freshFirst([...(noveltyReady(nov.data) ? nov.data.items : []), ...(d?.items || [])]).slice(0, 4);
  if (tr.loading || (inIndustry && tr2.loading) || (needWeek && tr2w.loading)) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={150} />)}</div>;
  if (!items.length) return <p className="text-sm text-slate-600">{d?.empty_line || "Nothing new has spread across enough brands yet."}</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((t) => (
        <Link key={t.term_id} to={`/explore/trending/${encodeURIComponent(t.term_id)}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)] hover:border-pink-300">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-base font-semibold text-slate-950">{t.term}</p>
            <p className={`flex-none text-sm font-bold tabular-nums ${STRONGYES_WEB ? "text-green-800" : "text-green-700"}`}>{growthText(t)}</p>
          </div>
          <Spark values={t.spark} w={200} h={44} className="mt-2 w-full" />
          <p className="mt-2 text-[13px] text-slate-600">{t.status === "new" ? `First seen ${shortDate(t.first_seen)}` : "vs its usual share"}</p>
          <div className="mt-2"><Chip status={t.status_label} /></div>
        </Link>
      ))}
    </div>
  );
}

// Latest from the followed brands: up to 4 brands, newest push of each first (GET /web/brand-profile/pushes).
function BrandLatest({ name }) {
  const key = brandSlug(name);
  const r = useGet(`/web/brand-profile/pushes?brand=${encodeURIComponent(key)}&limit=2`, { auth: true });
  const rows = r.data?.notifications || [];
  const tags = useTags(rows, 2);
  if (r.loading) return <Skeleton h={170} />;
  return rows.map((n) => <PushCard key={n.id} n={n} tags={tags[n.id]} />);
}

// The next seasonal moment this industry shows up in, from past years (gap 16). Hidden when the route is off.
function comingLine(row, label) {
  const lt = liftText(row.lift);
  const send = lt === "As usual" ? "about its usual amount" : row.lift >= 1 ? lt + " its usual day" : lt + " against a usual day";
  const off = row.offers?.moment != null ? ", with an offer in " + pct(row.offers.moment) + " of pushes (usually " + pct(row.offers.usual) + ")" : "";
  return "In past years " + label.toLowerCase() + " sent " + send + off + ". How sure we are: " + row.sure + ".";
}

function ComingUp({ industry }) {
  const r = useGet("/web/redesign/moments");
  const list = (r.data?.moments || []).filter((m) => (daysUntil(m.next_date) ?? -1) >= 0);
  const m = list.find((x) => x.industries?.some((i) => i.key === industry.key)) || list[0];
  if (!m) return null;
  const row = momentRow(m, industry.key);
  const d = daysUntil(m.next_date);
  return (
    <section aria-labelledby="coming" className="mb-6">
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><Eyebrow>Coming up · in {d} day{d === 1 ? "" : "s"}</Eyebrow><Label kind="Observed" /></div>
          <h2 id="coming" className="mt-1 text-lg font-semibold text-slate-950">{m.name}, {shortDate(m.next_date)}</h2>
          <p className="mt-1 text-sm text-slate-700">{row?.key === industry.key ? comingLine(row, row.label) : m.summary}{row?.key === industry.key ? <InfoTip tip="sure" label="What how sure means" /> : null}</p>
        </div>
        <Link to={"/moments/" + m.key + "?industry=" + industry.key} className={btn.secondary}>Open the moment</Link>
      </Card>
    </section>
  );
}

function Latest({ industry, cc = "" }) {
  const r = useGet(withCountry(`/web/recent-notifications?limit=4&market=${industry.key}`, cc));
  const list = r.data?.market === industry.key ? r.data.notifications || [] : [];
  const tags = useTags(list, 4);
  if (r.loading) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={170} />)}</div>;
  if (!list.length) return <p className="text-sm text-slate-600">No new notifications in this industry in the last few hours.</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {list.map((n) => <PushCard key={n.id} n={n} tags={tags[n.id]} />)}
    </div>
  );
}

export default function Dashboard() {
  const industry = useIndustry();
  const { isAuthenticated, isLoading } = useAuth0();
  const starred = useStarred();
  const country = useCountry();
  const cc = country.cc;
  const tier = useTier();
  const clients = useClients();
  const client = tier.agency ? clients.active : null;     // Agency: the chosen client's brands
  const followed = isAuthenticated ? (client ? client.brands : starred.brands || []).slice(0, 4) : [];
  const k = industry.key;
  const meta = useGet("/web/explore/meta");
  const overview = useGet(k ? withCountry(`/web/explore/overview?sector=${k}`, cc) : "", { skip: !k });
  const when = useGet(k ? withCountry(`/web/explore/when?sector=${k}`, cc) : "", { skip: !k });
  const market = (overview.data?.markets || []).find((m) => m.key === k);
  const weeks = (market?.weekly_index || []).filter((w) => Number.isFinite(w.index));
  const last = latestIndex(weeks);
  const ch = last ? vsUsual(last.index) : null;
  const live = when.data?.live;
  const ya = when.data?.year_ago;
  const label = industry.label || "This industry";
  const dataTo = meta.data?.data_to;
  const ind = useIndustryData(k);
  // one window for the tiles and the summary finding beside them (live bug 31 Dec: 34% tile next to a 38% finding)
  const K = sameWindowKpis(ind.data?.kpis, market, dataTo);
  const [params, setParams] = useSearchParams();
  const channel = WEBPUSH_CHANNEL ? channelOf(params.get("channel")) : "mobile";
  const web = channel === "web";
  const setChannel = (c) => {
    const next = new URLSearchParams(params);
    if (c === "mobile") next.delete("channel");
    else next.set("channel", c);
    setParams(next, { replace: true });
  };

  return (
    <Shell
      title="Dashboard"
      subtitle={STRONGYES_WEB ? `${label} · ${WEBPUSH_CHANNEL ? (web ? "web push" : "app push") : "mobile push"} · last 8 weeks${dataTo ? ` to ${shortDate(dataTo)}` : ""} · ${TZ_LABEL}` : `${label} · last 8 weeks${dataTo ? ` · data to ${shortDate(dataTo)}` : ""}`}
      industry={industry}
      filters={STRONGYES_WEB ? <>{WEBPUSH_CHANNEL ? <ChannelPicker value={channel} onChange={setChannel} industryKey={k} /> : null}<CountrySelect country={country} /></> : <><FilterPill>Last 8 weeks</FilterPill><FilterPill>Mobile push</FilterPill></>}
      actions={
        STRONGYES_WEB && !isLoading && !isAuthenticated ? (
          <>
            <Link to={`/industries/${k}`} className={btn.secondary}>Open industry report</Link>
            <Link to="/auth?next=%2Fdashboard" className={btn.primary}>Start free</Link>
          </>
        ) : <Link to={`/industries/${k}`} className={btn.primary}>Open industry report</Link>
      }
      meta={{ title: "Dashboard", path: "/dashboard", noindex: true }}
    >
      <CountryNote cc={cc} body={overview.data} meta={meta.data} />
      <section aria-labelledby="ins" className="mb-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="ins" className="text-lg font-semibold text-slate-900">Insights for you</h2>
          <Link to="/insights" className={btn.link}>All insights</Link>
        </div>
        {web ? <BeingAdded what={`for ${label.toLowerCase()}: weekly web push sending against the usual week appears once enough sites in it have history. The shares below are live where the industry has enough sites.`} /> : <Insights overview={overview} market={market} label={label} followed={followed} K={K} />}
      </section>

      <section aria-label="Key figures" className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {web ? <WebFigures k={k} label={label} Tile={Kpi} /> : overview.loading || when.loading || ind.loading ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} h={130} />)
        ) : (
          <>
            <Kpi tip="usual" label="Sending vs usual" value={ch == null ? "\u2013" : signed(ch)} delta={last ? `week of ${shortDate(last.week)}` : ""} deltaTone={toneOf(ch)} spark={weeks.map((w) => w.index)} note="8 weeks, against the usual week" />
            <Kpi label="Pushes with an offer" value={pct(K?.window?.offer ?? market?.offer)} delta={K ? yearAgoText(K.window.offer, K.year_ago, "offer", { quiet: STRONGYES_WEB, basis: GAPS_WEB }) : overview.data?.tiles?.offer?.year_ago != null ? ptsDelta(overview.data.tiles.offer.value, overview.data.tiles.offer.year_ago) : ""} spark={K ? weekSeries(K.weeks, "offer") : null} note={STRONGYES_WEB ? "Average brand, 8 weeks" : "Price, % off or code, average brand, 8 weeks"} tip={STRONGYES_WEB ? "pts" : undefined} />
            <Kpi label="Sent overnight" value={pct(K?.window?.overnight ?? live?.quiet_share)} delta={K ? yearAgoText(K.window.overnight, K.year_ago, "overnight", { quiet: STRONGYES_WEB, basis: GAPS_WEB }) : ya?.quiet_share != null ? ptsDelta(live?.quiet_share, ya.quiet_share) : ""} spark={K ? weekSeries(K.weeks, "overnight") : null} note={STRONGYES_WEB ? "23:00 to 06:59 UK & Irish time, 8 weeks" : "23:00 to 06:59, 8 weeks"} tip={STRONGYES_WEB ? "overnight" : undefined} />
            <Kpi label="Pushes with an emoji" value={pct(K?.window?.emoji ?? market?.emoji)} delta={K ? yearAgoText(K.window.emoji, K.year_ago, "emoji", { quiet: STRONGYES_WEB, basis: GAPS_WEB }) : overview.data?.tiles?.emoji?.year_ago != null ? ptsDelta(overview.data.tiles.emoji.value, overview.data.tiles.emoji.year_ago) : ""} spark={K ? weekSeries(K.weeks, "emoji") : null} note="Average brand, 8 weeks" />
          </>
        )}
      </section>
      {yoyNote(K?.year_ago, GAPS_WEB) ? <p className="-mt-4 mb-6 text-[13px] text-slate-600">{yoyNote(K.year_ago, GAPS_WEB)}</p> : null}

      <div className="mb-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title={client ? `${client.name}: brands` : "Your brands"} labelledBy="yb" action={client ? <Link to="/clients" className={btn.link}>Edit clients</Link> : <Link to="/brands" className={btn.link}>Find brands</Link>}>
          <YourBrands families={meta.data?.families || []} clientBrands={client ? client.brands : null} />
        </Card>
        <Card title={`When ${label.toLowerCase()} sends`} labelledBy="when" action={<Label kind="Observed" />}>
          {web ? <BeingAdded what={`for ${label.toLowerCase()}: web push timing by hour and weekday.`} /> : RUN7_WEB && when.error ? <LoadError r={when} /> : when.loading ? <Skeleton h={170} /> : live?.heat ? (
            <>
              <Heatmap heat={live.heat} label={`${label}: share of pushes by hour and weekday`} />
              {live.busiest ? (
                <p className="mt-3 text-sm text-slate-700">
                  Busiest: <b className="text-slate-950">{dayName(live.busiest.weekday, true)}, {hourBand(live.busiest.hour)}</b>
                </p>
              ) : null}
            </>
          ) : <p className="text-sm text-slate-600">Timing for this industry is still building.</p>}
        </Card>
      </div>

      <ComingUp industry={industry} />

      <section aria-labelledby="trend" className="mb-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="trend" className="text-lg font-semibold text-slate-900">Trending in {label.toLowerCase()}</h2>
          <Link to="/trends" className={btn.link}>All trends</Link>
        </div>
        <Trending industry={industry} cc={cc} />
      </section>

      {followed.length ? (
        <section aria-labelledby="latest-yours" className="mb-6">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="latest-yours" className="text-lg font-semibold text-slate-900">Latest from your brands</h2>
            <Label kind="Observed" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {followed.map((n) => <BrandLatest key={n} name={n} />)}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="latest">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="latest" className="text-lg font-semibold text-slate-900">Latest in {label.toLowerCase()}{web ? " · web push" : ""}</h2>
          <Link to="/notifications" className={btn.link}>Open in Notifications</Link>
        </div>
        {web ? <WebLatest k={k} label={label} cc={cc} /> : <Latest industry={industry} cc={cc} />}
        <p className="mt-4 text-[12px] text-slate-500">NotiFlow shows what brands send: timing, wording and offers. Figures are shares and changes, never counts.</p>
      </section>
    </Shell>
  );
}
