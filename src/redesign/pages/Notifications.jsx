// Redesign screen 5: Notifications (artboard DashNotes), /notifications. Live sources:
// - No search: the latest notifications per industry (/web/recent-notifications?market=, public, safety-filtered).
// - Search (signed in): full-text search of notification copy, words and emoji, last 90 days
//   (/web/notification-text, the same route as Explore > Search), channel via its `type` filter.
// - Each card: lock-screen frame with Offer / Trigger rows from the deployed push tagger (POST /web/tools/tag),
//   labelled Inferred. Offer and time-of-day filters work on what is shown. Export CSV: the shown cards only.
// Not built until the API serves them (API gaps): an industry filter on search, a per-push tone label, email subject
// lines in search, and saved boards.
import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell, { useIndustry } from "../Shell.jsx";
import { Card, Label, Locked, PushCard, Skeleton, useGet, useTags } from "../ui.jsx";
import { tagRows } from "../lib.js";
import { cleanPushes } from "../../utils/starred";
import { API_URL } from "../../flags.js";
import { btn } from "../../components/ui/tokens";

const TIMES = [
  { key: "morning", label: "Morning", from: 6, to: 12 },
  { key: "afternoon", label: "Afternoon", from: 12, to: 18 },
  { key: "evening", label: "Evening", from: 18, to: 23 },
  { key: "night", label: "Night", from: 23, to: 6 },
];
const inTime = (iso, t) => {
  const h = new Date(iso).getUTCHours();
  return t.from < t.to ? h >= t.from && h < t.to : h >= t.from || h < t.to;
};

function Toggle({ on, onClick, children }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-[36px] rounded-full border px-3 text-[13px] font-semibold ${on ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}>
      {children}
    </button>
  );
}

function useSearch(q, type) {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ idle: true });
  const run = React.useCallback(async () => {
    if (!q || !isAuthenticated) return;
    setState({ loading: true });
    try {
      const token = await getAccessTokenSilently();
      const p = new URLSearchParams({ q: q.startsWith('"') || /[*?]/.test(q) ? q : `"${q}"`, limit: "48" });
      if (type) p.set("type", type);
      const r = await fetch(`${API_URL}/web/notification-text?${p}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      const rows = cleanPushes(j.data || []).map((n) => ({ id: n.id, brand: n.appName || n.brand, text: n.text || n.message, posted: n.posted, icon: n.icon }));
      setState({ rows });
    } catch (e) {
      setState({ error: e });
    }
  }, [q, type, isAuthenticated, getAccessTokenSilently]);
  React.useEffect(() => {
    run();
  }, [run]);
  return state;
}

function csv(rows, tags) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["brand", "time_utc", "text", "offer_inferred", "trigger_inferred"].join(",")];
  for (const n of rows) {
    const t = tagRows(tags[n.id]) || {};
    lines.push([n.brand, n.posted, n.text, t.offer || "", t.trigger || ""].map(esc).join(","));
  }
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "notiflow-notifications.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Notifications() {
  const industry = useIndustry();
  const { isAuthenticated } = useAuth0();
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") || "").trim();
  const [text, setText] = useState(q);
  const [type, setType] = useState("");
  const [offer, setOffer] = useState("");
  const [time, setTime] = useState("");
  const latest = useGet(!q ? `/web/recent-notifications?limit=10&market=${industry.key}` : "", { skip: !!q || !industry.key });
  const search = useSearch(q, type);
  const base = q ? search.rows || [] : latest.data?.market === industry.key ? cleanPushes(latest.data.notifications || []) : [];
  const tags = useTags(base, 12);
  const shown = useMemo(
    () =>
      base.filter((n) => {
        if (time && !inTime(n.posted, TIMES.find((t) => t.key === time))) return false;
        if (offer) {
          const t = tagRows(tags[n.id]);
          if (!t) return false;
          if (offer === "yes" && t.offer === "None") return false;
          if (offer === "no" && t.offer !== "None") return false;
        }
        return true;
      }),
    [base, time, offer, tags],
  );
  const active = [type && (type === "web push" ? "Web push" : "Mobile push"), offer && (offer === "yes" ? "With an offer" : "No offer"), time && TIMES.find((t) => t.key === time)?.label].filter(Boolean);
  const clear = () => {
    setType("");
    setOffer("");
    setTime("");
  };
  const submit = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(params);
    if (text.trim()) next.set("q", text.trim());
    else next.delete("q");
    setParams(next);
  };
  const loading = q ? search.loading : latest.loading;

  return (
    <Shell
      title="Notifications"
      subtitle={q ? "Search results, newest first · last 90 days" : `The latest notifications in ${industry.label ? industry.label.toLowerCase() : "this industry"}, word for word`}
      industry={industry}
      meta={{ title: "Notifications", path: "/notifications" }}
      actions={<button type="button" onClick={() => csv(shown, tags)} disabled={!shown.length} className={btn.secondary}>Export CSV</button>}
    >
      <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
        <aside className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 lg:self-start" aria-label="Filters">
          {!q ? (
            <fieldset>
              <legend className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">Industry</legend>
              <div className="flex flex-wrap gap-1.5">
                {industry.list.map((m) => <Toggle key={m.key} on={m.key === industry.key} onClick={() => industry.set(m.key)}>{m.label}</Toggle>)}
              </div>
            </fieldset>
          ) : null}
          {q ? (
            <fieldset>
              <legend className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">Channel</legend>
              <div className="flex flex-wrap gap-1.5">
                <Toggle on={type === "mobile push"} onClick={() => setType(type === "mobile push" ? "" : "mobile push")}>Mobile push</Toggle>
                <Toggle on={type === "web push"} onClick={() => setType(type === "web push" ? "" : "web push")}>Web push</Toggle>
              </div>
            </fieldset>
          ) : null}
          <fieldset>
            <legend className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">Offer <span className="font-normal normal-case">(inferred)</span></legend>
            <div className="flex flex-wrap gap-1.5">
              <Toggle on={offer === "yes"} onClick={() => setOffer(offer === "yes" ? "" : "yes")}>With an offer</Toggle>
              <Toggle on={offer === "no"} onClick={() => setOffer(offer === "no" ? "" : "no")}>No offer</Toggle>
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">Time of day (UTC)</legend>
            <div className="flex flex-wrap gap-1.5">
              {TIMES.map((t) => <Toggle key={t.key} on={time === t.key} onClick={() => setTime(time === t.key ? "" : t.key)}>{t.label}</Toggle>)}
            </div>
          </fieldset>
          <button type="button" onClick={clear} className={btn.link}>Clear all</button>
        </aside>

        <div className="min-w-0">
          <form onSubmit={submit} className="mb-4 flex gap-2" role="search">
            <label className="flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 focus-within:border-pink-700">
              <span className="sr-only">Search notification copy</span>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search words or emoji, e.g. last chance or 🎁" className="w-full border-0 bg-transparent p-0 text-base focus:ring-0" />
            </label>
            <button type="submit" className={btn.primary}>Search</button>
          </form>
          {active.length ? (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-600">Filters:</span>
              {active.map((a) => <span key={a} className="rounded-full bg-pink-50 px-2.5 py-0.5 font-semibold text-pink-800">{a}</span>)}
            </div>
          ) : null}
          {q && !isAuthenticated ? (
            <Locked title="Search every notification" text="Sign in free to search the words and emoji brands used in the last 90 days." />
          ) : loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} h={170} />)}</div>
          ) : shown.length ? (
            <>
              <div className="mb-3 flex items-center gap-2 text-[13px] text-slate-600"><Label kind="Inferred" /> Offer and trigger rows are read by NotiFlow{"\u2019"}s push model.</div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {shown.map((n) => <PushCard key={n.id} n={n} tags={tags[n.id]} />)}
              </div>
            </>
          ) : (
            <Card>
              <p className="text-slate-800">{q ? `Nothing matches \u201c${q}\u201d with these filters.` : "Nothing new matches these filters right now."}</p>
              <button type="button" onClick={clear} className={`${btn.cta} mt-1`}>Clear filters</button>
              {q ? <p className="mt-2 text-sm text-slate-600">Looking for a brand? <Link to={`/brands?q=${encodeURIComponent(q)}`} className={btn.link}>Find it in Brands</Link></p> : null}
            </Card>
          )}
        </div>
      </div>
    </Shell>
  );
}
