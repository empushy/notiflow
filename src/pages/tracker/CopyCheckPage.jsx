import React from "react";
import AppShell from "../../components/layout/AppShell";
import { btn, small } from "../../components/ui/tokens";
import CopyCheck from "../../components/tracker/CopyCheck";
import { TOOLS_PREVIEW } from "../../utils/trackerTools";
import { Link } from "react-router-dom";
import { TrackerGate, useTrackerAccess } from "../push/Tracker";

// /tracker/copy-check (on with the tracker since 2026-12-19; VITE_FEATURE_COPY_CHECK=0 turns it off): a tracker tool
// for paying users. Sign-in and access use the tracker's own gate, so a free account sees the same next step as on
// /tracker instead of an error.
export default function CopyCheckPage() {
  const access = useTrackerAccess();
  const allowed = TOOLS_PREVIEW || access.me?.access;

  return (
    <AppShell title="Copy check" path="/tracker/copy-check" width="max-w-4xl" className="space-y-6">
      <header className="space-y-2">
        {allowed && (
          <Link to="/tracker" className={btn.cta}>
            ← Back to your tracker
          </Link>
        )}
        <p className="text-sm font-semibold text-pink-700">Tracker</p>
        <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">Copy check</h1>
        <p className={`${small} text-slate-700`}>
          Paste a draft push and pick a market. See how its length, offer, emoji and timing compare with what that
          market sends.
          {TOOLS_PREVIEW && <span className="ml-2 font-semibold text-amber-700">Local preview: sample numbers, no sign-in.</span>}
        </p>
      </header>
      {allowed ? <CopyCheck getToken={access.getToken} /> : <TrackerGate access={access} returnTo="/tracker/copy-check" />}
    </AppShell>
  );
}
