// /cohort?q=<rival>: the similar-brands cohort for a brand we do not track (REQUEST-2026-12-29-every-persona-buys B;
// VITE_FEATURE_COHORT, default on; API /web/cohort). "We don't track X yet. Here are similar brands we do track", then
// the typical brand in that cohort: when they send, offers, tone, subject lines, push next to email (each only where the cohort has the data).
// A brand we do track (run 3 item 1) gets "We track X", a link to its page and a cohort of similar brands without it.
// Rules: labelled a similar-brands cohort, never "we track X" unless X is tracked; aggregates only (the API leaves a chart out under 5
// members with data; run 4 item 3, Kieran: the page then says "Fewer than 5 brands use push here" and no other count); no
// member count, no per-member figure, no volume.
// Signed in: add or remove members (5 to 8) and save the cohort as a Watchlist slot ("Your rivals' cohort").
// Alongside: "Request this brand" and the one-off competitor report for the cohort.
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import AppShell from "../components/layout/AppShell";
import SignUpFree from "../components/layout/SignUpFree";
import AskToAdd from "../components/coverage/AskToAdd";
import SimilarBrands from "../components/cohort/SimilarBrands";
import { PageHead } from "../components/ui/PageHead";
import { btn, card } from "../components/ui/tokens";
import { API_URL, RUN5_WEB, RUN6_WEB } from "../flags.js";
import { buyOr } from "../utils/checkout.js";
import { REPORT_LINE } from "../utils/pricingPlans.js";
import { possessive } from "../utils/marketView.js";
import {
  MAX_MEMBERS,
  MIN_MEMBERS,
  SLOT_NAME,
  addMember,
  cohortExplainer,
  cohortHeadline,
  cohortLayout,
  cohortPromise,
  FEW_EMAIL_DEPTH,
  FEW_EMAIL_WHEN,
  fewLine,
  fetchCohortView,
  hourLabel,
  marketLabel,
  cohortOfferText,
  offerPct,
  pct,
  pooledLine,
  removeMember,
  reportMailto,
  cohortReport,
  addingLine,
  sameMembers,
  saveCohortSlot,
  suggestMembers,
  toneRows,
  weekdayRows,
} from "../utils/cohort.js";
import GuideLink from "../components/ui/GuideLink";

const input =
  "w-full text-base px-3.5 py-2.5 border border-slate-400 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:ring-0";

function ShareBars({ rows, label }) {
  if (!rows?.length) return null;
  const top = Math.max(...rows.map((r) => r.share || 0), 0.01);
  return (
    <ul className="space-y-2" aria-label={label}>
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3 text-sm text-slate-800 max-sm:text-base">
          <span>{r.label}</span>
          <span className="h-3 rounded-full bg-slate-100" aria-hidden="true">
            <span className="block h-3 rounded-full bg-pink-500" style={{ width: `${Math.round(((r.share || 0) / top) * 100)}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{pct(r.share)}</span>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value }) {
  if (value === null || value === undefined || value === "" || value === "–") return null;
  return (
    <div className={card.stat}>
      <div className="text-sm text-slate-600">{label}</div>
      <div className="text-lg font-semibold text-slate-900">{value}</div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className={`${card.base} space-y-4`}>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

function Few({ children }) {
  return <p className="text-base text-slate-600" data-few>{children}</p>;
}

function MarketView({ mv, pooled = false }) {
  return (
    <Section title={pooled ? `Push: the ${marketLabel(mv.key)} market view` : `Market view: ${marketLabel(mv.key)}`}>
      {pooled ? (
        <p className="text-base text-slate-700" data-pooled>{pooledLine(mv.key)}</p>
      ) : (
        <p className="text-base text-slate-700">The typical brand in this market, for comparison.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Pushes with an offer" value={offerPct(mv.offer_share, mv.offer_at_least)} />
        <Stat label="Pushes with an emoji" value={pct(mv.emoji_share)} />
        <Stat label="Night (0-6)" value={pct(mv.night_share)} />
      </div>
      {pooled && mv.tone?.length > 0 && (
        <>
          <h3 className="font-semibold text-slate-900">Tone of a typical {marketLabel(mv.key)} brand&rsquo;s pushes</h3>
          <ShareBars rows={toneRows(mv.tone)} label={`Tone of a typical ${marketLabel(mv.key)} brand's pushes`} />
        </>
      )}
    </Section>
  );
}

function Charts({ v }) {
  const push = v.push;
  const email = v.email;
  const mv = v.push_market_view;
  // run 4 item 3: every cohort page has the same sections, per channel; a channel under 5 brands says so
  const L = cohortLayout(v, RUN5_WEB);
  const { pushFew, emailFew } = L;
  // run 5 item 2: push under 5 brands is said once, at the top, with the market's chart (not in every section)
  const pf = L.pushFewInSections;
  // run 6 item 22 (Royal Match): email under 5 brands is said once, at the top, not again in every section
  const emailOnce = RUN6_WEB && emailFew && !pushFew;
  const ef = emailFew && !emailOnce;
  if (pushFew && emailFew) {
    // run 4 item 13 (fitness): both channels under 5 brands: say so once, then the market view
    return (
      <div className="space-y-5">
        <Section title="This cohort">
          <Few>{fewLine("push")}</Few>
          <Few>{fewLine("email")}</Few>
        </Section>
        {mv && <MarketView mv={mv} />}
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {emailOnce && (
        <Section title="This cohort">
          <Few>{fewLine("email")}</Few>
        </Section>
      )}
      {L.pooled && <MarketView mv={mv} pooled />}
      {(push?.when || email || pf || ef) && (
        <Section title="When they send">
          {pf && <Few>{fewLine("push")}</Few>}
          {push?.when && (
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-900">Push, by day</h3>
              <ShareBars rows={weekdayRows(push.when.weekday)} label="Share of a typical cohort brand's pushes by weekday" />
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Busiest day" value={push.when.busiest_day} />
                <Stat label="Typical busiest hour" value={hourLabel(push.when.typical_busiest_hour)} />
                <Stat label="Night (0-6)" value={pct(push.when.night_share)} />
              </div>
            </div>
          )}
          {email?.when && (
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-900">Email, by time of day{email.window === "12w" ? ", last 12 weeks" : ""}</h3>
              <ShareBars rows={email.when.dayparts} label="Share of a typical cohort brand's emails by time of day" />
              <Stat label="Busiest day for email" value={email.when.busiest_day} />
            </div>
          )}
          {email && !email.when && email.when_few && <Few>{FEW_EMAIL_WHEN}</Few>}
          {ef && <Few>{fewLine("email")}</Few>}
        </Section>
      )}
      {(push?.offers || email?.offers || pf || ef) && (
        <Section title="Offers">
          {pf && <Few>{fewLine("push")}</Few>}
          {ef && <Few>{fewLine("email")}</Few>}
          <div className="grid gap-3 sm:grid-cols-3">
            {push && <Stat label="Pushes naming a price, % off or code" value={RUN5_WEB ? cohortOfferText(push.offers) : offerPct(push.offers.offer_share, push.offers.at_least)} />}
            {push && push.offers.typical_depth != null && <Stat label="Typical % off in a push" value={`${push.offers.typical_depth}%`} />}
            {push?.market?.offer_share != null && (
              <Stat label={`${marketLabel(push.market.key)} market, pushes with an offer`} value={offerPct(push.market.offer_share, push.market.offer_at_least)} />
            )}
            {email && <Stat label="Emails stating a % off" value={pct(email.offers.percent_share)} />}
          </div>
          {email?.offers?.depth && (
            <>
              <h3 className="font-semibold text-slate-900">Email discount depth</h3>
              <ShareBars rows={email.offers.depth} label="Share of % off emails by depth" />
            </>
          )}
          {L.depthFew && <Few>{FEW_EMAIL_DEPTH}</Few>}
          {push?.offers?.at_least && (
            <p className="text-sm text-slate-600">Games offers count in-app prices, bundles and passes our offer model finds, so they read &ldquo;at least&rdquo;.</p>
          )}
        </Section>
      )}
      {pf && (
        <Section title="Tone of their pushes">
          <Few>{fewLine("push")}</Few>
        </Section>
      )}
      {push?.tone?.length > 0 && (
        <Section title="Tone of their pushes">
          <ShareBars rows={toneRows(push.tone)} label="Tone of a typical cohort brand's pushes" />
          {push.tone_limited && <p className="text-sm text-slate-600">The leading tones, rounded. Watchlist shows every tone in full.</p>}
          {push.market?.tone?.length > 0 && (
            <p className="text-sm text-slate-600">
              Market average for comparison: {toneRows(push.market.tone).slice(0, 3).map((t) => `${t.label} ${pct(t.share)}`).join(", ")}.
            </p>
          )}
        </Section>
      )}
      {ef && (
        <Section title="Subject lines">
          <Few>{fewLine("email")}</Few>
        </Section>
      )}
      {email?.subjects && (
        <Section title="Subject lines">
          <h3 className="font-semibold text-slate-900">Length</h3>
          <ShareBars rows={email.subjects.length} label="Share of a typical cohort brand's subject lines by length" />
          <h3 className="font-semibold text-slate-900">What they use</h3>
          <ShareBars rows={email.subjects.features} label="Share of subject lines with each feature" />
        </Section>
      )}
      {v.push_vs_email?.push && v.push_vs_email?.email && (
        <Section title="Push next to email">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm max-sm:text-base">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th scope="col" className="py-2 pr-4 font-semibold"> </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Push</th>
                  <th scope="col" className="py-2 font-semibold">Email</th>
                </tr>
              </thead>
              <tbody className="text-slate-900">
                <tr className="border-b border-slate-100">
                  <th scope="row" className="py-2 pr-4 font-normal text-slate-700">How often</th>
                  <td className="py-2 pr-4">{v.push_vs_email.push?.cadence || "–"}</td>
                  <td className="py-2">{v.push_vs_email.email?.cadence || "–"}</td>
                </tr>
                <tr className="border-b border-slate-100">
                  <th scope="row" className="py-2 pr-4 font-normal text-slate-700">With an offer</th>
                  <td className="py-2 pr-4">{pct(v.push_vs_email.push?.offer_share)}</td>
                  <td className="py-2">{pct(v.push_vs_email.email?.offer_share)}</td>
                </tr>
                <tr>
                  <th scope="row" className="py-2 pr-4 font-normal text-slate-700">With an emoji</th>
                  <td className="py-2 pr-4">{pct(v.push_vs_email.push?.emoji_share)}</td>
                  <td className="py-2">{pct(v.push_vs_email.email?.emoji_share)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>
      )}
      {L.marketViewBottom && <MarketView mv={mv} />}
    </div>
  );
}

function MemberEditor({ members, onChange, signedIn }) {
  const [q, setQ] = useState("");
  const [hints, setHints] = useState([]);
  useEffect(() => {
    if (!signedIn || q.trim().length < 2) {
      setHints([]);
      return undefined;
    }
    let live = true;
    const t = setTimeout(() => {
      suggestMembers(API_URL, q.trim()).then((h) => live && setHints(h), () => live && setHints([]));
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, signedIn]);
  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-2" aria-label="Brands in this cohort">
        {members.map((m) => (
          <li key={m.key} className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-slate-300 bg-slate-50 pl-3 pr-1 text-sm font-semibold text-slate-800">
            <span>{m.name}</span>
            {m.kind && <span className="font-normal text-slate-600">· {m.kind}</span>}
            {m.channels?.length > 0 && <span className="font-normal text-slate-600">· {m.channels.join(", ")}</span>}
            {signedIn && (
              <button
                type="button"
                onClick={() => onChange(removeMember(members, m.key))}
                aria-label={`Remove ${m.name} from the cohort`}
                className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
      {signedIn ? (
        members.length < MAX_MEMBERS && (
          <div className="max-w-md">
            <label htmlFor="cohort-add" className="block text-sm font-semibold text-slate-900 mb-1">Add a brand we track</label>
            <input id="cohort-add" className={input} value={q} maxLength={80} autoComplete="off" onChange={(e) => setQ(e.target.value)} placeholder="Type a brand name" />
            {hints.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2" aria-label="Matching brands">
                {hints.map((h) => (
                  <li key={h.key}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(addMember(members, h));
                        setQ("");
                      }}
                      className="inline-flex min-h-[40px] items-center rounded-full border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:border-slate-900"
                    >
                      + {h.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      ) : (
        <p className="text-base text-slate-700">
          <SignUpFree className={btn.link}>Sign up free</SignUpFree> to add or remove brands in this cohort.
        </p>
      )}
    </div>
  );
}

// Run 4 item 4: bare /cohort had nowhere to type.
function CohortSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  return (
    <form
      className="flex max-w-xl flex-wrap items-end gap-3"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const t = text.trim().slice(0, 80);
        if (t) navigate(`/cohort?q=${encodeURIComponent(t)}`);
      }}
    >
      <div className="min-w-[14rem] flex-1">
        <label htmlFor="cohort-q" className="mb-1 block text-sm font-semibold text-slate-900">A rival or brand</label>
        <input id="cohort-q" className={input} value={text} maxLength={80} autoComplete="off" onChange={(e) => setText(e.target.value)} placeholder="e.g. Sephora, Candy Crush, Peloton" />
      </div>
      <button type="submit" className={btn.primary}>See similar brands</button>
    </form>
  );
}

export default function Cohort() {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [params] = useSearchParams();
  const q = (params.get("q") || "").slice(0, 80).trim();
  const sector = (params.get("sector") || "").slice(0, 20);
  const [base, setBase] = useState(null); // the API's pick: {members, label, ...}
  const [members, setMembers] = useState([]);
  const [view, setView] = useState({ status: "idle" });
  const [save, setSave] = useState({ status: "idle" });
  const getToken = useMemo(() => (isAuthenticated ? () => getAccessTokenSilently() : null), [isAuthenticated, getAccessTokenSilently]);

  useEffect(() => {
    if (!q) return undefined;
    let live = true;
    setView({ status: "loading" });
    fetchCohortView(API_URL, { q, sector, getToken }).then(
      (body) => {
        if (!live) return;
        setBase(body);
        setMembers(body.members || []);
        setView({ status: "done", body });
      },
      (err) => live && setView({ status: "error", msg: err.status === 429 ? "Too many look-ups from here. Please try again later." : "Couldn't load this right now. Please try again." }),
    );
    return () => {
      live = false;
    };
  }, [q, sector, getToken]);

  // An edited list (signed in) asks the API for that list's charts.
  useEffect(() => {
    if (!base || !isAuthenticated || sameMembers(members, base.members)) return undefined;
    if (members.length < MIN_MEMBERS) {
      setView((s) => ({ status: "done", body: { ...(s.body || {}), push: undefined, email: undefined, push_vs_email: undefined, push_market_view: undefined, ready: false } }));
      return undefined;
    }
    let live = true;
    fetchCohortView(API_URL, { members, getToken }).then(
      (body) => live && setView({ status: "done", body: { ...body, label: base.label, query: q, tracked: base.tracked, brand: base.brand, archive: base.archive } }),
      () => live && setView((s) => ({ ...s, status: "done" })),
    );
    return () => {
      live = false;
    };
  }, [members, base, isAuthenticated, getToken, q]);

  const v = view.body;
  const tracked = v?.tracked;
  const archive = !tracked && v?.archive?.slug ? v.archive : null;
  const onSave = async () => {
    setSave({ status: "saving" });
    try {
      await saveCohortSlot(API_URL, { members, query: q, getToken });
      setSave({ status: "saved" });
    } catch (err) {
      setSave({ status: err.status === 403 ? "upgrade" : "error" });
    }
  };

  return (
    <AppShell
      title={q ? `Brands similar to ${q}` : "Similar brands"}
      description="See similar brands we track and how they send: timing, offers and copy, for the typical brand in the cohort."
      path="/cohort"
      width="max-w-4xl"
      className="space-y-6"
    >
      <PageHead kicker="Similar-brands cohort" title={q && view.status !== "done" ? `Brands similar to ${q}` : q ? cohortHeadline(tracked ? v.brand?.name || q : archive ? archive.name || q : q, tracked, !!archive) : "Similar brands"} purpose={v ? cohortExplainer(tracked ? v.brand?.name || q : q, v.label) : q ? "" : "Type a rival we don't track. See similar brands we do track, and how the typical one sends."} />
      <GuideLink id="cohort" />

      {!q && <CohortSearch />}
      {!q && (
        <p className="text-base text-slate-700">
          Type a rival on <Link to="/coverage" className={btn.link}>Do you track my rivals?</Link> to see similar brands we track.
        </p>
      )}
      {view.status === "loading" && <p className="text-base text-slate-600">Loading…</p>}
      {view.status === "error" && <p role="alert" className="text-base text-red-800">{view.msg}</p>}

      {/* Run 3 item 1: a tracked brand gets its own page link and a cohort of similar brands, never "we don't track". */}
      {view.status === "done" && tracked && (
        <p className="text-base text-slate-700">
          {v.brand?.slug ? (
            <Link to={`/watch/${v.brand.slug}`} className={btn.link}>See {possessive(v.brand?.name || q)} own page&nbsp;→</Link>
          ) : (
            <Link to={`/coverage?q=${encodeURIComponent(q)}`} className={btn.link}>See {possessive(v.brand?.name || q)} channels&nbsp;→</Link>
          )}
        </p>
      )}

      {view.status === "done" && archive && (
        <p className="text-base text-slate-700">
          <Link to={`/archive/${archive.slug}`} className={btn.link}>
            See how {archive.name || q} pushed{archive.from_label && archive.to_label ? ` from ${archive.from_label} to ${archive.to_label}` : ""}&nbsp;→
          </Link>
        </p>
      )}

      {view.status === "done" && members.length > 0 && (
        <>
          <section className={`${card.base} space-y-3`}>
            <h2 className="text-lg font-semibold text-slate-900">{v.label || "Similar brands"}</h2>
            <p className="text-base text-slate-700">{cohortPromise(v)}</p>
            {RUN6_WEB && addingLine(v) && <p className="text-base text-slate-700" data-adding>{addingLine(v)}</p>}
            <MemberEditor members={members} onChange={setMembers} signedIn={isAuthenticated} />
            {isAuthenticated && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button type="button" className={btn.secondary} onClick={onSave} disabled={members.length < MIN_MEMBERS || save.status === "saving"}>
                  {save.status === "saving" ? "Saving…" : `Save as "${SLOT_NAME}"`}
                </button>
                {save.status === "saved" && <span className="text-base text-green-800">Saved to your Watchlist.</span>}
                {save.status === "upgrade" && (
                  <span className="text-base text-slate-700">
                    Saving a cohort is part of Watchlist. <Link to="/pricing" className={btn.link}>See Watchlist</Link>
                  </span>
                )}
                {save.status === "error" && <span role="alert" className="text-base text-red-800">Couldn&apos;t save. Please try again.</span>}
                {members.length < MIN_MEMBERS && <span className="text-sm text-slate-600">A cohort needs at least {MIN_MEMBERS} brands.</span>}
              </div>
            )}
          </section>
          {v.ready ? <Charts v={v} /> : null}
        </>
      )}

      {view.status === "done" && members.length === 0 && v?.push_market_view && <Charts v={v} />}

      {view.status === "done" && !tracked && members.length === 0 && v?.basis === "none" && <SimilarBrands query={q} showHeadline={false} />}

      {view.status === "done" && (
        <div className="grid gap-5 md:grid-cols-2">
          <section className={`${card.base} space-y-3`}>
            {RUN6_WEB ? (
              <>
                <h2 className="text-lg font-semibold text-slate-900">{cohortReport(v, q, members).title}</h2>
                <p className="text-base text-slate-700">{cohortReport(v, q, members).line}</p>
                <a href={cohortReport(v, q, members).href} className={btn.primary}>{cohortReport(v, q, members).button}</a>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold text-slate-900">Competitor report for this cohort</h2>
                <p className="text-base text-slate-700">{REPORT_LINE}</p>
                <a href={buyOr("report", reportMailto(q, members))} className={btn.primary}>Ask for the report</a>
              </>
            )}
          </section>
          {!tracked && <AskToAdd initial={q} page="coverage" idPrefix="cohort-req" title={`Request ${q || "this brand"}`} button="Request this brand" />}
        </div>
      )}
    </AppShell>
  );
}
