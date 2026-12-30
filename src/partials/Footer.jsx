// Site footer. Kieran, 8 Dec 2026: centred, clean and minimal, no "archive" line and no absolute counts.
// Three centred rows at every width: the pages, then legal links and the contact address, then the trading name.
// Under 640 px the pages sit in two centred columns with 44 px rows. No dot-separated strings.
// Decision 33 (structure B): Watch, Explore and Check lead the footer, then pricing and the detail pages.
import React from "react";
import { CONTACT_EMAIL, CONTACT_MAILTO, DOCS_URL, PRIVACY_PATH, TERMS_PATH } from "../constants.js";
import { COOKIE_CONSENT, DATA_LICENCE, GUIDE, METHODOLOGY } from "../flags.js";
import { openCookieSettings } from "../analytics/consent.js";


const NAV = [
  { label: "Watch", href: "/watch" },
  { label: "Explore", href: "/explore" },
  { label: "Check", href: "/check" },
  { label: "Pricing", href: "/pricing" },
  ...(METHODOLOGY ? [{ label: "Methodology", href: "/methodology" }] : []),
  ...(GUIDE ? [{ label: "Guide", href: "/guide" }] : []),
  { label: "API docs", href: DOCS_URL },
  { label: "About", href: "/about" },
  { label: "Newsletter", href: "/newsletter" },
];

const META = [
  // /terms lists the Watchlist terms of sale and the privacy and cookie policies; /privacy opens the policy.
  { label: "Terms", href: TERMS_PATH },
  // 2026-12-29: the data licence is published (Kieran); the terms of use sit first on /terms.
  ...(DATA_LICENCE ? [{ label: "Data licence", href: "/terms/data" }] : []),
  { label: "Privacy", href: PRIVACY_PATH },
  { label: CONTACT_EMAIL, href: CONTACT_MAILTO },
];

const link =
  "flex min-h-[44px] min-w-[44px] items-center justify-center whitespace-nowrap hover:text-pink-700 hover:underline sm:inline sm:min-h-0";

function Footer() {
  return (
    <footer className="pb-16 lg:pb-0 border-t border-slate-200 bg-white/80 text-center">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-6 pt-4 pb-8 sm:gap-3.5 sm:pt-9 sm:pb-10 lg:px-8">
        <nav aria-label="Footer" className="w-full">
          <ul className="mx-auto grid w-full max-w-[340px] grid-cols-2 gap-x-3 text-[15px] font-medium text-slate-700 sm:flex sm:max-w-none sm:flex-wrap sm:justify-center sm:gap-x-7 sm:gap-y-1.5 sm:text-sm">
            {NAV.map((l) => (
              <li key={l.label}>
                <a href={l.href} className={link}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <ul className="mx-auto flex w-full max-w-[340px] flex-wrap justify-center gap-x-[22px] border-t border-slate-200 pt-1.5 text-sm text-slate-500 sm:max-w-none sm:gap-x-7 sm:border-0 sm:pt-0 sm:text-[13px]">
          {META.map((l) => (
            <li key={l.label}>
              <a href={l.href} className={link}>
                {l.label}
              </a>
            </li>
          ))}
          {COOKIE_CONSENT ? (
            <li>
              <button type="button" className={link} onClick={() => openCookieSettings(window)}>
                Cookie settings
              </button>
            </li>
          ) : null}
        </ul>
        <p className="text-[12.5px] text-slate-500">&copy; 2026 NotiFlow by EmPushy, Ireland.</p>
      </div>
    </footer>
  );
}

export default Footer;
