// /tools/send-times: hour x weekday heatmap of retail pushes (Irish time) with the quieter slots marked.
// Data: /tools/data/send-times.json from insights: {population, period, tz, days?, share: [7][24], quiet_slots, note}.
// Shares only: the public file carries no counts (KNOWN A3).
// Keyboard: one cell is in the tab order (roving tabindex); arrow keys move, Home/End jump to the first/last hour.
// The same numbers are in a table under "Show the numbers as a table".
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Banner, Section, AboutData, ToolFooter, ToolHero, ToolShell } from "../../components/tools/ToolParts";
import { count, directional, hh, loadData, publicNote, useToolData } from "../../utils/tools/toolsCore";
import { busiestSlotHeadline } from "../../utils/metricHeadline.js";
import SectorSwitch from "../../components/tools/SectorSwitch";
import { MARKET_PICKERS } from "../../flags.js";

// Sector switch (audit 2026-12-29, C5): this file is retail; every other market's hours are on Explore > When.
const sendTimesHref = (k) => `/explore/when?sector=${encodeURIComponent(k)}`;

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Each of the 168 hours of the week holds well under 1% of pushes: one decimal place, compared with an average hour.
const pctW = (v) => (v * 100).toFixed(1) + "%";
function vsAvg(v) {
  const r = v * 168;
  if (r >= 1.15) return `, ${r.toFixed(1)} times an average hour`;
  if (r <= 0.87) return `, about ${Math.round(r * 100)}% of an average hour`;
  return ", about an average hour";
}
// The checked 5-step pink ramp (data-viz.md 0.3: monotone lightness, light end 2.19:1 on white). Bins are the
// quintiles of the hours that hold at least 0.1% of pushes; quieter hours get a pale "near zero" cell with a ring.
const RAMP = ["#F98EB7", "#F7699F", "#F3156A", "#A70946", "#7D0734"];
const EMPTY = "#F1F5F9";
const EMPTY_RING = "#E2E8F0";
const FLOOR = 0.001;

function binEdges(S) {
  const v = S.flat().filter((x) => x >= FLOOR).sort((a, b) => a - b);
  if (!v.length) return [];
  return [0.2, 0.4, 0.6, 0.8].map((q) => v[Math.min(v.length - 1, Math.floor(v.length * q))]);
}
function binOf(v, edges) {
  if (v < FLOOR) return -1;
  let b = 0;
  while (b < edges.length && v >= edges[b]) b++;
  return b;
}
const pct1 = (v) => {
  const p = v * 100;
  return p >= 1 ? p.toFixed(1).replace(/\.0$/, "") : p.toFixed(1);
};
function legendLabels(edges) {
  if (edges.length < 4) return [];
  return [
    `0.1-${pct1(edges[0])}%`,
    `${pct1(edges[0])}-${pct1(edges[1])}%`,
    `${pct1(edges[1])}-${pct1(edges[2])}%`,
    `${pct1(edges[2])}-${pct1(edges[3])}%`,
    `${pct1(edges[3])}%+`,
  ];
}
function cellStyle(v, edges) {
  const b = binOf(v, edges);
  if (b < 0) return { background: EMPTY, boxShadow: `inset 0 0 0 1px ${EMPTY_RING}` };
  return { background: RAMP[b] };
}

function useNarrow() {
  const q = "(max-width: 639px)";
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener ? mq.addEventListener("change", on) : mq.addListener(on);
    return () => (mq.removeEventListener ? mq.removeEventListener("change", on) : mq.removeListener(on));
  }, []);
  return narrow;
}

function prepare(D) {
  let days = DAYS;
  if (Array.isArray(D.days) && D.days.length === 7) {
    days = D.days.map((d) => DAYS.find((x) => x.toLowerCase().startsWith(String(d).toLowerCase())) || String(d));
  }
  const S = D.share;
  let max = 0, busiest = [0, 0];
  S.forEach((r, d) => r.forEach((v, h) => {
    if (v > max) {
      max = v;
      busiest = [d, h];
    }
  }));
  const dayIndex = (d) => {
    if (typeof d === "number") return d;
    const s = String(d).toLowerCase().slice(0, 3);
    return days.findIndex((x) => x.toLowerCase().slice(0, 3) === s);
  };
  const parseSlot = (q) => {
    if (Array.isArray(q)) return { d: dayIndex(q[0]), h: +q[1] };
    if (q && typeof q === "object") return { d: dayIndex(q.day != null ? q.day : q.weekday), h: +(q.hour != null ? q.hour : q.h), why: q.note || null };
    const m = /^(\w+)\D+(\d{1,2})/.exec(String(q));
    return m ? { d: dayIndex(m[1]), h: +m[2] } : { d: -1, h: -1 };
  };
  const quietList = (D.quiet_slots || []).map(parseSlot).filter((q) => q.d >= 0 && q.h >= 0 && q.h < 24);
  const quiet = new Set(quietList.map((q) => `${q.d}:${q.h}`));
  return { days, S, max, busiest, quietList, quiet, edges: binEdges(S) };
}

// `embedded`: the Explore > Market norms tab (decision 33) shows the same heatmap without the tool page around it.
export function SendTimes({ embedded = false }) {
  const { data: D, error } = useToolData(() => loadData("send-times.json"));
  const P = useMemo(() => (D ? prepare(D) : null), [D]);
  const narrow = useNarrow();
  const [sel, setSel] = useState(null); // [d, h] selected by click or keyboard
  const [hover, setHover] = useState(null);
  const cellRefs = useRef({});
  const focusNext = useRef(null);

  useEffect(() => {
    if (focusNext.current) {
      const el = cellRefs.current[focusNext.current];
      focusNext.current = null;
      el && el.focus();
    }
  });

  const select = (d, h, focus) => {
    setSel([d, h]);
    if (focus) focusNext.current = `${d}:${h}`;
    count("send_times");
  };

  const onKey = (e, d, h) => {
    let dd = 0, dh = 0;
    if (e.key === "ArrowRight") narrow ? (dd = 1) : (dh = 1);
    else if (e.key === "ArrowLeft") narrow ? (dd = -1) : (dh = -1);
    else if (e.key === "ArrowDown") narrow ? (dh = 1) : (dd = 1);
    else if (e.key === "ArrowUp") narrow ? (dh = -1) : (dd = -1);
    else if (e.key === "Home") h = 0;
    else if (e.key === "End") h = 23;
    else return;
    e.preventDefault();
    select(Math.max(0, Math.min(6, d + dd)), Math.max(0, Math.min(23, h + dh)), true);
  };

  let readout = error ? "Sorry, the data didn't load. Please refresh the page." : "Loading...";
  let caveat = null;
  if (P) {
    const { days, S, max, busiest, quiet } = P;
    const shown = hover || sel;
    if (shown) {
      const [d, h] = shown;
      readout = (
        <>
          <strong className="text-lg text-slate-950">
            {days[d]}, {hh(h)} to {hh((h + 1) % 24)}
          </strong>{" "}
          {pctW(S[d][h])} of the week's retail pushes went out in this hour{vsAvg(S[d][h])}
          {quiet.has(`${d}:${h}`) ? ". One of the quieter slots." : "."}
        </>
      );
    } else {
      // one cell of the week (weekday + hour), named "busiest slot of the week" so it never reads as the busiest
      // hour of the day on Explore (utils/metricHeadline)
      const head = busiestSlotHeadline({
        weekday: busiest[0], hour: busiest[1], dayNames: days.map((x) => x.slice(0, 3)), scope: "retail",
        window: { label: String(D.period || "").replace(/\s*\(.*\)\s*$/, "") }, tz: D.tz === "Europe/Dublin" || !D.tz ? "Irish time" : D.tz,
      }).replace(/\.$/, "");
      readout = `${head}, ${pctW(max)} of pushes${vsAvg(max)}. Tap a square to compare.`;
    }
    caveat = directional({
      what: "retail pushes",
      period: D.period,
      note:
        (D.population ? `Population: ${D.population.replace(/\.$/, "")}. ` : "") +
        (D.tz ? `Times are ${D.tz === "Europe/Dublin" ? "Irish time" : D.tz}. ` : "") +
        publicNote(D.note),
    });
  }

  const grid = [];
  if (P) {
    const { days, S, quiet, edges } = P;
    const tab = sel ? `${sel[0]}:${sel[1]}` : "0:0";
    const R = narrow ? 24 : 7, C = narrow ? 7 : 24;
    grid.push(<div key="corner" className="ax" />);
    const heads = narrow ? days.map((d) => d.slice(0, 3)) : Array.from({ length: 24 }, (_, h) => (h % 3 === 0 ? String(h) : ""));
    heads.forEach((t, i) => grid.push(<div key={`hd${i}`} className="ax" aria-hidden="true">{t}</div>));
    for (let r = 0; r < R; r++) {
      grid.push(<div key={`rl${r}`} className="ax row" aria-hidden="true">{narrow ? hh(r) : days[r].slice(0, 3)}</div>);
      for (let c = 0; c < C; c++) {
        const d = narrow ? c : r, h = narrow ? r : c, k = `${d}:${h}`;
        const isQuiet = quiet.has(k);
        grid.push(
          <button
            key={k}
            ref={(el) => (cellRefs.current[k] = el)}
            type="button"
            tabIndex={k === tab ? 0 : -1}
            className={`c${isQuiet ? " quiet" : ""}${sel && k === tab ? " sel" : ""}`}
            style={cellStyle(S[d][h], edges)}
            aria-label={`${days[d]} ${hh(h)} to ${hh((h + 1) % 24)}: ${pctW(S[d][h])} of the week's retail pushes${isQuiet ? ", a quieter slot" : ""}`}
            aria-pressed={sel && k === tab ? "true" : "false"}
            onClick={() => select(d, h, false)}
            onMouseEnter={() => setHover([d, h])}
            onMouseLeave={() => setHover(null)}
            onKeyDown={(e) => onKey(e, d, h)}
          />
        );
      }
    }
  }

  const body = (
    <>
      <Banner text={D && D.synthetic ? "Preview: these are sample numbers, not real data yet." : ""} />
      <Section aria-labelledby="hm-h">
        <h2 id="hm-h" className="text-xl sm:text-2xl font-extrabold text-slate-950">
          Share of retail pushes by hour and weekday
        </h2>
        <p id="hm-help" className="text-sm text-slate-600 mt-1">
          Tap a square, or use the arrow keys, to read it.
        </p>
        {P && (
          <div
            className="nf-hm"
            role="group"
            aria-labelledby="hm-h"
            aria-describedby="hm-help"
            style={{ gridTemplateColumns: narrow ? "44px repeat(7, 1fr)" : "82px repeat(24, 1fr)" }}
          >
            {grid}
          </div>
        )}
        {P && (
          <ul className="flex items-center gap-x-3 gap-y-1.5 text-[13px] text-slate-600 mt-3 flex-wrap" aria-label="Legend: share of the week's retail pushes in each hour">
            <li className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3.5 h-3.5 rounded" style={{ background: EMPTY, boxShadow: `inset 0 0 0 1px ${EMPTY_RING}` }} aria-hidden="true" />
              under 0.1%
            </li>
            {legendLabels(P.edges).map((t, i) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3.5 h-3.5 rounded" style={{ background: RAMP[i] }} aria-hidden="true" />
                {t}
              </li>
            ))}
            <li className="inline-flex items-center gap-1.5">
              <span className="nf-qk" aria-hidden="true" /> quieter slot
            </li>
          </ul>
        )}
        <div className="mt-3.5 min-h-[50px] text-slate-800 [text-wrap:pretty]" role="status" aria-live="polite">
          {readout}
        </div>

        <details className="mt-4">
        <summary className="cursor-pointer font-bold text-slate-900">Quieter daytime slots</summary>
        <ul className="list-disc pl-5 mt-1.5 text-slate-800">
          {P && P.quietList.length
            ? P.quietList.map((q) => (
                <li key={`${q.d}:${q.h}`}>
                  {P.days[q.d]}, {hh(q.h)} to {hh((q.h + 1) % 24)} ({pctW(P.S[q.d][q.h])} of pushes{vsAvg(P.S[q.d][q.h])})
                  {q.why ? `: ${q.why}` : ""}
                </li>
              ))
            : P && <li>No quiet slots in this data yet.</li>}
        </ul>
        </details>

        {P && (
          <details className="mt-4">
            <summary className="cursor-pointer font-bold text-slate-900">Show the numbers as a table</summary>
            <div className="overflow-x-auto">
              <table className="nf-num">
                <caption className="sr-only">Share of the week's retail pushes by hour (rows) and weekday (columns), Irish time</caption>
                <thead>
                  <tr>
                    <th scope="col">Hour</th>
                    {P.days.map((d) => (
                      <th key={d} scope="col">
                        {d.slice(0, 3)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 24 }, (_, h) => (
                    <tr key={h}>
                      <th scope="row">{hh(h)}</th>
                      {P.days.map((_, d) => (
                        <td key={d}>{(P.S[d][h] * 100).toFixed(1)}%</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
        <AboutData>{caveat}</AboutData>
      </Section>
    </>
  );
  if (embedded) return <div className="nf-tools space-y-4">{body}</div>;

  return (
    <ToolShell
      title="When do retail apps send push notifications?"
      description="A heatmap of when retail apps send push notifications, by hour and weekday (Irish time), from NotiFlow's archive, with the quieter slots marked. Free, aggregates only."
      path="/tools/send-times"
      skipLabel="Skip to the heatmap"
    >
      <ToolHero lead="Each square is one hour of the week, Irish time; darker means a bigger share of retail pushes.">
        When do retail apps <span className="nf-grad">push?</span>
      </ToolHero>
      {MARKET_PICKERS && <SectorSwitch current="retail" hrefFor={sendTimesHref} />}
      {body}

      <ToolFooter />
    </ToolShell>
  );
}

export default SendTimes;
