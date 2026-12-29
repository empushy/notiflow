// /terms and /privacy (UX round 2, 2026-12-19: both were 404s). No new legal text here: each links to a page that is
// already published. Checked read-only on 2026-12-19:
//   - Watchlist terms of sale: this site, /terms/watchlist (src/content/watchlist-terms.html).
//   - Privacy policy and cookie policy: www.empushy.com/privacy-policy and /cookie-policy (EmPushy, February 2022).
// www has no general terms page (/terms is its 404), so /terms lists what exists and adds nothing.
import React, { useEffect } from "react";
import { Link } from "react-router-dom";

import PublicShell from "../components/layout/PublicShell";
import { btn, ruleList, type } from "../components/ui/tokens";
import { COOKIE_POLICY_URL, PRIVACY_POLICY_URL } from "../constants.js";
import { DATA_LICENCE } from "../flags.js";

export const LEGAL_PAGES = [
  // Kieran approved the final terms of use and data licence on 2026-12-29 (DATA_LICENCE default on).
  ...(DATA_LICENCE
    ? [
        { title: "Terms of use", to: "/terms/use", line: "The terms for using NotiFlow, with or without an account." },
        { title: "Data licence", to: "/terms/data", line: "How you may use NotiFlow exports, Custom data, API responses and research data cuts." },
      ]
    : []),
  { title: "Watchlist terms of sale", to: "/terms/watchlist", line: "The terms for buying NotiFlow Watchlist." },
  { title: "Privacy notice", href: PRIVACY_POLICY_URL, line: "How EmPushy handles your personal data, on empushy.com." },
  { title: "Cookie policy", href: COOKIE_POLICY_URL, line: "EmPushy's cookie policy, on empushy.com." },
];

export function Terms() {
  return (
    <PublicShell title="Terms and policies" description="NotiFlow's terms of sale, privacy policy and cookie policy." path="/terms"
      width="max-w-3xl" innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-6">
      <h1 className={type.pageH1}>Terms and policies</h1>
      <ul className={`space-y-6 ${ruleList.wrap}`}>
        {LEGAL_PAGES.map((p) => (
          <li key={p.title} className={ruleList.item}>
            {p.to ? (
              <Link to={p.to} className={`${btn.cta} text-lg`}>{p.title}&nbsp;→</Link>
            ) : (
              <a href={p.href} className={`${btn.cta} text-lg`}>{p.title}&nbsp;→</a>
            )}
            <p className="text-base text-slate-700">{p.line}</p>
          </li>
        ))}
      </ul>
    </PublicShell>
  );
}

// /privacy: the published policy lives on empushy.com; go there, with a plain link while the browser moves.
export function Privacy() {
  useEffect(() => {
    window.location.replace(PRIVACY_POLICY_URL);
  }, []);
  return (
    <PublicShell title="Privacy policy" description="EmPushy's privacy policy." path="/privacy" noindex
      width="max-w-3xl" innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-4">
      <h1 className={type.pageH1}>Privacy policy</h1>
      <p className="text-base text-slate-700">
        Opening EmPushy&apos;s privacy policy on empushy.com.{" "}
        <a href={PRIVACY_POLICY_URL} className={btn.link}>Open it now</a>
      </p>
    </PublicShell>
  );
}
