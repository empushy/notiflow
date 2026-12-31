// Shared pieces for the free tools (/tools): page shell (skip link, site header and footer), hero, cards,
// the privacy note, the directional note and the one-line footer.
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { toolNext } from "../../nav.js";
import PublicShell from "../layout/PublicShell";
import usePageMeta from "../layout/usePageMeta";
import { RUN7_WEB } from "../../flags.js";
import { AppChrome } from "../../redesign/Shell.jsx";
import { CONTACT_EMAIL, CONTACT_MAILTO } from "../../constants.js";
import "./tools.css";

export const btnPrimary =
  "inline-flex justify-center w-full sm:w-auto sm:min-w-[15rem] px-5 py-3.5 rounded-xl text-lg font-bold bg-pink-700 text-white hover:bg-pink-800 disabled:opacity-60 disabled:cursor-default";
export const inputClass =
  "w-full text-base sm:text-[17px] px-3.5 py-3 border border-slate-500 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:ring-0";
export const labelClass = "block font-bold text-[15px] text-slate-900 mb-1.5";

// Tool pages use the shared public layout; `nf-tools` scopes the tool styles (tools.css).
export function ToolShell({ title, description, path, skipLabel = "Skip to the tool", wide = false, children }) {
  // Run 7 (bug 8): Calendars is one of the app's reports, so it opens inside the app chrome.
  if (RUN7_WEB && path === "/tools/calendar") return <ToolInApp title={title} description={description} path={path} wide={wide}>{children}</ToolInApp>;
  return (
    <PublicShell
      title={title}
      description={description}
      path={path}
      skipLabel={skipLabel}
      width={wide ? "max-w-5xl" : "max-w-3xl"}
      className="nf-tools"
    >
      {children}
    </PublicShell>
  );
}

function ToolInApp({ title, description, path, wide, children }) {
  usePageMeta({ title, description, path });
  return (
    <AppChrome>
      <main id="nf-main" tabIndex={-1} className="nf-tools focus:outline-none">
        <div className={`mx-auto w-full ${wide ? "max-w-5xl" : "max-w-3xl"} space-y-6 px-4 pb-16 pt-6 sm:px-6`}>{children}</div>
      </main>
    </AppChrome>
  );
}

export function ToolHero({ eyebrow = "Free tool", hub = false, children, lead }) {
  const pill = "inline-block text-[13px] font-bold uppercase tracking-wider text-pink-800 bg-pink-100 rounded-full px-3 py-1";
  return (
    <header className="pt-2">
      {hub ? (
        <span className={pill}>{eyebrow}</span>
      ) : (
        <Link to="/check" className={`${pill} hover:underline`}>
          {eyebrow}
        </Link>
      )}
      <h1 className="font-extrabold text-[2rem] leading-[1.15] sm:text-5xl sm:leading-tight tracking-tight text-slate-950 mt-3 mb-3">
        {children}
      </h1>
      {lead && <p className="text-[17px] leading-normal text-slate-700 sm:text-lg">{lead}</p>}
    </header>
  );
}

export const Card = React.forwardRef(function Card({ as: Tag = "section", className = "", children, ...rest }, ref) {
  return (
    <Tag
      ref={ref}
      className={`sm:rounded-2xl sm:border sm:border-slate-200 sm:bg-white/95 sm:p-7 sm:shadow-[0_6px_24px_rgba(15,23,42,0.06)] ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
});

// A tool page's main block: no border or shadow (MINIMAL.md rule 6: whitespace over boxes, never card-in-card).
export const Section = React.forwardRef(function Section({ as: Tag = "section", className = "", children, ...rest }, ref) {
  return (
    <Tag ref={ref} className={`pt-2 ${className}`} {...rest}>
      {children}
    </Tag>
  );
});

// The data caveat, once per page, closed by default: the summary is the one-line disclaimer.
export function AboutData({ summary = "Pushes tracked by NotiFlow; treat as directional. About this data", children, extra = null }) {
  if (!children) return null;
  return (
    <details className="mt-4 text-[13px] text-slate-600">
      <summary className="min-h-[44px] cursor-pointer py-3">{summary}</summary>
      <p className="mt-2">{children}</p>
      {extra}
    </details>
  );
}

export function Banner({ text }) {
  if (!text) return null;
  return (
    <p className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-dashed border-amber-600 text-sm font-medium text-slate-900" role="status">
      {text}
    </p>
  );
}

export function Msg({ msg }) {
  // Always rendered so screen readers announce changes.
  return (
    <p role="status" aria-live="polite" className={`mt-3 font-medium ${msg && msg.err ? "text-pink-700" : "text-slate-800"}`}>
      {msg ? msg.text : ""}
    </p>
  );
}

export function PrivateNote({ children }) {
  return (
    <p className="flex gap-2.5 items-start text-sm max-sm:text-base text-slate-600 mt-4">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="flex-none mt-0.5">
        <rect x="4" y="10" width="16" height="11" rx="2" stroke="#475569" strokeWidth="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#475569" strokeWidth="2" />
      </svg>
      <span>{children}</span>
    </p>
  );
}

export function Caveat({ children }) {
  if (!children) return null;
  return <p className="text-[13px] text-slate-600 mt-4">{children}</p>;
}

// Bar with an optional fill (share, 0-100) and mark (position, 0-100) and a two-ended legend.
export function Bar({ fill, mark, legend, label }) {
  return (
    <>
      <div className="nf-bar" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : "true"}>
        {fill != null && <div className="fill" style={{ width: `${Math.max(2, Math.min(100, fill))}%` }} />}
        {mark != null && <div className="mark" style={{ left: `${Math.max(1, Math.min(99, mark))}%` }} />}
      </div>
      {legend && (
        <div className="flex justify-between text-[13px] text-slate-600 sm:text-xs" aria-hidden="true">
          <span>{legend[0]}</span>
          <span>{legend[1]}</span>
        </div>
      )}
    </>
  );
}

export function WhoNote() {
  return (
    <p className="text-sm text-slate-600 border-t border-slate-200 pt-5">
      Questions or ideas for another tool?{" "}
      <a href={CONTACT_MAILTO} className="block text-pink-700 underline sm:inline">
        {CONTACT_EMAIL}
      </a>
    </p>
  );
}

// The bottom of every tool page (decision 33, K4: the tools link to each other and to Watch): the next check, Watch
// and all checks, then the contact line. Rows of 44 px on mobile, one line on desktop.
export function ToolFooter() {
  const { pathname } = useLocation();
  const next = toolNext(pathname);
  const link = "inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline sm:min-h-0";
  return (
    <div className="space-y-2 border-t border-slate-200 pt-5 text-sm text-slate-600">
      <p className="flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-5">
        {next ? (
          <Link to={next.to} className={link}>
            Next: {next.label}&nbsp;→
          </Link>
        ) : null}
        <Link to="/watch" className={link}>
          Watch your rivals this week&nbsp;→
        </Link>
        <Link to="/check" className={link}>
          All checks&nbsp;→
        </Link>
      </p>
      <p>
        Questions?{" "}
        <a href={CONTACT_MAILTO} className="text-pink-700 underline">
          {CONTACT_EMAIL}
        </a>
      </p>
    </div>
  );
}
