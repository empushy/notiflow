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

// One line per channel: "Oct 2020 to 19 Dec 2026, with some gaps". The month-by-month break list stays internal
// (hub datacard figures file); the methodology page explains how gaps are handled.
export function spanLine(span) {
  if (!span) return "";
  const base = `${fmtMonth(span.from)} to ${fmtDay(span.to)}`;
  return span.gaps ? `${base}, with some gaps` : base;
}

// Table columns that fit at 1280 px: Ireland, United Kingdom, Global apps, then one "Rest of Europe" column that
// summarises the European markets; the per-market detail sits in a closed <details> below the table.
export const MAIN_MARKETS = ["Ireland", "United Kingdom", "Global apps (English)"];
export const MAIN_LABELS = { "Global apps (English)": "Global apps" };
const RANK = { strong: 3, partial: 2, thin: 1 };

// The label most covered European markets in a row share (ties go to the lower label); channels are the union.
// null when no European market is covered.
export function europeSummary(row, markets) {
  const eu = markets.filter((m) => !MAIN_MARKETS.includes(m));
  const cells = eu.map((m) => row.cells[m]).filter(Boolean);
  if (!cells.length) return null;
  const tally = {};
  for (const c of cells) tally[c.label] = (tally[c.label] || 0) + 1;
  const label = Object.keys(tally).sort((x, y) => tally[y] - tally[x] || RANK[x] - RANK[y])[0];
  const channels = CHANNELS.filter((ch) => cells.some((c) => c.channels.includes(ch)));
  return { label, channels, mostly: cells.length < eu.length || Object.keys(tally).length > 1 };
}

// Integers in the coverage part of the figures file (other than inside dates) would be counts: reject them.
export function coverageHasCounts(fig) {
  const txt = JSON.stringify({ coverage: fig.coverage, archive_spans: fig.archive_spans });
  return /\d/.test(txt.replace(/\d{4}-\d{2}(-\d{2})?/g, ""));
}

// Email label rows on the accuracy table follow the API's validated status (GET /web/email/labels/status, read from
// api app/data/email_label_status.json), never a value baked into this page: a held label (email has_offer since
// 22 Dec 2026, fresh check P .74) drops off without a web release. Fail closed: an email row shows only when its key
// is known and the API says validated true; while loading, on any error, or for an unmapped email row, it is hidden.
export const EMAIL_LABEL_KEY = Object.freeze({ "Email carries an offer": "has_offer", "Christmas theme": "christmas" });

export function emailLabelKey(row) {
  return row?.status_key || EMAIL_LABEL_KEY[row?.label] || null;
}

export function visibleLabels(labels, validated) {
  return (labels || []).filter((l) => {
    if (l.channel !== "email") return true;
    const key = emailLabelKey(l);
    return Boolean(key && validated && validated[key] === true);
  });
}

export async function fetchLabelStatus(apiUrl, fetchImpl = globalThis.fetch) {
  try {
    const r = await fetchImpl(`${apiUrl}/web/email/labels/status`);
    if (!r.ok) return null;
    const body = await r.json();
    return body && typeof body.validated === "object" && body.validated ? body.validated : null;
  } catch {
    return null;
  }
}
