// /tools: the free tools hub.
import React from "react";
import { Link } from "react-router-dom";
import { Caveat, RecapSignup, ToolHero, ToolShell, WhoNote } from "../../components/tools/ToolParts";

const P = { stroke: "#D10B57", strokeWidth: 2, strokeLinecap: "round", fill: "none" };
const ICONS = {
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

const HUB = [
  { key: "decoder", href: "/tools/decoder", name: "Push Decoder", blurb: "Paste a push. Our model reads the offer type, the discount and any seasonal event.", go: "Decode a push" },
  { key: "preview", href: "/tools/preview", name: "Preview & truncation check", blurb: "See roughly how your push looks on iPhone and Android, and where each cuts it off.", go: "Preview a push" },
  { key: "grade", href: "/tools/grade", name: "Grade your push", blurb: "Compare length, emoji, offer wording and send time with retail pushes.", go: "Grade a push" },
  { key: "send-times", href: "/tools/send-times", name: "When do retail apps push?", blurb: "An hour by weekday heatmap, with the quieter slots marked.", go: "See the heatmap" },
  { key: "calendar", href: "/tools/calendar", name: "Retail push calendar", blurb: "Key retail moments and how early apps start pushing each one. Download it to your calendar.", go: "Open the calendar" },
  { key: "emoji", href: "/tools/emoji", name: "Emoji check", blurb: "Which of your emoji are common or rare in retail pushes, and how they render.", go: "Check your emoji" },
];

function ToolsHub() {
  return (
    <ToolShell
      title="Free push notification tools for retail"
      description="Free tools for retail push notifications: decode a push's offer, preview where iOS and Android cut it off, grade it against retail pushes, see when retail apps push, plan with the retail push calendar and check your emoji."
      path="/tools"
      skipLabel="Skip to the tools"
    >
      <ToolHero hub eyebrow="Free tools" lead="Small, free tools built on what NotiFlow has learned from tracking retail app push notifications. No sign-up, and what you paste stays in your browser.">
        Free tools for <span className="nf-grad">retail push</span>
      </ToolHero>

      <ul className="grid gap-3.5 sm:grid-cols-2">
        {HUB.map((t) => (
          <li key={t.key}>
            <Link
              to={t.href}
              className="flex gap-3.5 items-start h-full p-4 sm:p-5 border border-slate-200 rounded-2xl bg-white shadow-[0_6px_24px_rgba(15,23,42,0.05)] hover:border-pink-500"
            >
              <span className="flex-none w-11 h-11 rounded-xl bg-pink-100 flex items-center justify-center" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24">
                  {ICONS[t.key]}
                </svg>
              </span>
              <span>
                <span className="block font-extrabold text-lg text-slate-950">{t.name}</span>
                <span className="block text-[15px] text-slate-600 mt-0.5">{t.blurb}</span>
                <span className="block text-sm font-bold text-pink-700 mt-2">{t.go}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Caveat>
        Directional only: the numbers behind these tools are shares of the retail pushes tracked by NotiFlow, never counts.
        Brands segment and personalise sends, so treat them as directional, not any brand's full schedule.
      </Caveat>

      <RecapSignup page="/tools" />
      <WhoNote />
    </ToolShell>
  );
}

export default ToolsHub;
