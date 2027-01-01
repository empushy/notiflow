// Redesign screen 2a: Brands directory (artboard DashBrands). Search-first: the filter box asks the server as you type
// (GET /web/explore/brands?q=, at most 8 matches; decision 47 forbids shipping or showing the whole brand list or a
// total), industry chips narrow the matches, and signed-in users see their followed brands first. Rows are A-Z, never
// ranked by volume. Each row: its industry, tracked since and how sure we are (one /web/coverage/search per query,
// never per row: that route allows 60 look-ups an hour per address); signed in, also the 8-week sending line and vs usual (/web/explore/pace), busiest hour, offer share and main tone
// (/web/explore/brand). No match: similar brands we do track (/web/cohort/similar) and a request link.
// Web push as a channel (WEBPUSH_CHANNEL): a channel filter (App push / Web push / Email; email-only brands come from
// the coverage search), each row names its channels, and a web push site's industry is its assigned one or
// "Industry: being assigned", never "Web push".
import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell, { useIndustry } from "../Shell.jsx";
import { BrandMark, Card, Chip, Skeleton, Spark, useGet } from "../ui.jsx";
import { hourText, mainTone, pct, statusWord, sureWord } from "../lib.js";
import { RUN8_WEB, STRONGYES_WEB, TONE_HELD, WEBPUSH_CHANNEL } from "../../flags.js";
import { brandRowBlank, sureShown } from "../run8.js";
import { CHANNELS, CHANNEL_NAME, brandChannels, inChannel, industryText } from "../webpush.js";
import { CountryNote, CountrySelect, InfoTip, useCountry } from "../syui.jsx";
import NotTracked from "../NotTracked.jsx";
import { withCountry } from "../strongyes.js";
import { useStarred } from "../../components/watch/useStarred";
import { brandSlug } from "../../nav.js";
import { btn } from "../../components/ui/tokens";

function useDebounced(v, ms = 250) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

function Row({ b, hit, industries, families, signedIn }) {
  const key = b.key || brandSlug(b.name);
  const pace = useGet(`/web/explore/pace?brand=${encodeURIComponent(b.name)}`, { auth: true, skip: !signedIn });
  const fig = useGet(`/web/explore/brand?brand=${encodeURIComponent(key)}`, { auth: true, skip: !signedIn });
  const weeks = (pace.data?.weeks || []).slice(-8);
  const change = Number.isFinite(pace.data?.pace?.pct) ? pace.data.pace.pct : null;
  const F = fig.data?.figures || {};
  const ind = WEBPUSH_CHANNEL ? industryText(b, industries, hit) : industries.find((m) => m.key === b.market)?.label || hit?.market?.label || "";
  const chans = WEBPUSH_CHANNEL ? brandChannels(b, hit).map((c) => CHANNEL_NAME[c]).join(" \u00b7 ") : "";
  // run 8 (R8-7): signed in, a row with no figures gets no confidence word
  const blank = RUN8_WEB && signedIn && !pace.loading && !fig.loading && brandRowBlank({ figures: F, change, busy: Number.isFinite(F.peak_hour) });
  const sure = RUN8_WEB ? sureShown(sureWord(hit?.history), { thin: blank }) : sureWord(hit?.history);
  return (
    <tr className="border-t border-slate-100 align-middle">
      <th scope="row" className="py-3 pr-3 text-left font-medium">
        <Link to={`/brands/${key}`} className="inline-flex items-center gap-2.5 hover:text-pink-700">
          <BrandMark src={b.icon} name={b.name} size={30} />
          <span>{b.name}{chans ? <span className="block text-[12px] font-normal text-slate-600">{chans}</span> : null}</span>
        </Link>
      </th>
      <td className="py-3 pr-3 text-slate-700">{ind || "\u2013"}</td>
      {signedIn ? (
        <>
          <td className="py-3 pr-3"><Spark values={weeks.map((w) => (Number.isFinite(w.pct) ? 100 + w.pct : null))} w={90} h={24} area={false} label={`${b.name}, sending over 8 weeks`} /></td>
          <td className="py-3 pr-3 tabular-nums">{F.withheld ? "\u2013" : hourText(F.peak_hour)}</td>
          <td className="py-3 pr-3 text-right tabular-nums">{F.withheld ? "\u2013" : pct(F.offer)}</td>
          {TONE_HELD ? null : <td className="py-3 pr-3">{(!F.withheld && mainTone(F.tone, families)) || "\u2013"}</td>}
          <td className="py-3 pr-3"><Chip status={statusWord(change, { isNew: pace.data?.status === "new" })} /></td>
        </>
      ) : (
        <>
          <td className="py-3 pr-3 text-slate-700">{hit?.since_label ? `Since ${hit.since_label}` : "\u2013"}</td>
          <td className="py-3 pr-3 text-slate-700">{sure ? `How sure we are: ${sure}` : "\u2013"}</td>
        </>
      )}
      <td className="py-3 text-right"><Link to={`/brands/${key}`} className={btn.link}>Open {"\u2192"}</Link></td>
    </tr>
  );
}

function NoMatch({ q, miss = null }) {
  if (STRONGYES_WEB) return <div className="p-2"><p className="mb-4 text-slate-800">No tracked brand matches {"\u201c"}{q}{"\u201d"}.</p><NotTracked q={q} miss={miss} compact /></div>;
  return <NoMatchOld q={q} />;
}

function NoMatchOld({ q }) {
  const sim = useGet(`/web/cohort/similar?q=${encodeURIComponent(q)}`);
  const members = sim.data?.members || [];
  return (
    <div className="space-y-3 p-2">
      <p className="text-slate-800">No tracked brand matches {"\u201c"}{q}{"\u201d"}. We{"\u2019"}ll show similar brands we do track.</p>
      {members.length ? (
        <div className="flex flex-wrap gap-2">
          {members.slice(0, 8).map((m) => (
            <Link key={m.key} to={`/brands/${m.key}`} className="inline-flex min-h-[40px] items-center rounded-full border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:border-pink-700">{m.name}</Link>
          ))}
        </div>
      ) : null}
      <Link to={`/coverage?q=${encodeURIComponent(q)}`} className={btn.cta}>Request this brand {"\u2192"}</Link>
    </div>
  );
}

export default function Brands() {
  const industry = useIndustry();
  const { isAuthenticated } = useAuth0();
  const starred = useStarred();
  const meta = useGet("/web/explore/meta");
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [chip, setChip] = useState(params.get("in") || "all");
  const [chan, setChan] = useState(params.get("channel") || "all");
  const country = useCountry();
  const dq = useDebounced(q.trim());
  const hits = useGet(dq.length >= 2 ? withCountry(`/web/explore/brands?q=${encodeURIComponent(dq)}`, country.cc) : "", { auth: true, skip: dq.length < 2 });
  const cov = useGet(dq.length >= 2 ? `/web/coverage/search?q=${encodeURIComponent(dq)}` : "", { skip: dq.length < 2 });
  const covBy = useMemo(() => Object.fromEntries((cov.data?.brands || []).map((x) => [x.key || x.slug, x])), [cov.data]);
  useEffect(() => {
    const next = new URLSearchParams(params);
    if (dq) next.set("q", dq);
    else next.delete("q");
    if (chip !== "all") next.set("in", chip);
    else next.delete("in");
    if (WEBPUSH_CHANNEL && chan !== "all") next.set("channel", chan);
    else next.delete("channel");
    if (country.cc) next.set("country", country.cc);
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dq, chip, chan]);

  const followed = useMemo(() => (isAuthenticated ? (starred.brands || []).map((n) => ({ name: n, key: brandSlug(n) })) : []), [isAuthenticated, starred.brands]);
  const rows = useMemo(() => {
    let list = dq.length >= 2 ? hits.data?.brands || [] : followed;
    if (WEBPUSH_CHANNEL && chan === "email" && dq.length >= 2) {
      // email senders are on the coverage search (the push typeahead lists push brands only)
      list = (cov.data?.brands || []).filter((x) => (x.channels || []).some((c) => c.channel === "email"))
        .map((x) => ({ key: x.key || x.slug, name: x.name, market: x.market?.key || null, channel: "email" }));
    } else if (WEBPUSH_CHANNEL && chan !== "all") {
      list = list.filter((b) => inChannel(b, chan, covBy[b.key || brandSlug(b.name)]));
    }
    return list.filter((b) => chip === "all" || !b.market || b.market === chip).slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [dq, hits.data, followed, chip, chan, cov.data, covBy]);
  const families = meta.data?.families || [];

  return (
    <Shell
      title="Brands"
      subtitle="Find any brand we track and open its profile. Lists run A to Z, never by volume."
      industry={industry}
      meta={{ title: "Brands", path: "/brands" }}
      filters={STRONGYES_WEB ? <CountrySelect country={country} /> : null}
    >
      {dq.length >= 2 ? <CountryNote cc={country.cc} body={hits.data} meta={meta.data} /> : null}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 focus-within:border-pink-700">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-500" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="sr-only">Filter brands</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter brands, e.g. Zara" className="w-full border-0 bg-transparent p-0 text-base focus:ring-0" autoComplete="off" />
          </label>
        </div>
        {WEBPUSH_CHANNEL ? (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Channel">
            {[{ key: "all", label: CHANNEL_NAME.all }, ...CHANNELS].map((c) => (
              <button key={c.key} type="button" aria-pressed={chan === c.key} onClick={() => setChan(c.key)}
                className={`min-h-[44px] rounded-full border px-3 text-sm font-semibold ${chan === c.key ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}>
                {c.label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Industry">
          {[{ key: "all", label: "All industries" }, ...industry.list].map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={chip === m.key}
              onClick={() => setChip(m.key)}
              className={`min-h-[40px] rounded-full border px-3 text-sm font-semibold ${chip === m.key ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="mt-5 overflow-x-auto">
          {dq.length >= 2 && hits.loading ? (
            <Skeleton h={160} />
          ) : rows.length ? (
            <table className={`w-full text-sm ${isAuthenticated ? "min-w-[720px]" : ""}`}>
              <caption className="sr-only">Brands, A to Z</caption>
              <thead>
                <tr className="text-left text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="pb-2 pr-3 font-semibold">Brand</th>
                  <th className="pb-2 pr-3 font-semibold">Industry</th>
                  {isAuthenticated ? (
                    <>
                      <th className="pb-2 pr-3 font-semibold">Sending, 8 weeks</th>
                      <th className="pb-2 pr-3 font-semibold">Busiest</th>
                      <th className="pb-2 pr-3 text-right font-semibold">Offers</th>
                      {TONE_HELD ? null : <th className="pb-2 pr-3 font-semibold">Main tone</th>}
                      <th className="pb-2 pr-3 font-semibold">Status</th>
                    </>
                  ) : (
                    <>
                      <th className="pb-2 pr-3 font-semibold">Tracked</th>
                      <th className="pb-2 pr-3 font-semibold">{STRONGYES_WEB ? <span className="inline-flex items-center gap-1 normal-case">How sure<InfoTip tip="sure" label="What how sure means" /></span> : "Confidence"}</th>
                    </>
                  )}
                  <th className="pb-2"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <Row key={b.key || b.name} b={b} hit={covBy[b.key || brandSlug(b.name)]} industries={industry.list} families={families} signedIn={isAuthenticated} />
                ))}
              </tbody>
            </table>
          ) : dq.length >= 2 ? (
            <NoMatch q={dq} miss={cov.data?.miss || null} />
          ) : (
            <p className="p-2 text-slate-700">
              Type two letters of a brand to find it.{isAuthenticated ? " Brands you follow show here." : ""}{" "}
              {!isAuthenticated ? <Link to={`/auth?next=${encodeURIComponent("/brands")}`} className={btn.link}>Sign in free</Link> : null}
              {!isAuthenticated ? ` to see each brand\u2019s week, busiest hour, offers${TONE_HELD ? "" : " and tone"} in this list.` : null}
            </p>
          )}
        </div>
      </Card>
    </Shell>
  );
}
