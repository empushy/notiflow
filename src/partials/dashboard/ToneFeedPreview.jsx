// Landing tone feed preview (decision 9, 2026-12-08; MINIMAL.md). The top 3 labels of the active tab: label, share
// and a small sparkline of its weekly share. One quiet period line. No counts, no intensity. One featured push per tab
// (API `_featured`) drawn as a push-notification card with the app's real icon and a chip naming its label.
// Desktop: three light cards in a row. Below 640px: a plain list of rows with hairline dividers (no boxes).
// Under each card (Kieran, 8 Dec 2026): up to two example pushes for that label, words only (no sender), with the
// matched phrase highlighted. Examples come from the API (`_examples`, checked server-side, at least one per label
// whenever a safe push exists); utils/toneFeed.js labelExamples keeps its stricter filter as a backstop but never
// empties a card the API filled.
// Data (utils/toneFeedData.js): ONE call for all five tabs, prefetched when this chunk loads, kept in memory and
// localStorage, so a pill switch re-renders from memory and a return visit paints the cached feed at once.
// Explore > Tone now reads /web/explore/tone (five tone families per market); the old ToneExplorer is gone.
import { useEffect, useMemo, useState } from "react";
import { Bell } from "lucide-react";
import { EmptyState, LoadingState } from "../../components/ui/States";
import { formatPeriod } from "../../utils/tonePeriod";
import { highlightParts, labelExamples, relativeTime, sparkPoints, summariseTone, topLabels } from "../../utils/toneFeed";
import { cachedToneFeed, loadToneFeed, prefetchToneFeed, tabKey } from "../../utils/toneFeedData";

const API_URL = import.meta.env.VITE_NOTIFLOW_API_URL;
prefetchToneFeed(API_URL);
const pct = (x) => (x > 0 && x < 0.005 ? "<1%" : `${Math.round(x * 100)}%`);

function Spark({ series, className }) {
  return (
    <svg viewBox="0 0 120 32" className={className} aria-hidden="true" preserveAspectRatio="none">
      <polyline points={sparkPoints(series, 120, 32)} fill="none" stroke="#f53f85" strokeWidth="2"
        strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function viewOf(trends) {
  const summary = summariseTone(trends);
  const rows = topLabels(summary, 3).map((r) => ({ ...r, examples: labelExamples(trends, r.label, 2) }));
  return { rows, weeks: summary.data.map((d) => d.date),
    featured: trends?._featured?.text || trends?._featured?.body ? trends._featured : null };
}

export default function ToneFeedPreview({ trendType }) {
  const [feed, setFeed] = useState(() => cachedToneFeed()?.data || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    loadToneFeed(API_URL)
      .then((data) => live && setFeed(data))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  const state = useMemo(() => {
    const trends = feed?.tabs?.[tabKey(trendType)];
    if (!trends) return { loading: !failed, rows: [], weeks: [] };
    return { loading: false, ...viewOf(trends) };
  }, [feed, failed, trendType]);

  if (state.loading) return <LoadingState label={`Loading ${trendType.toLowerCase()}…`} />;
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
        {state.rows.map(({ label, share, series, examples = [] }) => (
          <li key={label} className="py-3 sm:flex sm:flex-col sm:rounded-xl sm:border sm:border-slate-200 sm:bg-white sm:p-5">
            <div className="flex min-h-[44px] items-center gap-4 sm:flex-col sm:items-stretch sm:gap-0">
              <span className="flex-1 text-base font-semibold text-slate-900 sm:flex-none">{label}</span>
              <Spark series={series} className="h-6 w-16 shrink-0 sm:order-3 sm:mt-4 sm:h-10 sm:w-full" />
              <span className="w-12 text-right text-base font-bold tabular-nums text-slate-900 sm:order-2 sm:mt-2 sm:w-auto sm:text-left sm:text-2xl">
                {pct(share)}
              </span>
            </div>
            {examples.length > 0 && (
              <ul className="mt-2 space-y-2 sm:mt-4 sm:border-t sm:border-slate-100 sm:pt-4" aria-label={`Example pushes: ${label}`}>
                {examples.map((ex, i) => (
                  <li key={ex.text} className={`text-sm leading-snug text-slate-700 ${i > 0 ? "max-sm:hidden" : ""}`}>
                    <p className="line-clamp-3">
                      {highlightParts(ex.text, ex.matches).map((p, j) =>
                        p.hit ? (
                          <mark key={j} className="rounded-sm bg-pink-100 px-0.5 text-slate-900">{p.text}</mark>
                        ) : (
                          <span key={j}>{p.text}</span>
                        ),
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {state.featured && <FeaturedPush key={state.featured.icon} push={state.featured} />}
    </div>
  );
}

// One example push for the tab, drawn as a generic lock-screen / web push card (not any OS's exact UI). Chosen
// server-side: English, non-sensitive, a retail/entertainment/news app with a Play Store icon, no app twice across
// tabs. The icon is a public Play CDN URL; the bell is only a fallback if it is missing or fails to load.
function FeaturedPush({ push }) {
  const [broken, setBroken] = useState(false);
  const title = push.title || "";
  const body = push.body || push.text || "";
  const when = relativeTime(push.posted);
  return (
    <div className="mt-5 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-4">
      <article aria-label={`Example push from ${push.appName}`}
        className="relative w-full overflow-hidden rounded-[18px] border border-slate-200/80 bg-white/90 px-4 pb-3.5 pt-3 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.18)] backdrop-blur sm:max-w-[400px]">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-pink-500 via-rose-500 to-amber-400" aria-hidden="true" />
        <header className="flex min-w-0 items-center gap-2 text-xs">
          {push.icon && !broken ? (
            <img src={push.icon} alt="" width="22" height="22" loading="lazy" referrerPolicy="no-referrer"
              onError={() => setBroken(true)} className="h-[22px] w-[22px] shrink-0 rounded-[6px]" />
          ) : (
            <Bell className="h-[22px] w-[22px] shrink-0 rounded-[6px] bg-slate-100 p-1 text-slate-400" aria-hidden="true" />
          )}
          <span className="truncate font-medium text-slate-700">{push.appName}</span>
          {when && <span className="shrink-0 text-slate-400">· {when}</span>}
        </header>
        {title && <p className="mt-2 truncate text-sm font-semibold text-slate-900">{title}</p>}
        <p className={`${title ? "mt-0.5" : "mt-2"} line-clamp-2 text-sm leading-snug text-slate-600`}>{body}</p>
      </article>
      <span className="self-start rounded-full border border-slate-200 bg-white/70 px-2.5 py-0.5 text-xs font-medium text-slate-500 sm:self-center">
        {push.label}
      </span>
    </div>
  );
}
