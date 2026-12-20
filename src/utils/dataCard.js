// Data card helpers (REQUEST-2026-12-20-build-missing-features item 5). Pure functions so `node --test` can check them.
// The figures file (src/data/dataCard.json) is written by hub team/insights/datacard/build_card_json.py: coverage
// labels, archive spans and label validation in plain words. It must never carry counts or the words in BANNED_WORDS.

// Words outward copy never uses (MEMORY outward rules + the request header). Checked by dataCard.test.mjs over the
// figures file and the page source.
export const BANNED_WORDS = [
  "phone",
  "device",
  "emulator",
  "pi",
  "panel",
  "monitored",
  "collector",
  "observed",
  "collection",
  "dublin",
];

export function bannedHits(text) {
  const t = String(text || "").toLowerCase();
  return BANNED_WORDS.filter((w) => new RegExp(`\\b${w}\\b`).test(t));
}

// Display order and wording of the three labels. "strong" uses the green chip style (CoverageChip "good").
export const LABELS = Object.freeze({
  strong: { chip: "good", word: "strong" },
  partial: { chip: "partial", word: "partial" },
  thin: { chip: "thin", word: "thin" },
});

export const CHANNELS = ["mobile push", "web push", "email"];

// "2020-10" -> "Oct 2020"; "2026-12-19" -> "19 Dec 2026".
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtMonth(ym) {
  const [y, m] = String(ym).split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}
export function fmtDay(ymd) {
  const [y, m, d] = String(ymd).split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

// One line per channel: "Oct 2020 to 19 Dec 2026, with breaks in Nov 2024 - Jan 2025 and May - Sep 2026".
export function spanLine(span) {
  if (!span) return "";
  const base = `${fmtMonth(span.from)} to ${fmtDay(span.to)}`;
  const br = (span.breaks || []).map(([a, b]) => (a === b ? fmtMonth(a) : `${fmtMonth(a)} to ${fmtMonth(b)}`));
  if (!br.length) return base;
  return `${base}, with breaks in ${br.join(", ")}`;
}

// Integers in the coverage part of the figures file (other than inside dates) would be counts: reject them.
export function coverageHasCounts(fig) {
  const txt = JSON.stringify({ coverage: fig.coverage, archive_spans: fig.archive_spans });
  return /\d/.test(txt.replace(/\d{4}-\d{2}(-\d{2})?/g, ""));
}
