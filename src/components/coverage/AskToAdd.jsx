// "Ask us to add it" / "Request this brand": brand, market and an optional email with a consent tick, sent to
// POST /web/coverage/request (stored as a brand request; nothing e-mails anyone). Used on /coverage after a "no" and
// on Search after a miss (audit 2026-12-29, C2; `page` says where it was asked).
// Run 7 bug 48 (`multi`, `initialEmail`): the signed-in email is filled in (the consent tick is still the buyer's),
// several countries can be picked (one stored request per country), and the reply says what happens next.
import React, { useEffect, useState } from "react";

import { btn } from "../ui/tokens";
import { API_URL, GAPS_WEB } from "../../flags.js";
import { CONSENT_TEXT, MARKETS, askToAdd, requestErrorText } from "../../utils/coverage.js";

const input =
  "w-full text-base px-3.5 py-2.5 border border-slate-400 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:ring-0";
const label = "block font-semibold text-sm text-slate-900 mb-1";

const MAIN = ["GB", "IE", "FR", "ES", "IT", "BE"];

export default function AskToAdd({ initial, page = "coverage", title = "Ask us to add it", button = "Ask us to add it", idPrefix = "cov", initialEmail = "", multi = false }) {
  const [brand, setBrand] = useState(initial || "");
  const [market, setMarket] = useState("");
  const [picked, setPicked] = useState([]);
  const [email, setEmail] = useState(initialEmail || "");
  useEffect(() => setEmail((e) => e || initialEmail || ""), [initialEmail]);
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState("");
  const [state, setState] = useState({ status: "idle", msg: "" });
  useEffect(() => setBrand(initial || ""), [initial]);
  const id = (k) => `${idPrefix}-${k}`;
  const submit = async (e) => {
    e.preventDefault();
    if (!brand.trim()) return setState({ status: "error", msg: "Please enter a brand name." });
    const markets = multi ? [...picked, ...(market && !picked.includes(market) ? [market] : [])] : [market].filter(Boolean);
    if (!markets.length) return setState({ status: "error", msg: multi ? "Please pick at least one country." : "Please pick a market." });
    if (email.trim() && !consent) return setState({ status: "error", msg: "Tick the box to leave your email, or clear the email field." });
    setState({ status: "sending", msg: "" });
    try {
      for (const m of markets) await askToAdd(API_URL, { brand: brand.trim(), market: m, email: email.trim(), consent, query: initial, honeypot: hp, page });
      setState({ status: "done", msg: `Thanks. We've noted ${brand.trim()}${multi ? ` for ${markets.map((m) => (MARKETS.find(([k]) => k === m) || [m, m])[1]).join(", ")}` : ""}.` });
    } catch (err) {
      setState({ status: "error", msg: requestErrorText(err) });
    }
  };
  if (state.status === "done") {
    return (
      <p role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-base text-slate-900">
        {state.msg} Requests decide which brands we add next.{multi ? (GAPS_WEB ? " We read every request" : " We review requests every week") + "; once collection starts, the brand\u2019s page fills in here" + (email.trim() && consent ? " and we email you." : ".") : ""}
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 text-left">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <p className="text-sm max-sm:text-base text-slate-600 mt-1">Requests decide which brands we add next.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("brand")} className={label}>Brand</label>
          <input id={id("brand")} className={input} maxLength={80} value={brand} onChange={(e) => setBrand(e.target.value)} />
        </div>
        {multi ? (
          <fieldset className="sm:col-span-2">
            <legend className={label}>Countries <span className="font-normal text-slate-600">(pick one or more)</span></legend>
            <div className="flex flex-wrap gap-2">
              {MAIN.map((k) => {
                const on = picked.includes(k);
                return (
                  <label key={k} className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-semibold ${on ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-300 bg-white text-slate-800"}`}>
                    <input type="checkbox" className="h-5 w-5 rounded border-slate-400" checked={on} onChange={() => setPicked((p) => (on ? p.filter((x) => x !== k) : [...p, k]))} />
                    {(MARKETS.find(([c]) => c === k) || [k, k])[1]}
                  </label>
                );
              })}
            </div>
            <label htmlFor={id("market")} className="mt-2 block text-sm text-slate-700">Another country</label>
            <select id={id("market")} className={input} value={market} onChange={(e) => setMarket(e.target.value)}>
              <option value="">None</option>
              {MARKETS.filter(([k]) => !MAIN.includes(k)).map(([k, name]) => (
                <option key={k} value={k}>{name}</option>
              ))}
            </select>
          </fieldset>
        ) : (
        <div>
          <label htmlFor={id("market")} className={label}>Market</label>
          <select id={id("market")} className={input} value={market} onChange={(e) => setMarket(e.target.value)}>
            <option value="">Pick a market</option>
            {MARKETS.map(([k, name]) => (
              <option key={k} value={k}>{name}</option>
            ))}
          </select>
        </div>
        )}
      </div>
      <div>
        <label htmlFor={id("email")} className={label}>
          Your email <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <input id={id("email")} type="email" className={input} maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {email.trim() && (
        <label className="flex items-start gap-3 text-sm max-sm:text-base text-slate-800">
          <input type="checkbox" className="mt-1 h-5 w-5 rounded border-slate-400" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>{CONSENT_TEXT}</span>
        </label>
      )}
      <div className="hidden" aria-hidden="true">
        <label htmlFor={id("site")}>Company site</label>
        <input id={id("site")} tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={btn.primary} disabled={state.status === "sending"}>
          {state.status === "sending" ? "Sending…" : button}
        </button>
        {state.status === "error" && <span role="alert" className="text-sm text-red-800">{state.msg}</span>}
        {multi && state.status !== "error" ? <span className="text-sm text-slate-600">{GAPS_WEB ? "We read every request." : "We review requests every week."}</span> : null}
      </div>
    </form>
  );
}
