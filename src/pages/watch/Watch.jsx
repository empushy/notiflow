// Watch (decision 33, structure B): "what your rivals sent this week". The signed-in home.
//   /watch          rivals list (Watchlist customers); the 3-step first visit (pick market, pick rivals, read the
//                   week) when none are picked; the same 3 steps with a greyed sample and the price otherwise.
//   /watch/:slug    one brand page for everyone (merges Brand Insights and the Watchlist brand page): the free
//                   rhythm and top labels for any brand; changes, offers, send hours and the full labels for a
//                   watched brand.
//   /watch/brands   open any brand (the free brand picker).
// Decision 37 (2026-12-10): signed in, Watch opens with "Latest pushes" (newest across brands, every 60 s) and the
// brands you starred, one row each with a sparkbar and the latest 3 pushes (free: 3 brands; Watchlist: no limit,
// its pages merged in, never a brand twice). A star sits on every brand page and in the picker results.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import BrandCombobox from "../../components/ui/BrandCombobox";
import BrandRhythm from "../../components/watch/BrandRhythm";
import BrandFingerprint from "../../components/viz/BrandFingerprint";
import ComingUp from "../../components/watch/ComingUp";
import RivalTrends from "../../components/watch/RivalTrends";
import LatestPushes from "../../components/watch/LatestPushes";
import MarketWeek from "../../components/watch/MarketWeek";
import StarButton from "../../components/watch/StarButton";
import StarredRows from "../../components/watch/StarredRows";
import SampleLink from "../../components/ui/SampleLink";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { btn } from "../../components/ui/tokens";
import { API_URL, BRAND_PREVIEW, COMING_UP, EMAIL_LIVE, MENTIONS, RUN9_BRIEF, TRENDING, WEEKLY_BRIEF } from "../../flags.js";
import { useStarred } from "../../components/watch/useStarred";
import { BrandEmailCard, CoverageBrandBody, useCoverageBrand } from "../../components/watch/BrandPreview";
import { MAIN_NAV, brandSlug } from "../../nav.js";
import { brandBySlug, pushRecent, searchBrands } from "../../utils/brands";
import { CAVEAT, fmtDay, marketList, watchMarketName } from "../../utils/watchlist";
import { marketName } from "../../utils/marketList.js";
import { AlertSettings, BrandPage, Card, Fold, Picker, StaleLine, Status, useWatchlist } from "../Watchlist";

const PURPOSE = MAIN_NAV[0].purpose;
// One name per market on the page (UX round 2): the Explore names, as in "This week in". Signed out, the Watchlist
// markets as named on Methodology; signed in, generated from the picker's own markets.
// Names from the one market list (utils/marketList.js, audit 2026-12-29 C10).
const PITCH_MARKETS = ["retail", "streaming", "books", "news"].map((k) => marketName(k));
const steps = (markets) => [
  ["Pick your market", marketList(markets)],
  ["Pick up to five rivals", "type to find a brand"],
  ["Read the week", "one row per rival, against its usual week"],
];

function Steps({ markets = PITCH_MARKETS, children }) {
  return (
    <ol className="space-y-3">
      {steps(markets).map(([t, d], i) => (
        <li key={t} className="flex items-start gap-3">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-700 text-sm font-bold text-white">{i + 1}</span>
          <span className="text-base text-slate-800">
            <strong className="font-semibold text-slate-950">{t}</strong> <span className="text-slate-600">{d}</span>
            {children && children[i] ? <span className="mt-2 block">{children[i]}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

// Greyed sample rows (placeholder brands, no data): what the page looks like once rivals are picked.
function SampleRows() {
  const rows = [
    ["Brand A", "Sale or discount", [40, 46, 80]],
    ["Brand B", "Nothing new", [50, 48, 52]],
    ["Brand C", "Seasonal push", [38, 44, 60]],
  ];
  return (
    <div aria-hidden="true" className="select-none opacity-60">
      <p className="mb-2 text-sm text-slate-600">Sample (placeholder brands)</p>
      <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {rows.map(([n, chip, h]) => (
          <li key={n} className="flex items-center gap-4 px-4 py-3">
            <span className="w-28 font-semibold text-slate-700">{n}</span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{chip}</span>
            <span className="ml-auto inline-flex h-8 items-end gap-[2px]">
              {h.map((x, i) => (
                <span key={i} className={`block w-5 rounded-t-[3px] ${i === 2 ? "bg-pink-300" : "bg-pink-100"}`} style={{ height: `${x}%` }} />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Not a Watchlist customer (signed out, or signed in without access): what Watch does, 3 steps, one button.
function Pitch({ signedIn }) {
  return (
    <>
      <PageHead kicker="Watch" title="What your rivals sent this week" purpose="With Watchlist, pick up to five brands. We show what changed against each one's usual week." />
      <section className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <Steps />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link to="/pricing" className={btn.primary}>
            Start Watchlist: €99 a month
          </Link>
          {signedIn ? (
            <Link to="/watch/brands" className={btn.cta}>
              Or open any brand for free&nbsp;→
            </Link>
          ) : (
            <Link to="/auth?next=%2Fwatch" className={btn.cta}>
              Already a customer? Sign in&nbsp;→
            </Link>
          )}
        </div>
        <SampleLink />
      </section>
      <div className="max-w-2xl">
        <SampleRows />
      </div>
      {COMING_UP ? <ComingUp /> : null}
      <NextStep to="/check">Not ready? Check a push for free</NextStep>
    </>
  );
}

// Watchlist customer, nothing picked yet: the same 3 steps, done in place. The one explanation on the page (UX round
// 2, 2026-12-19): starring is a single line here, not a second 3-step card (StarredRows shows none for Watchlist).
function FirstVisit({ s, onSave, saving }) {
  const markets = s.markets || [];
  const [market, setMarket] = useState(null);
  return (
    <section className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">Pick your rivals</h2>
      <Steps markets={[]}>
        {[
          <div key="m" role="radiogroup" aria-label="Market" className="flex flex-wrap gap-2">
            {markets.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={market === m}
                onClick={() => setMarket(market === m ? null : m)}
                className={`min-h-[44px] rounded-full border px-3 text-base font-semibold sm:min-h-[40px] sm:text-sm ${market === m ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-300 bg-white text-slate-800 hover:border-slate-600"}`}
              >
                {watchMarketName(m)}
              </button>
            ))}
          </div>,
          <Picker key="p" search={s.search} picked={s.picked} picks={s.me.brands || []} saving={saving} onSave={onSave} market={market} />,
          null,
        ]}
      </Steps>
      <p className="text-base text-slate-600">
        To follow any other brand&apos;s latest pushes here, tap the star on its page.{" "}
        <Link to="/watch/brands" className={btn.link}>Open a brand</Link>
      </p>
    </section>
  );
}

// Signed in. Free accounts: the strip and their starred brands, with one line about Watchlist. Watchlist customers:
// the same, their rival pages merged into the rows, plus the rival picker and alert settings.
function SignedInWatch() {
  const s = useWatchlist();
  const stars = useStarred();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [mkt, setMkt] = useState({ key: "", label: "" });
  const onMarket = useCallback((key, label) => setMkt({ key, label }), []);
  const [params] = useSearchParams();
  const suffix = s.preview ? `?preview=${params.get("preview")}` : "";
  const pages = useMemo(() => {
    const by = Object.fromEntries((s.data?.pages || []).map((p) => [p.slug, p]));
    return (s.me?.brands || []).map((b) => by[b]).filter(Boolean);
  }, [s.data, s.me]);

  // A brand page's "Add or remove rivals" lands here with #edit: open that fold and bring it into view.
  useEffect(() => {
    if (!s.loading && window.location.hash === "#edit") document.getElementById("edit")?.scrollIntoView({ block: "start" });
  }, [s.loading]);

  const saveBrands = async (list) => {
    setSaving(true);
    const r = await s.save("/brands", { brands: list });
    setSaving(false);
    setMsg(r.ok ? "" : "Could not save your rivals.");
    if (RUN9_BRIEF && r.ok) stars.refresh();        // run 9: stars and rivals are one list
  };

  if (s.loading) return <LoadingState label="Loading your rivals…" />;
  const free = s.error === "no_access" && s.reason !== "email_not_verified";
  // Persona run 9 R9-3: one list. A Watchlist customer with brands on it (starred ones included, some outside the
  // Watchlist catalogue) gets the brief link and the edit fold, not the first-visit steps.
  const listed = RUN9_BRIEF ? (s.me?.brands || []).length : pages.length;
  const extra = RUN9_BRIEF ? s.me?.extra || [] : [];

  return (
    <>
      <PageHead
        kicker="Watch"
        title={free ? "This week" : "Your rivals this week"}
        purpose={free ? "Your market's week, the newest pushes, and the brands you follow." : `${PURPOSE}${s.data?.as_of ? ` Data to ${fmtDay(s.data.as_of)}.` : ""}`}
      >
        {!free && <StaleLine data={s.data} />}
        {s.preview ? <p className="text-xs text-amber-800">Preview data (dev only).</p> : null}
      </PageHead>
      <MarketWeek onMarket={onMarket} />
      {COMING_UP && !s.preview && (free || pages.length) ? <ComingUp sector={mkt.key} /> : null}
      {WEEKLY_BRIEF && !free && !s.error && listed ? (
        <p className="text-sm max-sm:text-base text-slate-700">
          Your weekly brief: new offers from your rivals and what is coming up.{" "}
          <Link to="/watch/brief" className={btn.link}>Read the brief&nbsp;→</Link>
        </p>
      ) : null}
      <LatestPushes market={mkt.key} marketLabel={mkt.label} />
      {free ? (
        <>
          <StarredRows suffix={suffix} />
          <p className="max-w-2xl text-sm max-sm:text-base text-slate-700">
            Watchlist adds each rival&apos;s week against its usual week, offers and campaigns, and full history.{" "}
            <Link to="/pricing" className="font-semibold text-pink-700 hover:underline">€99 a month&nbsp;→</Link>{" "}
            <SampleLink className={btn.link} />
          </p>
        </>
      ) : s.error ? (
        <Status s={s} />
      ) : (
        <>
          <StarredRows pages={pages} suffix={suffix} empty={null} />
          {!listed ? (
            <FirstVisit s={s} onSave={saveBrands} saving={saving} />
          ) : (
            <>
              {msg ? <p className="text-sm max-sm:text-base text-red-800">{msg}</p> : null}
              <Fold id="edit" summary="Add or remove Watchlist rivals" open={typeof window !== "undefined" && window.location.hash === "#edit"}>
                <Picker search={s.search} picked={s.picked} picks={s.me.brands || []} saving={saving} onSave={saveBrands} />
                {extra.length ? (
                  <p className="mt-3 text-sm max-sm:text-base text-slate-700">
                    Kept but not watched (your plan follows five brands): {extra.map((x) => x.name || x.slug).join(", ")}. To watch one,
                    remove a brand here, then star it on its page.
                  </p>
                ) : null}
              </Fold>
              {/* Run 9 R9-4: no alert is sent yet (the alert checks failed), so the settings that promised them are hidden. */}
              {!RUN9_BRIEF && s.me.alerts_enabled ? (
                <Fold id="alert-settings" summary="Alert settings">
                  <AlertSettings
                    me={s.me}
                    saving={saving}
                    message={msg}
                    onSave={async (body) => {
                      setSaving(true);
                      const r = await s.save("/alerts", body);
                      setSaving(false);
                      setMsg(r.ok ? "Saved." : r.body?.hint || "Could not save the alert settings.");
                    }}
                  />
                </Fold>
              ) : null}
              <p className="text-xs text-slate-600">{s.data?.caveat || CAVEAT}</p>
            </>
          )}
        </>
      )}
      <NextStep to="/explore">Compare with what is normal in your market</NextStep>
    </>
  );
}

export function WatchHome() {
  const { isAuthenticated, isLoading } = useAuth0();
  const [params] = useSearchParams();
  const preview = import.meta.env.DEV && params.get("preview");
  return (
    <AppShell title="Watch" description="What your rivals sent this week." path="/watch" width="max-w-5xl" className="space-y-6" index={!isAuthenticated}>
      {isLoading ? <LoadingState label="Loading…" /> : isAuthenticated || preview ? <SignedInWatch /> : <Pitch signedIn={false} />}
    </AppShell>
  );
}

// One brand page for everyone. A watched brand (Watchlist data for this slug) gets its changes, offers and send hours
// first; every brand gets the rhythm and the labels (top 3 free, all for Watchlist customers, decided by the API).
// Persona run 3 (BRAND_PREVIEW): signed out, a brand page opens as a preview (its coverage, one chart, the market view
// for a thin brand, its own email when ready) with the free-account step under it, instead of only the sign-in wall.
export function WatchBrand() {
  const { isAuthenticated, isLoading } = useAuth0();
  if (BRAND_PREVIEW && !isLoading && !isAuthenticated) return <WatchBrandPreview />;
  return <WatchBrandFull />;
}

function WatchBrandPreview() {
  const { slug } = useParams();
  const brand = useCoverageBrand(slug);
  const name = brand?.name || null;
  return (
    <AppShell title={name || "Brand"} path={`/watch/${slug}`} width="max-w-5xl" className="space-y-8">
      <PageHead
        crumbs={[{ to: "/watch", label: "Watch" }, { label: name || "Brand" }]}
        title={name || (brand === undefined ? "Loading…" : "Brand not found")}
        purpose={brand?.market?.label || null}
      />
      {brand === undefined ? (
        <LoadingState label="Loading this brand…" />
      ) : !brand ? (
        <Card title="We don't track this brand">
          <p className="text-sm max-sm:text-base text-slate-700">
            <Link to={`/coverage?q=${encodeURIComponent(slug.replace(/-+/g, " "))}`} className="font-semibold text-pink-700 hover:underline">
              Check which brands we track&nbsp;→
            </Link>
          </p>
        </Card>
      ) : (
        <CoverageBrandBody brand={brand} slug={slug} preview />
      )}
      <p className="text-xs text-slate-600">Tracked by NotiFlow, Irish time. Brands segment and personalise sends, so read every figure as directional.</p>
    </AppShell>
  );
}

function WatchBrandFull() {
  const { slug } = useParams();
  const s = useWatchlist();
  const [found, setFound] = useState(undefined);        // undefined = looking up, null = not a brand we track
  const [lookupFailed, setLookupFailed] = useState(false); // the lookup itself failed (rate limit, 5xx): not "not found"
  const [attempt, setAttempt] = useState(0);
  const [params] = useSearchParams();
  const suffix = s.preview ? `?preview=${params.get("preview")}` : "";

  const watched = (s.data?.pages || []).find((x) => x.slug === slug) || null;
  const alt = watched ? brandSlug(watched.name) : null;
  // Resolve just this brand (decision 47: the page never loads the brand list).
  useEffect(() => {
    let live = true;
    setFound(undefined);
    setLookupFailed(false);
    brandBySlug(API_URL, slug)
      .then((b) => b || (alt && alt !== slug ? brandBySlug(API_URL, alt) : null))
      .then((b) => live && setFound(b || null))
      .catch(() => {
        if (!live) return;
        setLookupFailed(true);
        setFound(null);
      });
    return () => {
      live = false;
    };
  }, [slug, alt, attempt]);

  const known = found || null;
  // Run 3 item 6 (BRAND_PREVIEW): a tracked brand with no push page (email-only, thin travel) opens from its coverage row
  const cov = useCoverageBrand(slug, { skip: !BRAND_PREVIEW || found !== null || lookupFailed || !!watched });
  const fromCoverage = BRAND_PREVIEW && found === null && !lookupFailed && !watched && cov ? cov : null;
  const name = watched?.name || known?.name || fromCoverage?.name || null;
  useEffect(() => {
    if (known) pushRecent(known);
  }, [known]);

  const loading = s.loading || found === undefined || (BRAND_PREVIEW && found === null && !lookupFailed && !watched && cov === undefined);
  // Watchlist customers (the API granted access) add a brand as a rival; everyone else sees what Watchlist adds.
  const hasWatchlist = !s.loading && !!s.me && s.error !== "no_access";
  const sub = watched ? `${watched.market_label} · last 4 weeks to ${fmtDay(watched.window?.to)}` : known ? known.market : null;

  return (
    <AppShell title={name || "Brand"} path={`/watch/${slug}`} width="max-w-5xl" className="space-y-8">
      <PageHead
        crumbs={[{ to: `/watch${suffix}`, label: "Watch" }, { to: "/watch/brands", label: "Brands" }, { label: name || "Brand" }]}
        title={name || (loading ? "Loading…" : lookupFailed ? "Brand" : "Brand not found")} purpose={sub}>
        {watched ? <StaleLine data={s.data} /> : null}
        {name ? <StarButton brand={known?.name || name} className="mt-2" /> : null}
      </PageHead>
      {loading ? (
        <LoadingState label="Loading this brand…" />
      ) : !name && lookupFailed ? (
        <ErrorState title="We couldn't load this brand" onRetry={() => setAttempt((a) => a + 1)}>
          Please try again in a moment.
        </ErrorState>
      ) : !name ? (
        <Card title="We don't track this brand">
          <p className="text-sm max-sm:text-base text-slate-700">
            Pick another one.{" "}
            <Link to="/watch/brands" className="font-semibold text-pink-700 hover:underline">
              Open a brand&nbsp;→
            </Link>
          </p>
        </Card>
      ) : fromCoverage ? (
        <CoverageBrandBody brand={fromCoverage} slug={slug} />
      ) : (
        <>
          {watched && COMING_UP && !s.preview ? <ComingUp brand={slug} /> : null}
          {watched && (TRENDING || MENTIONS) && !s.preview ? <RivalTrends brand={slug} name={name} /> : null}
          {watched ? (
            <BrandPage p={watched} />
          ) : hasWatchlist ? (
            <p className="text-sm max-sm:text-base text-slate-700">
              Add this brand as a rival to see its changes and offers.{" "}
              <Link to={`/watch${suffix}#edit`} className="font-semibold text-pink-700 hover:underline">
                Add or remove rivals&nbsp;→
              </Link>
            </p>
          ) : (
            <p className="text-sm max-sm:text-base text-slate-700">
              Changes and offers for this brand come with Watchlist.{" "}
              <Link to="/pricing" className="font-semibold text-pink-700 hover:underline">
                See Watchlist&nbsp;→
              </Link>
            </p>
          )}
          <BrandFingerprint brandKey={known?.slug || slug} />
          {known || !watched ? <BrandRhythm brand={known?.name || name} market={known?.market || watched?.market_label || ""} /> : null}
          {EMAIL_LIVE ? <BrandEmailCard slug={known?.slug || slug} name={known?.name || name} /> : null}
          <p className="text-xs text-slate-600">
            Pushes tracked by NotiFlow, Irish time. Brands segment and personalise sends, so read every figure as directional.
          </p>
          <NextStep to={`/explore/search?brand=${encodeURIComponent(known?.name || name)}`}>See this brand&apos;s pushes, word for word</NextStep>
        </>
      )}
    </AppShell>
  );
}

// Open any brand: one combobox, grouped by market, nothing listed until you type.
export function WatchBrands() {
  const nav = useNavigate();
  return (
    <AppShell title="Open a brand" path="/watch/brands" width="max-w-3xl" className="space-y-6">
      <PageHead back={{ to: "/watch", label: "Watch" }} title="Open a brand" purpose="How often one brand pushes, when, and what about. Free for any brand we track." />
      <BrandCombobox
        id="open-brand"
        label="Brand"
        search={(q) => searchBrands(API_URL, q)}
        onPick={(b) => {
          pushRecent(b);
          nav(`/watch/${b.slug}`);
        }}
        action={(b) => <StarButton brand={b.name} compact />}
        className="max-w-md"
      />
      <p className="text-sm max-sm:text-base text-slate-600">Tap the star to follow a brand on Watch.</p>
      <NextStep to="/watch">Watch up to five rivals every week</NextStep>
    </AppShell>
  );
}

export default WatchHome;
