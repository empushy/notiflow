// Landing tone feed preview (decision 9, 2026-12-08; MINIMAL.md). The top 3 labels of the active tab: label, share
// and a small sparkline of its weekly share. One quiet period line. No counts, no intensity, no featured pushes.
// Desktop: three light cards in a row. Below 640px: a plain list of rows with hairline dividers (no boxes).
// The signed-in /home keeps the full NotificationToneCard.
import { useEffect, useState } from "react";
import { EmptyState, LoadingState } from "../../components/ui/States";
import { formatPeriod } from "../../utils/tonePeriod";
import { sparkPoints, summariseTone, topLabels } from "../../utils/toneFeed";

const API_URL = import.meta.env.VITE_NOTIFLOW_API_URL;
const pct = (x) => (x > 0 && x < 0.005 ? "<1%" : `${Math.round(x * 100)}%`);

function Spark({ series, className }) {
  return (
    <svg viewBox="0 0 120 32" className={className} aria-hidden="true" preserveAspectRatio="none">
      <polyline points={sparkPoints(series, 120, 32)} fill="none" stroke="#f53f85" strokeWidth="2"
        strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function ToneFeedPreview({ trendType }) {
  const [state, setState] = useState({ loading: true, rows: [], weeks: [] });

  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fetch(`${API_URL}/web/emotional-tone-trends?filter=${encodeURIComponent(trendType)}&months=3`)
      .then((r) => r.json())
      .then((trends) => {
        const summary = summariseTone(trends);
        if (live) setState({ loading: false, rows: topLabels(summary, 3), weeks: summary.data.map((d) => d.date) });
      })
      .catch(() => live && setState({ loading: false, rows: [], weeks: [] }));
    return () => {
      live = false;
    };
  }, [trendType]);

  if (state.loading) return <LoadingState label="Loading tone data…" />;
  if (!state.rows.length) {
    return (
      <div className="mt-8">
        <EmptyState title="No tone data for this view yet">Try another tab.</EmptyState>
      </div>
    );
  }
  return (
    <div className="mt-6">
      <p className="text-sm text-slate-500">{formatPeriod(state.weeks)} · share of labels in tracked pushes</p>
      <ul className="mt-3 divide-y divide-slate-200 sm:mt-4 sm:grid sm:grid-cols-3 sm:gap-6 sm:divide-y-0">
        {state.rows.map(({ label, share, series }) => (
          <li key={label}
            className="flex min-h-[56px] items-center gap-4 py-3 sm:flex-col sm:items-stretch sm:gap-0 sm:rounded-xl sm:border sm:border-slate-200 sm:bg-white sm:p-5">
            <span className="flex-1 text-base font-semibold text-slate-900 sm:flex-none">{label}</span>
            <Spark series={series} className="h-6 w-16 shrink-0 sm:order-3 sm:mt-4 sm:h-10 sm:w-full" />
            <span className="w-12 text-right text-base font-bold tabular-nums text-slate-900 sm:order-2 sm:mt-2 sm:w-auto sm:text-left sm:text-2xl">
              {pct(share)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
