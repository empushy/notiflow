// /pricing when VITE_FEATURE_TRACKER_BILLING=1 (otherwise the old Pricing page renders). Three plans:
// Free (tools + weekly snapshot email), Tracker (€99/month or €990/year via Stripe Checkout), Custom (talk to us).
// Prices are final (not VAT-registered). The brands a subscriber can pick come from the API catalogue, never
// from this repo. See docs/tracker.md.
// With VITE_FEATURE_MARKET_TRACKER=1 the paid card sells the market tracker instead: the buyer picks one market
// (the API lists the ones on sale), the market goes to Checkout, and a real sample digest page replaces the brand list.
import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";
import { PushPageShell } from "../components/push/PushParts";
import BrandRequestForm from "../components/tracker/BrandRequestForm";
import { CONTACT, PLANS, checkoutErrorText, fetchCatalogue, startCheckout } from "../utils/billing";
import { FEATURE_MARKET_TRACKER, MARKETS, SAMPLE, cadenceText, fetchMarkets } from "../utils/markets";
import { DEV_PREVIEW, ruleText } from "../utils/tracker";

const MT = FEATURE_MARKET_TRACKER;
const DEFAULT_MARKET = "streaming"; // the market the sample shows

// Trust links (core-2): the terms live on the website until a web /terms page exists. Publish them before this ships.
const TERMS_URL = "https://www.empushy.com/terms/tracker";
const PRIVACY_URL = "https://www.empushy.com/privacy-policy";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Tick({ tone = "pink" }) {
  const c = tone === "pink" ? "text-pink-700" : "text-slate-500";
  return (
    <svg viewBox="0 0 20 20" className={`h-5 w-5 shrink-0 mt-0.5 ${c}`} fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M16.704 5.29a1 1 0 010 1.415l-7.25 7.25a1 1 0 01-1.414 0l-3.04-3.04a1 1 0 111.414-1.415l2.333 2.334 6.543-6.544a1 1 0 011.414 0z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function Features({ items, tone }) {
  return (
    <ul className="space-y-2.5 text-sm text-slate-700">
      {items.map((t) => (
        <li key={t} className="flex gap-2">
          <Tick tone={tone} />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

function IntervalToggle({ value, onChange }) {
  const opt = (v, text) => (
    <label
      className={`relative cursor-pointer px-4 py-2 rounded-full text-sm font-semibold transition ${
        value === v ? "bg-slate-900 text-white" : "text-slate-700 hover:text-slate-900"
      }`}
    >
      <input type="radio" name="interval" value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
      {text}
    </label>
  );
  return (
    <fieldset className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white p-1">
      <legend className="sr-only">Billing period</legend>
      {opt("monthly", "Monthly")}
      {opt("annual", "Annual · 2 months free")}
    </fieldset>
  );
}

function WeeklySignup() {
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const [state, setState] = useState({ status: "idle", msg: "" });
  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setState({ status: "error", msg: "Please enter a valid email address." });
      return;
    }
    setState({ status: "sending", msg: "" });
    try {
      const r = DEV_PREVIEW
        ? { ok: true }
        : await fetch("/api/weekly-signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email.trim(), company_site: hp }),
          });
      if (r.status === 400) throw new Error("invalid");
      setState({ status: "done", msg: "Thanks, you're on the list." });
    } catch {
      setState({ status: "error", msg: "Please check the address and try again." });
    }
  };
  if (state.status === "done") {
    return (
      <p role="status" className="text-sm font-semibold text-emerald-800">
        {state.msg}
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <label htmlFor="weekly-email" className="block text-sm font-semibold text-slate-900">
        Weekly snapshot email
      </label>
      <div className="flex gap-2">
        <input
          id="weekly-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-w-0 flex-1 text-base px-3 py-2.5 border border-slate-400 rounded-xl bg-white focus:border-slate-900 focus:ring-0"
        />
        <button
          type="submit"
          disabled={state.status === "sending"}
          className="px-4 py-2.5 rounded-xl font-semibold border border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white transition disabled:opacity-60"
        >
          {state.status === "sending" ? "…" : "Sign up"}
        </button>
      </div>
      <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
        <label htmlFor="weekly-company-site">Leave this empty</label>
        <input id="weekly-company-site" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>
      <p className="text-xs text-slate-500">Unsubscribe any time.</p>
      <p role="status" aria-live="polite" className="text-sm font-medium text-pink-700">
        {state.status === "error" ? state.msg : ""}
      </p>
    </form>
  );
}

function Available({ catalogue }) {
  if (catalogue === undefined) return <p className="text-sm text-slate-500">Loading the brands you can pick…</p>;
  if (!catalogue || !catalogue.brands?.length) {
    return <p className="text-sm text-slate-600">The list of brands you can pick is updating. Please check back shortly.</p>;
  }
  return (
    <>
      <ul className="flex flex-wrap gap-2" aria-label="Brands you can pick today">
        {catalogue.brands.map((b) => (
          <li key={b.slug} className="px-3 py-1.5 rounded-full border border-slate-300 bg-white text-sm font-medium text-slate-800">
            {b.name}
            {b.category && <span className="text-slate-500 font-normal"> · {b.category}</span>}
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-500 mt-3">
        A brand is listed while we have enough of its pushes to show a real pattern: {ruleText(catalogue.rule || undefined)}. The
        list is checked every morning.
      </p>
    </>
  );
}

function MarketPicker({ markets, value, onChange }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-slate-900 mb-2">Pick your market</legend>
      <div className="space-y-2">
        {markets.map((m) => (
          <label
            key={m.key}
            className={`flex gap-3 items-start rounded-xl border p-3 cursor-pointer transition ${
              value === m.key ? "border-pink-700 bg-pink-50" : "border-slate-300 bg-white hover:border-slate-500"
            }`}
          >
            <input
              type="radio"
              name="market"
              value={m.key}
              checked={value === m.key}
              onChange={() => onChange(m.key)}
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
  );
}

function MarketSample({ markets }) {
  return (
    <section
      aria-labelledby="sample-h"
      className="rounded-2xl border border-white/85 bg-white/90 p-5 sm:p-6 grid grid-cols-1 gap-6 lg:grid-cols-2 items-start"
    >
      <div className="min-w-0 space-y-4">
        <div>
          <h2 id="sample-h" className="text-xl sm:text-2xl font-semibold text-slate-900">
            What a market digest looks like
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            A real digest from last week (page 1 of 2). Every number is market-wide: we never name, count or rank the apps
            behind it.
          </p>
        </div>
        <ul className="space-y-3" aria-label="Markets you can pick today">
          {markets.map((m) => (
            <li key={m.key} className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-sm font-semibold text-slate-900">
                {m.label} <span className="font-normal text-slate-500">· {cadenceText(m).toLowerCase()}</span>
              </p>
              <p className="text-sm text-slate-700 mt-0.5">{m.blurb}</p>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">
          A market is on sale while we see enough of its pushes for a real weekly (or monthly) read. Numbers are directional:
          apps segment and personalise their sends.
        </p>
      </div>
      <figure className="min-w-0">
        <img
          src={SAMPLE.src}
          width={SAMPLE.width}
          height={SAMPLE.height}
          alt={SAMPLE.alt}
          loading="lazy"
          className="w-full h-auto rounded-xl border border-slate-200 shadow-lg"
        />
        <figcaption className="text-xs text-slate-500 mt-2">{SAMPLE.caption}</figcaption>
      </figure>
    </section>
  );
}

function TrackerPricing() {
  const { isAuthenticated, isLoading, loginWithRedirect, getAccessTokenSilently } = useAuth0();
  const [params, setParams] = useSearchParams();
  const [interval, setIntervalState] = useState(params.get("plan") === "annual" ? "annual" : "monthly");
  const [checkout, setCheckout] = useState({ status: DEV_PREVIEW && params.get("preview") === "checkout" ? "starting" : "idle", error: null });
  const [catalogue, setCatalogue] = useState(undefined);
  const [markets, setMarkets] = useState(MARKETS);
  const [market, setMarket] = useState(() =>
    MARKETS.some((m) => m.key === params.get("market")) ? params.get("market") : DEFAULT_MARKET
  );
  const autoStarted = useRef(false);
  const signedIn = DEV_PREVIEW || isAuthenticated;
  const plan = PLANS[interval];

  useEffect(() => {
    document.title = "Pricing | NotiFlow";
    let alive = true;
    if (MT) {
      fetchMarkets().then((list) => {
        if (!alive) return;
        setMarkets(list);
        setMarket((k) => (list.some((m) => m.key === k) ? k : list[0].key));
      });
    } else {
      fetchCatalogue().then((c) => alive && setCatalogue(c));
    }
    return () => {
      alive = false;
    };
  }, []);

  const begin = async (which = interval, mk = market) => {
    if (!signedIn) {
      // Back here after sign-in, then checkout starts by itself.
      const m = MT ? `&market=${encodeURIComponent(mk)}` : "";
      loginWithRedirect({ appState: { returnTo: `/pricing?checkout=start&plan=${which}${m}` } });
      return;
    }
    setCheckout({ status: "starting", error: null });
    try {
      await startCheckout(getAccessTokenSilently, which, MT ? mk : undefined);
    } catch (e) {
      setCheckout({ status: "error", error: e.code || "error" });
    }
  };

  useEffect(() => {
    if (params.get("checkout") === "start" && isAuthenticated && !autoStarted.current) {
      autoStarted.current = true;
      const which = params.get("plan") === "annual" ? "annual" : "monthly";
      const mk = MARKETS.some((m) => m.key === params.get("market")) ? params.get("market") : market;
      setParams({}, { replace: true });
      begin(which, mk);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, params]);

  const cancelled = params.get("checkout") === "cancelled";
  const starting = checkout.status === "starting";

  return (
    <PushPageShell title="Pricing: market tracker, EUR 99 a month" description="The NotiFlow market tracker: a two-page digest of your market every Monday. EUR 99 a month per market, cancel any time." path="/pricing">
      <header className="space-y-3 text-center max-w-3xl mx-auto">
        <p className="text-sm font-semibold text-pink-700">Pricing</p>
        <h1 className="font-extrabold text-3xl sm:text-5xl text-slate-950 leading-tight">
          {MT ? "See what your market pushes, every week" : "See what your competitors push, every day"}
        </h1>
        <p className="text-slate-700 sm:text-lg">
          {MT
            ? "How much your market sends, when, which offers and themes it leads with, and what changed. "
            : "Their push notifications word for word, when they send them and which offers they lead with. "}
          Prices are in euro and final: nothing is added at checkout.
        </p>
        <div className="pt-2">
          <IntervalToggle value={interval} onChange={setIntervalState} />
        </div>
      </header>

      {cancelled && (
        <p role="status" className="max-w-3xl mx-auto text-sm text-slate-800 bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
          Checkout cancelled. You haven't been charged.
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-stretch">
        {/* Free */}
        <section aria-labelledby="plan-free" className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-6 flex flex-col gap-5">
          <div>
            <h2 id="plan-free" className="text-lg font-semibold text-slate-900">Free</h2>
            <p className="mt-2">
              <span className="text-4xl font-extrabold text-slate-950">€0</span>
            </p>
            <p className="text-sm text-slate-600 mt-1">For a quick look at how apps use push.</p>
          </div>
          <Features
            tone="slate"
            items={[
              "Free tools: Push Decoder, push preview, grade a push, send times, retail calendar, emoji check",
              "A weekly snapshot email of what apps pushed",
            ]}
          />
          <div className="mt-auto space-y-4">
            <Link
              to="/tools"
              className="block text-center w-full py-3 rounded-xl font-semibold border border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white transition"
            >
              Open the free tools
            </Link>
            <WeeklySignup />
          </div>
        </section>

        {/* Tracker */}
        <section
          aria-labelledby="plan-tracker"
          className="min-w-0 rounded-2xl border-2 border-pink-500 bg-white p-6 flex flex-col gap-5 shadow-xl shadow-pink-500/10 relative"
        >
          <p className="absolute -top-3 left-6 px-2.5 py-0.5 rounded-full bg-pink-700 text-white text-xs font-semibold">
            {MT ? "Market tracker" : "Competitor tracker"}
          </p>
          <div>
            <h2 id="plan-tracker" className="text-lg font-semibold text-slate-900">{MT ? "Market tracker" : "Tracker"}</h2>
            <p className="mt-2 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold text-slate-950 tabular-nums">{plan.price}</span>
              <span className="text-slate-600 font-medium">{plan.per}</span>
            </p>
            <p className="text-sm text-pink-700 font-medium mt-1">{plan.note}</p>
          </div>
          <Features
            items={
              MT
                ? [
                    "Pick one market, switch any time from your tracker",
                    "A 2-page market digest by email every Monday (Mobile games: monthly)",
                    "Alerts when volume, themes, offers or send times move",
                    "Each day against a normal day, send hours and offer share",
                    "Cancel any time from the billing portal",
                  ]
                : [
                    "Pick up to 4 brands we track, change them any time",
                    "Live timeline: their latest pushes, word for word",
                    "Per brand: pushes per day, send hours and offers",
                    "Weekly digest email for your brands",
                    "Monthly PDF report",
                    "Cancel any time from the billing portal",
                  ]
            }
          />
          {MT && <MarketPicker markets={markets} value={market} onChange={setMarket} />}
          <div className="mt-auto space-y-2">
            <button
              type="button"
              onClick={() => begin()}
              disabled={starting || (isLoading && !DEV_PREVIEW)}
              aria-describedby="checkout-status"
              className="w-full py-3.5 rounded-xl text-lg font-bold bg-pink-700 text-white hover:bg-pink-800 transition disabled:opacity-70 disabled:cursor-wait"
            >
              {starting ? "Opening secure checkout…" : signedIn ? `Start tracking: ${plan.price}${plan.per}` : "Sign in to start tracking"}
            </button>
            <p id="checkout-status" role="status" aria-live="polite" className="text-xs text-slate-600 min-h-[1rem]">
              {starting
                ? "Taking you to Stripe to pay. Your card details go to Stripe, not to us."
                : checkout.status === "error"
                ? null
                : MT
                ? "Payment by card through Stripe. You can switch market later."
                : "Payment by card through Stripe. You pick your brands after paying."}
            </p>
            {checkout.status === "error" && (
              <p className="text-sm text-pink-700 font-medium">
                {checkoutErrorText(checkout.error)}{" "}
                {checkout.error === "already_subscribed" ? (
                  <Link to="/tracker" className="underline font-semibold">
                    Open your tracker
                  </Link>
                ) : (
                  <a className="underline font-semibold" href={`mailto:${CONTACT}?subject=NotiFlow tracker`}>
                    Email {CONTACT}
                  </a>
                )}
              </p>
            )}
          </div>
        </section>

        {/* Custom */}
        <section aria-labelledby="plan-custom" className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-6 flex flex-col gap-5">
          <div>
            <h2 id="plan-custom" className="text-lg font-semibold text-slate-900">Custom</h2>
            <p className="mt-2">
              <span className="text-4xl font-extrabold text-slate-950">Talk to us</span>
            </p>
            <p className="text-sm text-slate-600 mt-1">
              {MT ? "For teams that need more than one market or the data itself." : "For teams that need more than four brands or the data itself."}
            </p>
          </div>
          <Features
            tone="slate"
            items={[
              "Benchmark reports for your category",
              "Aggregate data feeds and licences",
              "Co-branded or white-label research",
              MT ? "Named competitor brands, or more than one market" : "More brands, or brands we don't list yet",
            ]}
          />
          <a
            href={`mailto:${CONTACT}?subject=${encodeURIComponent("NotiFlow custom data")}`}
            className="mt-auto block text-center w-full py-3 rounded-xl font-semibold bg-slate-900 text-white hover:bg-slate-700 transition"
          >
            Email {CONTACT}
          </a>
        </section>
      </div>

      {MT ? (
        <MarketSample markets={markets} />
      ) : (
        <section aria-labelledby="brands-h" className="rounded-2xl border border-white/85 bg-white/90 p-5 sm:p-6 space-y-5">
          <div>
            <h2 id="brands-h" className="text-xl sm:text-2xl font-semibold text-slate-900">Brands you can pick today</h2>
            <p className="text-sm text-slate-600 mt-1">
              The tracker only offers brands we have enough data on. Check yours is here before you buy.
            </p>
          </div>
          <Available catalogue={catalogue} />
          <BrandRequestForm page="pricing" />
        </section>
      )}

      <section aria-labelledby="trust-h" className="rounded-2xl border border-slate-200 bg-white/90 p-5 sm:p-6 grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
        <h2 id="trust-h" className="sr-only">Before you buy</h2>
        <div>
          <p className="font-semibold text-slate-900">First-digest guarantee</p>
          <p className="text-slate-700 mt-1">If your first digest isn't useful, email us within 14 days of paying for a full refund.</p>
        </div>
        <div>
          <p className="font-semibold text-slate-900">How far to trust each figure</p>
          <p className="text-slate-700 mt-1">
            Every figure carries a coverage label.{" "}
            <a href="/methodology" className="underline font-semibold text-pink-700">How NotiFlow data is built</a>.
          </p>
        </div>
        <div>
          <p className="font-semibold text-slate-900">Who you're buying from</p>
          <p className="text-slate-700 mt-1">
            Kieran Fraser, trading as NotiFlow, Dublin, Ireland.{" "}
            <a href={TERMS_URL} className="underline font-semibold text-pink-700">Terms</a>
            {" | "}
            <a href={PRIVACY_URL} className="underline font-semibold text-pink-700">Privacy</a>
          </p>
        </div>
      </section>

      <section aria-labelledby="faq-h" className="space-y-3 max-w-3xl">
        <h2 id="faq-h" className="text-xl font-semibold text-slate-900">Questions</h2>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="font-semibold text-slate-900">Is VAT added?</dt>
            <dd className="text-slate-700">No. The price shown is the price you pay.</dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900">Can I cancel?</dt>
            <dd className="text-slate-700">
              Yes, any time from the billing portal linked on your tracker. You keep access until the end of the period you paid for.
            </dd>
          </div>
          {MT ? (
            <>
              <div>
                <dt className="font-semibold text-slate-900">Which apps are in a market?</dt>
                <dd className="text-slate-700">
                  Apps are grouped by the store category they're filed under. The digest is about the market as a whole: it never
                  names, counts or ranks the apps in it.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900">Can I change market?</dt>
                <dd className="text-slate-700">Yes, from your tracker. The next digest covers your new market.</dd>
              </div>
            </>
          ) : (
            <div>
              <dt className="font-semibold text-slate-900">What if a brand I track goes quiet?</dt>
              <dd className="text-slate-700">
                It drops off the list while it doesn't meet the data rule, and comes back when it does. You can swap it for another
                brand at any time.
              </dd>
            </div>
          )}
        </dl>
      </section>
    </PushPageShell>
  );
}

export default TrackerPricing;
