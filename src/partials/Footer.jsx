// Site footer. MINIMAL.md rule 9: two short rows, no duplicate links.
// Mobile (MINIMAL.md "Mobile"): links in two simple columns with 44px rows, Terms and Privacy together in one row, then
// one short line. Desktop keeps the archive line and the single links row.
import React from "react";
import { ARCHIVE, ARCHIVE_TEXT, BLOG_URL, CONTACT_EMAIL, CONTACT_MAILTO, DOCS_URL, TRACKER_BUY_URL } from "../constants.js";
import { METHODOLOGY } from "../flags.js";

const TERMS_URL = "https://www.empushy.com/terms/tracker";
const PRIVACY_URL = "https://www.empushy.com/privacy-policy";

const NAV = [
  { label: "Market tracker", href: TRACKER_BUY_URL },
  { label: "Pricing", href: "/pricing" },
  { label: "Free tools", href: "/tools" },
  ...(METHODOLOGY ? [{ label: "Methodology", href: "/methodology" }] : []),
  { label: "API docs", href: DOCS_URL },
  { label: "About", href: "/about" },
  { label: "Newsletter", href: "/newsletter" },
  { label: "Blog", href: BLOG_URL },
];

const LINKS = [
  ...NAV,
  { label: "Terms", href: TERMS_URL },
  { label: "Privacy", href: PRIVACY_URL },
  { label: CONTACT_EMAIL, href: CONTACT_MAILTO },
];

const link = "text-slate-600 hover:text-pink-700 hover:underline";

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white/80">
      {/* Mobile */}
      <div className="px-6 py-8 text-[15px] sm:hidden">
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-6">
            {NAV.map((l) => (
              <li key={l.label}>
                <a href={l.href} className={`flex min-h-[44px] items-center ${link}`}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex gap-6 border-t border-slate-200 pt-2">
            <a href={TERMS_URL} className={`flex min-h-[44px] items-center ${link}`}>
              Terms
            </a>
            <a href={PRIVACY_URL} className={`flex min-h-[44px] items-center ${link}`}>
              Privacy
            </a>
          </p>
        </nav>
        <p className="mt-2 text-[13px] text-slate-500">
          © 2026 EmPushy ·{" "}
          <a href={CONTACT_MAILTO} className="hover:text-pink-700 hover:underline">
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>

      {/* Desktop */}
      <div className="mx-auto hidden max-w-7xl space-y-3 px-6 py-8 text-sm sm:block lg:px-8">
        <p className="text-slate-600">
          <span className="font-semibold text-slate-900">NotiFlow</span> by EmPushy, Dublin. Archive: {ARCHIVE_TEXT.pushes} pushes
          from {ARCHIVE_TEXT.brands} brands and apps across {ARCHIVE_TEXT.categories} app categories ({ARCHIVE.period}).
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {LINKS.map((l) => (
              <li key={l.label}>
                <a href={l.href} className={link}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
