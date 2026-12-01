// "See your push on 5 surfaces" (/tools/glance). Off unless VITE_FEATURE_GLANCE=1 at build time.
// Client-side only: the visitor's text never leaves the browser. No data files, no benchmarks, no real pushes.
export const FEATURE_GLANCE = import.meta.env.VITE_FEATURE_GLANCE === "1";

// Glance cuts (graphemes of "title, then message"). Labelled estimates: no platform publishes a character limit.
export const CUTS = [40, 60, 90];

// First "specific" detail a reader can act on: a price, percentage, number, date or time.
// Deliberately simple and data-free; the page says so.
const SPECIFIC = /[£$€¥₹]?\d[\d.,:/]*\s?%?/u;

// Graphemes of s as given (no trimming), so prefix lengths line up.
function segs(t) {
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(t), (x) => x.segment);
  }
  return Array.from(t);
}

export function graphemes(s) {
  return segs((s || "").replace(/\s+/g, " ").trim());
}

// Joined the way most phones read it: title, then message.
export function joined(title, body) {
  const t = (title || "").trim();
  const b = (body || "").trim();
  if (t && b) return /[.!?…:]$/.test(t) ? `${t} ${b}` : `${t}. ${b}`;
  return t || b;
}

// { start, end } in graphemes of the first specific detail in s, or null.
export function firstSpecific(s) {
  const g = graphemes(s);
  const text = g.join("");
  const m = SPECIFIC.exec(text);
  if (!m) return null;
  const tok = m[0].trim();
  const start = segs(text.slice(0, m.index)).length;
  return { start, end: start + segs(tok).length, token: tok };
}
