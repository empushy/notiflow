// "How to use this page" (REQUEST-2026-12-30-docs-new-features): one line under a feature page's intro that opens its
// /guide entry (what it is, how to use it, why it matters, an example and its limits). Hidden when GUIDE is off.
import React from "react";
import { Link } from "react-router-dom";
import { GUIDE } from "../../flags.js";

export default function GuideLink({ id, className = "" }) {
  if (!GUIDE || !id) return null;
  return (
    <p className={`text-base sm:text-sm ${className}`}>
      <Link to={`/guide#${id}`} data-guide-link={id} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline sm:min-h-0">
        How to use this page, with an example&nbsp;&rarr;
      </Link>
    </p>
  );
}
