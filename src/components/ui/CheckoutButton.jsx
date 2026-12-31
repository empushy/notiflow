// One plan's buy button (flag CHECKOUT, utils/checkout.js). "Buy ..." opens the plan's Stripe Payment Link when its
// VITE_CHECKOUT_URL_<PLAN> is set; otherwise "Request an invoice" opens a pre-filled email the buyer sends.
// `fallback` renders when there is no action (flag off, or a quote-only plan with no link).
import React from "react";
import { btn } from "./tokens";
import { checkoutAction } from "../../utils/checkout.js";

// `suffix` tells two buttons for one line apart (e.g. Teaching ": €390 per module-year").
export default function CheckoutButton({ planKey, className = btn.secondary, label, suffix = "", invoiceLink = false, fallback = null }) {
  const a = checkoutAction(planKey);
  if (!a) return fallback;
  const main = (
    <a href={a.href} className={className} data-checkout={a.kind} data-plan={planKey}>
      {a.kind === "buy" && label ? label : a.label}
      {suffix}
    </a>
  );
  if (!(invoiceLink && a.kind === "buy")) return main;
  return (
    <span className="inline-flex flex-col items-stretch gap-1">
      {main}
      <a href={a.invoiceHref} className={`${btn.link} text-sm`} data-checkout="invoice-alt" data-plan={planKey}>
        Or request an invoice
      </a>
    </span>
  );
}
