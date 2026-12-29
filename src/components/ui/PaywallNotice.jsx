// Upgrade prompt for a 402 paid-plan response (utils/paywall.js). One pink button to the upgrade link.
import React from "react";
import { btn } from "./tokens";
import SampleLink from "./SampleLink";
import { CONTACT_EMAIL, CONTACT_MAILTO } from "../../constants.js";

export default function PaywallNotice({ paywall, className = "" }) {
  if (!paywall) return null;
  return (
    <div role="alert" className={`rounded-2xl border border-pink-200 bg-pink-50 px-5 py-6 ${className}`}>
      <p className="text-base font-semibold text-slate-900">This needs a paid plan</p>
      <p className="mt-1 text-sm text-slate-700">
        {paywall.message}
        {paywall.availableFrom ? ` Available from ${paywall.availableFrom}.` : ""}
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <a href={paywall.upgradeUrl} className={btn.primary}>
          See paid plans
        </a>
        <a href={CONTACT_MAILTO} className={btn.link}>
          Email {CONTACT_EMAIL}
        </a>
        <SampleLink className={btn.link} />
      </div>
    </div>
  );
}
