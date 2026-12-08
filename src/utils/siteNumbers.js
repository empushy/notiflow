// Every number shown on the public site comes from here, and from ONE source: the approved archive constants in
// src/constants.js (680,147 pushes / 1,170 brands and apps / 47 app categories, "archive, Oct 2020 to Apr 2026").
// Never read the live counter (/web/total-stats) for display, and never show a live count beside these
// (KNOWN A3, DECISIONS 2026-12-08). The API pins /web/total-stats to the 2026-05-01 doc anyway.
import { ARCHIVE, ARCHIVE_TEXT } from "../constants.js";

export const ARCHIVE_PERIOD = ARCHIVE.period;
export const ARCHIVE_YEARS = ARCHIVE.years;
export const ARCHIVE_LABEL = ARCHIVE.label;

export const ARCHIVE_FALLBACK = {
  total_notifications: ARCHIVE.pushes,
  total_brands: ARCHIVE.brands,
  total_markets: ARCHIVE.categories,
};

export const STANDARD_LINE =
  "NotiFlow tracks the push notifications retail apps send to their opted-in customers.";

export const COUNTS_CAVEAT =
  "Counts are pushes tracked by NotiFlow. Brands segment and personalise sends, so treat volumes as directional, not a brand's total output.";

// The approved totals as display strings ("680,147", "1,170", "47"). Takes no input: the figures are fixed.
export function archiveLabels() {
  return { pushes: ARCHIVE_TEXT.pushes, brands: ARCHIVE_TEXT.brands, markets: ARCHIVE_TEXT.categories };
}
