// /watch/brief: the weekly competitor brief for a Watchlist customer's rivals (GET /web/watch/brief). Each line is
// computed with fixed rules (new offers and their depth; the top 2 "coming up" items), never written by AI. A short
// brief is normal: a week with nothing outside the brands' normal range says so.
import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useSearchParams } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { LoadingState } from "../../components/ui/States";
import { btn } from "../../components/ui/tokens";
import { API_URL, RUN9_BRIEF } from "../../flags.js";
import { briefState, firstBriefLine } from "../../utils/briefState";
import { FOOTNOTE, QUIET_COMING, QUIET_LINE, briefSections, confidenceText, shortDay, weekRange, watchGet } from "../../utils/comingUp";

function Row({ label, line, conf }) {
  return (
    <li className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:gap-4">
      <span className="w-28 shrink-0 text-xs font-semibold uppercase tracking-wide text-pink-800">{label}</span>
      <span className="min-w-0 flex-1 text-base text-slate-800">
        {line}
        {conf ? <span className="mt-1 block text-sm text-slate-600">{conf}</span> : null}
      </span>
    </li>
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
      <ul className="mt-2 divide-y divide-slate-100">{children}</ul>
    </section>
  );
}

export default function WatchBrief() {
  const { getAccessTokenSilently } = useAuth0();
  const [params, setParams] = useSearchParams();
  const week = params.get("week") || "";
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let live = true;
    setState({ loading: true });
    watchGet(API_URL, `/brief${week ? `?week=${encodeURIComponent(week)}` : ""}`, () => getAccessTokenSilently())
      .then((r) => live && setState({ loading: false, ...r }))
      .catch(() => live && setState({ loading: false, ok: false, status: 0 }));
    return () => {
      live = false;
    };
  }, [week, getAccessTokenSilently]);

  const b = state.body || {};
  const s = briefSections(b);
  const names = (b.brands || []).map((x) => x.name).join(", ");
  // Persona run 9 R9-3: a buyer always reads when the first brief arrives, never "There is no brief".
  const st = briefState(state.status, b);
  const provisional = RUN9_BRIEF && st.kind === "provisional";

  let body;
  if (state.loading) body = <LoadingState label="Loading your brief…" />;
  else if (state.status === 403)
    body = (
      <section className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <p className="text-base text-slate-800">The weekly brief comes with Watchlist: new offers from the brands you watch, and what they did at this point last year.</p>
        <Link to="/pricing" className={btn.primary}>
          See Watchlist
        </Link>
      </section>
    );
  else if (RUN9_BRIEF && (st.kind === "first" || st.kind === "no_brands"))
    body = (
      <section className="max-w-2xl space-y-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        {st.kind === "first" ? (
          <>
            <p className="text-lg font-semibold text-slate-950">{firstBriefLine(st.next)}</p>
            <p className="text-base text-slate-800">
              It covers {names || "your brands"}: new offers and copy re-sent, Monday to Sunday (UTC), and what they did at
              this point last year. A new brief follows every Monday.
            </p>
          </>
        ) : (
          <p className="text-base text-slate-800">Pick up to five brands to get your weekly brief every Monday.</p>
        )}
        <Link to="/watch#edit" className={btn.cta}>
          {st.kind === "first" ? "Change your brands" : "Pick your brands"}&nbsp;→
        </Link>
      </section>
    );
  else if (state.status === 404 && b.error === "no_brief")
    body = (
      <section className="max-w-2xl space-y-2 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <p className="text-base text-slate-800">There is no brief for these rivals yet. Each brief covers Monday to Sunday (UTC).</p>
        <Link to="/watch#edit" className={btn.cta}>
          Check your rivals&nbsp;→
        </Link>
      </section>
    );
  else if (!state.ok) body = <p className="text-base text-slate-700">The brief is not available right now. Please look again later.</p>;
  else
    body = (
      <>
        {provisional ? (
          <p role="status" className="rounded-xl border border-pink-200 bg-pink-50 px-4 py-3 text-base text-slate-900">
            A first look, from the lines we already have for your brands. {firstBriefLine(st.next, true)}
          </p>
        ) : null}
        <Section title="This week">
          {s.lines.length ? (
            s.lines.map((x, i) => <Row key={`l${i}`} label={x.label} line={x.line} />)
          ) : (
            <Row label="This week" line={provisional ? firstBriefLine(st.next, true) : QUIET_LINE} />
          )}
        </Section>
        <Section title="Coming up">
          {s.coming.length ? (
            s.coming.map((x, i) => <Row key={`c${i}`} label="Coming up" line={x.line} conf={confidenceText(x)} />)
          ) : (
            <Row label="Coming up" line={QUIET_COMING} />
          )}
        </Section>
        <p className="text-xs text-slate-600">{FOOTNOTE}</p>
      </>
    );

  return (
    <AppShell title="Weekly brief" path="/watch/brief" width="max-w-3xl" className="space-y-6">
      <PageHead
        crumbs={[{ to: "/watch", label: "Watch" }, { label: "Weekly brief" }]}
        title={b.week_start && !(provisional && !s.lines.length) ? `Weekly brief, ${weekRange(b)}` : "Weekly brief"}
        purpose={names ? `Your rivals: ${names}.` : "What changed for the brands you watch, and what they did at this point last year."}
      >
        {(b.weeks || []).length > 1 ? (
          <label className="mt-2 inline-flex items-center gap-2 text-sm text-slate-700">
            Week
            <select
              value={b.week_start || ""}
              onChange={(e) => setParams(e.target.value ? { week: e.target.value } : {})}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 sm:min-h-[36px]"
            >
              {b.weeks.map((w) => (
                <option key={w} value={w}>
                  {`Week of ${shortDay(w)}`}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </PageHead>
      {body}
      <NextStep to="/watch">Back to your rivals this week</NextStep>
    </AppShell>
  );
}
