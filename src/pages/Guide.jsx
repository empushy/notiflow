// /guide: how to use NotiFlow, one short entry per feature (growth docs audit 2026-12-29, flag GUIDE). The copy lives
// in src/content/guide.js (tested by guide.test.mjs). Each entry has an anchor (/guide#<id>) so pages, Pricing and
// Methodology can link straight to it. Minimal: one message (what each feature does for you), detail stays on the
// feature's own page.
import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Caveat, ToolShell } from "../components/tools/ToolParts";
import { GUIDE_NOTE, GUIDE_SECTIONS, liveGuideItems } from "../content/guide.js";
import useTrendLive from "../components/explore/useTrendLive";

const h2 = "font-extrabold text-2xl text-slate-950 mb-1";
const label = "font-semibold text-slate-900";

function Entry({ it }) {
  return (
    <article id={it.id} className="scroll-mt-24 border-t border-slate-200 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-lg font-bold text-slate-950">{it.title}</h3>
        <span className="text-sm text-slate-600">{it.plan}</span>
      </div>
      <dl className="mt-2 space-y-1 text-base text-slate-700 sm:text-[15px]">
        <div><dt className={`${label} inline`}>What it is: </dt><dd className="inline">{it.what}</dd></div>
        <div><dt className={`${label} inline`}>How to use it: </dt><dd className="inline">{it.how}</dd></div>
        <div><dt className={`${label} inline`}>Why it matters: </dt><dd className="inline">{it.value}</dd></div>
        <div><dt className={`${label} inline`}>Example: </dt><dd className="inline">{it.example}</dd></div>
        {it.limits ? <div><dt className={`${label} inline`}>Limits: </dt><dd className="inline">{it.limits}</dd></div> : null}
      </dl>
      {it.more ? (
        <p className="mt-2 text-base sm:text-sm">
          <Link to={it.more.to} className="inline-flex min-h-[44px] items-center font-semibold text-slate-700 underline hover:text-slate-950 sm:min-h-0">
            {it.more.label}&nbsp;&rarr;
          </Link>
        </p>
      ) : null}
      {it.href ? (
        <p className="mt-2 text-base sm:text-sm">
          <a href={it.href} download className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline sm:min-h-0">
            Download the CSV&nbsp;&rarr;
          </a>
        </p>
      ) : null}
      {it.to ? (
        <p className="mt-2 text-base sm:text-sm">
          <Link to={it.to} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline sm:min-h-0">
            Open {it.toLabel || it.title}&nbsp;&rarr;
          </Link>
        </p>
      ) : null}
    </article>
  );
}

export default function Guide() {
  const { hash } = useLocation();
  const live = useTrendLive();
  // The router does not scroll to a #anchor on its own.
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) el.scrollIntoView();
  }, [hash]);

  return (
    <ToolShell
      title="Guide: how to use NotiFlow"
      description="What each NotiFlow feature does, how to use it, the decision it helps with, and an example."
      path="/guide"
      skipLabel="Skip to the guide"
      wide
    >
      <header className="pt-2">
        <span className="inline-block text-[13px] font-bold uppercase tracking-wider text-pink-800 bg-pink-100 rounded-full px-3 py-1">
          Guide
        </span>
        <h1 className="font-extrabold text-[2rem] leading-[1.15] sm:text-5xl sm:leading-tight tracking-tight text-slate-950 mt-3 mb-3">
          How to use NotiFlow
        </h1>
        <p className="text-[17px] leading-normal text-slate-700 sm:text-lg">
          Every feature in a few lines: what it is, how to use it, why it matters and an example.
        </p>
        <nav aria-label="Guide sections" className="mt-4">
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-base sm:text-sm">
            {GUIDE_SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline sm:min-h-0">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {GUIDE_SECTIONS.map((s) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24 pt-6">
          <h2 id={`${s.id}-h`} className={h2}>{s.title}</h2>
          <p className="mb-2 text-slate-700">{s.intro}</p>
          {liveGuideItems(s.items, live).map((it) => (
            <Entry key={it.id} it={it} />
          ))}
        </section>
      ))}

      <Caveat>{GUIDE_NOTE}</Caveat>
    </ToolShell>
  );
}
