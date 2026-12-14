// One push, read like the notification it was (Explore > Search pushes detail; Kieran 2026-12-14: no raw label data
// on screen). Top to bottom: brand + category, the push as a phone shows it (bold title, body), when it was sent in
// the reader's own time, then its labels as plain-English chips grouped by what they say. Tapping a chip marks the
// words behind it. Groups without a label are left out. Helpers: utils/pushDetail.js (node --test).
import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { PushIcon } from "../watch/PushCard";
import { brandSlug } from "../../nav.js";
import { agoText, labelGroups, localWhen, runs, sourceLine, titleLength } from "../../utils/pushDetail";

function Text({ text, spans, color }) {
  const L = titleLength(text);
  const parts = runs(text, spans, L);
  const draw = (r, i) =>
    r.mark ? (
      <mark key={i} className="rounded px-0.5 text-slate-950" style={{ backgroundColor: color }}>
        {r.text}
      </mark>
    ) : (
      <React.Fragment key={i}>{r.text}</React.Fragment>
    );
  const title = parts.filter((r) => r.title);
  // the ". " the title/body join added is not part of the title the phone showed
  const end = title[title.length - 1];
  if (end && !end.mark) title[title.length - 1] = { ...end, text: end.text.replace(/\s+$/, "").replace(/([^.])\.$/, "$1") };
  const body = parts.filter((r) => !r.title);
  return (
    <>
      {title.length > 0 && <p className="text-[15px] font-semibold leading-snug text-slate-950 [overflow-wrap:anywhere]">{title.map(draw)}</p>}
      <p className={`${title.length ? "mt-0.5" : ""} whitespace-pre-wrap text-[15px] leading-snug text-slate-800 [overflow-wrap:anywhere]`}>{body.map(draw)}</p>
    </>
  );
}

export default function PushDetail({ n, onClose, titleId = "push-detail-title" }) {
  const [active, setActive] = useState(null); // {group, label}
  const brand = n.displayAppName || n.appName || "This brand";
  const text = n.text || n.message || "";
  const groups = useMemo(() => labelGroups(n), [n]);
  const on = active && groups.find((g) => g.key === active.group)?.chips.find((c) => c.label === active.label);
  const color = on ? groups.find((g) => g.key === active.group).color : null;
  const when = localWhen(n.posted);
  const ago = agoText(n.posted);
  const source = sourceLine(n);

  return (
    <>
      <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3 sm:px-6 sm:py-4">
        <PushIcon brand={brand} icon={n.icon} size={40} />
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="truncate text-base font-semibold text-slate-900">{brand}</h3>
          {source && <p className="text-sm text-slate-600">{source}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          aria-label="Close"
          className="-mr-2 flex h-11 w-11 flex-none items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-slate-50 px-5 py-5 sm:px-6">
        {/* The push as the phone showed it */}
        <article
          aria-label={`Push from ${brand}`}
          className="rounded-[18px] border border-slate-200/80 bg-white px-4 pb-4 pt-3 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.18)]"
        >
          <header className="flex min-w-0 items-center gap-2 text-xs">
            <PushIcon brand={brand} icon={n.icon} size={18} />
            <span className="truncate font-medium text-slate-700">{brand}</span>
            {ago && <span className="shrink-0 text-slate-600">· {ago}</span>}
          </header>
          <div className="mt-2">
            <Text text={text} spans={on?.spans || []} color={color} />
          </div>
        </article>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {when && (
            <>
              <dt className="text-slate-600">Sent</dt>
              <dd className="text-slate-900">
                {when} <span className="text-slate-600">(your time)</span>
              </dd>
            </>
          )}
          {source && (
            <>
              <dt className="text-slate-600">Category</dt>
              <dd className="text-slate-900">{source}</dd>
            </>
          )}
        </dl>

        {groups.length > 0 && (
          <section aria-labelledby={`${titleId}-labels`} className="space-y-3">
            <div>
              <h4 id={`${titleId}-labels`} className="text-sm font-semibold text-slate-900">What this push does</h4>
              <p className="text-sm text-slate-600">Tap a label to mark its words in the push.</p>
            </div>
            {groups.map((g) => (
              <div key={g.key}>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{g.label}</p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {g.chips.map((c) => {
                    const pressed = active?.group === g.key && active?.label === c.label;
                    return (
                      <li key={c.label}>
                        <button
                          type="button"
                          aria-pressed={pressed}
                          title={c.definition || undefined}
                          onClick={() => setActive(pressed ? null : { group: g.key, label: c.label })}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-sm font-medium text-slate-900 transition ${
                            pressed ? "border-slate-900 shadow-sm" : "border-transparent hover:border-slate-400"
                          }`}
                          style={{ backgroundColor: pressed ? g.color : `${g.color}99` }}
                        >
                          {c.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {on?.definition ? <p className="text-sm text-slate-700">{on.definition}</p> : null}
          </section>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-200 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link to={`/watch/${brandSlug(n.displayAppName || n.appName || "")}`} className="text-sm font-semibold text-pink-700 hover:underline">
          How often {brand} pushes, and when&nbsp;→
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 hover:border-slate-900 sm:hidden"
        >
          Close
        </button>
      </div>
    </>
  );
}
