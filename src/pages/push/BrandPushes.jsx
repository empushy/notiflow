// /brand/:slug: last 30 days for one tracked app (only apps with 20+ pushes in 30 days get a page).
// Behind VITE_FEATURE_PUSH_PAGES. Naming real brands publicly is Kieran's call: keep the flag off until he decides.
import React, { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { Bars, DataNote, Loading, Panel, PushPageShell, PushQuote, RecapCta } from "../../components/push/PushParts";
import { FEATURE_PUSH_ALERTS, fmtDay, fmtHour, useSnapshot } from "../../utils/pushSnapshot";
import { maxPctOff } from "../../utils/trackerDigest";

function Stat({ value, label }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-2xl font-semibold text-slate-900 tabular-nums">{value}</p>
      <p className="text-xs text-slate-600">{label}</p>
    </div>
  );
}

function BrandPushes() {
  const { slug } = useParams();
  const { data: snap, error } = useSnapshot();
  const entry = snap?.brand_pages?.[slug];
  // The public snapshot only holds brands over the 20-push bar; public_page: false is a schema-2 leftover.
  const page = entry && entry.public_page !== false ? entry : null;

  useEffect(() => {
    if (page) document.title = `${page.name} push notifications, last 30 days | NotiFlow`;
  }, [page]);

  if (!snap) {
    return (
      <PushPageShell title="Brand pushes">
        <Loading error={error} />
      </PushPageShell>
    );
  }
  if (!page) {
    return (
      <PushPageShell title="Brand pushes">
        <h1 className="text-2xl font-semibold text-slate-900">No page for this brand yet</h1>
        <p className="text-slate-700">
          Brand pages appear once an app has sent 20 or more pushes in 30 days.{" "}
          <Link to="/this-week" className="text-pink-700 font-semibold hover:underline">
            See this week in retail push
          </Link>
          .
        </p>
      </PushPageShell>
    );
  }

  const o = page.offers;
  const perWeek = (page.pushes / (page.days.length / 7)).toFixed(1);
  return (
    <PushPageShell title="Brand pushes">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-pink-700">
          <Link to="/this-week" className="hover:underline">
            This week in retail push
          </Link>{" "}
          / {page.name}
        </p>
        <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">{page.name} push notifications: the last 30 days</h1>
        <p className="text-slate-700">
          How often {page.name} pushed, when, which offers it led with, and its latest pushes word for word.
        </p>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat value={page.pushes} label="Pushes in 30 days" />
        <Stat value={perWeek} label="Pushes per week" />
        <Stat value={page.busiest_hours.length ? fmtHour(page.busiest_hours[0]) : "–"} label="Busiest hour (Dublin)" />
        <Stat value={maxPctOff(o) != null ? `${maxPctOff(o)}%` : "–"} label="Biggest % off named" />
      </div>

      <Panel kicker="Pushes per day" title={`${fmtDay(page.days[0], { day: "numeric", month: "short" })} to ${fmtDay(page.days[page.days.length - 1], { day: "numeric", month: "short" })}`}>
        <Bars
          values={page.per_day}
          labels={page.days.map((d) => fmtDay(d))}
          tick={(i) => (i % 7 === 0 ? fmtDay(page.days[i], { day: "numeric", month: "short" }) : "")}
          summary={`${page.name} pushes per day over 30 days, ${page.pushes} in total.`}
        />
      </Panel>

      <Panel kicker="Offers" title="What the pushes led with">
        <ul className="grid gap-2 sm:grid-cols-3 text-sm text-slate-700">
          <li>
            <span className="font-semibold text-slate-900 tabular-nums">{o.with_pct_off}</span> pushes named a % off
          </li>
          <li>
            <span className="font-semibold text-slate-900 tabular-nums">{o.free_delivery}</span> mentioned free delivery or returns
          </li>
          <li>
            <span className="font-semibold text-slate-900 tabular-nums">{o.promo_code}</span> carried a promo code
          </li>
        </ul>
        {o.top_pct_off.length > 0 && (
          <p className="text-sm text-slate-700 mt-3">
            Most used: {o.top_pct_off.map((x) => `${x.pct}% off (${x.pushes} ${x.pushes === 1 ? "push" : "pushes"})`).join(", ")}.
          </p>
        )}
      </Panel>

      <Panel kicker="Word for word" title={`${page.name}'s latest pushes`}>
        <ul className="grid gap-3">
          {page.recent.slice(0, 5).map((q, i) => (
            <PushQuote key={i} q={q} showBrand={false} />
          ))}
        </ul>
      </Panel>

      <RecapCta />
      {FEATURE_PUSH_ALERTS && (
        <p className="text-sm text-slate-700">
          <Link to={`/alerts?brand=${encodeURIComponent(page.name)}`} className="text-pink-700 font-semibold hover:underline">
            Email me when {page.name} sends a push
          </Link>{" "}
          (daily digest).
        </p>
      )}
      <DataNote snap={snap} />
    </PushPageShell>
  );
}

export default BrandPushes;
