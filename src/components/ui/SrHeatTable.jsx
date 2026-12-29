// A heat map's numbers for screen readers (audit 2026-12-29, heatmap accessibility): a visually hidden table with one
// row per weekday and one column per hour. The coloured grid above it stays role="img" with its one-line summary.
// rows: [{ label, cells: [text x 24] }]
import React from "react";

const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);

export default function SrHeatTable({ caption, rows = [], cornerLabel = "Day" }) {
  if (!rows.length) return null;
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{cornerLabel}</th>
          {HOURS.map((h) => <th key={h} scope="col">{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <th scope="row">{r.label}</th>
            {r.cells.map((c, h) => <td key={h}>{c}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
