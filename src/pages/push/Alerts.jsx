// /alerts: "Email me when <brand> sends a push" (daily digest). Prototype behind VITE_FEATURE_PUSH_ALERTS.
// Sign-ups go to /api/alert-signup, which stores them in the same Google Sheet as the /recap sign-ups.
// No digest is sent automatically yet: this tests demand before anything else is built, so the flag stays OFF
// (2026-12-28: switching it on would promise a daily email nobody sends). Brands are typed, never picked from a list
// of the brands we track (panel size).
import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { DataNote, Loading, Panel, PushPageShell } from "../../components/push/PushParts";
import { useWeek } from "../../utils/pushSnapshot";
import { CONTACT_EMAIL } from "../../constants.js";

const CONSENT =
  "We'll email you a daily digest of pushes from the brands you pick, and the occasional NotiFlow update. Unsubscribe any time.";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Alerts() {
  const { data: snap, error } = useWeek();
  const [params] = useSearchParams();
  const [brandText, setBrandText] = useState(() => params.get("brand") || "");
  const picked = new Set(brandText.split(",").map((b) => b.trim()).filter(Boolean).slice(0, 10));
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const [status, setStatus] = useState({ state: "idle", msg: "" });

  if (!snap) {
    return (
      <PushPageShell title="Push alerts" path="/alerts">
        <Loading error={error} />
      </PushPageShell>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    if (!picked.size) return setStatus({ state: "error", msg: "Pick at least one brand." });
    if (!EMAIL_RE.test(email.trim())) return setStatus({ state: "error", msg: "Please enter a valid email address." });
    setStatus({ state: "sending", msg: "" });
    try {
      const r = await fetch("/api/alert-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), brands: [...picked], company_site: hp }),
      });
      if (r.status === 400) return setStatus({ state: "error", msg: "Please check your email and brands." });
      if (!r.ok) throw new Error(String(r.status));
      setStatus({ state: "done", msg: "" });
    } catch {
      setStatus({ state: "error", msg: `That didn't go through. Please try again, or email ${CONTACT_EMAIL}.` });
    }
  };

  return (
    <PushPageShell title="Push alerts" path="/alerts">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-pink-700">Competitor push alerts</p>
        <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">Get an email when a brand sends a push</h1>
        <p className="text-slate-700">
          One email a day with the pushes the brands you pick sent the day before, word for word. Free while we test it.
        </p>
      </header>

      <Panel>
        {status.state === "done" ? (
          <div role="status">
            <p className="font-semibold text-slate-900">Thanks, you're on the list.</p>
            <p className="text-slate-700">
              We'll start your daily digest for {[...picked].join(", ")} soon. Watch for an email from {CONTACT_EMAIL}.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div>
              <label htmlFor="alert-brands" className="block text-sm font-semibold text-slate-800 mb-1">
                Brands (separate with commas)
              </label>
              <input
                id="alert-brands"
                className="form-input w-full rounded-lg"
                placeholder="ASOS, Boots"
                value={brandText}
                onChange={(e) => setBrandText(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="alert-email" className="block text-sm font-semibold text-slate-800 mb-1">
                Your work email
              </label>
              <input
                id="alert-email"
                type="email"
                autoComplete="email"
                className="form-input w-full rounded-lg"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
              <label htmlFor="company_site">Leave this empty</label>
              <input id="company_site" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
            </div>
            <p className="text-xs text-slate-600">{CONSENT}</p>
            <button
              type="submit"
              disabled={status.state === "sending"}
              className="px-5 py-3 rounded-xl font-semibold bg-pink-700 text-white hover:bg-pink-800 transition disabled:opacity-60"
            >
              {status.state === "sending" ? "Sending…" : "Start my daily digest"}
            </button>
            {status.state === "error" && (
              <p role="status" className="text-sm font-medium text-pink-700">
                {status.msg}
              </p>
            )}
          </form>
        )}
      </Panel>
      <DataNote snap={snap} />
    </PushPageShell>
  );
}

export default Alerts;
