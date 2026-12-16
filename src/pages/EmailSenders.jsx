// Email senders (VITE_FEATURE_EMAIL_SENDERS=1 and the API's own flag for /web/email; allowlisted accounts only).
// One list of the brand newsletters we follow, grouped by market, each with its sign-up status, and one small form
// to add a brand. A new row starts as "Waiting to sign up"; the sign-up job and Kieran move it on.
import React, { useCallback, useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";

import AppShell from "../components/layout/AppShell";
import { PageHead } from "../components/ui/PageHead";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import {
  FIELD_ERRORS,
  MARKET_NAMES,
  STATUS_TEXT,
  STATUS_TONE,
  addSender,
  checkForm,
  fetchSenders,
  groupByMarket,
} from "../utils/emailSenders.js";
import { fetchManualQueue, markSender } from "../utils/emailInsights.js";

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-pink-500 focus:outline-none focus:ring-1 focus:ring-pink-500";

function StatusPill({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[status] || STATUS_TONE.pending}`}>
      {STATUS_TEXT[status] || status}
    </span>
  );
}

function AddForm({ markets, onAdded }) {
  const { getAccessTokenSilently } = useAuth0();
  const [form, setForm] = useState({ brand: "", domain: "", market: "", signupUrl: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const bad = checkForm(form);
    if (bad) {
      setMsg({ error: true, text: FIELD_ERRORS[bad] });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const { sender, created } = await addSender(getAccessTokenSilently, form);
      setMsg({ error: false, text: created ? `${sender.brand} added. We'll sign up and show the status here.` : `${sender.brand} is already on the list.` });
      setForm({ brand: "", domain: "", market: form.market, signupUrl: "" });
      onAdded();
    } catch (err) {
      const text = FIELD_ERRORS[err.code] || (err.code === "rate_limited" ? "That's enough for today. Add more tomorrow." : "This couldn't be saved. Please try again.");
      setMsg({ error: true, text });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="nf-panel-strong rounded-2xl p-5 space-y-4" noValidate>
      <h2 className="text-lg font-bold text-slate-900">Track a brand's newsletter</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Brand
          <input className={`${input} mt-1`} value={form.brand} onChange={set("brand")} maxLength={60} placeholder="Wonderbox" required />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Website
          <input className={`${input} mt-1`} value={form.domain} onChange={set("domain")} placeholder="wonderbox.fr" required />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Market
          <select className={`${input} mt-1`} value={form.market} onChange={set("market")} required>
            <option value="">Choose…</option>
            {markets.map((m) => (
              <option key={m} value={m}>
                {MARKET_NAMES[m] || m}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Sign-up page <span className="font-normal text-slate-500">(optional)</span>
          <input className={`${input} mt-1`} value={form.signupUrl} onChange={set("signupUrl")} placeholder="https://…" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-semibold text-white hover:bg-pink-700 disabled:opacity-60"
        >
          {busy ? "Adding…" : "Add brand"}
        </button>
        {msg ? (
          <p role="status" className={`text-sm ${msg.error ? "text-rose-700" : "text-slate-700"}`}>
            {msg.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}

function CopyText({ text }) {
  const [done, setDone] = useState(false);
  if (!text) return <span className="text-slate-500">Shown after the first inbox check</span>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      setDone(false);
    }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm text-slate-900">{text}</code>
      <button type="button" onClick={copy} className="text-xs font-semibold text-pink-700 hover:underline">
        {done ? "Copied" : "Copy"}
      </button>
    </span>
  );
}

// Manual sign-up queue (the API's admin list only; everyone else gets 403 and sees nothing): the brands a person has to sign up to in a normal browser. Each row
// has the sign-up page, the address to enter and one button for when the form is sent.
function ManualQueue({ onChanged }) {
  const { getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: true, rows: [] });
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      const body = await fetchManualQueue(getAccessTokenSilently);
      setState({ loading: false, rows: body.queue || [] });
    } catch (err) {
      setState({ loading: false, rows: [], error: err.code || "error" });
    }
  }, [getAccessTokenSilently]);

  useEffect(() => {
    load();
  }, [load]);

  const mark = async (row) => {
    setBusy(row.sender_id);
    try {
      await markSender(getAccessTokenSilently, row.sender_id, "subscribed");
      setState((s) => ({ ...s, rows: s.rows.filter((r) => r.sender_id !== row.sender_id), note: `${row.brand} (${MARKET_NAMES[row.market] || row.market}) marked as signed up.` }));
      onChanged();
    } catch {
      setState((s) => ({ ...s, note: "That didn't save. Please try again." }));
    } finally {
      setBusy("");
    }
  };

  if (state.loading || state.error === "no_access") return null;
  return (
    <section className="nf-panel-strong rounded-2xl p-5 space-y-3" aria-labelledby="queue-head">
      <div>
        <h2 id="queue-head" className="text-lg font-bold text-slate-900">Sign up by hand</h2>
        <p className="text-sm text-slate-600">
          Open the page in your normal browser, enter the address shown, tick the newsletter box only, then press the button.
        </p>
      </div>
      {state.note && (
        <p role="status" className="text-sm text-slate-700">
          {state.note}
        </p>
      )}
      {state.error ? (
        <ErrorState onRetry={load} />
      ) : state.rows.length ? (
        <ul className="divide-y divide-slate-100">
          {state.rows.map((r) => (
            <li key={r.sender_id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="space-y-1 text-sm">
                <p>
                  <span className="font-semibold text-slate-900">{r.brand}</span>{" "}
                  <span className="text-slate-600">{MARKET_NAMES[r.market] || r.market}</span>
                  {r.needs_account && (
                    <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Needs an account: waiting for approval</span>
                  )}
                </p>
                {r.signup_url && (
                  <p>
                    <a href={r.signup_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-pink-700 hover:underline">
                      {r.signup_url}
                    </a>
                  </p>
                )}
                <p className="text-slate-700">
                  Address: <CopyText text={r.alias_address} />
                </p>
                {r.alias_catchall && (
                  <p className="text-slate-600">
                    If the form refuses "+": <CopyText text={r.alias_catchall} />
                  </p>
                )}
                {r.status_reason && <p className="text-slate-500">{r.status_reason}</p>}
              </div>
              <button
                type="button"
                disabled={busy === r.sender_id || r.needs_account}
                onClick={() => mark(r)}
                className="rounded-lg bg-pink-700 px-4 py-2 text-sm font-semibold text-white hover:bg-pink-800 disabled:opacity-50"
              >
                {busy === r.sender_id ? "Saving…" : "Mark signed up"}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600">Nothing waiting. New brands that need a person show up here.</p>
      )}
    </section>
  );
}

export default function EmailSenders() {
  const { getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: true, error: null, markets: [], senders: [] });

  const load = useCallback(async () => {
    try {
      const data = await fetchSenders(getAccessTokenSilently);
      setState({ loading: false, error: null, ...data });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err.code || "error" }));
    }
  }, [getAccessTokenSilently]);

  useEffect(() => {
    load();
  }, [load]);

  const groups = groupByMarket(state.senders, state.markets);

  return (
    <AppShell title="Email senders" path="/email-senders" width="max-w-4xl" className="space-y-6">
      <PageHead title="Email senders" purpose="The brand newsletters we follow for you, by market, and where each sign-up stands." />
      {state.loading ? (
        <LoadingState />
      ) : state.error === "no_access" ? (
        <EmptyState title="Not on your plan yet">Ask us to add email senders to your account.</EmptyState>
      ) : state.error ? (
        <ErrorState onRetry={load} />
      ) : (
        <>
          {state.canManage && <ManualQueue onChanged={load} />}
          <AddForm markets={state.markets} onAdded={load} />
          {groups.length ? (
            groups.map((g) => (
              <section key={g.market} className="space-y-2">
                <h2 className="text-base font-bold text-slate-900">{g.name}</h2>
                <ul className="nf-panel rounded-2xl divide-y divide-slate-100">
                  {g.rows.map((s) => (
                    <li key={s.sender_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <span>
                        <span className="font-semibold text-slate-900">{s.brand}</span>{" "}
                        <span className="text-sm text-slate-500">{s.domain}</span>
                      </span>
                      <StatusPill status={s.status} />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          ) : (
            <EmptyState title="No brands yet">Add the first brand above.</EmptyState>
          )}
        </>
      )}
    </AppShell>
  );
}
