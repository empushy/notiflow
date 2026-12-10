// "Similar pushes from our data" (decision 30): shown under a tool's result once the main check is done. Asks the API
// once per checked push; hidden while waiting and whenever the API doesn't answer cleanly within 2 s.
import React, { useEffect, useState } from "react";
import { fetchSimilar } from "../../utils/tools/similarPushes";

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

export default function SimilarPushes({ title, body }) {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let live = true;
    setRows(null);
    if (!title && !body) return undefined;
    fetchSimilar(title, body).then((r) => {
      if (live) setRows(r);
    });
    return () => {
      live = false;
    };
  }, [title, body]);

  if (!rows) return null;
  return (
    <section aria-labelledby="similar-h" className="mt-8">
      <h3 id="similar-h" className="text-lg font-extrabold text-slate-950">
        Similar pushes from our data
      </h3>
      <p className="text-sm text-slate-600 mt-1">
        The closest real pushes to yours, a year old or more. From 650k+ in-the-wild notifications from 1.1k+ brands in
        45+ categories.
      </p>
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
    </section>
  );
}
