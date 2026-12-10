// Rule-based push signals for the free tools (Push Decoder and Grade your push), so the two can't disagree:
// personalisation, discounts (% off/sale, money off, half price, buy one get one), promo codes and seasonal
// events, each with the spans of text that triggered it. Pure ES module (no React), browser and node --test.
// This is the baseline detector behind detectors.js; a language model can replace it there.
//
// The patterns follow the API's offer extractor (api app/services/offer_fields/offers/offer_extract.py: PCT, HALF,
// BOGO, FREE_DEL, CODE, NOT_CODE), English subset. That file is Python and frozen, so this is a port, not an import;
// change both together. Gold set: detector-gold.jsonl, tests: pushSignals.test.mjs.
// Offer spec 1 (2026-12-10): promo code, discount and headline % follow one spec shared with the API and the hub
// (hub pipelines/signals/offer_spec/SPEC.md). offer-spec-fixtures.json is the same file in all three repos
// (synthetic texts only); offerSpec.test.mjs runs it.
export const OFFER_SPEC = "offer-spec-1";

const Q = "['\"‘’“”]"; // straight and curly quotes
const QUOTED_AT_START = new RegExp(`^${Q}\\s*([\\p{L}\\p{N}][\\p{L}\\p{N}-]{1,14})\\s*${Q}`, "u");
// A bare code token is upper case: 3-15 capitals/digits with at least one capital ("XMAS", "XMAS10", "BF-25").
// Spec 1: 4-15 characters, at least one capital; after use/enter/apply/redeem it also needs an offer or checkout context.
const CAPS = /^(?=[A-Z0-9-]*[A-Z])[A-Z0-9][A-Z0-9-]{3,14}$/;
const NOT_CAPS_CODE = new Set(["SALE", "FREE", "CODE", "THIS", "THAT", "YOUR", "OVER", "MORE", "WITH", "FROM", "HERE",
  "TODAY", "ONLINE", "CARD", "POINTS", "VOUCHER", "COUPON", "OFFER", "DEAL", "DEALS", "SHOP", "ORDER"]);
// Offer / sale context and checkout context (API SALE_CTX and CODE_CTX, English subset)
const SALE_CTX = /\bsale\b|\boff\b|\bdeals?\b|\bdiscount|\bpromo|\bshop\b|\bblack\s*friday|\bcyber/i;
const CODE_CTX = /\bcheck\s?out\b|\bat\s+the\s+till\b|\bin\s+(?:the\s+)?(?:app|basket|cart|bag)\b/i;

export const OFFER_NAMES = {
  percentage: "% off",
  flat: "money off",
  bogo: "buy one, get one",
  free_shipping: "free delivery",
};

// Every match of a regex (global copy), with its index.
function allMatches(re, s) {
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  const out = [];
  let m;
  while ((m = g.exec(s)) !== null) {
    out.push(m);
    if (m[0] === "") g.lastIndex++;
  }
  return out;
}
// Span of a match, trimmed of leading/trailing spaces and punctuation the pattern needed as context.
function spanOf(s, start, end, label, kind) {
  while (start < end && /[\s.,!?;:(\[|]/.test(s[start])) start++;
  while (end > start && /[\s.,!?;:)\]]/.test(s[end - 1])) end--;
  return { start, end, label, kind, text: s.slice(start, end) };
}

// ---- Discounts --------------------------------------------------------------------------------------
// not part of a longer number ("120%"), but "...20% off" after an ellipsis or full stop counts; a decimal % is read
// rounded to 0.1 ("49.97% off" -> 50, "12.5% off" -> 12.5)
const P = "(?<!\\d[.,])(?<!\\d)(\\d{1,2}(?:[.,]\\d{1,2})?)\\s?[%％]";
// "up to N%" alone is a discount unless a comparison or share follows ("up to 50% faster", "up to 40% of shoppers")
const NOT_UPTO = "(?![\\s-]*(?:more|faster|longer|bigger|better|less|fewer|of\\b|back|cash|interest|apr|aer|return|chance))";
const PCT_RES = [
  // 50% off / 50% sale / 40% discount / 30% savings / 80%-off
  new RegExp(`${P}[\\s-]*(?:off|discount|sale|savings?|reduction|markdown|price\\s+drop)\\b`, "giu"),
  // save 20% / extra 15% / get 30% / enjoy a 50% / save over 20% (not cashback, interest or "more")
  new RegExp(`\\b(?:save|saving|extra|additional|take|get|enjoy|plus)\\s+(?:up\\s*to\\s+|over\\s+|more\\s+than\\s+|an?\\s+(?:extra\\s+)?)?(?:extra\\s+)?${P}(?!\\s*(?:cash\\s?back|back|apr|aer|interest|more|of\\b|return))`, "giu"),
  // up to 70% / up-to-80%
  new RegExp(`\\bup[\\s-]*to[\\s-]+(?:an?\\s+)?(?:extra\\s+)?${P}${NOT_UPTO}`, "giu"),
  // 42% spring discount (one word between); not "35% cash discount" (pay-in-full term, like APR or down payments)
  new RegExp(`${P}\\s+(?!(?:apr|aer|interest|cash(?:\\s?back)?|back|of|more|return)\\b)[A-Za-z]+\\s+(?:discount|off)\\b`, "giu"),
];
// -30% (a price tag): only in a sale or offer context, like the API
const NEG_PCT_RE = /(?:^|[\s(\[:|])[-–−]\s?(\d{1,2})\s?[%％](?![\d.,])/giu;
const UP_TO_RE = /\bup[\s-]*to[\s-]+(?:an?\s+)?(?:extra\s+)?\d{1,2}(?:[.,]\d{1,2})?\s?[%％]/i;
const HALF_RE = /\bhalf[\s-]?price\b|\bhalf\s+off\b/i;
const BOGO_RE = new RegExp(
  "\\bbuy\\s+(?:one|1)\\s*,?\\s*get\\s+(?:one|1)(?:\\s+(?:free|half[\\s-]?price))?\\b|\\bbogof?\\b|\\bb1g1\\b|\\bbuy\\s+\\d\\s*,?\\s*get\\s+\\d\\b|" +
    "(?<![\\d.,:/€£$])\\b[234]\\s+for\\s+[123]\\b(?!\\s*(?:[€£$%]|hours?|days?|pm|am|:))|" +
    "\\b(?:2nd|second)\\s+(?:\\w+\\s+){0,2}half[\\s-]?price\\b|\\b1\\s?\\+\\s?1\\b",
  "i"
);
const MONEY = "(?:[€£$]\\s?\\d[\\d.,]*|\\d[\\d.,]*\\s?(?:€|£|\\$|eur\\b|euros?\\b))";
const MONEY_OFF_RE = new RegExp(
  `${MONEY}\\s*(?:(?:extra|additional)\\s+)?(?:off|discount|reduction|coupons?|vouchers?|credit)\\b|` +
    `\\b(?:save|saving|savings\\s+of|discounts?\\s+of)\\s+(?:up\\s*to\\s+|over\\s+|more\\s+than\\s+)?${MONEY}`,
  "i"
);
const FREE_DEL_RE = new RegExp(
  "\\bfree\\s+(?:[\\w-]+\\s+){0,2}?(?:delivery|deliveries|shipping|postage|p\\s?&\\s?p)\\b|\\bships?\\s+(?:for\\s+)?free\\b|" +
    "\\b(?:delivery|shipping)\\s+(?:is\\s+)?(?:on\\s+us|free)\\b",
  "i"
);

function discountIn(s) {
  const spans = [];
  const pcts = [];
  const seen = new Set();
  const neg = SALE_CTX.test(s) ? [NEG_PCT_RE] : [];
  for (const re of [...PCT_RES, ...neg]) {
    for (const m of allMatches(re, s)) {
      const n = Math.round(parseFloat(m[1].replace(",", ".")) * 10) / 10;
      if (n < 1 || n > 99) continue;
      pcts.push(n);
      const key = `${m.index}:${m[0].length}`;
      if (!seen.has(key)) spans.push(spanOf(s, m.index, m.index + m[0].length, "discount", "percentage"));
      seen.add(key);
    }
  }
  const half = allMatches(HALF_RE, s);
  // half price is a 50% reduction (headline %), but not "2nd ... half price" (a multi-buy)
  half.forEach((m) => { if (!/(?:2nd|second)\s+(?:\w+\s+)?$/i.test(s.slice(Math.max(0, m.index - 20), m.index))) pcts.push(50); });
  const bogo = allMatches(BOGO_RE, s);
  const money = allMatches(MONEY_OFF_RE, s);
  const free = allMatches(FREE_DEL_RE, s);
  half.forEach((m) => spans.push(spanOf(s, m.index, m.index + m[0].length, "discount", "percentage")));
  bogo.forEach((m) => spans.push(spanOf(s, m.index, m.index + m[0].length, "discount", "bogo")));
  money.forEach((m) => spans.push(spanOf(s, m.index, m.index + m[0].length, "discount", "flat")));
  free.forEach((m) => spans.push(spanOf(s, m.index, m.index + m[0].length, "offer", "free_shipping")));
  return {
    pcts,
    upTo: UP_TO_RE.test(s),
    half: half.length > 0,
    bogo: bogo.length > 0,
    moneyOff: money.length > 0,
    freeDelivery: free.length > 0,
    spans,
  };
}

// ---- Promo codes ------------------------------------------------------------------------------------
// Not promo codes: "dress code", "QR code", "zip code", "verification code"... (blanked out, same length)
const NOT_CODE_RE = /\b(?:zip|post|postal|qr|dress|source|verification|security|access|login|otp|confirmation|bar|area|country|tracking|cheat|error|referral|invite|invitation|gift\s*card)\s*codes?\b/giu;
// "promo code", "voucher code", "discount code", "use code", "enter the code": a code is mentioned, token or not.
const CODE_PHRASE_RE = /\b(?:promo|promotional|discount|coupon|voucher|offer)\s*codes?\b|\b(?:use|with|enter|apply|redeem)\s+(?:the\s+|our\s+|this\s+)?code\b/iu;
// "code: xmas", "promo: XMAS" (a colon makes any token a code)
const CODE_COLON_RE = new RegExp(`\\b(?:code|promo|coupon|voucher)\\s*[:：]\\s*${Q}?\\s*([\\p{L}\\p{N}][\\p{L}\\p{N}-]{1,14})${Q}?`, "iu");
// keyword then a token: "code XMAS", "voucher 'xmas'", "use 'xmas'", "use XMAS10"
const KEY_TOKEN_RE = /\b(code|promo|coupon|voucher|use|enter|apply|redeem)\s+(?:the\s+|code\s+)?(\S+)(\s+\S+)?/giu;

const CODE_NOT_TOKEN = new Set(
  "at for to and the in on before by when until till now today online instore in-store below above here is was will can and or with from of"
    .split(" ")
);

function cleanToken(raw) {
  return raw.replace(/^[(\[]+|[)\].,!?;:…]+$/g, "");
}

// "claim your code", "your code unlocks / is ..." in an offer context (not "share your code" or "enter your code to win")
const CODE_YOURS_RE = /\b(?:claim|apply|use|redeem)\s+(?:your|the)\s+(?:promo\s+|discount\s+|coupon\s+|voucher\s+)?code\b|\byour\s+(?:promo\s+|discount\s+|coupon\s+|voucher\s+)?code\s+(?:unlocks?|is)\b(?!\s*:?\s*\d)/iu;
const VERB_RE = /^(?:use|enter|apply|redeem)$/i;

// ctx = the push names an offer or sale, or a checkout (spec 1: needed for a code given after use/enter/apply/redeem
// without the word "code"). Default: this text's own context.
function promoIn(text, ctx = null) {
  const s = String(text || "").replace(NOT_CODE_RE, (m) => " ".repeat(m.length));
  const offerCtx = ctx ? ctx.offer : SALE_CTX.test(s) || discountIn(s).spans.length > 0;
  const anyCtx = offerCtx || (ctx ? ctx.checkout : false) || CODE_CTX.test(s);
  const colon = CODE_COLON_RE.exec(s);
  // "Promo: 20% off" names an offer, not a code
  const pctTok = colon && /^\d/.test(colon[1]) && /^(?:[.,]\d+)?\s?[%％]/.test(s.slice(colon.index + colon[0].length));
  if (colon && !pctTok) {
    return { found: true, code: colon[1], spans: [spanOf(s, colon.index, colon.index + colon[0].length, "promo_code")] };
  }
  // Overlapping scan: "Enter promo code WINTER25" must also try "promo code WINTER25".
  const kt = new RegExp(KEY_TOKEN_RE.source, KEY_TOKEN_RE.flags);
  let m;
  while ((m = kt.exec(s)) !== null) {
    const afterKey = m.index + m[0].indexOf(m[1]) + m[1].length;
    kt.lastIndex = afterKey;
    const lead = s.slice(afterKey).match(/^\s+(?:the\s+|code\s+)?/i);
    const restAt = afterKey + (lead ? lead[0].length : 0);
    const verb = VERB_RE.test(m[1]);
    const q = s.slice(restAt).match(QUOTED_AT_START);
    // a quoted token after use/enter/apply/redeem needs a digit, 4+ capitals or an offer/checkout context
    // ("Use 'xmas' for 20% off" yes, "Use 'Explore' to find more" no); after code/promo/coupon/voucher it always counts
    if (q && (!verb || anyCtx || /\d/.test(q[1]) || (q[1].length >= 4 && q[1] === q[1].toUpperCase()))) {
      return { found: true, code: q[1], spans: [spanOf(s, m.index, restAt + q[0].length, "promo_code")] };
    }
    const tok = cleanToken(m[2]);
    const next = m[3] ? cleanToken(m[3].trim()) : "";
    // A bare upper-case token, not a run of capitals ("APPLE PAY") and not a common word; after a verb, in context.
    if ((!verb || anyCtx) && CAPS.test(tok) && !NOT_CAPS_CODE.has(tok) && !(next && /^[A-Z]{2,}$/.test(next))) {
      const tokAt = s.indexOf(tok, restAt);
      return { found: true, code: tok, spans: [spanOf(s, m.index, tokAt + tok.length, "promo_code")] };
    }
  }
  const ph = CODE_PHRASE_RE.exec(s);
  if (ph) {
    // "with code spring": a lower-case word straight after "code" is the code, unless it's an ordinary word.
    const end = ph.index + ph[0].length;
    const nx = /^code$/i.test(ph[0].slice(-4)) ? s.slice(end).match(/^\s+([\p{L}\p{N}][\p{L}\p{N}-]{2,14})\b/u) : null;
    if (nx && !CODE_NOT_TOKEN.has(nx[1].toLowerCase())) {
      return { found: true, code: nx[1], spans: [spanOf(s, ph.index, end + nx[0].length, "promo_code")] };
    }
    return { found: true, code: null, spans: [spanOf(s, ph.index, end, "promo_code")] };
  }
  const yours = offerCtx ? CODE_YOURS_RE.exec(s) : null;
  if (yours) return { found: true, code: null, spans: [spanOf(s, yours.index, yours.index + yours[0].length, "promo_code")] };
  return { found: false, code: null, spans: [] };
}

export function detectPromoCode(text) {
  const r = promoIn(text);
  return { found: r.found, code: r.code };
}

// ---- Personalisation --------------------------------------------------------------------------------
// The benchmark's definition (insights' regex_js.personalised in benchmarks.json). benchmarks.json overrides this copy
// when loaded, so keep the two identical. v3 definition (tagger GUIDE v3, 2026-12-09): the push is addressed to this
// reader or refers to their own items, account or activity: their basket/bag/wishlist/order/account/points, items
// they viewed or saved, "based on your ...", another user acting toward them, "where you left off", merge tags.
// NOT generic offer framing sent to everyone: "for you", "picked for you", "recommended", "your coupon",
// "your exclusive offer", "your 20% off", "this item".
export const PERSONALISED_DEFAULT =
  "\\byou (?:viewed|looked at|checked out|browsed|searched for|left behind)\\b" +
  "|\\b(?:items?|products?|styles?|pieces?|things) you(?:['’]ve)? (?:viewed|saved|liked|loved|browsed|looked at|left)\\b" +
  "|\\b(?:your|ur) (?:cart|basket|bag|wishlist|watchlist|saved items?|recent (?:search(?:es)?|activity|interests|views)|personali[sz]ed feed|home feed|account|points(?: balance)?|balance|job alerts?|saves)\\b" +
  // "your order" only as the reader's own order ("20% off your order" is offer framing sent to everyone)
  "|\\byour (?:order|purchase)s?(?= (?:has|have|is on its way|is ready|is confirmed|is out for delivery|was|shipped|status|number|history|#))" +
  "|\\bitems? in your (?:cart|basket|bag|wishlist)\\b" +
  "|\\b(?:based on|inspired by) (?:your|you)\\b|\\bbecause you (?:viewed|liked|watched|searched|bought|read|follow(?:ed)?)\\b|\\breminded us of you\\b" +
  "|\\b(?:invited|challenged|nudged|mentioned|tagged|followed) you\\b|\\bsent you (?:a|an|\\d)|\\bviewed your profile\\b|\\bchecked you out\\b|\\bwants to be your\\b" +
  "|\\byou were (?:reading|watching|listening)\\b|\\bwhere you left off\\b|\\byou forgot (?:something|to)\\b" +
  "|\\byou have (?:\\d+|a|an|one) (?:new|unused|unread|unclaimed)\\b" +
  "|\\{\\{?\\s*\\w*name\\w*\\s*\\}?\\}|\\[\\s*first.?name\\s*\\]|%\\s*first.?name\\s*%";
const PERSONALISED_RE = new RegExp(PERSONALISED_DEFAULT, "i");

// Capitalised words after "Hi"/a comma that are not first names.
const NOT_NAMES = new Set(
  (
    "there everyone everybody all friend friends team guys folks customer customers shopper shoppers member members " +
    "valued again back you to from and the our my your new sale today tonight tomorrow now hurry quick psst yes no " +
    "sorry attention reminder heads good great wow oops listen look okay ok well plus also so but remember seriously " +
    "finally surprise alert update news ready last final big hot flash christmas xmas santa summer winter spring " +
    "autumn fall weekend monday tuesday wednesday thursday friday saturday sunday january february march april may " +
    "june july august september october november december beauty fashion gamers readers lovers love dear hi hey " +
    "hello welcome thanks thank merry happy black cyber shop psst ps bonus warning important note fyi ahem spoiler " +
    "ladies gents gentlemen darling babe beautiful bestie gorgeous lovely sweetie hun gang crew people world it " +
    "this that these here what why how when who where we they he she i just don't it's don’t it’s free extra save " +
    "deals deal offer offers order orders delivery ireland dublin london uk europe morning evening afternoon night " +
    "congrats congratulations cheers yay hooray reminder alright attention stop wait go " +
    // v3: product, brand and nickname words seen after a greeting ("Hello Kitty", "Hi racer", "Hey mommy")
    "kitty fresh glory brief glow bliss juice jog racer racers mommy mummy mom mum dad daddy mama papa boss champ " +
    "player players winner winners master queen king legend hero superstar star stars aries taurus gemini cancer leo " +
    "virgo libra scorpio sagittarius capricorn aquarius pisces multibuy meatless earth dresses vip insider insiders together phew parents mums dads family fam kids carats"
  ).split(/\s+/)
);
// v3: a bare "Morning"/"Evening"/"Welcome" opener and "Hi to <name>" (someone else) are not addressed to the reader.
const GREETING_RE = /(?:^|[\s.!?,;:(])(hi|hiya|hey|hello|dear|thanks|thank you|welcome back|congrats|congratulations|happy birthday|merry christmas|happy christmas|happy holidays|happy new year|good (?:morning|afternoon|evening))[\s,]+([^\s,!.?;:)]+)/giu;
// "Emma, your basket ..." at the start of the title, the message or a sentence, followed by words spoken to the
// reader (so "Cork, Galway and Limerick" or "Breaking, ..." are not names).
const NAME_COMMA_RE = /(?:^|[.!?…]\s+)(\p{Lu}[\p{L}'’-]{1,15}),\s+(?=(?:you|your|you['’](?:re|ve|ll|d)|yours|don['’]t|did|have|are|it['’]s|its|here['’]s|this|we|we['’]re|thanks|thank|welcome|happy|check|time|look|guess|remember|ready|just|still|good|great|treat|enjoy|grab|get|come)\b)/giu;
const WELCOME_BACK_RE = /\bwelcome\s+back\b|\bgood\s+to\s+(?:see|have)\s+you\s+back\b|\bmiss(?:ed|es|ing)?\s+(?:you|u)\b|\bit['’]s\s+been\s+a\s+while\b/i;
const WEAK_RE = /\b(?:your|you|yours)\b/i;

function isName(w) {
  if (!w || !/^\p{Lu}/u.test(w)) return false;
  const low = w.toLowerCase().replace(/['’]s$/, "");
  if (NOT_NAMES.has(low)) return false;
  if (/(?:ing|ed|ly)$/.test(low) && low.length > 4) return false;
  return /^[\p{L}'’-]{2,16}$/u.test(w);
}

function personalIn(s, re) {
  const spans = [];
  let name = null;
  for (const m of allMatches(GREETING_RE, s)) {
    if (!isName(m[2])) continue;
    name = name || m[2];
    spans.push(spanOf(s, m.index, m.index + m[0].length, "personalised", "first_name"));
  }
  for (const m of allMatches(NAME_COMMA_RE, s)) {
    if (!isName(m[1])) continue;
    name = name || m[1];
    const at = m.index + m[0].indexOf(m[1]);
    spans.push(spanOf(s, at, at + m[1].length, "personalised", "first_name"));
  }
  for (const m of allMatches(WELCOME_BACK_RE, s)) spans.push(spanOf(s, m.index, m.index + m[0].length, "personalised", "welcome_back"));
  for (const m of allMatches(re, s)) spans.push(spanOf(s, m.index, m.index + m[0].length, "personalised", "their_items"));
  return { spans, name, weak: WEAK_RE.test(s) };
}

const REASONS = { first_name: "first-name greeting", welcome_back: "welcome back", their_items: "their basket, items or picks for them" };

export function detectPersonalised(title, body, re = PERSONALISED_RE) {
  const a = personalIn(title || "", re), b = personalIn(body || "", re);
  const kinds = new Set([...a.spans, ...b.spans].map((x) => x.kind));
  const reasons = ["first_name", "welcome_back", "their_items"].filter((k) => kinds.has(k)).map((k) => REASONS[k]);
  return {
    personalised: reasons.length > 0,
    reasons,
    name: a.name || b.name,
    // weaker hint only: talks to the reader ("your", "you") without anything specific to them
    hint: reasons.length === 0 && (a.weak || b.weak),
  };
}

// ---- Seasonal events --------------------------------------------------------------------------------
// One list for both tools (merged from the decoder model's events and the old tools list).
export const EVENTS_RE = [
  ["Black Friday", /\bblack\s*-?\s*friday\b|\bblackfriday\b|\bblack\s*week\b|\bblack\s*fri\b|\bBF\b|\bbf\s?(?:sale|deals?)\b/i],
  ["Cyber Monday", /\bcyber\s*-?\s*(?:monday|week|weekend|specials?|sale)\b|\bcybermonday\b/i],
  ["Singles' Day", /\bsingles'?\s*day\b|\b11\.11\b/i],
  ["Green Monday", /\bgreen\s*monday\b/i],
  ["Christmas", /\bchristmas\b|\bxmas\b|\bfestive\b|\bsanta\b|\bstocking(?:s|\s+fillers?)?\b|\bholiday gifts?\b/i],
  ["Christmas delivery", /in time for (?:christmas|xmas)|(?:last|final) (?:order|delivery|shipping|posting|ordering) (?:date|day)s?|christmas delivery|deliver(?:ed|y)? (?:before|by|for) (?:christmas|xmas)|arrives? (?:before|by|in time for) (?:christmas|xmas)/i],
  ["Boxing Day", /\bboxing\s*day\b/i],
  ["New Year / January sales", /\bnew\s*year\b|\bjan(?:uary)?\s*sales?\b|\bwinter\s+sale\b/i],
  ["Valentine's Day", /\bvalentine/i],
  ["Mother's Day", /\bmother'?s'?\s*day\b|\bmothering\s*sunday\b/i],
  ["Father's Day", /\bfather'?s'?\s*day\b/i],
  ["Easter", /\beaster\b/i],
  ["Halloween", /\bhallowe'?en\b/i],
  ["Back to school", /\bback\s*to\s*school\b/i],
  ["Summer sale", /\bsummer\s*sale\b/i],
];
export const eventsIn = (text) => EVENTS_RE.filter((e) => e[1].test(String(text || ""))).map((e) => e[0]);

function eventSpans(s) {
  const out = [];
  for (const [name, re] of EVENTS_RE) for (const m of allMatches(re, s)) out.push(spanOf(s, m.index, m.index + m[0].length, "seasonal", name));
  return out;
}

// ---- Spans: same label overlapping -> one span; then a stable order -------------------------------------
function mergeSpans(spans, s) {
  const sorted = spans.filter((x) => x.end > x.start).sort((a, b) => a.start - b.start || b.end - a.end);
  const out = [];
  for (const x of sorted) {
    const prev = out.find((o) => o.label === x.label && x.start < o.end && x.end > o.start);
    if (prev) {
      prev.start = Math.min(prev.start, x.start);
      prev.end = Math.max(prev.end, x.end);
      prev.text = s.slice(prev.start, prev.end);
    } else out.push({ ...x });
  }
  return out.sort((a, b) => a.start - b.start || a.end - b.end);
}

// ---- All signals --------------------------------------------------------------------------------------
// Returns the summary the pages read plus spans [{field: "title"|"body", start, end, label, kind, text}],
// offsets into that field. Labels: discount, offer (non-discount offer: free delivery), promo_code,
// personalised, seasonal.
export function pushSignals(title, body, { personalisedRe } = {}) {
  const re = personalisedRe || PERSONALISED_RE;
  const fields = { title: String(title || ""), body: String(body || "") };
  const spans = [];
  const disc = [];
  let promo = { found: false, code: null };
  const pers = { title: null, body: null };
  const events = new Set();
  const whole = `${fields.title}\n${fields.body}`;
  const ctx = { offer: SALE_CTX.test(whole) || discountIn(whole).spans.length > 0, checkout: CODE_CTX.test(whole) };
  for (const field of ["title", "body"]) {
    const s = fields[field];
    if (!s) continue;
    const d = discountIn(s);
    disc.push(d);
    const pr = promoIn(s, ctx);
    if (pr.found && !promo.found) promo = { found: true, code: pr.code };
    else if (pr.found && !promo.code && pr.code) promo.code = pr.code;
    pers[field] = personalIn(s, re);
    // A seasonal word inside a promo code ("use code XMAS") is the code, not a mention of the event.
    const inCode = (x) => pr.spans.some((c) => x.start >= c.start && x.end <= c.end);
    const ev = eventSpans(s).filter((x) => !inCode(x));
    ev.forEach((x) => events.add(x.kind));
    const fs = mergeSpans([...d.spans, ...pr.spans, ...pers[field].spans, ...ev], s);
    fs.forEach((x) => spans.push({ field, ...x }));
  }
  const pcts = disc.flatMap((d) => d.pcts);
  const any = (k) => disc.some((d) => d[k]);
  const half = any("half"), bogo = any("bogo"), moneyOff = any("moneyOff"), freeDelivery = any("freeDelivery");
  let offerType = "none";
  if (bogo) offerType = "bogo";
  else if (pcts.length || half) offerType = "percentage";
  else if (moneyOff) offerType = "flat";
  else if (freeDelivery) offerType = "free_shipping";

  const kinds = new Set(spans.filter((x) => x.label === "personalised").map((x) => x.kind));
  const reasons = ["first_name", "welcome_back", "their_items"].filter((k) => kinds.has(k)).map((k) => REASONS[k]);
  const weak = (pers.title && pers.title.weak) || (pers.body && pers.body.weak);
  return {
    discount: {
      named: pcts.length > 0 || half || bogo || moneyOff,
      pctNamed: pcts.length > 0,
      headlinePct: pcts.length ? Math.max(...pcts) : null,
      upTo: any("upTo"),
      half,
      bogo,
      moneyOff,
      freeDelivery,
      offerType,
    },
    promo,
    personal: {
      personalised: reasons.length > 0,
      reasons,
      name: (pers.title && pers.title.name) || (pers.body && pers.body.name) || null,
      hint: reasons.length === 0 && !!weak,
    },
    events: EVENTS_RE.map((e) => e[0]).filter((n) => events.has(n)),
    spans,
  };
}

// The decoder's final offer reading: a discount or offer found in the text wins over the model's guess
// (the model only knows words, so "50% sale" or "half price" can slip past it). Model output is kept otherwise.
export function decodePush(model, pred, f) {
  const d = f.discountInfo;
  const ruleType = d && d.offerType !== "none" ? d.offerType : null;
  const modelType = pred.offer_type ? pred.offer_type.label : "none";
  const modelDisc = pred.discount ? String(pred.discount.label) === "yes" : false;
  return {
    offerType: ruleType || modelType,
    offerFromText: !!ruleType && ruleType !== modelType,
    discount: (d && d.named) || modelDisc,
    discountFromText: !!(d && d.named) && !modelDisc,
  };
}
