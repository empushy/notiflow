// /brand/:slug: the last 30 days for one retail brand, from the nightly outward snapshot (schema 4: activity levels,
// a sending-pace band, offer shares and masked quotes, times in UTC; never push counts). Behind VITE_FEATURE_PUSH_PAGES.
import React, { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { Bars, DataNote, Loading, Panel, PushPageShell, PushQuote } from "../../components/push/PushParts";
import { FEATURE_PUSH_ALERTS, fmtDay, fmtHour, useBrandPage } from "../../utils/pushSnapshot";
import { possessive } from "../../utils/marketView.js";

const LEVEL_WORDS = ["no push", "a quiet day", "a moderate day", "a busy day", "one of its busiest days"];

function Stat({ value, label }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-2xl font-semibold text-slate-900">{value}</p>
      <p className="text-xs text-slate-600">{label}</p>
    </div>
  );
}

function BrandPushes() {
  const { slug } = useParams();
  const { data, error } = useBrandPage(slug);
  const page = data && data.page;

  useEffect(() => {
    if (page) document.title = `${page.name} push notifications, last 30 days | NotiFlow`;
  }, [page]);

  if (!data) {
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
          Brand pages cover retail brands that pushed regularly in the last 30 days.{" "}
          <Link to="/coverage" className="text-pink-700 font-semibold hover:underline">
            Check whether we track a brand
          </Link>{" "}
          or{" "}
          <Link to="/this-week" className="text-pink-700 font-semibold hover:underline">
            see this week in retail push
          </Link>
          .
        </p>
      </PushPageShell>
    );
  }

  const o = page.offers || {};
  const hours = page.busiest_hours_utc || [];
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
        <p className="text-slate-700">How often {page.name} pushed, when, which offers it led with, and its latest pushes word for word.</p>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat value={page.pace} label="Sending pace" />
        <Stat value={page.active_day_share != null ? `${page.active_day_share}%` : "–"} label="Days with a push (at least)" />
        <Stat value={hours.length ? `${fmtHour(hours[0])} UTC` : "–"} label="Busiest hour" />
        <Stat value={o.max_pct_off != null ? `${o.max_pct_off}%` : "–"} label="Biggest % off named" />
      </div>

      <Panel
        kicker="Day by day"
        title={`${fmtDay(page.days[0], { day: "numeric", month: "short" })} to ${fmtDay(page.days[page.days.length - 1], { day: "numeric", month: "short" })}`}
      >
        <Bars
          values={page.day_level}
          labels={page.days.map((d) => fmtDay(d))}
          max={4}
          tick={(i) => (i % 7 === 0 ? fmtDay(page.days[i], { day: "numeric", month: "short" }) : "")}
          format={(v) => LEVEL_WORDS[v] || ""}
          summary={`${possessive(page.name)} activity by day over 30 days, from no push to one of its busiest days.`}
        />
        <p className="text-xs text-slate-500 mt-2">Bar height shows how busy each day was compared with {possessive(page.name)} busiest days.</p>
      </Panel>

      <Panel kicker="Offers" title="What the pushes led with">
        <ul className="grid gap-2 sm:grid-cols-3 text-sm text-slate-700">
          <li>
            <span className="font-semibold text-slate-900">{o.pct_off_share ?? 0}%+</span> of pushes named a % off
          </li>
          <li>
            <span className="font-semibold text-slate-900">{o.free_delivery_share ?? 0}%+</span> mentioned free delivery or returns
          </li>
          <li>
            <span className="font-semibold text-slate-900">{o.promo_code_share ?? 0}%+</span> carried a promo code
          </li>
        </ul>
        {(o.common_pct_off || []).length > 0 && (
          <p className="text-sm text-slate-700 mt-3">Most used: {o.common_pct_off.map((p) => `${p}% off`).join(", ")}.</p>
        )}
      </Panel>

      {(page.recent || []).length > 0 && (
        <Panel kicker="Word for word" title={`${possessive(page.name)} latest pushes`}>
          <ul className="grid gap-3">
            {page.recent.map((q, i) => (
              <PushQuote key={i} q={q} showBrand={false} />
            ))}
          </ul>
        </Panel>
      )}

      {FEATURE_PUSH_ALERTS && (
        <p className="text-sm text-slate-700">
          <Link to={`/alerts?brand=${encodeURIComponent(page.name)}`} className="text-pink-700 font-semibold hover:underline">
            Email me when {page.name} sends a push
          </Link>{" "}
          (daily digest).
        </p>
      )}
      <DataNote snap={data} />
    </PushPageShell>
  );
}

export default BrandPushes;
