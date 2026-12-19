// "Similar pushes from our data" (decision 30): shown under a tool's result once the main check is done. Asks the API
// once per checked push; hidden while waiting and whenever the API doesn't answer cleanly within 2 s (4 s signed in).
// Decision 31: a signed-in visitor's token is sent and the API picks the tier; the sign-up line shows only when the
// API says the answer was the public tier (so never while its tiers flag is off).
// Check (2026-12-10): `market` + `marketLabel` keep pushes from the compared market, with a "Show all markets"
// switch; `scale={false}` drops the corpus-size line (Check shows no counts).
import React, { useEffect, useState } from "react";
import { ARCHIVE_SCALE_LINE } from "../../constants.js";
import { Link, useLocation } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";
import { fetchSimilar } from "../../utils/tools/similarPushes";
import { authPath } from "../../utils/next.js";

const AGE_LINE = {
  free: "The closest real pushes to yours, a month old or more.",
  paid: "The closest real pushes to yours, up to yesterday.",
};

// The app's Play icon (URL from the API, checked in cleanResults); a neutral initial when there is none or it fails.
function BrandIcon({ brand, icon }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [icon]);
  if (icon && !failed) {
    return (
      <img
        src={icon}
        alt={`${brand} app icon`}
        width={22}
        height={22}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-[22px] h-[22px] rounded-[6px] shrink-0 bg-white object-cover border border-slate-200"
      />
    );
  }
  const initial = (Array.from(brand.trim())[0] || "?").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="w-[22px] h-[22px] rounded-[6px] shrink-0 bg-slate-100 text-slate-500 text-[11px] font-bold inline-flex items-center justify-center"
    >
      {initial}
    </span>
  );
}

export default function SimilarPushes({ title, body, market = null, marketLabel = "", scale = true }) {
  const [res, setRes] = useState(null);
  const [everyMarket, setEveryMarket] = useState(false);
  useEffect(() => setEveryMarket(false), [market]);
  const only = market && !everyMarket ? market : null;
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const { pathname } = useLocation();

  useEffect(() => {
    let live = true;
    setRes(null);
    if ((!title && !body) || isLoading) return undefined;
    (async () => {
      let token = null;
      if (isAuthenticated) {
        try {
          token = await getAccessTokenSilently();
        } catch {
          token = null;                       // no token: the public answer
        }
      }
      const r = await fetchSimilar(title, body, { token, market: only });
      if (live) setRes(r);
    })();
    return () => {
      live = false;
    };
  }, [title, body, only, isAuthenticated, isLoading, getAccessTokenSilently]);

  if (!res) return null;
  const { rows, tier, marketApplied } = res;
  const filtered = !!only && marketApplied !== false;
  const switchBtn = "font-semibold text-pink-700 underline underline-offset-2 hover:text-pink-800";
  return (
    <section aria-labelledby="similar-h" className="mt-8">
      <h3 id="similar-h" className="text-lg font-extrabold text-slate-950">
        Similar pushes from our data
      </h3>
      <p className="text-sm text-slate-600 mt-1">
        {AGE_LINE[tier] || "The closest real pushes to yours, a year old or more."}
        {scale && ` From ${ARCHIVE_SCALE_LINE}.`}
        {filtered && ` Only from apps in ${marketLabel}.`}
      </p>
      {market && (
        <p className="text-sm text-slate-600 mt-1">
          {only && marketApplied === false && `No older pushes from apps in ${marketLabel} to show, so these come from every market. `}
          {only && marketApplied !== false && !rows.length && `None from apps in ${marketLabel} read close enough. `}
          {filtered || (only && marketApplied !== false && !rows.length) ? (
            <button type="button" className={switchBtn} onClick={() => setEveryMarket(true)}>
              Show all markets
            </button>
          ) : everyMarket ? (
            <button type="button" className={switchBtn} onClick={() => setEveryMarket(false)}>
              Only {marketLabel}
            </button>
          ) : null}
        </p>
      )}
      {/* Each result drawn like an Android notification (same card as the Home featured push, ToneFeedPreview). */}
      <ul className="mt-4 space-y-4 sm:max-w-[480px]">
        {rows.map((r, i) => (
          <li key={i}>
            <article
              aria-label={`Push from ${r.brand}`}
              className="rounded-[18px] border border-slate-200/80 bg-white px-4 pt-3 pb-3.5 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.18)]"
            >
              <header className="flex min-w-0 items-center gap-2 text-xs">
                <BrandIcon brand={r.brand} icon={r.icon} />
                <span className="truncate font-medium text-slate-700">{r.brand}</span>
                {r.when && <span className="shrink-0 text-slate-500">· {r.when}</span>}
              </header>
              {r.title && <p className="mt-2 text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">{r.title}</p>}
              <p className={`${r.title ? "mt-0.5" : "mt-2"} text-sm leading-snug text-slate-700 [overflow-wrap:anywhere]`}>{r.text}</p>
            </article>
            {r.also.length > 0 && <p className="mt-1 px-1 text-xs text-slate-600">Also: {r.also.join(", ")}</p>}
          </li>
        ))}
      </ul>
      {tier === "public" && (
        <p className="mt-3 text-sm">
          <Link to={authPath(pathname)} className="font-semibold text-pink-700 underline underline-offset-2 hover:text-pink-800">
            Sign up free to see recent pushes like this
          </Link>
        </p>
      )}
    </section>
  );
}
