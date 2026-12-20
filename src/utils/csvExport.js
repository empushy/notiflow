// CSV export of what a chart or table view shows (REQUEST-2026-12-20 item 4; VITE_FEATURE_CSV_EXPORT, default off).
//
// A view hands over a table: { name, title, columns: [{ key, label, desc, perApp? }], rows: [{ key: value }] }.
// Cells are the values exactly as the view prints them ("34%", "10:00", "2.1"), so a file never carries more precision,
// more rows or other figures than the screen. Two files per view: the data and its column dictionary.
// Outward rules (checked by checkTable, which every export runs):
//   - no column that names a count or total (count, total, number of, how many, volume, n_ ...);
//   - no click or open rates; no wording about how data is captured (phone, device, emulator, Pi, panel, monitored,
//     collector, observed, collection, Dublin) in any label, description or cell;
//   - signed out: per-brand tables are not exported at all (exportable() false) and perApp columns are dropped.
// A thin or missing figure is an empty cell, never a note about it.

const COUNT_WORDS = /\b(?:counts?|totals?|number of|how many|volumes?|tally)\b|^n_|_n$|^num_/i;
const RATE_WORDS = /\b(?:click|open|tap)(?:[- ]?through)?[- ]rates?\b|\bctr\b|\bclicks?\b|\bopens\b/i;
const CAPTURE_WORDS = /\b(?:phones?|devices?|emulators?|panels?|monitored|collectors?|observed|collection|dublin)\b|\bPi\b/i;

export function textOk(s) {
  const t = String(s ?? "");
  return !RATE_WORDS.test(t) && !CAPTURE_WORDS.test(t);
}

// Problems with a table (empty list = fine). Never includes values.
export function checkTable(table) {
  const out = [];
  if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return ["not a table"];
  for (const c of table.columns) {
    const key = String(c.key || "");
    if (COUNT_WORDS.test(key) || COUNT_WORDS.test(key.replace(/[_-]/g, " ")) || COUNT_WORDS.test(c.label || "")) out.push(`count column ${key}`);
    if (!c.desc) out.push(`no description for ${c.key}`);
    if (!textOk(c.label) || !textOk(c.desc)) out.push(`wording in column ${c.key}`);
  }
  if (!textOk(table.title)) out.push("wording in title");
  table.rows.forEach((r, i) => {
    for (const c of table.columns) if (!textOk(r[c.key])) out.push(`wording in row ${i} ${c.key}`);
  });
  return out;
}

// What a caller may download: signed out, per-brand tables are off and perApp columns go.
export function exportable(table, { signedIn }) {
  if (!table || !table.rows?.length) return null;
  if (!signedIn && table.perBrand) return null;
  const columns = signedIn ? table.columns : table.columns.filter((c) => !c.perApp);
  const t = { ...table, columns, rows: table.rows.map((r) => Object.fromEntries(columns.map((c) => [c.key, r[c.key]]))) };
  return checkTable(t).length ? null : t;
}

// Spreadsheet formula injection: a text cell never starts with = + - @ (a leading minus on a number is fine).
function cell(v) {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(?:\.\d+)?%?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(table) {
  const head = table.columns.map((c) => cell(c.label)).join(",");
  const body = table.rows.map((r) => table.columns.map((c) => cell(r[c.key])).join(","));
  return [head, ...body].join("\r\n") + "\r\n";
}

export function dictionaryCsv(table, { scope = "", site = "notiflow.empushy.com" } = {}) {
  const rows = table.columns.map((c) => [c.label, c.desc]);
  const lines = [["Column", "What it means"], ...rows];
  if (scope) lines.push(["(view)", `${table.title}. ${scope}`]);
  lines.push(["(source)", `NotiFlow, ${site}. Brands segment and personalise sends, so treat figures as directional.`]);
  return lines.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function fileName(name, part = "", today = new Date()) {
  const slug = String(name || "view").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "view";
  const day = today.toISOString().slice(0, 10);
  return `notiflow-${slug}${part ? `-${part}` : ""}-${day}.csv`;
}

// Browser download (BOM so Excel reads UTF-8). Not used under node.
export function download(text, name) {
  const blob = new Blob(["﻿", text], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 0);
}
