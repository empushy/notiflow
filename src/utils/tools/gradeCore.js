// Grade your push: the grading itself (no React), so node --test can check it. Signals (personalised, discount,
// promo code, seasonal event) come from bench.features -> pushSignals.js, the same reading the decoder shows.
import { bench, hh, pct } from "./toolsCore.js";
import { OFFER_NAMES } from "./pushSignals.js";

const { le, pctile, features } = bench;

const PERS_DEF = 'Personalised here means it uses the reader\'s name, says "welcome back", or mentions their basket, items they looked at or "for you" picks.';

function shareRow(key, has, share, yesText, noText, sub) {
  if (share == null) return null;
  const p = pct(share);
  const ps = p < 1 ? "under 1" : String(p);
  const head = has ? `${yesText}, like ${ps}% of retail pushes.` : `${noText}. ${ps}% of retail pushes do.`;
  return { key, head, sub, fill: p, legend: ["0%", `${ps}% of retail pushes`] };
}

// det: optional detector Result (detectors.js); without one the rules run.
export function grade(B, title, body, time, det) {
  const f = features(B, title, body, det);
  const rows = [];
  const mid = pctile(B.chars, "p50"), p90 = pctile(B.chars, "p90"), p10 = pctile(B.chars, "p10");

  if (B.chars && le(B.chars, f.chars) != null) {
    const atMost = le(B.chars, f.chars), below = le(B.chars, f.chars - 1);
    const longer = 1 - atMost; // share of pushes longer than this one
    rows.push({
      key: "len",
      head: longer >= 0.5 ? `Shorter than ${pct(longer)}% of retail pushes.` : `Longer than ${pct(below)}% of retail pushes.`,
      sub: `${f.chars} characters (title + message)` + (mid ? `. A typical retail push is about ${Math.round(mid)}.` : "."),
      mark: (atMost + below) * 50,
      legend: ["shorter", "longer"],
    });
  }
  rows.push(shareRow("emoji", f.emoji, B.share.emoji, "Uses an emoji", "No emoji"));
  const pctLabel = f.headlinePct != null ? ` (${f.upTo ? "up to " : ""}${f.headlinePct}%)` : "";
  rows.push(shareRow("pct", f.pctNamed, B.share.discount_named, `Names a % discount${pctLabel}`, "Doesn't name a % discount"));
  if (f.discountNamed && !f.pctNamed && f.discountInfo) {
    rows.push({ key: "offer", head: `Names an offer: ${OFFER_NAMES[f.discountInfo.offerType] || "a discount"}.` });
  }
  const persSub = f.personalised
    ? `Found: ${f.personalReasons.join(", ")}.`
    : f.personalHint
      ? `It speaks to the reader ("you", "your") but nothing in it is specific to them. ${PERS_DEF}`
      : PERS_DEF;
  rows.push(shareRow("pers", f.personalised, B.share.personalised, "Personalised", "Not personalised", persSub));

  const extra = [];
  if (f.promoCode) extra.push(f.code ? `a promo code (${f.code})` : "a promo code");
  if (f.events && f.events.length) extra.push(`a seasonal moment (${f.events.join(", ")})`);
  if (extra.length) rows.push({ key: "extra", head: `Also in this push: ${extra.join(" and ")}.` });

  if (time && B.hours) {
    const h = parseInt(time.split(":")[0], 10);
    let busiest = B.busiest != null ? B.busiest : 0;
    if (B.busiest == null) for (let i = 1; i < 24; i++) if (B.hours[i] > B.hours[busiest]) busiest = i;
    const p = B.hours[h] * 100;
    const ps = p < 1 ? "Under 1" : String(Math.round(p));
    rows.push({
      key: "hour",
      head: `${ps}% of retail pushes go out between ${hh(h)} and ${hh((h + 1) % 24)} (Irish time).`,
      sub: `The busiest hour is ${hh(busiest)}.`,
      mark: ((h + 0.5) / 24) * 100,
      legend: ["00:00", "23:59"],
    });
  } else if (f.upTo) {
    rows.push(shareRow("upto", true, B.share.up_to, 'Uses "up to X%"', ""));
  }

  // One neutral suggestion (clarity and length only), first match wins.
  let tip;
  if (!f.hasTitle) tip = "Add a short title. It's the first line people see.";
  else if (p90 && f.chars > p90) tip = `Try cutting it to about ${Math.round(mid || p90)} characters, the length of a typical retail push. Long pushes are often cut off on the lock screen.`;
  else if (f.upTo && !f.plainNum) tip = 'If most items share one discount, say that number instead of "up to". It tells people exactly what they get.';
  else if (f.offerWord && !f.discountNamed && !f.money) tip = 'Name the offer: say what the discount or deal actually is, for example "20% off coats".';
  else if (p10 && f.chars < p10) tip = "There is room to say a little more, such as the product or the offer." + (mid ? ` A typical retail push is about ${Math.round(mid)} characters.` : "");
  else tip = "It's clear and within the typical range. Keep the next one this clear.";

  return { rows: rows.filter(Boolean), tip, spans: f.spans };
}
