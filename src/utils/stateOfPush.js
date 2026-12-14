// State of App Push 2026 landing page (/state-of-push). Off unless VITE_FEATURE_STATE_OF_PUSH=1 at build time.
// The sign-up posts to /api/state-of-push-signup, which 404s unless the server has STATE_OF_PUSH_ENABLED=1.
// The PDF is not in this repo: it is emailed, or linked after sign-up if STATE_OF_PUSH_REPORT_URL is set on the server.
export { STATE_OF_PUSH as FEATURE_STATE_OF_PUSH } from "../flags.js";
import { ARCHIVE_TEXT } from "../constants.js";

// Headline numbers from the report (every number labelled archive or live; no app counts). Totals are the shared
// rounded floors from src/constants.js; no brand total (decision 47).
export const SOP_TOTALS = { ...ARCHIVE_TEXT, window: "archive 2020-2026" };

export const SOP_STATS = [
  {
    value: "1.9 days",
    source: "Archive",
    text: "between pushes for the typical app.",
    window: "Median app, Feb 2025 to Mar 2026",
  },
  {
    value: "6 a day",
    source: "Live",
    text: "from the typical news & weather app, far more than any other category.",
    window: "17 Oct to 27 Nov 2026",
  },
  {
    value: "29%",
    source: "Archive",
    text: "of apps mention Christmas in the peak week (w/c 15 Dec). It passes 5% from the week of 10 Nov.",
    window: "2020 to 2026, pooled",
  },
];
