// Redesign screen 3: Industries (artboard DashIndustry), /industries and /industries/<key>. Live sources:
// - Inner list: every live industry with its latest week against the usual week (/web/explore/overview weekly_index).
// - Header: label, data window and how sure we are (live data + 52-week history = high).
// - 5 rate cards: offer, emoji and question share (overview markets + sector tiles), overnight share and busiest hour
//   (/web/explore/when?sector=).
// - Sending over 52 weeks against the usual week, gaps left as gaps (overview trend_52w + its breaks).
// - Signed in: tone mix (/web/explore/tone?sector=, Inferred) and brand cards A-Z from the industry's published
//   rankings (/web/explore/rankings: names only, re-sorted A-Z, never by volume), each with its own figures.
import React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell, { useIndustry } from "../Shell.jsx";
import { BrandMark, Card, Chip, Label, Locked, Skeleton, Spark, useGet } from "../ui.jsx";
import { hourBand, hourText, latestIndex, mainTone, pct, shortDate, signed, statusWord, vsUsual } from "../lib.js";
import { btn } from "../../components/ui/tokens";

function Rate({ label, value, note }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-slate-950">{value}</p>
      {note ? <p className="mt-1 text-[12px] text-slate-500">{note}</p> : null}
    </div>
  );
}

// The 52-week line: index against the usual week (100), gaps drawn as gaps, the usual week as a dashed rule.
function YearLine({ rows }) {
  const W = 640, H = 150, pad = 8;
  const vals = rows.map((r) => (Number.isFinite(r.index) ? r.index : null));
  const ok = vals.filter((v) => v != null);
  if (ok.length < 4) return <p className="text-sm text-slate-600">Not enough weeks yet.</p>;
  const mx = Math.max(130, ...ok), mn = Math.min(70, ...ok);
  const y = (v) => H - pad - ((v - mn) / (mx - mn)) * (H - 2 * pad);
  const x = (i) => (i / (rows.length - 1)) * W;
  let d = "";
  let pen = false;
  vals.forEach((v, i) => {
    if (v == null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
    pen = true;
  });
  const months = rows.map((r, i) => ({ i, m: r.week?.slice(5, 7), d: r.week })).filter((r, i, a) => i === 0 || r.m !== a[i - 1].m);
  return (
    <figure aria-label="Sending each week against the industry's usual week, last 52 weeks">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" x2={W} y1={y(100)} y2={y(100)} stroke="#94A3B8" strokeDasharray="5 4" />
        <path d={d} fill="none" stroke="#F53F85" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
      <div className="relative mt-1 h-4 text-[11px] text-slate-500" aria-hidden="true">
        {months.filter((_, k) => k % 2 === 0).map((m) => (
          <span key={m.d} className="absolute" style={{ left: `${(m.i / (rows.length - 1)) * 100}%` }}>{shortDate(m.d).split(" ")[1]}</span>
        ))}
      </div>
      <figcaption className="mt-2 text-[12px] text-slate-500">Dashed line: the usual week. Breaks are weeks with no figures.</figcaption>
    </figure>
  );
}

function BrandCard({ k, b, families }) {
  const fig = useGet(`/web/explore/brand?brand=${encodeURIComponent(k)}`, { auth: true });
  const pace = useGet(`/web/explore/pace?brand=${encodeURIComponent(b.name)}`, { auth: true });
  const F = fig.data?.figures || {};
  const weeks = (pace.data?.weeks || []).slice(-8);
  const change = Number.isFinite(pace.data?.pace?.pct) ? pace.data.pace.pct : null;
  return (
    <Link to={`/brands/${k}`} className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)] hover:border-pink-300">
      <div className="flex items-center gap-2.5">
        <BrandMark src={b.icon} name={b.name} size={30} />
        <p className="min-w-0 flex-1 truncate font-semibold text-slate-950">{b.name}</p>
        <Chip status={statusWord(change, { isNew: pace.data?.status === "new" })} />
      </div>
      <Spark values={weeks.map((w) => (Number.isFinite(w.pct) ? 100 + w.pct : null))} w={220} h={36} className="mt-3 w-full" label={`${b.name}, 8 weeks`} />
      <dl className="mt-2 grid grid-cols-3 gap-2 text-[12px]">
        <div><dt className="text-slate-500">Busiest</dt><dd className="font-semibold tabular-nums text-slate-900">{F.withheld ? "\u2013" : hourText(F.peak_hour)}</dd></div>
        <div><dt className="text-slate-500">Offers</dt><dd className="font-semibold tabular-nums text-slate-900">{F.withheld ? "\u2013" : pct(F.offer)}</dd></div>
        <div><dt className="text-slate-500">Tone</dt><dd className="truncate font-semibold text-slate-900">{(!F.withheld && mainTone(F.tone, families)) || "\u2013"}</dd></div>
      </dl>
    </Link>
  );
}

function SignedIn({ k, families }) {
  const tone = useGet(`/web/explore/tone?sector=${k}`, { auth: true });
  const rank = useGet(`/web/explore/rankings?market=${k}`, { auth: true });
  const brands = Object.entries(rank.data?.brands || {}).filter(([, b]) => !b.market || b.market === k).sort((a, b) => a[1].name.localeCompare(b[1].name)).slice(0, 12);
  // /web/explore/tone: live.families [{key, share}] (free: top families, shares to the nearest 5 points)
  const rows = (tone.data?.live?.families || []).filter((f) => Number.isFinite(f.share)).map((f) => [f.key, f.share]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mx = Math.max(0.0001, ...rows.map((r) => r[1]));
  return (
    <>
      <Card className="mb-4" title="Leading tones" action={<Label kind="Inferred" />}>
        {tone.loading ? <Skeleton h={120} /> : rows.length ? (
          <ul className="space-y-2">
            {rows.map(([f, v]) => (
              <li key={f} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm">
                <span className="truncate text-slate-700">{(families.find((x) => x.key === f) || {}).label || f}</span>
                <span className="h-3 rounded bg-slate-100"><span className="block h-3 rounded bg-pink-500" style={{ width: `${(v / mx) * 100}%` }} /></span>
                <span className="text-right tabular-nums font-semibold">{pct(v)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-600">Tone figures for this industry are still building.</p>}
      </Card>
      <section aria-labelledby="ind-brands">
        <h2 id="ind-brands" className="mb-3 text-lg font-semibold text-slate-900">Brands, A to Z</h2>
        {rank.loading ? <Skeleton h={160} /> : brands.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {brands.map(([key, b]) => <BrandCard key={key} k={key} b={b} families={families} />)}
          </div>
        ) : <p className="text-sm text-slate-600">No brand passed this period{"\u2019"}s checks yet. <Link to="/brands" className={btn.link}>Find a brand</Link></p>}
        <p className="mt-3 text-[12px] text-slate-500">Never ordered by volume. <Link to="/brands" className={btn.link}>Find any brand</Link></p>
      </section>
    </>
  );
}

export default function Industries() {
  const { key: routeKey } = useParams();
  const nav = useNavigate();
  const industry = useIndustry();
  const k = routeKey || industry.key;
  const { isAuthenticated, isLoading } = useAuth0();
  const meta = useGet("/web/explore/meta");
  const all = useGet("/web/explore/overview");
  const ov = useGet(k ? `/web/explore/overview?sector=${k}` : "", { skip: !k });
  const when = useGet(k ? `/web/explore/when?sector=${k}` : "", { skip: !k });
  const m = (ov.data?.markets || []).find((x) => x.key === k);
  const label = industry.list.find((x) => x.key === k)?.label || m?.label || "Industry";
  const live = when.data?.live;
  const tiles = ov.data?.tiles || {};
  const weeks = (m?.trend_52w || []);
  const hasYear = weeks.filter((w) => Number.isFinite(w.index)).length >= 26;
  const sure = live ? (hasYear ? "high" : "medium") : "low";
  const dataTo = meta.data?.data_to;
  const pick = (key) => {
    industry.set(key);
    nav(`/industries/${key}?industry=${key}`);
  };

  return (
    <Shell
      title={label}
      subtitle={`Industry report · last 8 weeks${dataTo ? ` to ${shortDate(dataTo)}` : ""} · How sure we are: ${sure}`}
      industry={industry}
      meta={{ title: `${label} notifications`, path: `/industries/${k}` }}
      actions={<Link to={`/explore?market=${k}`} className={btn.secondary}>Open in Explore</Link>}
    >
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Industries" className="rounded-2xl border border-slate-200 bg-white p-2 lg:self-start">
          <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Sending vs usual</p>
          <ul>
            {(all.data?.markets || []).filter((x) => industry.list.some((l) => l.key === x.key)).map((x) => {
              const last = latestIndex(x.weekly_index);
              const ch = last ? vsUsual(last.index) : null;
              const on = x.key === k;
              return (
                <li key={x.key}>
                  <button type="button" onClick={() => pick(x.key)} aria-current={on ? "page" : undefined}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm ${on ? "bg-pink-50 font-semibold text-pink-800" : "text-slate-700 hover:bg-slate-50"}`}>
                    <span className="truncate">{x.label}</span>
                    <span className={`flex-none tabular-nums text-[13px] font-semibold ${ch > 0 ? "text-green-700" : ch < 0 ? "text-red-700" : "text-slate-500"}`}>{ch == null ? "\u2013" : signed(ch)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          <section aria-label="Summary rates" className="mb-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {ov.loading || when.loading ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} h={96} />) : (
              <>
                <Rate label="With an offer" value={pct(m?.offer ?? tiles.offer?.value)} note="price, % off or code" />
                <Rate label="With an emoji" value={pct(m?.emoji ?? tiles.emoji?.value)} note="average brand" />
                <Rate label="Ask a question" value={pct(tiles.question?.value)} note="average brand" />
                <Rate label="Sent overnight" value={pct(live?.quiet_share)} note="23:00 to 06:59" />
                <Rate label="Busiest hour" value={live?.busiest ? hourText(live.busiest.hour) : "\u2013"} note={live?.busiest ? hourBand(live.busiest.hour) : ""} />
              </>
            )}
          </section>

          <Card className="mb-4" title="Sending, last 52 weeks" action={<Label kind="Observed" />}>
            {ov.loading ? <Skeleton h={160} /> : <YearLine rows={weeks} />}
          </Card>

          {isLoading ? <Skeleton h={200} /> : isAuthenticated ? (
            <SignedIn k={k} families={meta.data?.families || []} />
          ) : (
            <Locked title={`Brands in ${label.toLowerCase()}`} text="Sign in free to see this industry's leading tones and its brands A to Z, each with its week, busiest hour, offers and tone." />
          )}
        </div>
      </div>
    </Shell>
  );
}
