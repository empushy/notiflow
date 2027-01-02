// Redesign screen 5: Notifications (artboard DashNotes), /notifications. Live sources:
// - No search: the latest notifications per industry (/web/recent-notifications?market=, public, safety-filtered).
// - Search (signed in): full-text search of notification copy, words and emoji, last 90 days
//   (/web/notification-text, the same route as Explore > Search), channel via its `type` filter.
// - Each card: lock-screen frame with Offer / Trigger rows from the deployed push tagger (POST /web/tools/tag),
//   labelled Inferred. Offer and time-of-day filters work on what is shown. Export CSV: the shown cards only.
// - Search with an industry filter and channels mobile / web / email (/web/redesign/notifications/search, gap 9).
//   Email results are subject-line frames, only when the API serves subject lines (it holds them while decision 50
//   stands and says so in one line). Without that route the page falls back to /web/notification-text.
// - Boards (gap 10): "+ Save" on each card and "Your boards" in the rail, stored per signed-in user
//   (/web/redesign/boards). Hidden when the API's boards flag is off.
// - Web push as a channel (WEBPUSH_CHANNEL): App push / Web push / Email chips with or without a search; web push
//   cards wear a browser frame (app push: lock screen). Latest web push: /web/webpush/latest?industry=. A thin
//   industry says "Web push: being added"; a web push search can widen to every industry.
// Not built: a per-push tone label (the tagger returns offer and trigger only; the other engineer's scope).
import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell, { useIndustry } from "../Shell.jsx";
import { Card, Label, LoadError, Locked, PushCard, Skeleton, useGet, useTags } from "../ui.jsx";
import { tagRows, webInIndustry } from "../lib.js";
import { cleanPushes } from "../../utils/starred";
import { API_URL, GAPS_WEB, RUN7_WEB, STRONGYES_WEB, WEBPUSH_CHANNEL } from "../../flags.js";
import { BEING_ADDED, mergeLatest } from "../webpush.js";
import { CountryNote, CountrySelect, useCountry } from "../syui.jsx";
import { TZ_LABEL, hourLocal, withCountry } from "../strongyes.js";
import { btn } from "../../components/ui/tokens";

const TIMES = [
  { key: "morning", label: "Morning", from: 6, to: 12 },
  { key: "afternoon", label: "Afternoon", from: 12, to: 18 },
  { key: "evening", label: "Evening", from: 18, to: 23 },
  { key: "night", label: "Night", from: 23, to: 6 },
];
const inTime = (iso, t) => {
  const h = STRONGYES_WEB ? hourLocal(iso) : new Date(iso).getUTCHours();
  return t.from < t.to ? h >= t.from && h < t.to : h >= t.from || h < t.to;
};

function Toggle({ on, onClick, children }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`${STRONGYES_WEB ? "min-h-[44px]" : "min-h-[36px]"} rounded-full border px-3 text-[13px] font-semibold ${on ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}>
      {children}
    </button>
  );
}

function useSearch(q, type, industryKey, cc = "") {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [state, setStateRaw] = useState({ idle: true });
  // Run 7 (bug 11): fast channel clicks let an older, slower answer overwrite the newer one ("Web push" chip over
  // mobile cards). Each run aborts the previous request and only the newest run may set state.
  const seq = React.useRef(0);
  const ctl = React.useRef(null);
  const run = React.useCallback(async () => {
    if (!q || !isAuthenticated) return;
    const mine = ++seq.current;
    if (RUN7_WEB) {
      ctl.current?.abort();
      ctl.current = typeof AbortController !== "undefined" ? new AbortController() : null;
    }
    const signal = RUN7_WEB ? ctl.current?.signal : undefined;
    const setState = (v) => (!RUN7_WEB || mine === seq.current) && setStateRaw(v);
    setState({ loading: true });
    try {
      const token = await getAccessTokenSilently();
      const np = new URLSearchParams({ q, limit: "48", industry: industryKey || "all", channel: CHANNEL_KEY[type] || "all", ...(cc ? { country: cc } : {}) });
      const nr = await fetch(`${API_URL}/web/redesign/notifications/search?${np}`, { headers: { Authorization: `Bearer ${token}` }, signal });
      if (nr.ok) {
        const nj = await nr.json();
        const rows = (nj.results || []).flatMap((n) => (n.channel === "email" ? [n] : cleanPushes([n])));
        setState({ rows, email: nj.email, scoped: true, body: nj });
        return;
      }
      if (type === "email") {
        setState({ rows: [], email: { held: true, line: "Email search is not available yet." } });
        return;
      }
      const p = new URLSearchParams({ q: q.startsWith('"') || /[*?]/.test(q) ? q : `"${q}"`, limit: "48" });
      if (type) p.set("type", type);
      const r = await fetch(`${API_URL}/web/notification-text?${p}`, { headers: { Authorization: `Bearer ${token}` }, signal });
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
      const j = await r.json();
      const rows = cleanPushes(j.data || []).map((n) => ({ id: n.id, brand: n.appName || n.brand, text: n.text || n.message, posted: n.posted, icon: n.icon }));
      setState({ rows });
    } catch (e) {
      if (e?.name === "AbortError") return;
      setState({ error: e });
    }
  }, [q, type, industryKey, cc, isAuthenticated, getAccessTokenSilently]);
  React.useEffect(() => {
    run();
  }, [run]);
  return state;
}

const CHANNEL_KEY = { "mobile push": "mobile", "web push": "web", email: "email" };

// Saved boards (/web/redesign/boards): list, create, save, remove. `on` false when signed out or the API flag is off.
function useBoards() {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ on: false, boards: [] });
  const call = React.useCallback(
    async (path = "", method = "GET", body) => {
      const token = await getAccessTokenSilently();
      const r = await fetch(`${API_URL}/web/redesign/boards${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
      const j = await r.json();
      setState({ on: true, boards: j.boards || [] });
      return j;
    },
    [getAccessTokenSilently],
  );
  React.useEffect(() => {
    if (!isAuthenticated) return;
    call().catch(() => setState({ on: false, boards: [] }));
  }, [isAuthenticated, call]);
  return {
    ...state,
    create: (name) => call("", "POST", { name }),
    save: (id, n) => call(`/${id}/items`, "POST", { item: { id: n.id, brand: n.brand, text: n.text || n.subject, posted: n.posted, channel: n.channel || "mobile", icon: n.icon } }),
    remove: (id, itemId) => call(`/${id}/items/${encodeURIComponent(itemId)}`, "DELETE"),
    drop: (id) => call(`/${id}`, "DELETE"),
    // run 7 gaps: PATCH /web/redesign/boards/<id> {name} (api strong-yes contract 4, live since 3d8d485)
    rename: (id, name) => call(`/${id}`, "PATCH", { name }),
  };
}

function SaveButton({ n, boards }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState("");
  if (!boards.on) return null;
  const pick = async (b) => {
    try {
      await boards.save(b.id, n);
      setDone(b.name);
    } catch {
      setDone("");
    }
    setOpen(false);
  };
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`${STRONGYES_WEB ? "min-h-[44px]" : "min-h-[36px]"} rounded-lg border border-slate-200 px-3 text-[13px] font-semibold text-pink-800 hover:border-pink-700`}>
        {done ? `Saved to ${done}` : "+ Save"}
      </button>
      {open ? (
        <ul className="absolute bottom-full left-0 z-20 mb-1 w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          {boards.boards.map((b) => (
            <li key={b.id}><button type="button" onClick={() => pick(b)} className="block min-h-[36px] w-full rounded-lg px-3 text-left text-sm hover:bg-pink-50">{b.name}</button></li>
          ))}
          {!boards.boards.length ? <li className="px-3 py-2 text-sm text-slate-600">Make a board first, in the filters.</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

function BoardsRail({ boards, active, onOpen }) {
  const [name, setName] = useState("");
  if (!boards.on) return null;
  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await boards.create(name.trim());
      setName("");
    } catch {
      /* limit reached or offline: the list stays as it was */
    }
  };
  return (
    <fieldset>
      <legend className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">Your boards</legend>
      <ul className="space-y-1">
        {boards.boards.map((b) => (
          <li key={b.id}>
            <button type="button" aria-pressed={active === b.id} onClick={() => onOpen(active === b.id ? "" : b.id)}
              className={`flex ${STRONGYES_WEB ? "min-h-[44px]" : "min-h-[36px]"} w-full items-center justify-between rounded-lg px-2 text-left text-sm ${active === b.id ? "bg-pink-50 font-semibold text-pink-800" : "text-slate-700 hover:bg-slate-50"}`}>
              <span className="truncate">{b.name}</span><span className="text-[12px] text-slate-500">{b.items.length ? "saved" : "empty"}</span>
            </button>
          </li>
        ))}
      </ul>
      {STRONGYES_WEB && active ? <BoardTools boards={boards} id={active} onGone={() => onOpen("")} /> : null}
      <form onSubmit={add} className="mt-2 flex gap-1.5">
        <label className="sr-only" htmlFor="new-board">New board</label>
        <input id="new-board" value={name} onChange={(e) => setName(e.target.value)} placeholder="New board" maxLength={60} className="min-h-[36px] w-full rounded-lg border-slate-200 text-sm focus:border-pink-700 focus:ring-pink-700" />
        <button type="submit" className="min-h-[36px] rounded-lg bg-pink-700 px-3 text-sm font-semibold text-white">Add</button>
      </form>
    </fieldset>
  );
}

// Run 7 bug 35: boards had no remove, rename or delete. Delete is DELETE /web/redesign/boards/<id>; rename (GAPS_WEB)
// is PATCH /web/redesign/boards/<id> {name}. A 404/405 from an older API hides rename and says so once.
export const BOARD_NAME_MAX = 60;
export function boardNameOk(name, current) {
  const t = String(name || "").replace(/\s+/g, " ").trim();
  return t.length > 0 && t.length <= BOARD_NAME_MAX && t !== current ? t : "";
}

function BoardRename({ boards, b }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(b.name);
  const [err, setErr] = useState("");
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const submit = async (e) => {
    e.preventDefault();
    const t = boardNameOk(name, b.name);
    if (!t) { setEditing(false); setName(b.name); return; }
    try {
      await boards.rename(b.id, t);
      setEditing(false);
      setErr("");
    } catch (x) {
      if (x?.status === 404 || x?.status === 405) { setGone(true); return; }
      setErr("Couldn\u2019t rename this board. Please try again.");
    }
  };
  if (!editing)
    return (
      <button type="button" onClick={() => { setName(b.name); setEditing(true); }} className="min-h-[44px] font-semibold text-slate-800 underline-offset-2 hover:underline">
        Rename this board
      </button>
    );
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label className="min-w-[10rem] flex-1">
        <span className="sr-only">Board name</span>
        <input value={name} maxLength={BOARD_NAME_MAX} autoFocus onChange={(e) => setName(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border-slate-300 text-base focus:border-pink-700 focus:ring-pink-700" />
      </label>
      <button type="submit" className="min-h-[44px] rounded-lg bg-slate-900 px-3 font-semibold text-white">Save</button>
      <button type="button" onClick={() => { setEditing(false); setName(b.name); setErr(""); }} className="min-h-[44px] rounded-lg px-3 font-semibold text-slate-700">Cancel</button>
      {err ? <p role="alert" className="w-full text-red-800">{err}</p> : null}
    </form>
  );
}

function BoardTools({ boards, id, onGone }) {
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const b = boards.boards.find((x) => x.id === id);
  if (!b) return null;
  const del = async () => {
    try {
      await boards.drop(id);
      onGone();
    } catch {
      setErr("Couldn\u2019t delete this board. Please try again.");
    }
  };
  return (
    <div className="mt-2 rounded-lg border border-slate-200 p-2 text-sm">
      {ask ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-800">Delete {b.name}?</span>
          <button type="button" onClick={del} className="min-h-[44px] rounded-lg bg-red-800 px-3 font-semibold text-white">Delete</button>
          <button type="button" onClick={() => setAsk(false)} className="min-h-[44px] rounded-lg px-3 font-semibold text-slate-700">Keep</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4">
          {GAPS_WEB ? <BoardRename key={b.id} boards={boards} b={b} /> : null}
          <button type="button" onClick={() => setAsk(true)} className="min-h-[44px] font-semibold text-red-800 underline-offset-2 hover:underline">Delete this board</button>
        </div>
      )}
      {err ? <p role="alert" className="mt-1 text-red-800">{err}</p> : null}
    </div>
  );
}

function RemoveFromBoard({ boards, boardId, n }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await boards.remove(boardId, n.id); } catch { setBusy(false); } }}
      className="min-h-[44px] rounded-lg border border-slate-200 px-3 text-[13px] font-semibold text-slate-700 hover:border-red-800 hover:text-red-800">
      {busy ? "Removing\u2026" : "Remove from board"}
    </button>
  );
}

function csv(rows, tags) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["brand", "time_utc", "text", "offer_inferred", "trigger_inferred"].join(",")];
  for (const n of rows) {
    const t = tagRows(tags[n.id], { validated: RUN7_WEB }) || {};
    lines.push([n.brand, n.posted, n.text || n.subject, t.offer || "", t.trigger || ""].map(esc).join(","));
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
  const country = useCountry();
  const cc = country.cc;
  const latest = useGet(!q ? withCountry(`/web/recent-notifications?limit=10&market=${industry.key}`, cc) : "", { skip: !!q || !industry.key });
  const wantWeb = WEBPUSH_CHANNEL && !q && !!industry.key && (type === "" || type === "web push");
  const webLatest = useGet(wantWeb ? withCountry(`/web/webpush/latest?limit=12&industry=${industry.key}`, cc) : "", { skip: !wantWeb });
  const [allInd, setAllInd] = useState(false);
  React.useEffect(() => setAllInd(false), [q, type, industry.key]);
  const search = useSearch(q, type, allInd ? "all" : industry.key, cc);
  const boards = useBoards();
  const [board, setBoard] = useState("");
  const openBoard = boards.boards.find((b) => b.id === board);
  const appLatest = latest.data?.market === industry.key ? cleanPushes(latest.data.notifications || []) : [];
  const webRows = webLatest.data?.industry === industry.key ? webInIndustry(cleanPushes(webLatest.data.results || []), industry.key) : [];
  const latestRows = !WEBPUSH_CHANNEL ? appLatest : type === "web push" ? webRows : type === "mobile push" ? appLatest : type === "email" ? [] : mergeLatest(appLatest, webRows);
  const webThin = WEBPUSH_CHANNEL && !q && !openBoard && wantWeb && webLatest.data && !webRows.length;
  const base = openBoard ? openBoard.items : q ? search.rows || [] : latestRows;
  const tags = useTags(base.filter((n) => n.channel !== "email"), 12);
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
  const active = [openBoard && `Board: ${openBoard.name}`, q && search.scoped && (allInd ? "All industries" : industry.label), type && ({ "web push": "Web push", "mobile push": WEBPUSH_CHANNEL ? "App push" : "Mobile push", email: "Email" }[type]), offer && (offer === "yes" ? "With an offer" : "No offer"), time && TIMES.find((t) => t.key === time)?.label].filter(Boolean);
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
  const loading = q ? search.loading : WEBPUSH_CHANNEL && type === "web push" ? webLatest.loading : latest.loading;

  return (
    <Shell
      title="Notifications"
      subtitle={q ? "Search results, newest first · last 90 days" : `The latest notifications in ${industry.label ? industry.label.toLowerCase() : "this industry"}, word for word`}
      industry={industry}
      meta={{ title: "Notifications", path: "/notifications" }}
      filters={STRONGYES_WEB ? <CountrySelect country={country} /> : null}
      actions={<button type="button" onClick={() => csv(shown, tags)} disabled={!shown.length} className={btn.secondary}>Export CSV</button>}
    >
      <CountryNote cc={cc} body={q ? search.body : latest.data} />
      <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
        <aside className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 lg:self-start" aria-label="Filters">
          {!openBoard ? (
            <fieldset>
              <legend className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">Industry</legend>
              <div className="flex flex-wrap gap-1.5">
                {industry.list.map((m) => <Toggle key={m.key} on={m.key === industry.key} onClick={() => industry.set(m.key)}>{m.label}</Toggle>)}
              </div>
            </fieldset>
          ) : null}
          {q || WEBPUSH_CHANNEL ? (
            <fieldset>
              <legend className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">Channel</legend>
              <div className="flex flex-wrap gap-1.5">
                <Toggle on={type === "mobile push"} onClick={() => setType(type === "mobile push" ? "" : "mobile push")}>{WEBPUSH_CHANNEL ? "App push" : "Mobile push"}</Toggle>
                <Toggle on={type === "web push"} onClick={() => setType(type === "web push" ? "" : "web push")}>Web push</Toggle>
                <Toggle on={type === "email"} onClick={() => setType(type === "email" ? "" : "email")}>Email</Toggle>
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
            <legend className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-600">{STRONGYES_WEB ? `Time of day (${TZ_LABEL})` : "Time of day (UTC)"}</legend>
            <div className="flex flex-wrap gap-1.5">
              {TIMES.map((t) => <Toggle key={t.key} on={time === t.key} onClick={() => setTime(time === t.key ? "" : t.key)}>{t.label}</Toggle>)}
            </div>
          </fieldset>
          <button type="button" onClick={clear} className={btn.link}>Clear all</button>
          <BoardsRail boards={boards} active={board} onOpen={setBoard} />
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
          {q && search.email?.held && (type === "email" || !type) ? (
            <p className="mb-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-700">{search.email.line}</p>
          ) : null}
          {WEBPUSH_CHANNEL && !q && type === "email" ? (
            <p className="mb-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-700">Email is shown as figures (timing, offers, words), never message by message. <Link to={`/explore/email?sector=${industry.key}`} className={btn.link}>Open Promotions</Link></p>
          ) : null}
          {webThin ? (
            <p className="mb-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-700">{BEING_ADDED} for {industry.label ? industry.label.toLowerCase() : "this industry"}. Web push sites join an industry once our model has placed them.</p>
          ) : null}
          {q && !isAuthenticated ? (
            <Locked title="Search every notification" text="Sign in free to search the words and emoji brands used in the last 90 days." />
          ) : RUN7_WEB && !openBoard && (q ? search.error : latest.error) ? (
            <LoadError r={q ? { error: search.error } : latest} />
          ) : loading || (RUN7_WEB && !q && !openBoard && !latest.data && !latest.skipped) ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} h={170} />)}</div>
          ) : shown.length ? (
            <>
              <div className="mb-3 flex items-center gap-2 text-[13px] text-slate-600"><Label kind="Inferred" /> Offer and trigger rows are read by NotiFlow{"\u2019"}s push model.</div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {shown.map((n) => <PushCard key={n.id} n={n} tags={tags[n.id]} save={STRONGYES_WEB && openBoard ? <RemoveFromBoard boards={boards} boardId={openBoard.id} n={n} /> : boards.on ? <SaveButton n={n} boards={boards} /> : null} />)}
              </div>
            </>
          ) : (
            <Card>
              <p className="text-slate-800">{q ? `Nothing matches \u201c${q}\u201d with these filters.` : "Nothing new matches these filters right now."}</p>
              <button type="button" onClick={clear} className={`${btn.cta} mt-1`}>Clear filters</button>
              {WEBPUSH_CHANNEL && q && type === "web push" && !allInd ? (
                <p className="mt-2 text-sm text-slate-600">{BEING_ADDED} for some industries. <button type="button" onClick={() => setAllInd(true)} className={btn.link}>Search web push in every industry</button></p>
              ) : null}
              {q ? <p className="mt-2 text-sm text-slate-600">Looking for a brand? <Link to={`/brands?q=${encodeURIComponent(q)}`} className={btn.link}>Find it in Brands</Link></p> : null}
            </Card>
          )}
        </div>
      </div>
    </Shell>
  );
}
