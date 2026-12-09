// "Similar pushes from our data" (decision 30): shown under a tool's result once the main check is done. Asks the API
// once per checked push; hidden while waiting and whenever the API doesn't answer cleanly within 2 s.
import React, { useEffect, useState } from "react";
import { fetchSimilar } from "../../utils/tools/similarPushes";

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
            <div className="text-[13px] text-slate-600">
              <span className="font-bold text-slate-800">{r.brand}</span>
              {r.when && <span> · {r.when}</span>}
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
