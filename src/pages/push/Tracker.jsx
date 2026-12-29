// Audit 2026-12-29 signed-in row 8: outward copy calls this Watchlist (as Billing and /pricing do), every upgrade
// button goes to /pricing, and no sentence carries the user's own email address. Limits from PLAN_LIMITS.
// /tracker: the brand tracker. Sign in, pick your brands, see each one's days against its own average day, send
// hours, offers and latest pushes word for word. On by default since 2026-12-19 (VITE_FEATURE_TRACKER=0 = off);
// access = the paid plan (the API decides: Watchlist customers, a tracker subscription or the allowlist).
// The API serves indices and shares only (api app/services/tracker_outward.py): no push counts on this page.
import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";
import { Bars, Loading, Panel, PushPageShell, PushQuote } from "../../components/push/PushParts";
import BrandCombobox from "../../components/ui/BrandCombobox";
import { STANDARD_LINE } from "../../utils/siteNumbers.js";
import { TRACKER_DIGEST } from "../../flags.js";
import { ErrorState } from "../../components/ui/States";
import PaywallNotice from "../../components/ui/PaywallNotice";
import { btn } from "../../components/ui/tokens";
import { FEATURE_PUSH_PAGES, fmtDay, fmtHour } from "../../utils/pushSnapshot";
import BrandRequestForm from "../../components/tracker/BrandRequestForm";
import ExportButton from "../../components/tracker/ExportButton";
import { brandExportDoc, trackerExportDoc } from "../../utils/trackerExport";
import { utcDataTo } from "../../utils/trackerDigest";
import { FEATURE_COPY_CHECK } from "../../utils/trackerTools";
import { FEATURE_TRACKER_BILLING, openPortal } from "../../utils/billing";
import { CONTACT_EMAIL, PLAN_LIMITS, TRACKER_BUY_URL, numberWord } from "../../constants.js";
import { activeDayBand, isSparseWindow } from "../../utils/pace";
import {
  FEATURE_MARKET_TRACKER,
  SAMPLE,
  cadenceText,
  marketByKey,
  openMarkets,
  previewMarkets,
  saveTrackerMarket,
} from "../../utils/markets";
import {
  DEV_PREVIEW,
  FEATURE_TRACKER_ALERTS,
  NO_ALERTS_TEXT,
  categoryText,
  fetchTrackerMe,
  maxBrands,
  saveTrackerBrands,
  searchTrackerBrands,
  trackerBrands,
  useTrackerAlerts,
  useTrackerData,
} from "../../utils/tracker";
import { possessive } from "../../utils/marketView.js";

const CONTACT = CONTACT_EMAIL;
const accessMailto = `mailto:${CONTACT}?subject=${encodeURIComponent("NotiFlow Watchlist")}`;
const UP_TO = `up to ${numberWord(PLAN_LIMITS.watchlistBrands)} brands`;

// ux.md change 4: every tracker state ends in a next action (one pink button, at most one quiet link).
function Actions({ children }) {
  return <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>;
}
// Shared by /tracker and /tracker/digest: sign-in, allowlist check, saved picks.
export function useTrackerAccess() {
  const { isAuthenticated, isLoading, loginWithRedirect, getAccessTokenSilently } = useAuth0();
  const signedIn = DEV_PREVIEW || isAuthenticated;
  const [me, setMe] = useState(null);
  const [error, setError] = useState(null);
  const [params] = useSearchParams();
  // Back from Stripe Checkout: the webhook may land a few seconds after the redirect, so ask again for ~30 s.
  const paid = FEATURE_TRACKER_BILLING && params.get("checkout") === "success";
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!signedIn) return undefined;
    let alive = true;
    let timer;
    fetchTrackerMe(getAccessTokenSilently)
      .then((m) => {
        if (!alive) return;
        if (DEV_PREVIEW && FEATURE_MARKET_TRACKER) m = { ...m, markets: previewMarkets() };
        setMe(m);
        if (paid && !m.access && tries < 10) timer = setTimeout(() => alive && setTries((t) => t + 1), 3000);
      })
      .catch((e) => alive && setError(e));
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [signedIn, getAccessTokenSilently, paid, tries]);

  const save = useCallback(
    async (brands) => {
      const r = await saveTrackerBrands(getAccessTokenSilently, brands);
      setMe((m) => ({ ...m, brands: r.brands }));
    },
    [getAccessTokenSilently]
  );

  const saveMarket = useCallback(
    async (key) => {
      const r = await saveTrackerMarket(getAccessTokenSilently, key);
      setMe((m) => ({ ...m, markets: r.markets }));
    },
    [getAccessTokenSilently]
  );

  const login = (returnTo) => loginWithRedirect({ appState: { returnTo } });
  const activating = paid && me && !me.access ? (tries < 10 ? "waiting" : "slow") : null;
  return {
    loading: !DEV_PREVIEW && isLoading,
    signedIn,
    me,
    error,
    save,
    saveMarket,
    login,
    getToken: getAccessTokenSilently,
    activating,
  };
}

// Renders the sign-in / no-access states; returns null when the user may use the tracker.
export function TrackerGate({ access, returnTo }) {
  const { loading, signedIn, me, error, login, activating } = access;
  if (loading) return <Loading />;
  if (!signedIn && FEATURE_TRACKER_BILLING) {
    return (
      <Panel
        kicker={FEATURE_MARKET_TRACKER ? "Market tracker" : "Watchlist"}
        title={FEATURE_MARKET_TRACKER ? "Track what your market pushes" : `Watchlist: follow ${UP_TO}`}
      >
        <p className="text-slate-700">
          {FEATURE_MARKET_TRACKER
            ? "A market digest by email, with alerts when volume, themes, offers or send times move. "
            : "Pushes per day, send hours, offers and the latest pushes word for word, for the brands you choose. "}
          €99 a month.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => login(returnTo)}
            className="px-5 py-3 rounded-xl font-semibold bg-pink-700 text-white hover:bg-pink-800 transition"
          >
            Sign in
          </button>
          <Link to="/pricing" className="px-5 py-3 rounded-xl font-semibold border border-slate-900 text-slate-900 hover:bg-slate-50">
            See plans
          </Link>
        </div>
      </Panel>
    );
  }
  if (!signedIn) {
    return (
      <Panel kicker="Watchlist" title="Sign in to open your Watchlist">
        <p className="text-slate-700">
          Pick {UP_TO} and see how each one sends, day by day, against its own usual pattern. Part of Watchlist.
        </p>
        <Actions>
          <button type="button" onClick={() => login(returnTo)} className={btn.primary}>
            Sign in
          </button>
          <Link to={TRACKER_BUY_URL} className={btn.link}>
            See Watchlist →
          </Link>
        </Actions>
      </Panel>
    );
  }
  if (error?.paywall) return <PaywallNotice paywall={error.paywall} />;
  if (error)
    return (
      <ErrorState title="We couldn't check your Watchlist access" onRetry={() => window.location.reload()}>
        Try again in a moment, or email{" "}
        <a className={btn.link} href={accessMailto}>
          {CONTACT}
        </a>
        .
      </ErrorState>
    );
  if (!me) return <Loading />;
  if (me.access) return null;
  if (activating) {
    return (
      <Panel kicker="Watchlist" title={activating === "waiting" ? "Payment received" : "Almost there"}>
        <p className="text-slate-700" role="status">
          {activating === "waiting" ? (
            "Thanks. We're switching on your Watchlist; this takes a few seconds."
          ) : (
            <>
              Your payment went through but Watchlist isn't switched on yet. Reload this page in a minute, or email{" "}
              <a className="text-pink-700 font-semibold hover:underline" href={`mailto:${CONTACT}?subject=NotiFlow Watchlist access`}>
                {CONTACT}
              </a>
              .
            </>
          )}
        </p>
      </Panel>
    );
  }
  if (me.reason === "not_on_allowlist" && me.can_subscribe && FEATURE_TRACKER_BILLING) {
    return (
      <Panel kicker="Watchlist" title="Start your Watchlist">
        <p className="text-slate-700">
          This account doesn&apos;t have Watchlist yet. It&apos;s €99 a month,{" "}
          {FEATURE_MARKET_TRACKER ? "and you pick your market on the plans page." : "and you pick your brands straight after paying."}
        </p>
        <Actions>
          <Link to="/pricing" className={btn.primary}>
            See plans
          </Link>
          <Link to="/watch" className={btn.link}>
            Back to home
          </Link>
        </Actions>
      </Panel>
    );
  }
  // Signed in without access. Each reason gets its own next step.
  if (me.reason === "email_not_verified" || me.reason === "email_unavailable") {
    const verify = me.reason === "email_not_verified";
    return (
      <Panel kicker="Watchlist" title={verify ? "Verify your email first" : "Sign in again"}>
        <p className="text-slate-700">
          {verify
            ? "Use the link in your sign-up email, then reload this page."
            : "We couldn't read the email address on this account."}
        </p>
        <Actions>
          {verify ? (
            <button type="button" onClick={() => window.location.reload()} className={btn.primary}>
              I've verified: reload
            </button>
          ) : (
            <button type="button" onClick={() => login(returnTo)} className={btn.primary}>
              Sign in again
            </button>
          )}
          <a href={accessMailto} className={btn.link}>
            Email {CONTACT}
          </a>
        </Actions>
      </Panel>
    );
  }
  // not_on_allowlist, disabled or anything else: this account is not on the paid plan.
  return (
    <Panel kicker="Watchlist" title="This page comes with Watchlist">
      <p className="text-slate-700">
        This account is on the free plan. Watchlist follows {UP_TO}, day by day, with their offers and latest pushes.
      </p>
      <Actions>
        <Link to={TRACKER_BUY_URL} className={btn.primary}>
          Get Watchlist
        </Link>
      </Actions>
    </Panel>
  );
}

function Stat({ value, label }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-xl font-semibold text-slate-900 tabular-nums">{value}</p>
      <p className="text-xs text-slate-600">{label}</p>
    </div>
  );
}

function Picker({ snap, initial, onSave, onCancel }) {
  const max = maxBrands(snap);
  const known = Object.fromEntries(trackerBrands(snap).map((b) => [b.slug, b]));
  const [picked, setPicked] = useState(() => initial.filter((s) => known[s]).map((s) => known[s]));
  const [state, setState] = useState({ saving: false, error: null });
  const add = (b) => setPicked((p) => (p.some((x) => x.slug === b.slug) || p.length >= max ? p : [...p, b]));
  const remove = (slug) => setPicked((p) => p.filter((x) => x.slug !== slug));

  const submit = async () => {
    setState({ saving: true, error: null });
    try {
      await onSave(picked.map((b) => b.slug));
    } catch (e) {
      setState({ saving: false, error: e });
    }
  };

  return (
    <Panel kicker="Step 1" title={`Pick up to ${max} brands to track`}>
      <p className="text-sm text-slate-700">Watchlist covers {categoryText(snap)}. Type a brand name to find it.</p>
      <div className="mt-4">
        <BrandCombobox
          id="tracker-brand"
          label="Add a brand"
          search={searchTrackerBrands}
          onPick={add}
          exclude={picked.map((b) => b.slug)}
          disabled={picked.length >= max}
          showRecent={false}
        />
      </div>
      {picked.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Brands you picked">
          {picked.map((b) => (
            <li key={b.slug}>
              <button
                type="button"
                onClick={() => remove(b.slug)}
                aria-label={`Remove ${b.name}`}
                className="min-h-[44px] px-3 py-2 rounded-full text-sm font-medium border bg-pink-500 border-pink-500 text-white hover:bg-pink-600"
              >
                {b.name} ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!picked.length || state.saving}
          onClick={submit}
          className="px-5 py-3 rounded-xl font-semibold bg-pink-700 text-white hover:bg-pink-800 transition disabled:opacity-50"
        >
          {state.saving ? "Saving…" : `Track ${picked.length} ${picked.length === 1 ? "brand" : "brands"}`}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-sm font-semibold text-slate-600 hover:underline">
            Cancel
          </button>
        )}
        <span className="text-sm text-slate-500">
          {picked.length} of {max} picked
        </span>
      </div>
      {state.error && <p className="mt-3 text-sm text-red-700">Couldn't save your brands. Please try again.</p>}
      {FEATURE_TRACKER_BILLING && (
        <div className="mt-6 pt-5 border-t border-slate-200">
          <BrandRequestForm page="tracker" compact />
        </div>
      )}
    </Panel>
  );
}

const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)}%`);

// "Offers this brand named this week" (P1 panel, built daily): the brand's own offers over the last 7 days and its
// own previous 7 days. Never compared with other brands; promo codes are flagged, never shown.
function OffersWeek({ o }) {
  const lw = o.vs_last_week || {};
  return (
    <>
      <h3 className="mt-6 mb-2 text-sm font-semibold text-slate-800">Offers named in the last 7 days</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat value={pct(o.offer_share)} label={`Pushes naming an offer (the 7 days before: ${pct(lw.offer_share)})`} />
        <Stat value={`${o.days_with_offer} of 7`} label="Days with an offer" />
        <Stat
          value={o.depth_median != null ? `${o.depth_median}%` : "–"}
          label={`Median % off named (before: ${lw.depth_median != null ? `${lw.depth_median}%` : "–"})`}
        />
      </div>
      {o.offers?.length ? (
        <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {o.offers.map((x) => (
            <li key={x.label} className="min-w-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2 text-sm">
              <span className="min-w-0 font-semibold text-slate-900">{x.label}</span>
              <span className="text-slate-600">
                first named {x.first_seen}, named on {x.days_named} of 7 days{x.end_text ? `, ends ${x.end_text}` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-700">No offers named in the last 7 days.</p>
      )}
      <p className="mt-2 text-xs text-slate-600">
        Read from the push text. A promo code is noted when a push asks for one; the code itself is never stored.
      </p>
    </>
  );
}

// Cadence alerts for the picked brands, in the API's order (pick order, then type). Each brand against itself only.
function AlertsPanel({ state }) {
  const body = state.data;
  if (!body && !state.error) return null;
  const quality = body?.alerts?.find((a) => a.data_quality?.line)?.data_quality?.line;
  return (
    <Panel kicker="Alerts" title="Changes in how your brands send">
      {state.error ? (
        <p className="text-sm text-slate-700">Alerts are unavailable right now. Please try again later.</p>
      ) : body.alerts.length ? (
        <ul className="grid gap-2">
          {body.alerts.map((a) => (
            <li key={a.alert_id} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800">
              {a.headline}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-700">{NO_ALERTS_TEXT}</p>
      )}
      {quality && <p className="mt-3 text-xs text-slate-600">{quality}</p>}
      {body?.caveat && <p className="mt-1 text-xs text-slate-600">{body.caveat}</p>}
    </Panel>
  );
}

// "1.4x" / "0.6x" against the week before; "About the same" within 10%.
function changeText(r) {
  if (r == null) return "–";
  if (Math.abs(r - 1) < 0.1) return "About the same";
  return `${r.toFixed(1)}x`;
}

function BrandTimeline({ page, getToken }) {
  const o = page.offers || {};
  const days = page.days || [];
  // Quiet brand (audit 2026-12-29 row 5): bands only, no per-day index chart.
  const sparse = isSparseWindow({ has_data: true, active_day_share: page.active_share, days: (page.per_day_index || []).map((index) => ({ index })) });
  const span = days.length
    ? `${fmtDay(days[0], { day: "numeric", month: "short" })} to ${fmtDay(days[days.length - 1], { day: "numeric", month: "short" })}`
    : "the last 30 days";
  return (
    <Panel kicker={page.category} title={page.name}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat value={sparse ? activeDayBand(page.active_share) : pct(page.active_share)} label={`Days with a push, last ${days.length || 30} days`} />
        <Stat value={changeText(page.week_change)} label="Last 7 days vs the 7 before" />
        <Stat value={pct(o.pct_off_share)} label="Pushes naming a % off" />
        <Stat value={o.max_pct_off ? `${o.max_pct_off}%` : "–"} label="Biggest % off named" />
      </div>

      {!sparse && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-slate-800">Each day against {possessive(page.name)} average day, {span}</h3>
          <p className="mb-2 text-xs text-slate-600">100 = an average day for this brand; 200 = twice as busy.</p>
          <Bars
            values={page.per_day_index || []}
            labels={days.map((d) => fmtDay(d))}
            tick={(i) => (i % 7 === 0 && days[i] ? fmtDay(days[i], { day: "numeric", month: "short" }) : "")}
            height={110}
            format={(v) => `${v} (100 = average day)`}
            summary={`${page.name}: each day against its own average day, ${span}.`}
          />
        </>
      )}

      {page.hour_shares && <HourShares page={page} />}

      <h3 className="mt-6 mb-2 text-sm font-semibold text-slate-800">Offers, last 30 days</h3>
      <p className="text-sm text-slate-700">
        <span className="font-semibold tabular-nums">{pct(o.pct_off_share)}</span> of pushes named a % off,{" "}
        <span className="font-semibold tabular-nums">{pct(o.free_delivery_share)}</span> mentioned free delivery or returns,{" "}
        <span className="font-semibold tabular-nums">{pct(o.promo_code_share)}</span> carried a promo code
        {(o.common_pct_off || []).length > 0 && `. Most used: ${o.common_pct_off.map((x) => `${x}% off`).join(", ")}`}.
      </p>
      {page.offers_week && <OffersWeek o={page.offers_week} />}
      <ExportButton getToken={getToken} doc={() => brandExportDoc(page)} label={`Export ${page.name}`} className="mt-4" />
      {FEATURE_PUSH_PAGES && page.public_page !== false && (
        <p className="mt-3 text-sm">
          <Link to={`/brand/${page.slug}`} className="text-pink-700 font-semibold hover:underline">
            {possessive(page.name)} public page
          </Link>
        </p>
      )}
    </Panel>
  );
}

// Send hours as shares of the brand's pushes (data-viz.md change 4): top 3 hours highlighted.
function HourShares({ page }) {
  const shares = page.hour_shares;
  const top3 = shares
    .map((v, h) => [v, h])
    .filter(([v]) => v > 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(([, h]) => h);
  const busiest = top3.map(fmtHour).join(", ");
  return (
    <>
      <h3 className="mt-6 mb-2 text-sm font-semibold text-slate-800">
        Share of pushes by hour (Irish time){busiest ? `: busiest ${busiest}` : ""}
      </h3>
      <Bars
        values={shares}
        labels={shares.map((_, h) => fmtHour(h))}
        tick={(h) => (h % 3 === 0 ? String(h).padStart(2, "0") : "")}
        height={80}
        format={(v) => `${Math.round(v * 100)}% of pushes`}
        highlight={top3}
        summary={`Share of ${possessive(page.name)} pushes by hour of day (Irish time) over ${(page.days || []).length} days. Busiest: ${busiest || "none"}.`}
      />
    </>
  );
}

// Footer: what the numbers are and how fresh. No counts, no notes about what is left out.
function TrackerNote({ snap }) {
  return (
    <div className="text-xs text-slate-500 space-y-1">
      <p>{STANDARD_LINE}</p>
      <p>{snap.caveat}</p>
      <p>Data to {utcDataTo(snap.data_to)}. Updated every morning.</p>
      {snap.demo && (
        <p className="font-semibold text-amber-700">Demo data: the brands and pushes on this page are invented for layout review.</p>
      )}
    </div>
  );
}

// Market tracker (VITE_FEATURE_MARKET_TRACKER): the subscriber's market and a way to switch it. Market-wide only.
function MarketPanel({ me, onSave }) {
  const current = marketByKey((me.markets || [])[0]);
  const options = openMarkets(me);
  const [editing, setEditing] = useState(!current);
  const [choice, setChoice] = useState(current?.key || options[0]?.key);
  const [state, setState] = useState({ saving: false, error: null });

  const submit = async (e) => {
    e.preventDefault();
    setState({ saving: true, error: null });
    try {
      await onSave(choice);
      setState({ saving: false, error: null });
      setEditing(false);
    } catch (err) {
      setState({ saving: false, error: err });
    }
  };

  if (!editing && current) {
    return (
      <Panel kicker="Your market" title={current.label}>
        <p className="text-slate-700">
          {current.cadence === "monthly"
            ? "Your market digest arrives by email once a month, covering the month before."
            : "Your market digest arrives by email every Monday, covering the Monday to Sunday before."}{" "}
          Each one flags what moved: volume spikes or quiet days, rising themes, offers and send times.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <button type="button" onClick={() => setEditing(true)} className="font-semibold text-pink-700 hover:underline">
            Change market
          </button>
          <a href={SAMPLE.src} target="_blank" rel="noreferrer" className="font-semibold text-pink-700 hover:underline">
            See a sample digest
          </a>
        </div>
      </Panel>
    );
  }

  return (
    <Panel kicker="Market tracker" title={current ? "Change your market" : "Pick your market"}>
      <form onSubmit={submit}>
        <fieldset>
          <legend className="sr-only">Market</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {options.map((m) => (
              <label
                key={m.key}
                className={`min-w-0 flex gap-3 items-start rounded-xl border p-3 cursor-pointer transition ${
                  choice === m.key ? "border-pink-700 bg-pink-50" : "border-slate-300 bg-white hover:border-slate-500"
                }`}
              >
                <input
                  type="radio"
                  name="tracker-market"
                  value={m.key}
                  checked={choice === m.key}
                  onChange={() => setChoice(m.key)}
                  className="mt-0.5 text-pink-700 focus:ring-pink-700"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{m.label}</span>
                  <span className="block text-xs text-slate-600">{cadenceText(m)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!choice || state.saving}
            className="px-5 py-3 rounded-xl font-semibold bg-pink-700 text-white hover:bg-pink-800 transition disabled:opacity-50"
          >
            {state.saving ? "Saving…" : "Save market"}
          </button>
          {current && (
            <button type="button" onClick={() => setEditing(false)} className="text-sm font-semibold text-slate-600 hover:underline">
              Cancel
            </button>
          )}
        </div>
        <p role="status" aria-live="polite" className="mt-3 text-sm text-red-700">
          {state.error ? "Couldn't save your market. Please try again." : ""}
        </p>
      </form>
    </Panel>
  );
}

function ManageBilling({ getToken }) {
  const [state, setState] = useState("idle");
  return (
    <button
      type="button"
      disabled={state === "opening"}
      onClick={async () => {
        setState("opening");
        try {
          await openPortal(getToken);
        } catch {
          setState("error");
        }
      }}
      className="font-semibold text-pink-700 hover:underline disabled:opacity-60"
    >
      {state === "opening" ? "Opening billing…" : state === "error" ? "Billing portal unavailable, try again" : "Manage billing"}
    </button>
  );
}

function Tracker() {
  const access = useTrackerAccess();
  const { data: snap, error } = useTrackerData(access.getToken, access.me);
  const alerts = useTrackerAlerts(access.getToken, access.me);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    document.title = "Watchlist | NotiFlow";
  }, []);

  const gate = <TrackerGate access={access} returnTo="/tracker" />;
  if (!access.me?.access) return <PushPageShell app title="Your Watchlist" path="/tracker">{gate}</PushPageShell>;

  // Market tracker: a subscriber without brand picks sees only their market (no brand data needed).
  // Allowlisted testers can still open the brand picker from here.
  if (FEATURE_MARKET_TRACKER && !(access.me.brands || []).length && !editing) {
    const billing = access.me.billing;
    return (
      <PushPageShell app title="Your Watchlist" path="/tracker">
        <header className="space-y-2">
          <p className="text-sm font-semibold text-pink-700">
            {billing?.source === "stripe" ? "Market tracker" : "Market tracker · early access"}
          </p>
          <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">Your market tracker</h1>
          <p className="text-slate-700">
            What your market pushed, when, and what changed, market-wide.
            {DEV_PREVIEW && <span className="ml-2 font-semibold text-amber-700">Local preview: no sign-in, market kept in this browser.</span>}
          </p>
          {FEATURE_TRACKER_BILLING && billing?.can_manage && (
            <p className="text-sm">
              <ManageBilling getToken={access.getToken} />
            </p>
          )}
          {billing?.cancel_at_period_end && billing.current_period_end && (
            <p className="text-sm text-slate-600">
              Your plan ends on{" "}
              {new Date(billing.current_period_end * 1000).toLocaleDateString("en-IE", { day: "numeric", month: "long", year: "numeric" })}
              . You can restart it from the billing portal.
            </p>
          )}
        </header>
        <MarketPanel me={access.me} onSave={access.saveMarket} />
        {billing?.source !== "stripe" && (
          <p className="text-sm">
            <button type="button" onClick={() => setEditing(true)} className="font-semibold text-pink-700 hover:underline">
              Track named brands as well
            </button>
          </p>
        )}
      </PushPageShell>
    );
  }

  if (!snap) {
    return (
      <PushPageShell app title="Your Watchlist" path="/tracker">
        {error?.paywall ? (
          <PaywallNotice paywall={error.paywall} />
        ) : error ? (
          <ErrorState title="Your Watchlist couldn't load" onRetry={() => window.location.reload()}>
            Try again in a moment, or email{" "}
            <a className={btn.link} href={accessMailto}>
              {CONTACT}
            </a>
            .
          </ErrorState>
        ) : (
          <Loading />
        )}
      </PushPageShell>
    );
  }

  const eligible = trackerBrands(snap);
  const pages = snap.brand_pages || {};
  const nameOf = Object.fromEntries(eligible.map((b) => [b.slug, b.name]));
  const picks = (access.me.brands || []).filter((s) => nameOf[s]);
  const choosing = editing || !picks.length;
  const pending = picks.some((s) => !pages[s]); // just saved new picks; their data is on its way

  const feed = picks
    .filter((s) => pages[s])
    .flatMap((s) => (pages[s].recent || []).map((q) => ({ ...q, brand: pages[s].name })))
    .sort((a, b) => (b.at || "").localeCompare(a.at || ""))
    .slice(0, 8);

  return (
    <PushPageShell app title="Your Watchlist" path="/tracker">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-pink-700">
          Watchlist
        </p>
        <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">
          {picks.length ? `Your Watchlist: ${picks.map((s) => nameOf[s]).join(", ")}` : "Your Watchlist"}
        </h1>
        <p className="text-slate-700">
          What each brand pushed, when, and with which offers, updated every morning.
          {DEV_PREVIEW && <span className="ml-2 font-semibold text-amber-700">Local preview: no sign-in, picks kept in this browser.</span>}
        </p>
        {picks.length > 0 && !choosing && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-1 text-sm">
            <button type="button" onClick={() => setEditing(true)} className={btn.cta}>
              Change brands
            </button>
            {TRACKER_DIGEST && (
              <Link to={`/tracker/digest${DEV_PREVIEW ? "?preview=1" : ""}`} className={btn.cta}>
                Preview the weekly email
              </Link>
            )}
            {FEATURE_COPY_CHECK && (
              <Link to={`/tracker/copy-check${DEV_PREVIEW ? "?preview=1" : ""}`} className={btn.cta}>
                Check a draft
              </Link>
            )}
            <ExportButton
              getToken={access.getToken}
              doc={() => trackerExportDoc({ pages, picks, alerts: alerts.data })}
              label="Export this Watchlist"
            />
            {FEATURE_TRACKER_BILLING && access.me.billing?.can_manage && <ManageBilling getToken={access.getToken} />}
          </div>
        )}
        {access.me.billing?.cancel_at_period_end && access.me.billing.current_period_end && (
          <p className="text-sm text-slate-600">
            Your plan ends on{" "}
            {new Date(access.me.billing.current_period_end * 1000).toLocaleDateString("en-IE", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
            . You can restart it from the billing portal.
          </p>
        )}
      </header>

      {FEATURE_MARKET_TRACKER && <MarketPanel me={access.me} onSave={access.saveMarket} />}

      {choosing ? (
        <Picker
          snap={snap}
          initial={picks}
          onSave={async (b) => {
            await access.save(b);
            setEditing(false);
          }}
          onCancel={picks.length || FEATURE_MARKET_TRACKER ? () => setEditing(false) : null}
        />
      ) : pending ? (
        <Loading error={error} />
      ) : (
        <>
          {FEATURE_TRACKER_ALERTS && <AlertsPanel state={alerts} />}
          <Panel kicker="Live timeline" title="Latest pushes, word for word">
            {feed.length ? (
              <ul className="grid gap-3">
                {feed.map((q, i) => (
                  <PushQuote key={`${q.brand}-${q.at}-${i}`} q={q} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-700">No quotable pushes from these brands in the last 30 days.</p>
            )}
          </Panel>
          {picks.map((s) => (
            <BrandTimeline key={s} page={pages[s]} getToken={access.getToken} />
          ))}
        </>
      )}
      <TrackerNote snap={snap} />
    </PushPageShell>
  );
}

export default Tracker;
