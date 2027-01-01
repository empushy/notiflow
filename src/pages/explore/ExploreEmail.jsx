// Explore > Email (VITE_FEATURE_EMAIL_INSIGHTS=1; the API's EMAIL_INSIGHTS_ENABLED decides whether there is data).
// What brand newsletters look like in each market, brand-weighted (each brand counts once). Minimal: the summary at
// /explore/email says one thing per view and links to that view's page (/explore/email/<view>, utils/emailDash.js).
// Signed out: the summary's send-time headline only (all markets, last 8 weeks), one sign-up chip in the filters and
// one line naming the other views (UX round 2: no padlock per chip or card); every other view is free with an
// account. "Your brands" is Watchlist: your own and followed brands against the market's bands, never other brands.
// Shares and bands only (decision 47): no counts, no brand lists, no e-mail text (decision 50), no open or click
// figures. Views not ready for a market are simply absent; nothing says why.
// Filters: the shared push + email set (utils/channelFilters.js): sector, market, language, period, brand.
// "What they send" (/explore/email/labels) shows only when the API grants it (signed-in accounts since 2026-12-19).
// Channel (channels, 2026-12-20): the channel switch above the filters (Email picked) leads back to push. The
// brand filter is a picker: on focus the top 8 brands of the market, sector and kind of sender by public site
// popularity (never mail volume), typing searches from the first letter (signed in; signed out it opens sign-up).
import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import { Meter, Tile, box } from "../../components/explore/parts";
import ChannelSwitch from "../../components/explore/ChannelSwitch";
import { LockIcon, LockedSection, useSignUp } from "../../components/explore/SignUpGate";
import BrandCombobox from "../../components/ui/BrandCombobox";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { ExploreTabs } from "./Explore";
import { API_URL, EMAIL_LIVE, EMAIL_PUBLIC_CHART, RUN5_WEB, RUN6_WEB, SIGNED_OUT_PREVIEWS } from "../../flags.js";
import SrHeatTable from "../../components/ui/SrHeatTable";
import { DEFAULT_SEGMENT, LANGUAGE_NAMES, SECTOR_NAMES, SEGMENT_NAMES, emailCanonSectors, emailSectorValue, languageName, notAppliedLine, sectorName } from "../../utils/channelFilters.js";
import { loadCanonMarkets } from "../../utils/trending.js";
import { countryLabel, emailCountriesLine } from "../../utils/countries.js";
import { emailSectorOptions } from "../../utils/marketList.js";
import { SAMPLE, fetchLabelsAccess, labelRows, sampleAllowed } from "../../utils/emailLabels.js";
import { HEAT_RAMP } from "../../utils/explore";
import CsvExport from "../../components/ui/CsvExport";
import { emailView } from "../../utils/exportViews.js";
import {
  DAYS,
  EMAIL_VIEWS,
  EMAIL_WINDOWS,
  POSITION_TEXT,
  dayName,
  fetchEmailBrands,
  fetchEmailView,
  fetchPublicMixSubjects,
  heatBin,
  hourText,
  isOpenView,
  NOT_READY_LINE,
  countryNotReady,
  comeWith,
  marketName,
  message,
  publicDayparts,
  readEmailFilters,
  share,
  teaserLine,
  viewBySlug,
  writeEmailFilters,
} from "../../utils/emailDash.js";

const FALLBACK_MARKETS = ["all", "FR", "ES", "IT", "BE"];
const FOOT = "NotiFlow tracks the marketing emails brands send to their subscribers. Each brand counts once; times are local to each market.";

const chip = (on) =>
  `inline-flex min-h-[44px] sm:min-h-[40px] shrink-0 items-center rounded-full px-4 text-base sm:text-sm font-semibold transition ${
    on ? "bg-pink-700 text-white" : "border border-slate-300 bg-white text-slate-900 hover:border-slate-900"
  }`;

function useEmailView(api, filters, { skip = false, needToken = false } = {}) {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    // Persona re-run 2026-12-29 (item 3): public views no longer wait for Auth0 to settle. While it is still loading
    // (or never settles, e.g. blocked third-party storage) the request goes out without a token; once a session is
    // known the effect runs again with it. Before, a stalled Auth0 left "When brands send" on Loading with no request.
    if (skip || (isLoading && needToken)) return undefined;
    if (needToken && !isAuthenticated) {
      setState({ error: { code: "sign_up" } });
      return undefined;
    }
    let live = true;
    setState({ loading: true });
    (async () => {
      let token;
      if (isAuthenticated && !isLoading) {
        try {
          token = await getAccessTokenSilently();
        } catch {
          token = undefined;
        }
      }
      return fetchEmailView(API_URL, api, filters, { token });
    })().then(
      (data) => live && setState({ data }),
      (error) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, filters.market, filters.window, filters.sector, filters.language, filters.brand, skip, needToken, isAuthenticated, isLoading, attempt]);
  return { ...state, retry: () => setAttempt((a) => a + 1) };
}

// 16 px and 44 px tall on phones: iOS zooms the page into any field under 16 px when it gets focus (UX audit 2026-12-18).
const select = "min-h-[44px] sm:min-h-[40px] shrink-0 rounded-full border border-slate-300 bg-white pl-3 pr-8 text-base sm:text-sm font-semibold text-slate-900 hover:border-slate-900";

function MoreFilters({ filters, onPick, signedOut, canon = null }) {
  const { getAccessTokenSilently } = useAuth0();
  const [brandName, setBrandName] = useState("");
  useEffect(() => {
    if (!filters.brand) setBrandName("");
  }, [filters.brand]);
  const token = async () => {
    try {
      return await getAccessTokenSilently();
    } catch {
      return undefined;
    }
  };
  const scope = `${filters.market}|${filters.sector}|${filters.segment || DEFAULT_SEGMENT}`;
  const pickSelect = (name) => (e) => onPick({ [name]: e.target.value }, signedOut && e.target.value !== "all");
  const gated = (label) => (signedOut && SIGNED_OUT_PREVIEWS ? `${label} (free account)` : label);
  const sectorOpts = emailCanonSectors(canon);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="email-sector">Sector</label>
      {RUN5_WEB ? (
        // run 5 items 4 + 5: the one canonical market list (GET /web/explore/markets), one option per market, markets
        // whose email is not live shown "coming soon" (disabled); no name twice
        <select id="email-sector" className={select} value={emailSectorValue(filters.sector, sectorOpts)} onChange={pickSelect("sector")}>
          <option value="all">All sectors</option>
          {sectorOpts.map(({ key: k, label, soon }) => (
            <option key={k} value={k} disabled={soon}>{soon ? `${label} (coming soon)` : gated(label)}</option>
          ))}
        </select>
      ) : (
        <select id="email-sector" className={select} value={filters.sector} onChange={pickSelect("sector")}>
          <option value="all">All sectors</option>
          {/* one market list (persona re-run item 10): the push names and order first, then the email-only sectors */}
          {/* run 3 item 11: signed out, the gate shows on each option before it is picked */}
          {emailSectorOptions(SECTOR_NAMES).map(({ key: k, label }) => <option key={k} value={k}>{gated(label)}</option>)}
        </select>
      )}
      <label className="sr-only" htmlFor="email-segment">Kind of sender</label>
      <select id="email-segment" className={select} value={filters.segment || DEFAULT_SEGMENT}
        onChange={(e) => onPick({ segment: e.target.value }, signedOut && e.target.value !== DEFAULT_SEGMENT)}>
        {Object.entries(SEGMENT_NAMES).map(([k, label]) => <option key={k} value={k}>{k === DEFAULT_SEGMENT ? label : gated(label)}</option>)}
        <option value="all">{gated("All kinds of sender")}</option>
      </select>
      <label className="sr-only" htmlFor="email-language">Language</label>
      <select id="email-language" className={select} value={filters.language} onChange={pickSelect("language")}>
        <option value="all">All languages</option>
        {Object.entries(LANGUAGE_NAMES).filter(([k]) => k !== "no").map(([k, label]) => <option key={k} value={k}>{gated(label)}</option>)}
      </select>
      {filters.brand ? (
        <span className={`${chip(true)} pr-1`}>
          {brandName || filters.brand}
          <button type="button" onClick={() => onPick({ brand: "" }, false)} aria-label={`Remove ${brandName || filters.brand}`}
            className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-pink-800">
            ×
          </button>
        </span>
      ) : signedOut ? (
        <button type="button" className={`${select} inline-flex items-center gap-1.5`} onClick={() => onPick({ brand: "pick" }, true)} aria-label="Brand (free account)">
          Any brand
        </button>
      ) : (
        <BrandCombobox
          id="email-brand"
          label="Brand"
          hideLabel
          className="w-56"
          placeholder="Brand"
          minChars={1}
          search={async (q) => fetchEmailBrands(API_URL, filters, { q, token: await token() })}
          searchKey={scope}
          suggest={async () => fetchEmailBrands(API_URL, filters, { token: await token() })}
          suggestKey={scope}
          suggestLabel={filters.market === "all" ? "Top brands" : `Top brands in ${marketName(filters.market)}`}
          onPick={(b) => {
            setBrandName(b.name);
            onPick({ brand: b.slug }, false);
          }}
        />
      )}
    </div>
  );
}

// Signed out (UX round 2, 2026-12-19): the open view's two chips plus one sign-up chip, instead of a padlock on every
// other market and look-back.
export const MORE_WITH_ACCOUNT = "More markets and look-backs with a free account";

function Filters({ markets, filters, onPick, signedOut, returnTo, canon = null }) {
  const signUp = useSignUp(returnTo);
  if (signedOut)
    return (
      <div className="sticky top-16 z-20 -mx-4 border-y border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-3 sm:shadow-sm">
        <div role="group" aria-label="Filters" className="flex flex-wrap gap-2">
          <span className={chip(true)}>{marketName("all")}</span>
          <span className={chip(true)}>{EMAIL_WINDOWS["8w"]}</span>
          <button type="button" onClick={signUp} className="inline-flex min-h-[44px] items-center rounded-2xl border border-dashed border-pink-700 px-4 py-2 text-left sm:rounded-full sm:py-0 text-base font-semibold text-pink-800 hover:bg-pink-50 sm:min-h-[40px] sm:text-sm">
            {MORE_WITH_ACCOUNT}&nbsp;→
          </button>
        </div>
        <MoreFilters filters={filters} onPick={onPick} signedOut={signedOut} canon={canon} />
      </div>
    );
  return (
    <div className="sticky top-16 z-20 -mx-4 border-y border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-3 sm:shadow-sm">
      <div role="group" aria-label="Filters" className="flex gap-2 overflow-x-auto sm:flex-wrap">
        {markets.map((m) => (
          <button key={m} type="button" className={chip(filters.market === m)} aria-pressed={filters.market === m} onClick={() => onPick({ market: m }, false)}>
            {marketName(m)}
          </button>
        ))}
        <span className="mx-1 hidden w-px self-stretch bg-slate-200 sm:block" aria-hidden="true" />
        {Object.entries(EMAIL_WINDOWS).map(([k, label]) => (
          <button key={k} type="button" className={chip(filters.window === k)} aria-pressed={filters.window === k} onClick={() => onPick({ window: k }, false)}>
            {label}
          </button>
        ))}
      </div>
      <MoreFilters filters={filters} onPick={onPick} signedOut={false} canon={canon} />
    </div>
  );
}

function Message({ children }) {
  return <p className="text-lg font-semibold leading-snug text-slate-900 sm:text-xl">{children}</p>;
}

function Section({ title, children, aside }) {
  return (
    <section className={`${box} space-y-3`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Pending({ market }) {
  return (
    <EmptyState title="On its way">
      This view for {marketName(market)} is being prepared. Try all markets or another period.
    </EmptyState>
  );
}

// ------------------------------------------------------------------------------------------------ summary cards
function SummaryCard({ view, filters, signedOut, paid, beta, labels, teaser = null }) {
  const hidden = (view.slug === "welcome" && !beta) || (view.need === "labels" && !labels.access);
  const locked = (signedOut && view.need !== "public") || (signedOut && !isOpenView(filters));
  // Run 3 item 11: the open "When brands send" card reads the overview the page has already asked for (no second wait)
  const fromTeaser = !!teaser && view.api === "overview" && isOpenView(filters);
  const skip = hidden || locked || fromTeaser || view.need === "paid" || (view.need === "labels" && labels.sample);
  const fetched = useEmailView(view.api, filters, { skip });
  const state = fromTeaser ? { data: teaser } : fetched;
  const to = `/explore/email/${view.slug}${writeEmailFilters(filters)}${labels.sample && view.need === "labels" ? `${writeEmailFilters(filters) ? "&" : "?"}sample=1` : ""}`;
  if (hidden) return null;
  if (view.need === "labels" && labels.sample) {
    return (
      <Link to={to} className={`${box} group block space-y-2 transition hover:border-slate-400`}>
        <h2 className="flex items-center justify-between text-sm font-semibold text-slate-600">
          {view.title} <span className="text-pink-700 group-hover:underline" aria-hidden="true">→</span>
        </h2>
        <Message>{message("labels", SAMPLE)}</Message>
        <p className="text-sm max-sm:text-base text-slate-600">Sample layout, not real figures.</p>
      </Link>
    );
  }
  let body;
  if (locked)
    body = (
      <p className="flex items-center gap-1.5 text-base text-slate-700 sm:text-sm max-sm:text-base">
        <LockIcon className="h-3.5 w-3.5 flex-none text-slate-600" />
        {view.need === "paid" ? "Part of Watchlist" : "Free with an account"}
      </p>
    );
  else if (view.need === "paid" && !paid) body = <p className="text-sm max-sm:text-base text-slate-700">Your own and followed brands against the market. Part of Watchlist.</p>;
  else if (view.need === "paid") body = <p className="text-sm max-sm:text-base text-slate-700">Your own and followed brands against the market.</p>;
  else if (state.loading) body = <p className="text-sm max-sm:text-base text-slate-600">Loading…</p>;
  else if (state.error?.code === "off") body = null;
  else if (state.error?.code === "sign_up")
    body = (
      <p className="flex items-center gap-1.5 text-base text-slate-700 sm:text-sm max-sm:text-base">
        <LockIcon className="h-3.5 w-3.5 flex-none text-slate-600" />
        Free with an account
      </p>
    );
  else if (state.error) body = <p className="text-sm max-sm:text-base text-slate-600">Please try again in a moment.</p>;
  else body = message(view.slug, state.data) ? <Message>{message(view.slug, state.data)}</Message> : null;
  if (!body) return null;
  return (
    <Link to={to} className={`${box} group block space-y-2 transition hover:border-slate-400`}>
      <h2 className="flex items-center justify-between text-sm font-semibold text-slate-600">
        {view.title}
        <span className="text-pink-700 group-hover:underline" aria-hidden="true">→</span>
      </h2>
      {body}
    </Link>
  );
}

// Signed out, one real chart (audit 2026-12-29, C8; flag EMAIL_PUBLIC_CHART): a typical brand's emails by time of day,
// all markets, the default look-back, from the public overview the page already loads. Shares only; absent when the
// API does not send day parts.
function PublicChart({ d }) {
  const c = EMAIL_PUBLIC_CHART ? publicDayparts(d) : null;
  if (!c) return null;
  return (
    <Section title="When a typical brand's emails land" aside={<span className="text-sm text-slate-600">{["All markets", c.window, "local time"].filter(Boolean).join(" · ")}</span>}>
      <ul aria-label="Share of a typical brand's emails by time of day">
        {c.rows.map((r) => <Meter key={r.label} label={r.label} value={r.share} max={Math.max(...c.rows.map((x) => x.share)) * 1.15} valueText={r.text} />)}
      </ul>
      <p className="text-sm max-sm:text-base text-slate-600">Each brand counts once.</p>
    </Section>
  );
}

// Run 3 (Claire, SIGNED_OUT_PREVIEWS): signed out, one line and one chart per country (FR, ES, IT, BE) from the public
// overview at the default look-back. A country the API keeps for accounts (401) is left out silently; nothing shows
// until the API opens the country teaser (same rule as sector links).
const PREVIEW_COUNTRIES = ["FR", "ES", "IT", "BE"];
function CountryRow({ market, d }) {
  const c = publicDayparts(d);
  const line = message("when", { ...d, teaser: true });
  const t = usePublicMixSubjects({ market }, !EMAIL_LIVE);
  const name = EMAIL_LIVE ? countryLabel(market, marketName(market)) : marketName(market);
  const extra = t ? (t.notReady ? (RUN6_WEB ? countryNotReady(name) : NOT_READY_LINE) : teaserLine(t)) : null;
  return (
    <li className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">{name}</h3>
      {line ? <p className="text-sm text-slate-700">{line}</p> : null}
      <ul aria-label={`${name}: share of a typical brand's emails by time of day`}>
        {c.rows.map((r) => <Meter key={r.label} label={r.label} value={r.share} max={Math.max(...c.rows.map((x) => x.share)) * 1.15} valueText={r.text} />)}
      </ul>
      {extra ? <p className="text-sm text-slate-700" data-country-offers={market}>{extra}</p> : null}
    </li>
  );
}

function CountryPreview() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    if (!SIGNED_OUT_PREVIEWS) return undefined;
    let live = true;
    Promise.all(
      PREVIEW_COUNTRIES.map((m) =>
        fetchEmailView(API_URL, "overview", { market: m, window: "8w" }).then(
          (d) => ({ market: m, d }),
          () => null,
        ),
      ),
    ).then((list) => live && setRows(list.filter((r) => r && publicDayparts(r.d))));
    return () => {
      live = false;
    };
  }, []);
  if (!rows.length) return null;
  return (
    <Section title="Country by country" aside={<span className="text-sm text-slate-600">Last 8 weeks · local time</span>}>
      <ul className="grid gap-4 sm:grid-cols-2" data-country-preview>
        {rows.map(({ market, d }) => <CountryRow key={market} market={market} d={d} />)}
      </ul>
      <p className="text-sm max-sm:text-base text-slate-600">Each brand counts once. Every country and language view is free with an account.</p>
    </Section>
  );
}

// Run 5 (EMAIL_LIVE): signed out, the market-level offers and subject lines for one cut (all markets, one country or
// one sector), from the public GET /web/email/mix and /subjects. A 401 (the API keeps the view for accounts) or any
// failure draws nothing, so the account line below stays the way in; ready: false says so with no number.
const onlySector = (f) => !!f && !!f.sector && f.sector !== "all" && isOpenView({ ...f, sector: "all" });
function usePublicMixSubjects(cut, skip = false) {
  const [state, setState] = useState(null);
  const key = `${cut.market || "all"}|${cut.sector || "all"}`;
  useEffect(() => {
    if (!EMAIL_LIVE || skip) return undefined;
    let live = true;
    fetchPublicMixSubjects(API_URL, cut).then((r) => live && setState(r), () => live && setState(null));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, skip]);
  return state?.teaser || null;
}

function TeaserBody({ t, label }) {
  if (t.notReady) return <p className="text-sm text-slate-700">{NOT_READY_LINE}</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {t.offers ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">Offers</h3>
          <div className="grid grid-cols-2 gap-3">
            <Tile label="States a % off" value={share(t.offers.share)} foot="of a typical brand's emails" />
            {t.offers.upto != null && <Tile label={'Framed as "up to"'} value={share(t.offers.upto)} foot="of those with a % off" />}
          </div>
          {t.offers.depth.length ? (
            <ul aria-label={`${label}: how deep the % off goes`}>
              {t.offers.depth.map((b) => <Meter key={b.label} label={b.label} value={b.share} valueText={share(b.share)} />)}
            </ul>
          ) : null}
        </div>
      ) : null}
      {t.subjects ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">Subject lines</h3>
          {t.subjects.length ? <p className="text-sm text-slate-700">Typical length: {t.subjects.length}</p> : null}
          <ul aria-label={`${label}: what subject lines use`}>
            {t.subjects.features.map((f) => <Meter key={f.label} label={f.label} value={f.share} valueText={share(f.share)} />)}
            {t.subjects.preheader != null && <Meter label="A designed preheader" value={t.subjects.preheader} valueText={share(t.subjects.preheader)} />}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function PublicMixSubjects({ cut, title }) {
  const t = usePublicMixSubjects(cut);
  if (!t) return null;
  const line = teaserLine(t);
  return (
    <Section title={title} aside={<span className="text-sm text-slate-600">{[t.window, "each brand counts once"].filter(Boolean).join(" · ")}</span>}>
      <div data-public-mix className="space-y-3">
        {line ? <Message>{line}</Message> : null}
        <TeaserBody t={t} label={title} />
      </div>
    </Section>
  );
}

// Signed out: the open view's card, then one line naming the other views (each opens its sign-up gate), not a padlocked
// card per view (UX round 2, 2026-12-19).
function Summary({ filters, signedOut, paid, beta, labels, teaser = null }) {
  if (signedOut) {
    const open = EMAIL_VIEWS.filter((v) => v.need === "public");
    const more = EMAIL_VIEWS.filter((v) => v.need === "free" && (v.slug !== "welcome" || beta));
    const watch = EMAIL_VIEWS.filter((v) => v.need === "paid");
    const q = writeEmailFilters(filters);
    // Audit 2026-12-29 (B): each gated view carries a small lock and says what it needs, before the click (still one
    // line, no padlocked card per view).
    const links = (list) =>
      list.map((v, i) => (
        <React.Fragment key={v.slug}>
          {i ? (i === list.length - 1 ? " and " : ", ") : ""}
          <Link
            to={`/explore/email/${v.slug}${q}`}
            aria-label={`${v.title}, ${v.need === "paid" ? "part of Watchlist" : "free account needed"}`}
            className="inline-flex items-center gap-1 font-semibold text-pink-700 underline-offset-4 hover:underline"
          >
            <LockIcon className="h-3 w-3 flex-none text-slate-600" />
            {v.title}
          </Link>
        </React.Fragment>
      ));
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {open.map((v) => (
            <SummaryCard key={v.slug} view={v} filters={filters} signedOut={signedOut} paid={paid} beta={beta} labels={labels} teaser={teaser} />
          ))}
        </div>
        {isOpenView(filters) && <PublicChart d={teaser} />}
        {isOpenView(filters) && <PublicMixSubjects cut={{ market: "all" }} title="Offers and subject lines" />}
        {EMAIL_LIVE && onlySector(filters) && <PublicMixSubjects cut={{ sector: filters.sector }} title={`Offers and subject lines: ${sectorName(filters.sector)}`} />}
        {isOpenView(filters) && <CountryPreview />}
        <p className="text-base text-slate-700">
          With a free account: {links(more)}.{watch.length ? <> {links(watch)} {comeWith(watch.map((v) => v.title))} with Watchlist.</> : null}
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {EMAIL_VIEWS.map((v) => (
        <SummaryCard key={v.slug} view={v} filters={filters} signedOut={signedOut} paid={paid} beta={beta} labels={labels} teaser={teaser} />
      ))}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------- detail views
function Heatmap({ rows }) {
  const max = Math.max(...rows.flat(), 0);
  return (
    <div>
      <div className="grid grid-cols-[2.25rem_repeat(24,minmax(0,1fr))] gap-[2px]" role="img" aria-label="Share of a typical brand's emails by weekday and hour">
        {rows.map((r, i) => (
          <React.Fragment key={DAYS[i]}>
            <span className="pr-1 text-xs leading-4 text-slate-600">{DAYS[i]}</span>
            {r.map((v, h) => (
              <span key={h} title={`${dayName(DAYS[i])} ${hourText(h)}: ${share(v)}`} className="h-4 rounded-[3px] sm:h-5" style={{ background: HEAT_RAMP[heatBin(v, max)] }} />
            ))}
          </React.Fragment>
        ))}
      </div>
      <SrHeatTable caption="Share of a typical brand's emails by weekday and hour, local time"
        rows={rows.map((r, i) => ({ label: dayName(DAYS[i]), cells: r.map((v) => share(v)) }))} />
      <div className="mt-1 grid grid-cols-[2.25rem_1fr] text-xs text-slate-600">
        <span />
        <span className="flex justify-between">
          {["00", "06", "12", "18", "23"].map((t) => (
            <span key={t}>{t}:00</span>
          ))}
        </span>
      </div>
    </div>
  );
}

function When({ d }) {
  return (
    <>
      <Message>{message("when", d)}</Message>
      {d.heatmap && (
        <Section title="Through the week" aside={<span className="text-sm text-slate-600">Darker = busier</span>}>
          <Heatmap rows={d.heatmap} />
        </Section>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {d.dayparts && (
          <Section title="By time of day">
            <ul>{d.dayparts.map((p) => <Meter key={p.label} label={p.label} value={p.share} valueText={share(p.share)} />)}</ul>
          </Section>
        )}
        {d.cadence?.bands && (
          <Section title="How often a brand sends" aside={<span className="text-sm text-slate-600">Typical: {d.cadence.typical}</span>}>
            <ul>{d.cadence.bands.map((b) => <Meter key={b.label} label={b.label} value={b.share} valueText={share(b.share)} />)}</ul>
          </Section>
        )}
      </div>
    </>
  );
}

function Offers({ d }) {
  return (
    <>
      <Message>{message("offers", d)}</Message>
      <div className="grid gap-4 lg:grid-cols-2">
        {d.depth && (
          <Section title="How deep the % off goes" aside={<span className="text-sm text-slate-600">Emails with a % off</span>}>
            <ul>{d.depth.map((b) => <Meter key={b.key} label={b.label} value={b.share} valueText={share(b.share)} />)}</ul>
          </Section>
        )}
        <div className="grid grid-cols-2 gap-3 self-start">
          <Tile label="States a % off" value={share(d.percent_share)} foot="of a typical brand's emails" />
          {d.upto_share != null && <Tile label={'Framed as "up to"'} value={share(d.upto_share)} foot="of those with a % off" />}
          {d.urgency_share != null && <Tile label="Time pressure" value={share(d.urgency_share)} foot="at least, e.g. last chance" />}
          {d.scarcity_share != null && <Tile label="Limited stock" value={share(d.scarcity_share)} foot="at least" />}
        </div>
      </div>
    </>
  );
}

function Subjects({ d }) {
  return (
    <>
      <Message>{message("subjects", d)}</Message>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Subject length">
          <ul>{d.length.map((b) => <Meter key={b.key} label={b.label} value={b.share} valueText={share(b.share)} />)}</ul>
        </Section>
        <Section title="What subject lines use">
          <ul>
            {d.features.map((f) => <Meter key={f.key} label={f.label} value={f.share} valueText={share(f.share)} />)}
            {d.preheader_share != null && <Meter label="A designed preheader" value={d.preheader_share} valueText={share(d.preheader_share)} />}
          </ul>
        </Section>
      </div>
    </>
  );
}

function Welcome({ d }) {
  return (
    <>
      <Message>{message("welcome", d)}</Message>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Time to the first email">
          <ul>{d.delay.map((b) => <Meter key={b.label} label={b.label} value={b.share} valueText={share(b.share)} />)}</ul>
        </Section>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Tile label="Ask to confirm" value={share(d.double_optin_share)} foot="double opt-in" />
            {d.first_is_welcome_share != null && <Tile label="Start with a welcome" value={share(d.first_is_welcome_share)} foot="first email" />}
          </div>
          {d.week1 && (
            <Section title="Emails in the first week" aside={<span className="text-sm text-slate-600">Typical: {d.week1_typical}</span>}>
              <ul>{d.week1.map((b) => <Meter key={b.label} label={b.label} value={b.share} valueText={share(b.share)} />)}</ul>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}

function Stack({ cell }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <h3 className="mb-1 text-sm font-semibold text-slate-700">Email and CRM tools</h3>
        <ul>{cell.families.map((f) => <Meter key={f.label} label={f.label} value={f.share} valueText={share(f.share)} />)}</ul>
        {cell.vendors?.length > 0 && (
          <ul className="mt-2 border-t border-slate-100 pt-2">
            {cell.vendors.map((f) => <Meter key={f.label} label={f.label} value={f.share} valueText={share(f.share)} muted />)}
          </ul>
        )}
      </div>
      <div>
        <h3 className="mb-1 text-sm font-semibold text-slate-700">Cookie consent tools</h3>
        <ul>{cell.consent.map((f) => <Meter key={f.label} label={f.label} value={f.share} valueText={share(f.share)} />)}</ul>
      </div>
    </div>
  );
}

function Tools({ d }) {
  return (
    <>
      <Message>{message("tools", d)}</Message>
      <Section title="Seen on brand websites" aside={<span className="text-sm text-slate-600">Tool seen on {share(d.detected_share)} of sites</span>}>
        <Stack cell={d} />
      </Section>
      {d.by_market?.map((m) => (
        <Section key={m.market} title={marketName(m.market)}>
          <Stack cell={m} />
        </Section>
      ))}
      {d.by_category?.map((c) => (
        <Section key={c.category} title={c.category.charAt(0).toUpperCase() + c.category.slice(1).replace(/_/g, " ")}>
          <Stack cell={c} />
        </Section>
      ))}
      <p className="text-sm max-sm:text-base text-slate-600">Tools load in many ways; a site can use more than we can see, so read these as at least.</p>
    </>
  );
}

function BandBar({ f, label }) {
  const b = f.band;
  return (
    <li className="space-y-1 py-2">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-slate-800">{label}</span>
        <span className="font-semibold tabular-nums text-slate-900">{share(f.value)}</span>
      </div>
      <div className="relative h-2.5 rounded-full bg-slate-100" aria-hidden="true">
        {b && <span className="absolute inset-y-0 rounded-full bg-slate-300" style={{ left: `${b.p25 * 100}%`, width: `${Math.max(1, (b.p75 - b.p25) * 100)}%` }} />}
        <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-pink-700" style={{ left: `${f.value * 100}%` }} />
      </div>
      {f.position && <p className="text-xs text-slate-600">{POSITION_TEXT[f.position]} (grey: the middle half of brands in this market)</p>}
    </li>
  );
}

function Brands({ d }) {
  if (!d.brands.length)
    return (
      <EmptyState title="Follow a brand to see it here" action={<Link to="/watch/brands" className="font-semibold text-pink-700 hover:underline">Open a brand</Link>}>
        Your Watchlist brands and the brands you star show here, each next to its market.
      </EmptyState>
    );
  const labels = Object.fromEntries(d.metrics.map((m) => [m.key, m.label]));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {d.brands.map((b) => (
        <Section key={`${b.brand}-${b.market}`} title={`${b.brand} · ${marketName(b.market)}`}>
          {b.figures ? (
            <>
              {(b.cadence || b.market_cadence) && (
                <p className="text-sm max-sm:text-base text-slate-700">
                  {b.cadence ? `Sends ${b.cadence.toLowerCase()}` : "Send rate on its way"}
                  {b.market_cadence ? `; a typical brand here sends ${b.market_cadence.toLowerCase()}.` : "."}
                </p>
              )}
              <ul>{b.figures.map((f) => <BandBar key={f.key} f={f} label={labels[f.key]} />)}</ul>
            </>
          ) : (
            <p className="text-sm max-sm:text-base text-slate-600">Figures for this brand are on their way.</p>
          )}
          {b.stack && (b.stack.families.length > 0 || b.stack.consent.length > 0) && (
            <p className="border-t border-slate-100 pt-2 text-sm max-sm:text-base text-slate-700">
              Tools seen on its website: {[...b.stack.families, ...b.stack.consent].join(", ")}.
            </p>
          )}
        </Section>
      ))}
    </div>
  );
}

function EarlyRead() {
  return <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-900">Early read</span>;
}

function Labels({ d }) {
  return (
    <>
      {d.sample && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm max-sm:text-base text-amber-900">Sample layout with invented figures, for review only. Sign in on the live site to see the real view.</p>
      )}
      <Message>{message("labels", d) || "What a typical brand's emails carry, label by label."}</Message>
      {d.early_read && !d.sample && (
        <p className="text-sm max-sm:text-base text-slate-700">Labels marked early read are still being checked and are shown to you only.</p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {d.sections.map((sec) => (
          <Section key={sec.key} title={sec.title} aside={<span className="text-sm text-slate-600">{sec.question}</span>}>
            {sec.labels.map((lab) => (
              <div key={lab.key} className="space-y-1">
                {(lab.kind !== "bool" || !lab.validated) && (
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    {lab.kind !== "bool" && lab.label}
                    {!lab.validated && <EarlyRead />}
                  </h3>
                )}
                <ul>{labelRows(lab).map((r) => <Meter key={r.key} label={r.label} value={r.share} valueText={share(r.share)} />)}</ul>
                {lab.multi && <p className="text-xs text-slate-600">An email can carry more than one.</p>}
              </div>
            ))}
          </Section>
        ))}
      </div>
    </>
  );
}

const DETAIL = { when: When, offers: Offers, subjects: Subjects, welcome: Welcome, tools: Tools, brands: Brands, labels: Labels };

function Detail({ view, filters, signedOut, paid, labels }) {
  const sample = view.need === "labels" && labels.sample;
  const locked = !sample && signedOut && (view.need !== "public" || !isOpenView(filters));
  const state = useEmailView(view.api, filters, { skip: sample || locked || (view.need === "paid" && !paid) || (view.need === "labels" && !labels.access) });
  const returnTo = `/explore/email/${view.slug}${writeEmailFilters(filters)}`;
  if (sample) return <Labels d={SAMPLE} />;
  if (locked) return <LockedSection section="email" returnTo={returnTo} />;
  if (view.need === "labels" && (!labels.access || state.error?.code === "off"))
    return <EmptyState title="Not open yet" action={<Link to="/explore/email" className="font-semibold text-pink-700 hover:underline">All email views</Link>} />;
  if (view.need === "paid" && !paid)
    return (
      <EmptyState title="Part of Watchlist" action={<Link to="/pricing" className="font-semibold text-pink-700 hover:underline">See Watchlist</Link>}>
        See your own and followed brands' emails next to their market.
      </EmptyState>
    );
  if (state.loading) return <LoadingState label="Loading…" />;
  if (state.error?.code === "sign_up") return <LockedSection section="email" returnTo={returnTo} />;
  if (state.error?.code === "upgrade")
    return <EmptyState title="Part of Watchlist" action={<Link to="/pricing" className="font-semibold text-pink-700 hover:underline">See Watchlist</Link>}>See your brands next to their market.</EmptyState>;
  if (state.error) return <ErrorState onRetry={state.retry} />;
  const d = state.data;
  const View = DETAIL[view.slug];
  if (view.slug !== "brands" && (!d.ready || (view.slug === "when" && d.teaser && !message("when", d)))) return <Pending market={filters.market} />;
  const skipped = notAppliedLine(d.filters);
  return (
    <div className="space-y-4">
      <View d={d} />
      <CsvExport table={emailView(view.slug, d, { title: `Email: ${view.title || view.slug}`, share })} scope={`${marketName(filters.market)}, ${filters.window}`} />
      {skipped && <p className="text-sm max-sm:text-base text-slate-600">{skipped}</p>}
      {view.slug === "when" && d.teaser && <LockedSection section="email" returnTo={returnTo} />}
    </div>
  );
}

// Whether this account sees "What they send" (the API grants signed-in accounts since 2026-12-19), or the preview sample.
function useLabelsAccess() {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const sample = sampleAllowed();
  const [access, setAccess] = useState({ access: sample, early_read: false, sample });
  useEffect(() => {
    if (sample || isLoading || !isAuthenticated) return undefined;
    let live = true;
    getAccessTokenSilently()
      .then((token) => fetchLabelsAccess(API_URL, { token }))
      .catch(() => ({ access: false, early_read: false }))
      .then((a) => live && setAccess({ ...a, sample: false }));
    return () => {
      live = false;
    };
  }, [sample, isLoading, isAuthenticated, getAccessTokenSilently]);
  return access;
}

export default function ExploreEmail() {
  const { isAuthenticated, isLoading } = useAuth0();
  const { view: slug } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const view = slug ? viewBySlug(slug) : null;
  const signedOut = !isLoading && !isAuthenticated;
  // The overview call tells the page the markets, the caller's tier and whether beta views are on.
  const [info, setInfo] = useState({ markets: FALLBACK_MARKETS, tier: "public", beta: false });
  const filters = readEmailFilters(search, info.markets);
  const probe = useEmailView("overview", { market: "all", window: "8w" });
  useEffect(() => {
    if (probe.data) setInfo({ markets: probe.data.markets || FALLBACK_MARKETS, tier: probe.data.tier || "public", beta: !!probe.data.beta });
  }, [probe.data]);
  const paid = info.tier === "paid";
  const labels = useLabelsAccess();
  const [sheet, setSheet] = useState(false);
  // run 5 item 4: the one market list for the sector picker (null until loaded or on failure: the shared names)
  const [canon, setCanon] = useState(null);
  useEffect(() => {
    if (!RUN5_WEB) return undefined;
    let live = true;
    loadCanonMarkets(API_URL).then((c) => live && setCanon(c));
    return () => {
      live = false;
    };
  }, []);
  const pick = (patch, locked) => {
    if (locked) return setSheet(true);
    navigate(`${slug ? `/explore/email/${slug}` : "/explore/email"}${writeEmailFilters({ ...filters, ...patch })}`, { replace: true });
    return undefined;
  };

  return (
    <AppShell title={view ? `Email: ${view.title}` : "Explore: email"} description="Brand newsletters by market" path={slug ? `/explore/email/${slug}` : "/explore/email"} width="max-w-6xl" className="space-y-5">
      <PageHead
        kicker="Explore · Email"
        title={view ? view.title : "What brand newsletters look like"}
        purpose={view ? view.intro || null : "Send times, offers, subject lines and the tools behind them, market by market."}
        back={view ? { to: `/explore/email${writeEmailFilters(filters)}`, label: "All email views" } : null}
      />
      <ExploreTabs />
      {/* no padlock on this page (UX round 2): Web push opens the push page, which shows its own sign-up sheet */}
      <ChannelSwitch current="email" />
      {slug && !view ? (
        <EmptyState title="This page moved" action={<Link to="/explore/email" className="font-semibold text-pink-700 hover:underline">All email views</Link>} />
      ) : (
        <>
          {view?.slug !== "brands" && <Filters markets={info.markets} filters={filters} onPick={pick} signedOut={signedOut} canon={canon} returnTo={`/explore/email${slug ? `/${slug}` : ""}`} />}
          {sheet && signedOut && (
            <div className="relative">
              <LockedSection section="email" returnTo={`/explore/email${slug ? `/${slug}` : ""}`} />
            </div>
          )}
          {view ? (
            <Detail view={view} filters={filters} signedOut={signedOut} paid={paid} labels={labels} />
          ) : (
            <Summary filters={filters} signedOut={signedOut} paid={paid} beta={info.beta} labels={labels} teaser={probe.data} />
          )}
          <p className="border-t border-slate-200 pt-3 text-sm max-sm:text-base text-slate-600">
            {FOOT} {[marketName(filters.market), sectorName(filters.sector), languageName(filters.language)].join(", ")}
            {filters.brand ? `, ${filters.brand}` : ""}, {EMAIL_WINDOWS[filters.window].toLowerCase()}. {emailCountriesLine()}
          </p>
        </>
      )}
      {!view && <NextStep to="/explore">Push notifications by market</NextStep>}
    </AppShell>
  );
}
