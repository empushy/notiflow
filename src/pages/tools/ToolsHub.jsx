// The free tools list. /tools redirects to /check (decision 33), which renders ToolList; ToolsHub is kept unrouted.
import React from "react";
import { Link } from "react-router-dom";
import { AboutData, ToolHero, ToolShell } from "../../components/tools/ToolParts";
import { CONTACT_EMAIL, CONTACT_MAILTO } from "../../constants.js";

const P = { stroke: "#D10B57", strokeWidth: 2, strokeLinecap: "round", fill: "none" };
export const ICONS = {
  decoder: (
    <>
      <path d="M4 7h16M4 12h10M4 17h7" {...P} />
      <circle cx="18" cy="16" r="3" {...P} />
    </>
  ),
  preview: (
    <>
      <rect x="6" y="2" width="12" height="20" rx="3" {...P} />
      <path d="M9 7h6M9 10h4" {...P} />
    </>
  ),
  grade: <path d="M5 19V11M12 19V5M19 19v-6" {...P} />,
  "send-times": (
    <>
      <circle cx="12" cy="12" r="9" {...P} />
      <path d="M12 7v5l3 2" {...P} />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" {...P} />
      <path d="M3 10h18M8 3v4M16 3v4" {...P} />
    </>
  ),
  emoji: (
    <>
      <circle cx="12" cy="12" r="9" {...P} />
      <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" {...P} />
      <circle cx="9" cy="10" r="1.2" fill="#D10B57" />
      <circle cx="15" cy="10" r="1.2" fill="#D10B57" />
    </>
  ),
};

export const HUB = [
  { key: "decoder", href: "/tools/decoder", name: "Push Decoder", blurb: "Paste a push; see its offer type and discount." },
  { key: "preview", href: "/tools/preview", name: "Preview & truncation check", blurb: "See where iPhone and Android cut your push off." },
  { key: "grade", href: "/tools/grade", name: "Grade your push", blurb: "Length, emoji, offer and send time against retail pushes." },
  { key: "send-times", href: "/tools/send-times", name: "When do retail apps push?", blurb: "Hour by weekday heatmap, with the quieter slots marked." },
  { key: "calendar", href: "/tools/calendar", name: "Retail push calendar", blurb: "Key retail moments and how early apps start pushing." },
  { key: "emoji", href: "/tools/emoji", name: "Emoji check", blurb: "Which of your emoji are common or rare in retail." },
];

// The tools as one list of rows (Check renders it; decision 33).
// Audit 2026-12-29: on /check the six tools are a grid of labelled cards (2 columns on phones, 3 on desktop); each
// card's link is named by its visible title, with the one-line blurb as its description.
export function ToolGrid({ labelledBy }) {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3" aria-labelledby={labelledBy}>
      {HUB.map((t) => (
        <li key={t.key} className="min-w-0">
          <Link
            to={t.href}
            aria-labelledby={`tool-${t.key}-name`}
            aria-describedby={`tool-${t.key}-blurb`}
            className="group flex h-full min-h-[44px] flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-pink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-700 sm:p-4"
          >
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-pink-100" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24">
                {ICONS[t.key]}
              </svg>
            </span>
            <span id={`tool-${t.key}-name`} className="block text-base font-bold leading-snug text-slate-950 [overflow-wrap:anywhere] group-hover:text-pink-700">
              {t.name}
            </span>
            <span id={`tool-${t.key}-blurb`} className="block text-sm text-slate-600 max-sm:text-[15px]">
              {t.blurb}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ToolList() {
  return (
    <ul className="divide-y divide-slate-200 border-y border-slate-200">
      {HUB.map((t) => (
        <li key={t.key}>
          <Link to={t.href} className="group flex min-h-[44px] gap-3.5 items-center py-4">
            <span className="flex-none w-10 h-10 rounded-xl bg-pink-100 flex items-center justify-center" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24">
                {ICONS[t.key]}
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-base text-slate-950 group-hover:text-pink-700">{t.name}</span>
              <span className="block text-[15px] text-slate-600">{t.blurb}</span>
            </span>
            <span className="flex-none text-slate-500 group-hover:text-pink-700" aria-hidden="true">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ToolsHub() {
  return (
    <ToolShell
      title="Free push notification tools for retail"
      description="Free tools for retail push notifications: decode a push's offer, preview where iOS and Android cut it off, grade it against retail pushes, see when retail apps push, plan with the retail push calendar and check your emoji."
      path="/tools"
      skipLabel="Skip to the tools"
    >
      <ToolHero hub eyebrow="Free tools" lead="No sign-up. Nothing you paste is stored.">
        Free tools for <span className="nf-grad">retail push</span>
      </ToolHero>

      <ul className="divide-y divide-slate-200 border-y border-slate-200">
        {HUB.map((t) => (
          <li key={t.key}>
            <Link to={t.href} className="group flex min-h-[44px] gap-3.5 items-center py-4">
              <span className="flex-none w-10 h-10 rounded-xl bg-pink-100 flex items-center justify-center" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24">
                  {ICONS[t.key]}
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold text-lg text-slate-950 group-hover:text-pink-700">{t.name}</span>
                <span className="block text-[15px] text-slate-600">{t.blurb}</span>
              </span>
              <span className="flex-none text-slate-400 group-hover:text-pink-700 sm:hidden" aria-hidden="true">
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <AboutData>
        The numbers behind these tools are shares of the retail pushes tracked by NotiFlow, never counts. Brands segment and
        personalise sends, so treat them as directional, not any brand's full schedule.
      </AboutData>

      <p className="text-sm text-slate-600 border-t border-slate-200 pt-5">
        Questions or ideas for another tool?{" "}
        <a href={CONTACT_MAILTO} className="block text-pink-700 underline sm:inline">
          {CONTACT_EMAIL}
        </a>
      </p>
    </ToolShell>
  );
}

export default ToolsHub;
