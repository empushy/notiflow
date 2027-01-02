// /tracker/digest: preview of the weekly tracker email for the signed-in user's brands. Nothing is sent.
// Same generator as scripts/tracker_digest/preview.mjs (src/utils/trackerDigest.js). Behind VITE_FEATURE_TRACKER.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DataNote, Loading, Panel, PushPageShell } from "../../components/push/PushParts";
import { DEV_PREVIEW, useTrackerData } from "../../utils/tracker";
import { buildDigest } from "../../utils/trackerDigest";
import { RUN9_BRIEF } from "../../flags.js";
import { TrackerGate, useTrackerAccess } from "./Tracker";

function TrackerDigest() {
  const access = useTrackerAccess();
  const { data: snap, error } = useTrackerData(access.getToken, access.me);
  const [showText, setShowText] = useState(false);
  const back = `/tracker${DEV_PREVIEW ? "?preview=1" : ""}`;

  useEffect(() => {
    document.title = "Weekly email preview | NotiFlow tracker";
  }, []);

  if (!access.me?.access) return <PushPageShell app title="Monday digest preview" path="/tracker/digest">{<TrackerGate access={access} returnTo="/tracker/digest" />}</PushPageShell>;
  if (!snap) {
    return (
      <PushPageShell app title="Monday digest preview" path="/tracker/digest">
        <Loading error={error} />
      </PushPageShell>
    );
  }
  const digest = buildDigest(snap, access.me.brands || [], { appUrl: `${window.location.origin}/tracker` });

  return (
    <PushPageShell app title="Monday digest preview" path="/tracker/digest">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-pink-700">
          <Link to={back} className="hover:underline">
            Competitor tracker
          </Link>{" "}
          / Weekly email
        </p>
        <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">Weekly email preview</h1>
        {RUN9_BRIEF ? (
          <p className="text-slate-700">
            This is the email your brands would produce for the latest week. Preview only: this email is not sent. Your
            weekly brief is on Watch every Monday.{" "}
            <Link to="/watch/brief" className="font-semibold text-pink-700 hover:underline">Read your brief&nbsp;→</Link>
          </p>
        ) : (
          <p className="text-slate-700">
            This is the email your brands would produce for the latest week. Preview only: the weekly email isn't being sent
            yet.
          </p>
        )}
      </header>
      {!digest ? (
        <Panel title="Nothing to preview yet">
          <p className="text-slate-700">
            <Link to={back} className="text-pink-700 font-semibold hover:underline">
              Pick some brands
            </Link>{" "}
            first.
          </p>
        </Panel>
      ) : (
        <Panel kicker="Subject" title={digest.subject}>
          <div className="flex gap-4 text-sm mb-3">
            <button type="button" onClick={() => setShowText(false)} aria-pressed={!showText} className={`font-semibold ${showText ? "text-slate-500" : "text-pink-700"}`}>
              HTML
            </button>
            <button type="button" onClick={() => setShowText(true)} aria-pressed={showText} className={`font-semibold ${showText ? "text-pink-700" : "text-slate-500"}`}>
              Plain text
            </button>
          </div>
          {showText ? (
            <pre className="whitespace-pre-wrap text-sm text-slate-800 bg-slate-50 rounded-xl p-4 border border-slate-200">{digest.text}</pre>
          ) : (
            <iframe title="Weekly email preview" srcDoc={digest.html} sandbox="" className="w-full h-[70vh] rounded-xl border border-slate-200 bg-white" />
          )}
        </Panel>
      )}
      <DataNote snap={snap} />
    </PushPageShell>
  );
}

export default TrackerDigest;
