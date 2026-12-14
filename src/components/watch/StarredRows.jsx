// Watch rivals list from starred brands (decision 37). One row per brand: name, a 4-week sparkbar and its latest
// 3 pushes as notification cards. Starred brands come first in the user's order; a free account's first `limit`
// are open and the rest show locked (upgrade sheet). Paid Watchlist pages merge in: a brand both starred and
// watched shows once, with its Watchlist weekly index and latest change. Empty: the steps to star brands.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import PushCard from "./PushCard";
import StarButton, { UpgradeSheet } from "./StarButton";
import { useStarred } from "./useStarred";
import { LockIcon } from "../explore/SignUpGate";
import { btn } from "../ui/tokens";
import { API_URL } from "../../flags.js";
import { brandSlug } from "../../nav.js";
import { fetchBrandPushes, watchRows, weeksFromDays } from "../../utils/starred";
import { EventChip } from "../../pages/Watchlist";

const BAR = "#F98EB7";
const BAR_STRONG = "#D10B57";

// Bars against 100 (the brand's own average week), the latest week emphasised.
function Bars({ weeks, base = "its 4-week average" }) {
  const w = (weeks || []).filter((x) => Number.isFinite(x.index));
  if (!w.length) return <span className="text-sm text-slate-600">No weekly rhythm yet</span>;
  const top = Math.max(150, ...w.map((x) => x.index));
  return (
    <span className="inline-flex items-center gap-2" role="img" aria-label={`Last ${w.length} weeks against ${base} (100): ${w.map((x) => x.index).join(", ")}`}>
      <span className="relative inline-flex h-8 items-end gap-[2px] border-b border-slate-300" aria-hidden="true">
        <span className="pointer-events-none absolute inset-x-0 border-t border-slate-500" style={{ bottom: `${(100 / top) * 100}%` }} />
        {w.map((x, i) => (
          <span key={i} className="block w-5 rounded-t-[3px]" style={{ height: `${Math.max(6, (x.index / top) * 100)}%`, background: i === w.length - 1 ? BAR_STRONG : BAR }} />
        ))}
      </span>
      {/* the latest week as a change against the usual week (a bare "182" read like a count) */}
      <span className="w-24 text-right text-sm leading-tight text-slate-600">
        <span className="block font-semibold tabular-nums text-slate-900">
          {w[w.length - 1].index >= 100 ? "+" : "−"}
          {Math.abs(Math.round(w[w.length - 1].index - 100))}%
        </span>
        vs usual week
      </span>
    </span>
  );
}

// The 4 weekly bars for a brand without a Watchlist page: /web/brands/breakdown (daily index, 28 days).
function useWeeks(brand, skip) {
  const { getAccessTokenSilently } = useAuth0();
  const [weeks, setWeeks] = useState(null);
  useEffect(() => {
    if (skip) return undefined;
    let live = true;
    (async () => {
      let token = null;
      try {
        token = await getAccessTokenSilently();
      } catch {
        token = null;
      }
      const r = await fetch(`${API_URL}/web/brands/breakdown?${new URLSearchParams({ brand, days: "28" })}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!r.ok) throw new Error(String(r.status));
      return weeksFromDays((await r.json()).days);
    })().then((w) => live && setWeeks(w), () => live && setWeeks([]));
    return () => {
      live = false;
    };
  }, [brand, skip, getAccessTokenSilently]);
  return weeks;
}

function usePushes(brand) {
  const { getAccessTokenSilently } = useAuth0();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let live = true;
    let timer = null;
    // The server serves a free account only its first 3 starred brands (403 star_limit otherwise). A row that has just
    // moved into the first 3 can ask before the save lands, so one failure is retried after a moment.
    const get = (retry) =>
      fetchBrandPushes(() => getAccessTokenSilently(), brand, 3).then(
        (r) => live && setRows(r),
        () => {
          if (retry && live) timer = setTimeout(() => get(false), 1500);
          else if (live) setRows([]);
        },
      );
    get(true);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [brand, getAccessTokenSilently]);
  return rows;
}

function Row({ row, href }) {
  const page = row.page;
  const weeks = useWeeks(row.name, !!page);
  const pushes = usePushes(row.name);
  const latest = page ? (page.events || [])[0] : null;
  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link to={href} className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900 hover:text-pink-700 hover:underline sm:flex-none sm:w-48">
          {row.name}
        </Link>
        {page && (latest ? <EventChip type={latest.type} /> : (
          <span className="inline-flex whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">Nothing new</span>
        ))}
        <span className="flex w-full items-center justify-between gap-3 sm:ml-auto sm:w-auto sm:justify-end">
          {page ? <Bars weeks={(page.cadence?.weekly_index || []).slice(-3)} base="its usual week" /> : weeks ? <Bars weeks={weeks} /> : <span className="h-8 w-28 animate-pulse rounded bg-slate-100" />}
          <span className="flex items-center gap-1">
            {row.starred && <StarButton brand={row.name} compact />}
            <Link to={href} className="whitespace-nowrap px-1 font-semibold text-pink-700 hover:underline">Open&nbsp;→</Link>
          </span>
        </span>
      </div>
      {pushes === null ? (
        <div className="h-24 animate-pulse rounded-[18px] bg-slate-50" />
      ) : pushes.length ? (
        <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {pushes.map((p) => (
            <li key={p.id} className="w-[80%] flex-none snap-start md:w-auto">
              <PushCard p={p} showBrand={false} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600">No recent pushes to show for this brand.</p>
      )}
    </li>
  );
}

function LockedRow({ row, onUpgrade }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate text-base font-semibold text-slate-600 sm:flex-none sm:w-48">
        <LockIcon className="h-3.5 w-3.5 flex-none" />
        {row.name}
      </span>
      <button type="button" onClick={onUpgrade} className="text-left text-sm font-semibold text-pink-700 hover:underline sm:ml-auto">
        Follow it with Watchlist&nbsp;→
      </button>
    </li>
  );
}

const STAR_STEPS = [
  ["Open a brand", "type its name to find it"],
  ["Tap the star", "on its page or in the brand list"],
  ["Read it here", "its rhythm and latest pushes, one row per brand"],
];

export function StarSteps() {
  return (
    <section className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">Star brands to follow them</h2>
      <ol className="space-y-3">
        {STAR_STEPS.map(([t, d], i) => (
          <li key={t} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-700 text-sm font-bold text-white">{i + 1}</span>
            <span className="text-base text-slate-800">
              <strong className="font-semibold text-slate-950">{t}</strong> <span className="text-slate-600">{d}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link to="/watch/brands" className={btn.primary}>Open a brand</Link>
    </section>
  );
}

// pages: the user's Watchlist pages (paid) or []; suffix: preview query. Starred names map to slugs with brandSlug,
// the same slug the API gives (decision 47: no brand list is loaded for this).
export default function StarredRows({ pages = [], suffix = "" }) {
  const s = useStarred();
  const [upgrade, setUpgrade] = useState(false);
  if (s.loading && !pages.length) return <div className="h-40 animate-pulse rounded-xl bg-slate-50" />;
  const rows = watchRows(s.brands, pages, s.limit, brandSlug);
  if (!rows.length) return <StarSteps />;
  const locked = rows.filter((r) => r.locked);
  return (
    <section aria-labelledby="rivals-h" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="rivals-h" className="text-lg font-semibold text-slate-900">{pages.length ? "Your rivals" : "Starred brands"}</h2>
        <Link to="/watch/brands" className="text-sm font-semibold text-pink-700 hover:underline">Star another brand&nbsp;→</Link>
      </div>
      <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {rows.map((r) =>
          r.locked ? <LockedRow key={r.slug} row={r} onUpgrade={() => setUpgrade(true)} /> : <Row key={r.slug} row={r} href={`/watch/${r.slug}${suffix}`} />,
        )}
      </ul>
      {locked.length > 0 && (
        <p className="text-sm text-slate-600">
          Locked brands stay saved.{" "}
          <Link to="/settings/account" className="font-semibold text-pink-700 hover:underline">Reorder your starred brands</Link>
        </p>
      )}
      {s.error === "save" && <p className="text-sm text-red-700">Could not save your starred brands. Please try again.</p>}
      {upgrade && <UpgradeSheet limit={s.limit ?? 3} onClose={() => setUpgrade(false)} />}
    </section>
  );
}
