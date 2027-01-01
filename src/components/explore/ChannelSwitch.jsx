// The channel switch above Explore's filters (2026-12-20: web push and email are channels in their own right):
// All push · Mobile push · Web push · Email. A segmented control, so it reads as the level above the filter chips
// (utils/channels.js). Push channels stay on the push tab you are on; Email opens Explore > Email and back.
// Signed out, Web push shows a lock and opens the sign-up sheet (web push was an account-only market before, and
// still is); All push, Mobile push and Email open as before.
import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { LockIcon, SignUpSheet } from "./SignUpGate";
import { CHANNELS, channelHref } from "../../utils/channels.js";
import { WEBPUSH_CHANNEL } from "../../flags.js";

// Web push as a channel (WEBPUSH_CHANNEL, 2026-12-31): open signed out like All push, and the app channel is "App push".
const shown = (c) => (WEBPUSH_CHANNEL && c.key === "mobile" ? "App push" : c.label);

const seg = (on) =>
  `inline-flex min-h-[44px] sm:min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-base sm:text-sm font-semibold transition ${
    on ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200" : "text-slate-700 hover:text-slate-950"
  }`;

export default function ChannelSwitch({ current = "all", signedOut = false, channels = CHANNELS }) {
  const { pathname, search } = useLocation();
  const [sheet, setSheet] = useState(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="hidden text-sm text-slate-600 sm:inline" id="channel-label">Channel</span>
      <nav aria-labelledby="channel-label" aria-label="Channel" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <ul className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
          {channels.map((c) => {
            const on = c.key === current;
            const to = channelHref(c.key, search, pathname);
            if (signedOut && c.key === "web" && !WEBPUSH_CHANNEL)
              return (
                <li key={c.key}>
                  <button type="button" className={seg(on)} onClick={() => setSheet(to)} aria-label={`${shown(c)} (free account)`}>
                    <LockIcon className="h-3.5 w-3.5" />
                    {shown(c)}
                  </button>
                </li>
              );
            return (
              <li key={c.key}>
                <Link to={to} className={seg(on)} aria-current={on ? "page" : undefined} data-channel={c.key}>
                  {shown(c)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {sheet && <SignUpSheet section="filters" returnTo={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
