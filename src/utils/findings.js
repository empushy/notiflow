// "From the data" cards (DECISIONS item 4). Copy comes from src/data/findings.json, a display-only copy of the hub's
// build/insights.json (internal fields stripped). Each card shows only from its show_from date (Europe/Dublin).
// Render title/headline/body/footnote/window/method/caveat as written: never reword, round or add numbers.
import data from "../data/findings.json" with { type: "json" };
import { dublinToday } from "./dublinTime.js";

// www /findings is not live (it shows the www 404 page; checked read-only 2026-12-19), so no "More findings" link
// until it is. Set the URL here when the page exists.
export const FINDINGS_URL = "";
export const FINDINGS_CAVEAT = data.standard_caveat;

// Cards live on `today` ("YYYY-MM-DD", Dublin), in file order.
export function liveFindings(today = dublinToday(), cards = data.cards) {
  return cards.filter((c) => typeof c.show_from === "string" && c.show_from <= today);
}
