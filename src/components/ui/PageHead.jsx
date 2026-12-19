// Page head for the Watch · Explore · Check pages (decision 33, K4 "how to use it"): the section kicker, the H1 and
// exactly one purpose line. NextStep is the one quiet "where next" link at the end of a page.
import React from "react";
import { Link } from "react-router-dom";

// `crumbs` ([{to, label}], the page itself last and unlinked) replaces the kicker with a breadcrumb trail, so a deep
// page (a brand, an Explore view) always says where it sits and links one level up (feat/dashboard-wow).
export function PageHead({ kicker, title, purpose, back = null, crumbs = null, children }) {
  return (
    <header className="space-y-1">
      {crumbs && crumbs.length ? (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-x-1.5 text-base font-semibold sm:text-sm">
            {crumbs.map((c, i) => (
              <li key={c.label} className="inline-flex items-center gap-1.5">
                {i > 0 && <span className="text-slate-400" aria-hidden="true">/</span>}
                {c.to && i < crumbs.length - 1 ? (
                  <Link to={c.to} className="inline-flex min-h-[44px] items-center text-pink-700 hover:underline">{c.label}</Link>
                ) : (
                  <span className="text-slate-600" aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      ) : back ? (
        <Link to={back.to} className="inline-flex min-h-[44px] items-center text-base font-semibold text-pink-700 hover:underline sm:text-sm">
          ← {back.label}
        </Link>
      ) : kicker ? (
        <p className="text-sm font-semibold text-pink-700">{kicker}</p>
      ) : null}
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">{title}</h1>
      {purpose ? <p className="text-base text-slate-700">{purpose}</p> : null}
      {children}
    </header>
  );
}

export function NextStep({ to, children, href }) {
  // 44 px tall, 16 px on phones (UX round 2, 2026-12-19)
  const cls = "inline-flex min-h-[44px] items-center font-semibold text-pink-700 underline-offset-4 hover:underline";
  return (
    <p className="border-t border-slate-200 pt-2 text-base text-slate-700 sm:text-sm">
      {href ? (
        <a href={href} className={cls}>
          {children}&nbsp;→
        </a>
      ) : (
        <Link to={to} className={cls}>
          {children}&nbsp;→
        </Link>
      )}
    </p>
  );
}
