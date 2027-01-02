// Redesign screen 3: Industries (artboard DashIndustry), /industries and /industries/<key>. Live sources:
// - Inner list: every live industry with its latest week against the usual week (/web/explore/overview weekly_index).
// - Header: label, data window and how sure we are (live data + 52-week history = high).
// - 5 rate cards: offer, emoji and question share (overview markets + sector tiles), overnight share and busiest hour
//   (/web/explore/when?sector=).
// - Sending over 52 weeks against the usual week, gaps left as gaps (overview trend_52w + its breaks).
// - Signed in: tone mix (/web/explore/tone?sector=, Inferred) and brand cards A-Z from the industry's published
//   rankings (/web/explore/rankings: names only, re-sorted A-Z, never by volume), each with its own figures.
// - /web/redesign/industry/<key> (gaps 7 + 13): each rate card against the same weeks last year (+ how sure), offer
//   share by week this year vs last (one axis, last year dashed), leading triggers (push model, Inferred).
// - /web/redesign/industry/<key>/brands (gap 14): signed out, 8 brands A to Z with bands (decision 47).
// - /web/redesign/moments: the seasonal moments this industry moves on (gap 16).
// - By channel (WEBPUSH_CHANNEL): App push / Web push side by side (/web/webpush/industry/<key>) and the email status.
import React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell, { useIndustry } from "../Shell.jsx";
import { LoadError, BrandMark, Card, Chip, DualLine, HBars, Label, Locked, Skeleton, Spark, useGet, useIndustryData } from "../ui.jsx";
import { hourBand, hourText, industryState, latestIndex, liftText, mainTone, pct, publicBrandsView, sameWindowKpis, shortDate, signed, statusWord, sureFromWeeks, triggerNotes, validatedTriggers, vsUsual, weekSeries, yearAgoText, yoyNote } from "../lib.js";
import { DATA_CONTRACT, GAPS_WEB, RUN7_WEB, RUN9_WEB, STRONGYES_WEB, TONE_HELD, WEBPUSH_CHANNEL } from "../../flags.js";
import { CountryNote, CountrySelect, InfoTip, useCountry } from "../syui.jsx";
import { TZ_LABEL, withCountry } from "../strongyes.js";
import { btn } from "../../components/ui/tokens";
import { ChannelSplit } from "../WebPush.jsx";

function Rate({ label, value, note, delta, spark, tip }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <p className="flex items-center gap-1 text-sm text-slate-600">{label}{tip ? <InfoTip tip={tip} label={`What ${label.toLowerCase()} means`} /> : null}</p>
      <div className="mt-1 flex items-end justify-between gap-2">
        <p className="text-2xl font-bold tabular-nums tracking-tight text-slate-950">{value}</p>
        {spark ? <Spark values={spark} w={70} h={28} area={false} label={label + ", 8 weeks"} /> : null}
      </div>
      {delta ? <p className="mt-1 text-[12px] font-semibold tabular-nums text-slate-700">{delta}</p> : null}
      {note ? <p className={`mt-1 text-[12px] ${STRONGYES_WEB ? "text-slate-600" : "text-slate-500"}`}>{note}</p> : null}
    </div>
  );
}

const TRIGGER_SCOPE = "retail";
// Offer share by week, this year against the same weeks a year earlier, and the leading triggers.
function OffersAndTriggers({ data, label }) {
  const ob = data?.offers_by_week;
  const tr = data?.triggers;
  if (!ob && !tr) return null;
  const rows = (ob?.this_year || []).map((w, i) => ({ label: w.week, a: w.share, b: ob.last_year?.[i]?.share }));
  return (
    <div className="mb-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
      <Card title="Offer share by week" action={<Label kind="Observed" />}>
        {ob ? <DualLine rows={rows} label={label + ": share of pushes with an offer each week, this year and the same weeks last year"} /> : <p className="text-sm text-slate-600">Still building.</p>}
        <p className="mt-2 text-[12px] text-slate-500">{ob?.line || ""} Average brand, each brand counts once.</p>
      </Card>
      <Card title="Leading triggers" action={<Label kind="Inferred" />}>
        {/* Persona run 9 (R9-20): the trigger models were checked on shopping pushes; elsewhere (news: "Urgency 0%")
            the card says where they apply instead of printing shares (RUN9_WEB). */}
        {RUN9_WEB && data?.key && data.key !== TRIGGER_SCOPE ? (
          <p className="text-sm text-slate-700">
            Triggers (urgency, social proof, reward) are read for shopping &amp; beauty pushes, where NotiFlow&rsquo;s push model was checked.{" "}
            <Link to={`/industries/${TRIGGER_SCOPE}`} className="font-semibold text-pink-700 hover:underline">See them for shopping &amp; beauty</Link>
          </p>
        ) : (RUN7_WEB ? validatedTriggers(tr?.triggers) : tr?.triggers)?.length ? (
          <>
            <HBars rows={(RUN7_WEB ? validatedTriggers(tr.triggers) : tr.triggers).slice(0, 6)} label={label + ": share of pushes with each trigger"} />
            <p className="mt-3 text-[12px] text-slate-500">
              {RUN7_WEB
                ? `Read from the words of each push by NotiFlow\u2019s push model, a trained classifier checked against hand-labelled pushes. Each brand counts once. Last 8 weeks.${STRONGYES_WEB ? " A push can carry more than one trigger, or none, so the bars don\u2019t add up to 100%." : ""}${triggerNotes(validatedTriggers(tr.triggers)) ? " " + triggerNotes(validatedTriggers(tr.triggers)) : ""}`
                : `${tr.line} Last 8 weeks.`}
            </p>
          </>
        ) : <p className="text-sm text-slate-600">Trigger figures for this industry are still building.</p>}
      </Card>
    </div>
  );
}

// Signed out: up to 8 brands of the industry, A to Z, with bands (how often, when, offers). Never ranked by volume.
// No brands from the API (flag off, none yet): the sign-in box instead. Never both (the box repeated the grid).
function PublicBrands({ k, label }) {
  const r = useGet(k ? "/web/redesign/industry/" + k + "/brands" : "", { skip: !k });
  const list = r.data?.brands || [];
  const view = publicBrandsView({ loading: r.loading, count: list.length });
  if (view === "loading") return <Skeleton h={160} />;
  if (view === "locked") return <Locked title={`Brands in ${label.toLowerCase()}`} text={TONE_HELD ? "Sign in free to see this industry's brands A to Z, each with its week, busiest hour and offers." : "Sign in free to see this industry's leading tones and its brands A to Z, each with its week, busiest hour, offers and tone."} />;
  return (
    <section aria-labelledby="pub-brands" className="mb-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 id="pub-brands" className="text-lg font-semibold text-slate-900">Brands in {label.toLowerCase()}, A to Z</h2>
        <Label kind="Observed" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {list.map((b) => (
          <Link key={b.key} to={"/brands/" + b.key} className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)] hover:border-pink-300">
            <div className="flex items-center gap-2.5">
              <BrandMark src={b.icon} name={b.name} size={30} />
              <p className="min-w-0 flex-1 truncate font-semibold text-slate-950">{b.name}</p>
            </div>
            {b.bands ? (
              <dl className="mt-3 space-y-1 text-[12px]">
                <div className="flex justify-between gap-2"><dt className="text-slate-500">Sends</dt><dd className="font-semibold text-slate-900">{b.bands.cadence || "\u2013"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-500">Busiest</dt><dd className="font-semibold text-slate-900">{b.bands.daypart || "\u2013"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-slate-500">Offers</dt><dd className="font-semibold text-slate-900">{b.bands.offers || "\u2013"}</dd></div>
              </dl>
            ) : null}
          </Link>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-slate-500">{r.data.few ? r.data.few_line + ". " : ""}{r.data.line} <Link to="/brands" className={btn.link}>Find any brand</Link></p>
    </section>
  );
}

// The seasonal moments this industry moves on, from past years.
function IndustryMoments({ k, label }) {
  const r = useGet("/web/redesign/moments");
  const rows = (r.data?.moments || []).map((m) => ({ m, i: (m.industries || []).find((x) => x.key === k) })).filter((x) => x.i && x.i.sure !== "low");
  if (!rows.length) return null;
  return (
    <Card className="mb-4" title={"Moments for " + label.toLowerCase()} action={<Link to={"/moments?industry=" + k} className={btn.link}>All moments</Link>}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {rows.map(({ m, i }) => (
          <Link key={m.key} to={"/moments/" + m.key + "?industry=" + k} className="rounded-xl border border-slate-200 p-3 hover:border-pink-300">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-pink-800">{shortDate(m.next_date)}</p>
            <p className="mt-0.5 font-semibold text-slate-950">{m.name}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{liftText(i.lift)}</p>
            <p className="text-[12px] text-slate-600">{i.lift >= 1 ? "its usual day" : "against a usual day"}{i.offers?.moment != null ? ", offers " + pct(i.offers.moment) + " (usually " + pct(i.offers.usual) + ")" : ""}</p>
            <p className="mt-1 text-[11px] text-slate-500">How sure we are: {i.sure}</p>
          </Link>
        ))}
      </div>
    </Card>
  );
}

// The 52-week line: index against the usual week (100), gaps drawn as gaps, the usual week as a dashed rule.
function YearLine({ rows }) {
  const W = 640, H = 150, pad = 8;
  const vals = rows.map((r) => (Number.isFinite(r.index) ? r.index : null));
  const ok = vals.filter((v) => v != null);
  if (ok.length < 4) return <p className="text-sm text-slate-600">Not enough weeks yet.</p>;
  const mx = Math.max(130, ...ok), mn = Math.min(70, ...ok);
  const y = (v) => H - pad - ((v - mn) / (mx - mn)) * (H - 2 * pad);
  const x = (i) => (i / (rows.length - 1)) * W;
  let d = "";
  let pen = false;
  vals.forEach((v, i) => {
    if (v == null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
    pen = true;
  });
  const months = rows.map((r, i) => ({ i, m: r.week?.slice(5, 7), d: r.week })).filter((r, i, a) => i === 0 || r.m !== a[i - 1].m);
  return (
    <figure aria-label="Sending each week against the industry's usual week, last 52 weeks">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" x2={W} y1={y(100)} y2={y(100)} stroke="#94A3B8" strokeDasharray="5 4" />
        <path d={d} fill="none" stroke="#F53F85" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      <div className="relative mt-1 h-4 text-[11px] text-slate-500" aria-hidden="true">
        {months.filter((_, k) => k % 2 === 0).map((m) => (
          <span key={m.d} className="absolute" style={{ left: `${(m.i / (rows.length - 1)) * 100}%` }}>{shortDate(m.d).split(" ")[1]}</span>
        ))}
      </div>
      {STRONGYES_WEB ? (
        <figcaption className="mt-2 flex items-start gap-1 text-[13px] text-slate-700">
          {DATA_CONTRACT ? (
            <span>Dashed line: the usual week. Gaps in the line are weeks with no recent data for this period, or weeks that can{"\u2019"}t be compared fairly. We leave a gap rather than guess.</span>
          ) : (
            <span>Dashed line: the usual week. Gaps in the line are weeks we leave out: our collection paused from April to October 2026, and a few weeks can{"\u2019"}t be compared fairly. We leave a gap rather than guess.</span>
          )}
          <InfoTip tip="gaps" label="Why the line has gaps" />
        </figcaption>
      ) : <figcaption className="mt-2 text-[12px] text-slate-500">Dashed line: the usual week. Breaks are weeks with no figures.</figcaption>}
    </figure>
  );
}

function BrandCard({ k, b, families }) {
  const fig = useGet(`/web/explore/brand?brand=${encodeURIComponent(k)}`, { auth: true });
  const pace = useGet(`/web/explore/pace?brand=${encodeURIComponent(b.name)}`, { auth: true });
  const F = fig.data?.figures || {};
  const weeks = (pace.data?.weeks || []).slice(-8);
  const change = Number.isFinite(pace.data?.pace?.pct) ? pace.data.pace.pct : null;
  return (
    <Link to={`/brands/${k}`} className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)] hover:border-pink-300">
      <div className="flex items-center gap-2.5">
        <BrandMark src={b.icon} name={b.name} size={30} />
        <p className="min-w-0 flex-1 truncate font-semibold text-slate-950">{b.name}</p>
        <Chip status={statusWord(change, { isNew: pace.data?.status === "new" })} />
      </div>
      <Spark values={weeks.map((w) => (Number.isFinite(w.pct) ? 100 + w.pct : null))} w={220} h={36} className="mt-3 w-full" label={`${b.name}, 8 weeks`} />
      <dl className={`mt-2 grid ${TONE_HELD ? "grid-cols-2" : "grid-cols-3"} gap-2 text-[12px]`}>
        <div><dt className="text-slate-500">Busiest</dt><dd className="font-semibold tabular-nums text-slate-900">{F.withheld ? "\u2013" : hourText(F.peak_hour)}</dd></div>
        <div><dt className="text-slate-500">Offers</dt><dd className="font-semibold tabular-nums text-slate-900">{F.withheld ? "\u2013" : pct(F.offer)}</dd></div>
        {TONE_HELD ? null : <div><dt className="text-slate-500">Tone</dt><dd className="truncate font-semibold text-slate-900">{(!F.withheld && mainTone(F.tone, families)) || "\u2013"}</dd></div>}
      </dl>
    </Link>
  );
}

function SignedIn({ k, families }) {
  const tone = useGet(`/web/explore/tone?sector=${k}`, { auth: true, skip: TONE_HELD });
  const rank = useGet(`/web/explore/rankings?market=${k}`, { auth: true });
  const brands = Object.entries(rank.data?.brands || {}).filter(([, b]) => !b.market || b.market === k).sort((a, b) => a[1].name.localeCompare(b[1].name)).slice(0, 12);
  // /web/explore/tone: live.families [{key, share}] (free: top families, shares to the nearest 5 points)
  const rows = (tone.data?.live?.families || []).filter((f) => Number.isFinite(f.share)).map((f) => [f.key, f.share]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mx = Math.max(0.0001, ...rows.map((r) => r[1]));
  return (
    <>
      {TONE_HELD ? null : (
      <Card className="mb-4" title="Leading tones" action={<Label kind="Inferred" />}>
        {tone.loading ? <Skeleton h={120} /> : rows.length ? (
          <ul className="space-y-2">
            {rows.map(([f, v]) => (
              <li key={f} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm">
                <span className="truncate text-slate-700">{(families.find((x) => x.key === f) || {}).label || f}</span>
                <span className="h-3 rounded bg-slate-100"><span className="block h-3 rounded bg-pink-500" style={{ width: `${(v / mx) * 100}%` }} /></span>
                <span className="text-right tabular-nums font-semibold">{pct(v)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-600">Tone figures for this industry are still building.</p>}
      </Card>
      )}
      <section aria-labelledby="ind-brands">
        <h2 id="ind-brands" className="mb-3 text-lg font-semibold text-slate-900">Brands, A to Z</h2>
        {RUN7_WEB && rank.error ? <LoadError r={rank} /> : rank.loading ? <Skeleton h={160} /> : brands.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {brands.map(([key, b]) => <BrandCard key={key} k={key} b={b} families={families} />)}
          </div>
        ) : <p className="text-sm text-slate-600">No brand passed this period{"\u2019"}s checks yet. <Link to="/brands" className={btn.link}>Find a brand</Link></p>}
        <p className="mt-3 text-[12px] text-slate-500">Never ordered by volume. <Link to="/brands" className={btn.link}>Find any brand</Link></p>
      </section>
    </>
  );
}

// Live bug 2026-12-31 (b): /industries/travel rendered "Industry" with every tile a dash. A market on the one list with
// no live push figures yet says it is still building; any other key says not found. Both offer the industries with
// figures now (never a count).
function NoFigures({ state, k, label, industry }) {
  const building = state === "building";
  return (
    <Shell
      title={label}
      subtitle={building ? "Industry report \u00b7 still building" : "No industry with this name"}
      industry={industry}
      meta={{ title: building ? `${label} notifications` : "Industry not found", path: `/industries/${k}`, noindex: true }}
    >
      <Card className="max-w-2xl">
        <p className="text-[15px] text-slate-800">
          {building
            ? `Figures for ${label.toLowerCase()} are still building: an industry report appears once NotiFlow has enough live notifications from its brands. Industries with figures now:`
            : "We could not find that industry. Industries with figures now:"}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {industry.list.map((x) => (
            <li key={x.key}>
              <Link to={`/industries/${x.key}?industry=${x.key}`} className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-800 hover:border-pink-300">{x.label}</Link>
            </li>
          ))}
        </ul>
        {building ? <p className="mt-4 text-sm text-slate-600">Seasonal moments from past years may still include it: <Link to="/moments" className={btn.link}>see Moments</Link>.</p> : null}
      </Card>
    </Shell>
  );
}

export default function Industries() {
  const { key: routeKey } = useParams();
  const nav = useNavigate();
  const industry = useIndustry();
  const k = routeKey || industry.key;
  const { isAuthenticated, isLoading } = useAuth0();
  const country = useCountry();
  const cc = country.cc;
  const meta = useGet("/web/explore/meta");
  const markets = useGet(WEBPUSH_CHANNEL ? "/web/explore/markets" : "", { skip: !WEBPUSH_CHANNEL });
  const all = useGet("/web/explore/overview");
  const ov = useGet(k ? withCountry(`/web/explore/overview?sector=${k}`, cc) : "", { skip: !k });
  const when = useGet(k ? withCountry(`/web/explore/when?sector=${k}`, cc) : "", { skip: !k });
  const m = (ov.data?.markets || []).find((x) => x.key === k);
  const state = industryState(k, industry.list, industry.all, industry.loading);
  const known = industry.all.find((x) => x.key === k);
  const label = industry.list.find((x) => x.key === k)?.label || m?.label || known?.label || (state === "unknown" ? "Industry not found" : "Industry");
  const live = when.data?.live;
  const tiles = ov.data?.tiles || {};
  const weeks = (m?.trend_52w || []);
  const hasYear = weeks.filter((w) => Number.isFinite(w.index)).length >= 26;
  // Run 7 (bug 3, DE-2): "how sure" came from whether /when answered, so a 429 read "How sure we are: low". It now
  // comes from the weekly series only, and is left out until that has loaded.
  const sure = RUN7_WEB ? (ov.data ? sureFromWeeks(weeks) : "") : live ? (hasYear ? "high" : "medium") : "low";
  const failed = RUN7_WEB ? [ov, when, meta].find((r) => r.error) : null;
  const dataTo = meta.data?.data_to;
  const ind = useIndustryData(k, cc);
  const K = sameWindowKpis(ind.data?.kpis, m, dataTo);     // same window as the Dashboard tiles (live bug 31 Dec)
  const pick = (key) => {
    industry.set(key);
    nav(`/industries/${key}?industry=${key}`);
  };

  if (state === "building" || state === "unknown")
    return <NoFigures state={state} k={k} label={label} industry={industry} />;

  return (
    <Shell
      title={label}
      subtitle={`Industry report · last 8 weeks${dataTo ? ` to ${shortDate(dataTo)}` : ""}${STRONGYES_WEB ? ` · ${TZ_LABEL}` : ""}${sure ? ` · How sure we are: ${sure}` : ""}`}
      subtitleTip={sure ? <InfoTip tip="sure" label="What how sure means" /> : null}
      industry={industry}
      meta={{ title: `${label} notifications`, path: `/industries/${k}` }}
      filters={STRONGYES_WEB ? <CountrySelect country={country} /> : null}
      actions={<Link to={`/explore?market=${k}`} className={btn.secondary}>Open in Explore</Link>}
    >
      <CountryNote cc={cc} body={ov.data} meta={meta.data} />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Industries" className="rounded-2xl border border-slate-200 bg-white p-2 lg:self-start">
          <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Sending vs usual</p>
          <ul>
            {(all.data?.markets || []).filter((x) => industry.list.some((l) => l.key === x.key)).map((x) => {
              const last = latestIndex(x.weekly_index);
              const ch = last ? vsUsual(last.index) : null;
              const on = x.key === k;
              return (
                <li key={x.key}>
                  <button type="button" onClick={() => pick(x.key)} aria-current={on ? "page" : undefined}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm ${on ? "bg-pink-50 font-semibold text-pink-800" : "text-slate-700 hover:bg-slate-50"}`}>
                    <span className="truncate">{x.label}</span>
                    <span className={`flex-none tabular-nums text-[13px] font-semibold ${ch > 0 ? (STRONGYES_WEB ? "text-green-800" : "text-green-700") : ch < 0 ? (STRONGYES_WEB ? "text-red-800" : "text-red-700") : "text-slate-600"}`}>{ch == null ? "\u2013" : signed(ch)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          {failed ? <LoadError r={failed} className="mb-4" /> : null}
          <section aria-label="Summary rates" className="mb-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {ov.loading || when.loading ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} h={96} />) : (
              <>
                <Rate tip={STRONGYES_WEB ? "pts" : undefined} label="With an offer" value={pct(K?.window?.offer ?? m?.offer ?? tiles.offer?.value)} note={STRONGYES_WEB ? "average brand" : "price, % off or code"} delta={K ? yearAgoText(K.window.offer, K.year_ago, "offer", { quiet: STRONGYES_WEB, basis: GAPS_WEB }) : ""} spark={K ? weekSeries(K.weeks, "offer") : null} />
                <Rate label="With an emoji" value={pct(K?.window?.emoji ?? m?.emoji ?? tiles.emoji?.value)} note="average brand" delta={K ? yearAgoText(K.window.emoji, K.year_ago, "emoji", { quiet: STRONGYES_WEB, basis: GAPS_WEB }) : ""} spark={K ? weekSeries(K.weeks, "emoji") : null} />
                <Rate label="Ask a question" value={pct(K?.window?.question ?? tiles.question?.value)} note="average brand" delta={K ? yearAgoText(K.window.question, K.year_ago, "question", { quiet: STRONGYES_WEB, basis: GAPS_WEB }) : ""} spark={K ? weekSeries(K.weeks, "question") : null} />
                <Rate label="Sent overnight" value={pct(K?.window?.overnight ?? live?.quiet_share)} note={STRONGYES_WEB ? "23:00 to 06:59 UK & Irish time" : "23:00 to 06:59"} tip={STRONGYES_WEB ? "overnight" : undefined} delta={K ? yearAgoText(K.window.overnight, K.year_ago, "overnight", { quiet: STRONGYES_WEB, basis: GAPS_WEB }) : ""} spark={K ? weekSeries(K.weeks, "overnight") : null} />
                <Rate label="Busiest hour" value={live?.busiest ? hourText(live.busiest.hour) : "\u2013"} note={live?.busiest ? hourBand(live.busiest.hour) : ""} />
              </>
            )}
          </section>
          {yoyNote(K?.year_ago, GAPS_WEB) ? <p className="-mt-2 mb-4 text-[13px] text-slate-600">{yoyNote(K.year_ago, GAPS_WEB)}</p> : null}

          {WEBPUSH_CHANNEL ? <ChannelSplit k={k} label={label} emailStatus={(markets.data?.markets || []).find((x) => x.key === k)?.email?.status || ""} /> : null}

          <Card className="mb-4" title={STRONGYES_WEB ? <span className="inline-flex items-center gap-1">Sending, last 52 weeks, against the usual week<InfoTip tip="usual" label="What the usual week means" /></span> : "Sending, last 52 weeks"} action={<Label kind="Observed" />}>
            {ov.loading ? <Skeleton h={160} /> : <YearLine rows={weeks} />}
          </Card>

          <OffersAndTriggers data={ind.data} label={label} />
          <IndustryMoments k={k} label={label} />

          {isLoading ? <Skeleton h={200} /> : isAuthenticated ? (
            <SignedIn k={k} families={meta.data?.families || []} />
          ) : (
            <PublicBrands k={k} label={label} />
          )}
        </div>
      </div>
    </Shell>
  );
}
