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
        className="w-[22px] h-[22px] rounded-md shrink-0 bg-white object-cover border border-slate-200"
      />
    );
  }
  const initial = (Array.from(brand.trim())[0] || "?").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="w-[22px] h-[22px] rounded-md shrink-0 bg-slate-100 text-slate-500 text-[11px] font-bold inline-flex items-center justify-center"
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
      <ul className="mt-3">
        {rows.map((r, i) => (
          <li key={i} className="py-3 border-b border-slate-200 last:border-b-0">
            <div className="text-[13px] text-slate-600 flex items-center gap-2">
              <BrandIcon brand={r.brand} icon={r.icon} />
              <span className="min-w-0">
                <span className="font-bold text-slate-800">{r.brand}</span>
                {r.when && <span> · {r.when}</span>}
              </span>
            </div>
            {r.title && <div className="font-bold text-[15px] text-slate-950 [overflow-wrap:anywhere]">{r.title}</div>}
            <div className="text-[15px] text-slate-900 [overflow-wrap:anywhere]">{r.text}</div>
            {r.also.length > 0 && <div className="text-[13px] text-slate-600 mt-0.5">Also: {r.also.join(", ")}</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}
