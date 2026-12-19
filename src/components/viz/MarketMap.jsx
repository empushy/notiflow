// Market map (feat/dashboard-wow): every market on one plane, offers across (share of pushes naming a price, % off or
// code) and emoji up (share with an emoji), so the market's character reads at a glance. One dot per MARKET, never
// per brand or app. Labels sit beside their dots and are nudged apart vertically (with a leader line) when they would
// collide. Each dot is a link to that market's "When they push" with the filters kept; the market cards under the
// map carry the same figures as text (the table view).
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { pct } from "../../utils/explore";
import { marketMapCaption, shareAxisTop } from "../../utils/vizInsights";

const GAP = 16; // minimum vertical distance between two labels

function placeLabels(points, bottom) {
  const sorted = [...points].sort((a, b) => a.y - b.y);
  let last = -Infinity;
  for (const p of sorted) {
    p.ly = Math.max(p.y, last + GAP);
    last = p.ly;
  }
  // pull back up if the stack ran off the bottom
  const over = last - bottom;
  if (over > 0) for (const p of sorted) p.ly -= over;
  return points;
}

// The plot is drawn at the container's own width (viewBox = pixels), so 12-13 px text stays 12-13 px on a phone.
function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export default function MarketMap({ markets, picked = "all", hrefFor }) {
  const nav = useNavigate();
  const [box, cw] = useWidth();
  const W = Math.max(300, Math.min(cw || 640, 768));
  const small = W < 520;
  const H = small ? 260 : 300;
  const PAD = { l: 44, r: small ? 128 : 160, t: 40, b: 44 };
  const rows = (markets || []).filter((m) => Number.isFinite(m.offer) && Number.isFinite(m.emoji));
  if (rows.length < 2) return null;
  const xTop = shareAxisTop(rows.map((m) => m.offer));
  const yTop = shareAxisTop(rows.map((m) => m.emoji));
  const x = (v) => PAD.l + (v / xTop) * (W - PAD.l - PAD.r);
  const y = (v) => H - PAD.b - (v / yTop) * (H - PAD.t - PAD.b);
  const pts = placeLabels(rows.map((m) => ({ ...m, x: x(m.offer), y: y(m.emoji) })), H - PAD.b - 10);
  const xt = Array.from({ length: Math.round(xTop * 10) + 1 }, (_, i) => i / 10).filter((_, i, a) => a.length <= 6 || i % 2 === 0);
  const yt = Array.from({ length: Math.round(yTop * 10) + 1 }, (_, i) => i / 10).filter((_, i, a) => a.length <= 6 || i % 2 === 0);
  const caption = marketMapCaption(rows);
  return (
    <figure ref={box} className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="group" aria-label="Market map: offers across, emoji up. Each dot is a market.">
        {yt.map((t) => (
          <g key={`y${t}`}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#e2e8f0" />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#475569">{Math.round(t * 100)}%</text>
          </g>
        ))}
        {xt.map((t) => (
          <text key={`x${t}`} x={x(t)} y={H - PAD.b + 18} textAnchor="middle" fontSize="12" fill="#475569">{Math.round(t * 100)}%</text>
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="#94a3b8" />
        <text x={W - 8} y={H - 4} textAnchor="end" fontSize="12" fill="#334155">Pushes naming a price, % off or code →</text>
        <text x={PAD.l - 8} y={12} fontSize="12" fill="#334155">↑ Pushes with an emoji</text>
        {pts.map((p) => {
          const on = p.key === picked;
          const href = hrefFor ? hrefFor(p.key) : null;
          const label = `${p.label}: ${pct(p.offer)} name an offer, ${pct(p.emoji)} use an emoji`;
          return (
            <g
              key={p.key}
              className="group cursor-pointer outline-none"
              tabIndex={href ? 0 : -1}
              role={href ? "link" : undefined}
              aria-label={href ? `${label}. Open when ${p.label} pushes` : label}
              onClick={() => href && nav(href)}
              onKeyDown={(e) => {
                if (href && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  nav(href);
                }
              }}
            >
              <title>{label}</title>
              <circle cx={p.x} cy={p.y} r="16" fill="transparent" />
              {Math.abs(p.ly - p.y) > 1 && <line x1={p.x + 8} y1={p.y} x2={p.x + 18} y2={p.ly - 4} stroke="#94a3b8" />}
              <circle
                cx={p.x}
                cy={p.y}
                r={on ? 8 : 6.5}
                fill={on ? "#be185d" : "#db2777"}
                stroke="#fff"
                strokeWidth="2"
                className="transition group-hover:fill-[#9d174d] group-focus-visible:stroke-slate-900"
              />
              {on && <circle cx={p.x} cy={p.y} r="12" fill="none" stroke="#be185d" strokeWidth="2" />}
              <text x={p.x + 20} y={p.ly} fontSize="13" fontWeight={on ? 700 : 600} fill="#0f172a" className="group-hover:underline group-focus-visible:underline">
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
      {caption && <figcaption className="max-w-3xl text-base text-slate-800">{caption}</figcaption>}
    </figure>
  );
}
