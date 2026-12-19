// One push drawn as an Android notification (the Check / similar-pushes card): icon, brand, when, text.
// Records come from /web/recent-notifications and /web/notifications/starred: {id, brand, text, posted, icon}.
import React, { useEffect, useState } from "react";

import { cleanJoin } from "../../utils/explore";
import { ago } from "../../utils/starred";
import { MASK_TITLE, maskParts } from "../../utils/masks";

// Text with the API's privacy placeholders ([number], [name] ...) drawn as a quiet "…" chip, never the bracketed word.
export function Masked({ text }) {
  return maskParts(text).map((part, i) =>
    part.masked ? (
      <span key={i} title={MASK_TITLE} className="mx-px inline-block rounded bg-slate-100 px-1 text-slate-500">
        …<span className="sr-only"> (hidden detail)</span>
      </span>
    ) : (
      <React.Fragment key={i}>{part.text}</React.Fragment>
    ),
  );
}

export function PushIcon({ brand, icon, size = 22 }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [icon]);
  if (icon && !failed)
    return (
      <img src={icon} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)}
        className="shrink-0 rounded-[6px] border border-slate-200 bg-white object-cover" style={{ width: size, height: size }} />
    );
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-[6px] bg-slate-100 text-[11px] font-bold text-slate-600"
      style={{ width: size, height: size }}>
      {(Array.from(String(brand || "?").trim())[0] || "?").toUpperCase()}
    </span>
  );
}

// "Title. Body" is stored joined; the first sentence becomes the bold title when the push has one.
function split(text) {
  const t = cleanJoin(text);
  const m = t.match(/^(.{2,80}?[.!?])\s+(.+)$/);
  return m ? [m[1].replace(/\.$/, ""), m[2]] : ["", t];
}

export default function PushCard({ p, showBrand = true, now }) {
  const [title, body] = split(p.text);
  return (
    <article aria-label={`Push from ${p.brand}`}
      className="h-full rounded-[18px] border border-slate-200/80 bg-white px-4 pb-3.5 pt-3 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.18)]">
      <header className="flex min-w-0 items-center gap-2 text-xs">
        <PushIcon brand={p.brand} icon={p.icon} />
        {showBrand && <span className="truncate font-medium text-slate-700">{p.brand}</span>}
        <span className="shrink-0 text-slate-600">{showBrand ? "· " : ""}{ago(p.posted, now)}</span>
      </header>
      {title && <p className="mt-2 text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]"><Masked text={title} /></p>}
      <p className={`${title ? "mt-0.5" : "mt-2"} line-clamp-4 text-sm leading-snug text-slate-700 [overflow-wrap:anywhere]`}><Masked text={body} /></p>
    </article>
  );
}
