// Cookie banner (audit R7/R8, 2026-12-29). Rendered only when COOKIE_CONSENT is on (App.jsx).
// Shown until the visitor picks; Accept and Reject carry equal weight. The footer "Cookie settings" link reopens it.
import React, { useEffect, useState } from "react";

import { btn } from "../components/ui/tokens";
import { PRIVACY_PATH } from "../constants.js";
import { OPEN_EVENT, applyConsent, readConsent } from "./consent.js";

const choiceBtn =
  "inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-900 hover:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-700 focus-visible:ring-offset-2 sm:flex-none";

export default function CookieConsent() {
  const [open, setOpen] = useState(() => readConsent(window.localStorage) === null);

  useEffect(() => {
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);

  if (!open) return null;

  const choose = (choice) => {
    applyConsent(choice, window, document);
    setOpen(false);
  };

  return (
    <div
      role="region"
      aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-4 shadow-lg sm:inset-x-6 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <p className="text-[15px] leading-snug text-slate-700 sm:flex-1">
          We use analytics cookies to see which pages help, only if you accept.{" "}
          <a href={PRIVACY_PATH} className={btn.link}>Privacy notice</a>
        </p>
        <div className="flex gap-3">
          <button type="button" className={choiceBtn} onClick={() => choose("denied")}>
            Reject
          </button>
          <button type="button" className={choiceBtn} onClick={() => choose("granted")}>
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
