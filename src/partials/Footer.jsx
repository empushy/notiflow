// Site footer. MINIMAL.md rule 9: two short rows, no duplicate links.
import React from "react";
import { ARCHIVE, ARCHIVE_TEXT, BLOG_URL, CONTACT_EMAIL, CONTACT_MAILTO, DOCS_URL, TRACKER_BUY_URL } from "../constants.js";
import { METHODOLOGY } from "../flags.js";

const LINKS = [
  { label: "Market tracker", href: TRACKER_BUY_URL },
  { label: "Pricing", href: "/pricing" },
  { label: "Free tools", href: "/tools" },
  ...(METHODOLOGY ? [{ label: "Methodology", href: "/methodology" }] : []),
  { label: "API docs", href: DOCS_URL },
  { label: "About", href: "/about" },
  { label: "Newsletter", href: "/newsletter" },
  { label: "Blog", href: BLOG_URL },
  { label: "Terms", href: "https://www.empushy.com/terms/tracker" },
  { label: "Privacy", href: "https://www.empushy.com/privacy-policy" },
  { label: CONTACT_EMAIL, href: CONTACT_MAILTO },
];

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white/80">
      <div className="mx-auto max-w-7xl space-y-3 px-4 py-8 text-sm sm:px-6 lg:px-8">
        <p className="text-slate-600">
          <span className="font-semibold text-slate-900">NotiFlow</span> by EmPushy, Dublin. Archive: {ARCHIVE_TEXT.pushes} pushes
          from {ARCHIVE_TEXT.brands} brands and apps across {ARCHIVE_TEXT.categories} app categories ({ARCHIVE.period}).
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {LINKS.map((l) => (
              <li key={l.label}>
                <a href={l.href} className="text-slate-600 hover:text-pink-700 hover:underline">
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
