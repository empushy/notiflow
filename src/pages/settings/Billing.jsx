import React, { useCallback, useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import SettingsSidebar from "../../partials/settings/SettingsSidebar";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { btn, card, type } from "../../components/ui/tokens";
import { CHECKOUT, TRACKER, TRACKER_BILLING, WATCHLIST } from "../../flags.js";
import CheckoutButton from "../../components/ui/CheckoutButton";
import { CONTACT_EMAIL, CONTACT_MAILTO, TRACKER_BUY_URL } from "../../constants.js";
import { fetchTrackerMe } from "../../utils/tracker";
import { api as watchlistApi } from "../../utils/watchlist";
import { openPortal, PLANS } from "../../utils/billing";

// /settings/billing "Plan & billing" (ux.md new page B). Replaces the Mosaic billing and plans demo pages.
// Data: GET /web/tracker/me (access + billing summary, no Stripe ids) and POST /web/billing/portal (Stripe portal URL).
// With in-app billing off (launch), "Buy" goes to the Watchlist Payment Link (constants WATCHLIST_BUY_URL).
// Decision 19 (2026-12-08): with the tracker off (default) access comes from GET /web/watchlist/me (no billing summary,
// so a customer sees the plain "your plan" card) and the plan card opens /watchlist.

function formatDate(v) {
  if (!v) return null;
  const d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

// -> {kind: "free" | "paid" | "tracker", ...}
export function planView(me) {
  if (!me || !me.access) return { kind: "free" };
  const b = me.billing || {};
  if (b.source === "stripe") {
    const annual = b.plan === "annual";
    return {
      kind: "paid",
      price: annual ? `${PLANS.annual.price} a year` : `${PLANS.monthly.price} a month`,
      date: formatDate(b.current_period_end),
      ending: !!b.cancel_at_period_end,
      canManage: TRACKER_BILLING && !!b.can_manage,
    };
  }
  return { kind: "tracker" };
}

function PlanCard({ view, onPortal, portalState }) {
  if (view.kind === "paid")
    return (
      <section className={card.featured}>
        <p className={type.kicker}>Your plan</p>
        <h2 className={`${type.h3} mt-1`}>Watchlist: {view.price}</h2>
        <p className={`${type.body} mt-1`}>
          {view.date ? (view.ending ? `Ends on ${view.date}. You keep access until then.` : `Renews on ${view.date}.`) : "Active."}
        </p>
        {view.canManage ? (
          <div className="mt-4">
            <button type="button" className={btn.primary} onClick={onPortal} disabled={portalState === "opening"}>
              {portalState === "opening" ? "Opening the billing portal…" : "Manage billing and invoices"}
            </button>
            {portalState === "error" && (
              <p role="alert" className="mt-2 text-sm text-pink-700">
                The billing portal couldn't be opened. Please try again, or email {CONTACT_EMAIL}.
              </p>
            )}
          </div>
        ) : (
          <p className={`${type.meta} mt-3`}>
            Billing questions:{" "}
            <a className={btn.link} href={`${CONTACT_MAILTO}?subject=NotiFlow billing`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        )}
      </section>
    );

  if (view.kind === "tracker")
    return (
      <section className={card.featured}>
        <p className={type.kicker}>Your plan</p>
        <h2 className={`${type.h3} mt-1`}>Watchlist</h2>
        <p className={`${type.body} mt-1`}>Up to five brands, each against its own usual week.</p>
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          {WATCHLIST && (
            <Link to="/watch" className={btn.primary}>
              Open your watchlist
            </Link>
          )}
          <a className={btn.secondary} href={`${CONTACT_MAILTO}?subject=NotiFlow billing`}>
            Billing questions: {CONTACT_EMAIL}
          </a>
        </div>
      </section>
    );

  return (
    <section className={card.base}>
      <p className={type.kicker}>Your plan</p>
      <h2 className={`${type.h3} mt-1`}>Free</h2>
      <p className={`${type.body} mt-1`}>Free tools, search and your API key (rate-limited).</p>
      <p className={`${type.body} mt-3`}>
        Want to follow your competitors? Watchlist shows up to five brands against their own usual week. {PLANS.monthly.price} a month, cancel any time.
      </p>
      <div className="mt-4 flex flex-col sm:flex-row gap-3">
        {TRACKER_BILLING ? (
          <Link to="/pricing" className={btn.primary}>
            See plans
          </Link>
        ) : CHECKOUT ? (
          <>
            <CheckoutButton planKey="watchlist" className={btn.primary} />
            <Link to="/pricing" className={btn.secondary}>
              See all plans
            </Link>
          </>
        ) : (
          <a href={TRACKER_BUY_URL} className={btn.primary}>
            Get Watchlist
          </a>
        )}
        <Link to="/check" className={btn.secondary}>
          Open the free tools
        </Link>
      </div>
    </section>
  );
}

export default function Billing() {
  const { getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: TRACKER || WATCHLIST, error: null, me: null });
  const [portalState, setPortalState] = useState("idle");

  const load = useCallback(() => {
    if (!TRACKER && !WATCHLIST) return; // both off: nobody has a plan, so everyone is on Free
    setState({ loading: true, error: null, me: null });
    const getMe = TRACKER
      ? fetchTrackerMe(() => getAccessTokenSilently())
      : watchlistApi(() => getAccessTokenSilently(), "/me").then((r) => {
          if (r.status === 200) return r.body;
          if (r.status === 403) return { access: false };
          throw new Error(`watchlist /me HTTP ${r.status}`);
        });
    getMe
      .then((me) => setState({ loading: false, error: null, me }))
      .catch((error) => setState({ loading: false, error, me: null }));
  }, [getAccessTokenSilently]);

  useEffect(load, [load]);

  const onPortal = async () => {
    setPortalState("opening");
    try {
      await openPortal(() => getAccessTokenSilently());
    } catch {
      setPortalState("error");
    }
  };

  const view = planView(state.me);

  return (
    <AppShell title="Plan & billing" path="/settings/billing" width="max-w-9xl">
      <div className="mb-8">
        <p className={type.kicker}>Settings</p>
        <h1 className={type.appH1}>Plan & billing</h1>
      </div>
      <div className="nf-panel-strong rounded-2xl mb-8">
        <div className="flex flex-col md:flex-row md:-mr-px">
          <SettingsSidebar />
          <div className="grow p-6 space-y-6 max-w-3xl">
            {state.loading ? (
              <LoadingState label="Loading your plan…" />
            ) : state.error ? (
              <ErrorState title="We couldn't load your plan" onRetry={load}>
                Please try again. If it keeps happening, email {CONTACT_EMAIL}.
              </ErrorState>
            ) : (
              <PlanCard view={view} onPortal={onPortal} portalState={portalState} />
            )}

            {/* Nothing to cancel on Free (UX audit 2026-12-18): the card shows only once there is a plan. */}
            {!state.loading && !state.error && view.kind !== "free" && (
            <section className={card.base}>
              <h2 className={type.h3}>Cancel</h2>
              <p className={`${type.body} mt-1`}>
                {view.kind === "paid" && view.canManage ? "Cancel any time from Manage billing." : `Cancel any time by emailing ${CONTACT_EMAIL}.`}{" "}
                You keep access until the end of the period you paid for.
              </p>
            </section>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
