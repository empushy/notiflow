// Persona run 9 R9-5 + R9-7 (R9_RIVALS; REPLY-2027-01-02-persona-run9, Kieran 2 Jan "Fix all!"). Pure, so node --test
// can import them.
// - R9-5: ZARA, Boots and ASOS were under the build's 8-week floor, so Your brands, Compare and the agency brief showed
//   "-" and "Quiet lately: too few pushes". The API now fills such a brand from its own last 26 weeks (basis
//   {window: "26w", label: "last 26 weeks"}, how sure low). A brand thin even then (Notino, Primark) shows the thin-brand
//   line with its latest push, word for word. Never "too few", never a count.
// - R9-7: one "How sure we are" word per brand, from the API (coverage/brand brand.sure, explore brand.sure,
//   brand-profile summary.sure: services/brand_sure.py). The page no longer works out its own word from history.
import { R9_RIVALS } from "../flags.js";
import { sureWord } from "./lib.js";
import { sureShown } from "./run8.js";

// The one word for a brand: the API's `sure` when the answer carries the key (null = no word), else the run 8 rule.
export function oneSure(src, history, { thin = false, on = R9_RIVALS } = {}) {
  if (on && src && typeof src === "object" && "sure" in src) return src.sure || "";
  return sureShown(sureWord(history), { thin });
}

// "last 26 weeks" when an Explore / brand-profile answer says its figures come from the long window, else "".
export function longBasis(data, { on = R9_RIVALS } = {}) {
  if (!on) return "";
  const b = data?.basis;
  return b && typeof b.label === "string" && b.weeks > 8 ? b.label : "";
}

// The note under a brand's figure tiles: which weeks they cover, and how sure when the window is the long one.
export function windowNote(data, fallback = "Last 8 weeks.", opts = {}) {
  const l = longBasis(data, opts);
  if (!l) return fallback;
  return `${l[0].toUpperCase()}${l.slice(1)}: this brand sends now and then, so its figures use a longer window. How sure we are: low.`;
}

// The short marker beside one figure in a table cell ("26 wk").
export function longMark(data, opts = {}) {
  const l = longBasis(data, opts);
  return l ? `${data.basis.weeks} wk` : "";
}

// A Your brands row for a brand with no figures at all: the thin-brand line (what it sent, word for word).
export function thinRowText(name, latest) {
  const t = String(latest?.text || "").replace(/\s+/g, " ").trim();
  if (!t) return `${name} sends now and then; its page leads with what it sent, word for word.`;
  const short = t.length > 90 ? `${t.slice(0, 87).trimEnd()}\u2026` : t;
  return `Sends now and then. Latest: \u201c${short}\u201d`;
}

// The one-line summary slot for a brand with no summary (Dashboard "in one line", agency brief).
export function noSummaryText(name) {
  return `${name} sends now and then, so it leads with what it sent, word for word.`;
}

// The week-by-week card for a brand with no weekly line (was "Weekly figures start after three full weeks of history",
// shown for brands with years of history).
export function noWeeksText(name) {
  return `${name}\u2019s week-by-week line needs pushes in most weeks. Its latest pushes are under Notifications.`;
}
