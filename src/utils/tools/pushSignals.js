// Shared push signals for the free tools (Push Decoder and Grade your push), so the two can't disagree:
// personalisation, discounts (% off/sale, money off, half price, buy one get one), promo codes and seasonal
// events. Pure ES module (no React), runs in the browser and under node --test.
//
// The patterns follow the API's offer extractor (api app/services/offer_fields/offers/offer_extract.py: PCT, HALF,
// BOGO, FREE_DEL, CODE, NOT_CODE), English subset. That file is Python and frozen, so this is a port, not an import;
// change both together. Regression set: pushSignals.cases.mjs, tests: pushSignals.test.mjs.

const Q = "['\"‘’“”]"; // straight and curly quotes
const QUOTED = new RegExp(`${Q}\\s*([\\p{L}\\p{N}][\\p{L}\\p{N}-]{1,14})\\s*${Q}`, "u");
// A bare code token is upper case: 3-15 capitals/digits with at least one capital ("XMAS", "XMAS10", "BF-25").
const CAPS = /^(?=[A-Z0-9-]*[A-Z])[A-Z0-9][A-Z0-9-]{2,14}$/;
const NOT_CAPS_CODE = new Set(["APP", "NOW", "ALL", "NEW", "THE", "AND", "FOR", "OFF", "SALE", "FREE", "PAY", "NFC", "VIP", "USA", "UK", "EU"]);

// ---- Discounts --------------------------------------------------------------------------------------
const P = "(?<![\\d.,])(\\d{1,2})\\s?[%％]";
const PCT_RES = [
  // 50% off / 50% sale / 40% discount / 30% savings
  new RegExp(`${P}\\s?(?:off|discount|sale|savings?|reduction|markdown|price\\s+drop)\\b`, "giu"),
  // save 20% / extra 15% / get 30% / enjoy a 50% (not cashback, interest or "more")
  new RegExp(`\\b(?:save|saving|extra|additional|take|get|enjoy|plus)\\s+(?:up\\s*to\\s+|an?\\s+(?:extra\\s+)?)?(?:extra\\s+)?${P}(?!\\s*(?:cash\\s?back|back|apr|aer|interest|more|of\\b|return))`, "giu"),
  // up to 70%
  new RegExp(`\\bup\\s*to\\s+(?:an?\\s+)?(?:extra\\s+)?${P}`, "giu"),
  // -30% (a price tag)
  new RegExp(`(?:^|[\\s(\\[:|])[-–−]\\s?(\\d{1,2})\\s?[%％](?![\\d.,])`, "giu"),
];
const UP_TO_RE = /\bup\s*to\s+(?:an?\s+)?(?:extra\s+)?\d{1,2}\s?[%％]/i;
const HALF_RE = /\bhalf[\s-]?price\b|\bhalf\s+off\b/i;
const BOGO_RE = new RegExp(
  "\\bbuy\\s+(?:one|1)\\s*,?\\s*get\\s+(?:one|1)\\b|\\bbogof?\\b|\\bb1g1\\b|\\bbuy\\s+\\d\\s*,?\\s*get\\s+\\d\\b|" +
    "(?<![\\d.,:/€£$])\\b[234]\\s+for\\s+[123]\\b(?!\\s*(?:[€£$%]|hours?|days?|pm|am|:))|" +
    "\\b(?:2nd|second)\\s+(?:\\w+\\s+){0,2}half[\\s-]?price\\b|\\b1\\s?\\+\\s?1\\b",
  "i"
);
const MONEY = "(?:[€£$]\\s?\\d[\\d.,]*|\\d[\\d.,]*\\s?(?:€|£|\\$|eur\\b|euros?\\b))";
const MONEY_OFF_RE = new RegExp(
  `${MONEY}\\s*(?:off|discount|reduction)\\b|\\b(?:save|saving|savings\\s+of|discount\\s+of)\\s+(?:up\\s*to\\s+|over\\s+)?${MONEY}`,
  "i"
);
const FREE_DEL_RE = new RegExp(
  "\\bfree\\s+(?:[\\w-]+\\s+){0,2}?(?:delivery|deliveries|shipping|postage|p\\s?&\\s?p)\\b|\\bships?\\s+(?:for\\s+)?free\\b|" +
    "\\b(?:delivery|shipping)\\s+(?:is\\s+)?(?:on\\s+us|free)\\b",
  "i"
);

export const OFFER_NAMES = {
  percentage: "% off",
  flat: "money off",
  bogo: "buy one, get one",
  free_shipping: "free delivery",
};

function pctValues(text) {
  const out = [];
  for (const re of PCT_RES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      const n = parseInt(m[1], 10);
      if (n >= 1 && n <= 95) out.push(n);
      if (m[0] === "") re.lastIndex++;
    }
  }
  return out;
}

export function detectDiscount(text) {
  const s = String(text || "");
  const pcts = pctValues(s);
  const half = HALF_RE.test(s);
  const bogo = BOGO_RE.test(s);
  const moneyOff = MONEY_OFF_RE.test(s);
  const freeDelivery = FREE_DEL_RE.test(s);
  let offerType = "none";
  if (bogo) offerType = "bogo";
  else if (pcts.length || half) offerType = "percentage";
  else if (moneyOff) offerType = "flat";
  else if (freeDelivery) offerType = "free_shipping";
  return {
    named: pcts.length > 0 || half || bogo || moneyOff,
    pctNamed: pcts.length > 0,
    headlinePct: pcts.length ? Math.max(...pcts) : null,
    upTo: UP_TO_RE.test(s),
    half,
    bogo,
    moneyOff,
    freeDelivery,
    offerType,
  };
}

// ---- Promo codes ------------------------------------------------------------------------------------
// Not promo codes: "dress code", "QR code", "zip code", "verification code"...
const NOT_CODE_RE = /\b(?:zip|post|postal|qr|dress|source|verification|security|access|login|otp|confirmation|bar|area|country|tracking|cheat|error|referral|invite|invitation|gift\s*card)\s*codes?\b/giu;
// "promo code", "voucher code", "discount code", "use code", "enter the code": a code is mentioned, token or not.
const CODE_PHRASE_RE = /\b(?:promo|promotional|discount|coupon|voucher|offer)\s*codes?\b|\b(?:use|with|enter|apply|redeem)\s+(?:the\s+|our\s+|this\s+)?code\b/iu;
// "code: xmas", "promo: XMAS" (a colon makes any token a code)
const CODE_COLON_RE = new RegExp(`\\b(?:code|promo|coupon|voucher)\\s*[:：]\\s*${Q}?\\s*([\\p{L}\\p{N}][\\p{L}\\p{N}-]{1,14})`, "iu");
// keyword then a token: "code XMAS", "voucher 'xmas'", "use 'xmas'", "use XMAS10"
const KEY_TOKEN_RE = /\b(code|promo|coupon|voucher|use|enter|apply|redeem)\s+(?:the\s+|code\s+)?(\S+)(\s+\S+)?/giu;

function cleanToken(raw) {
  return raw.replace(/^[(\[]+|[)\].,!?;:…]+$/g, "");
}

export function detectPromoCode(text) {
  const s = String(text || "").replace(NOT_CODE_RE, " ");
  let code = null;
  let found = false;
  const colon = s.match(CODE_COLON_RE);
  if (colon) {
    found = true;
    code = colon[1];
  }
  KEY_TOKEN_RE.lastIndex = 0;
  let m;
  while (!code && (m = KEY_TOKEN_RE.exec(s)) !== null) {
    const rest = s.slice(m.index + m[1].length).replace(/^\s+(?:the\s+|code\s+)?/i, "");
    const q = rest.match(new RegExp(`^${QUOTED.source}`, "u"));
    if (q) {
      found = true;
      code = q[1];
      break;
    }
    const tok = cleanToken(m[2]);
    const next = m[3] ? cleanToken(m[3].trim()) : "";
    // A bare upper-case token, not a run of capitals ("APPLE PAY") and not a common word.
    if (CAPS.test(tok) && !NOT_CAPS_CODE.has(tok) && !(next && CAPS.test(next))) {
      found = true;
      code = tok;
      break;
    }
  }
  if (!found && CODE_PHRASE_RE.test(s)) found = true;
  return { found, code };
}

// ---- Personalisation --------------------------------------------------------------------------------
// The benchmark's definition (insights' regex_js.personalised in benchmarks.json): basket, items they looked at,
// "for you" picks, merge tags. benchmarks.json overrides this copy when loaded.
export const PERSONALISED_DEFAULT =
  "\\byou (viewed|looked at|checked out|browsed|searched|saved|liked)\\b|\\byour (cart|basket|bag|wishlist|search|recent interests|personali[sz]ed feed|items?)\\b|\\bthis item\\b|\\bitems? in your\\b|picked for you|just for you|for you\\b|recommended|second look|found by you|calling your name|\\byour \\d{1,2} ?% off|\\byour (exclusive|discount|coupon|voucher)\\b|\\{\\{?\\s*\\w*name\\w*\\s*\\}?\\}|\\[\\s*first.?name\\s*\\]|%\\s*first.?name\\s*%";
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
    "congrats congratulations cheers yay hooray reminder alright attention stop wait go"
  ).split(/\s+/)
);
const GREETING_RE = /(?:^|[\s.!?,;:(])(hi|hiya|hey|hello|dear|thanks|thank you|welcome back|welcome|congrats|congratulations|happy birthday|merry christmas|happy christmas|happy holidays|happy new year|good (?:morning|afternoon|evening)|morning|evening)[\s,]+(?:to\s+)?([^\s,!.?;:)]+)/giu;
// "Emma, your basket ..." at the start of the title, the message or a sentence, followed by words spoken to the
// reader (so "Cork, Galway and Limerick" or "Breaking, ..." are not names).
const NAME_COMMA_RE = /(?:^|[.!?…]\s+)(\p{Lu}[\p{L}'’-]{1,15}),\s+(?=(?:you|your|you['’](?:re|ve|ll|d)|yours|don['’]t|did|have|are|it['’]s|its|here['’]s|this|we|we['’]re|thanks|thank|welcome|happy|check|time|look|guess|remember|ready|just|still|good|great|treat|enjoy|grab|get|come)\b)/giu;
const WELCOME_BACK_RE = /\bwelcome\s+back\b|\bgood\s+to\s+(?:see|have)\s+you\s+back\b|\bmissed\s+you\b|\bmisses\s+you\b/i;
const WEAK_RE = /\b(?:your|you|yours)\b/i;

function isName(w) {
  if (!w || !/^\p{Lu}/u.test(w)) return false;
  const low = w.toLowerCase().replace(/['’]s$/, "");
  if (NOT_NAMES.has(low)) return false;
  if (/(?:ing|ed|ly)$/.test(low) && low.length > 4) return false;
  return /^[\p{L}'’-]{2,16}$/u.test(w);
}

export function detectPersonalised(title, body, re = PERSONALISED_RE) {
  const segs = [title || "", body || ""];
  const text = segs.filter(Boolean).join(" ");
  const reasons = [];
  let name = null;
  for (const seg of segs) {
    GREETING_RE.lastIndex = 0;
    let m;
    while (!name && (m = GREETING_RE.exec(seg)) !== null) if (isName(m[2])) name = m[2];
    NAME_COMMA_RE.lastIndex = 0;
    while (!name && (m = NAME_COMMA_RE.exec(seg)) !== null) if (isName(m[1])) name = m[1];
  }
  if (name) reasons.push("first-name greeting");
  if (WELCOME_BACK_RE.test(text)) reasons.push("welcome back");
  if (re.test(text)) reasons.push("their basket, items or picks for them");
  return {
    personalised: reasons.length > 0,
    reasons,
    name,
    // weaker hint only: talks to the reader ("your", "you") without anything specific to them
    hint: reasons.length === 0 && WEAK_RE.test(text),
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

// ---- All signals --------------------------------------------------------------------------------------
export function pushSignals(title, body, { personalisedRe } = {}) {
  const t = title || "", b = body || "";
  const text = t && b ? `${t} ${b}` : t || b;
  return {
    discount: detectDiscount(text),
    promo: detectPromoCode(text),
    personal: detectPersonalised(t, b, personalisedRe),
    events: eventsIn(text),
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
