// "Request a brand" for the paid tracker: brands that don't meet the data rule yet can't be picked, so visitors
// tell us which ones they want. Used on /pricing and in the /tracker brand picker. Behind VITE_FEATURE_TRACKER_BILLING.
// Sends the brand name and optional store URL; the API adds the email only for a signed-in user.
import React, { useRef, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { requestBrand } from "../../utils/billing";
import { DEV_PREVIEW } from "../../utils/tracker";

const input =
  "w-full text-base px-3.5 py-2.5 border border-slate-400 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:ring-0";
const label = "block font-semibold text-sm text-slate-900 mb-1";

export default function BrandRequestForm({ page, compact = false }) {
  const { isAuthenticated, user, getAccessTokenSilently } = useAuth0();
  const [brand, setBrand] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [hp, setHp] = useState("");
  const [state, setState] = useState({ status: "idle", msg: "" }); // idle | sending | done | error
  const brandRef = useRef(null);
  const id = `req-${page}`;
  const signedIn = DEV_PREVIEW || isAuthenticated;

  const submit = async (e) => {
    e.preventDefault();
    const name = brand.trim();
    if (!name) {
      setState({ status: "error", msg: "Please enter a brand name." });
      brandRef.current?.focus();
      return;
    }
    setState({ status: "sending", msg: "" });
    try {
      await requestBrand({
        brand: name,
        storeUrl: storeUrl.trim(),
        page,
        honeypot: hp,
        getToken: isAuthenticated ? getAccessTokenSilently : null,
      });
      setState({ status: "done", msg: `Thanks. We've noted ${name}.` });
      setBrand("");
      setStoreUrl("");
    } catch (err) {
      const msg =
        err.code === "store_url must be a web address"
          ? "That store address doesn't look like a web address."
          : err.status === 429
          ? "Too many requests from here. Please try again later."
          : "Couldn't send your request. Please try again.";
      setState({ status: "error", msg });
    }
  };

  return (
    <form onSubmit={submit} noValidate className={compact ? "" : "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"}>
      <h3 className="text-lg font-semibold text-slate-900">Brand not listed? Request it</h3>
      <p className="text-sm text-slate-600 mt-1">
        We add a brand once we have enough of its pushes to show a real pattern. Requests tell us which to add first.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={`${id}-brand`} className={label}>
            Brand or app name
          </label>
          <input
            id={`${id}-brand`}
            ref={brandRef}
            className={input}
            maxLength={80}
            autoComplete="organization"
            placeholder="e.g. your competitor"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-url`} className={label}>
            Store or website <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id={`${id}-url`}
            className={input}
            maxLength={300}
            inputMode="url"
            placeholder="brand.com or a Play Store link"
            value={storeUrl}
            onChange={(e) => setStoreUrl(e.target.value)}
          />
        </div>
      </div>
      <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
        <label htmlFor={`${id}-company-site`}>Leave this empty</label>
        <input id={`${id}-company-site`} tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>
      <p className="text-xs text-slate-500 mt-3">
        {signedIn
          ? `We'll save the email you're signed in with${user?.email ? ` (${user.email})` : ""} so we can tell you when it's added.`
          : "Sign in first if you'd like us to email you when it's added. Otherwise we only store the brand name."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={state.status === "sending"}
          className="px-5 py-2.5 rounded-xl font-semibold bg-slate-900 text-white hover:bg-slate-700 transition disabled:opacity-60"
        >
          {state.status === "sending" ? "Sending…" : "Request this brand"}
        </button>
        <p role="status" aria-live="polite" className={`text-sm font-medium ${state.status === "error" ? "text-pink-700" : "text-emerald-800"}`}>
          {state.msg}
        </p>
      </div>
    </form>
  );
}
