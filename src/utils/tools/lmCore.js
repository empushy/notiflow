// The push tagger's pure logic (no React, no ONNX): BERT WordPiece tokenizer (uncased, same output as Hugging Face's
// BertTokenizerFast for all-MiniLM-L6-v2), sliding windows, BIO decoding into character spans, and the mapping from
// spans to the detector Result (detectors.js). The worker (pushTaggerWorker.js) runs the ONNX model in between.
// Node can import this file: scripts/tools/check_tagger.mjs checks it against Python test vectors.

// ---- Tokenizer ---------------------------------------------------------------------------------------
const CJK = [[0x4e00, 0x9fff], [0x3400, 0x4dbf], [0x20000, 0x2a6df], [0x2a700, 0x2b73f], [0x2b740, 0x2b81f],
  [0x2b820, 0x2ceaf], [0xf900, 0xfaff], [0x2f800, 0x2fa1f]];
const isCjk = (cp) => CJK.some(([a, b]) => cp >= a && cp <= b);
const isWs = (ch) => ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || /\p{Zs}/u.test(ch);
const isControl = (ch) => !(ch === "\t" || ch === "\n" || ch === "\r") && /\p{C}/u.test(ch);
const isPunct = (ch) => {
  const cp = ch.codePointAt(0);
  if ((cp >= 33 && cp <= 47) || (cp >= 58 && cp <= 64) || (cp >= 91 && cp <= 96) || (cp >= 123 && cp <= 126)) return true;
  return /\p{P}/u.test(ch);
};

export function loadVocab(txt) {
  const vocab = new Map();
  String(txt).split(/\r?\n/).forEach((w, i) => {
    if (w !== "" || i === 0) vocab.set(w, i);
  });
  return vocab;
}

// Words with offsets: [{chars: [{c, s, e}]}], s/e are UTF-16 offsets into the original text.
function basicWords(text) {
  const words = [];
  let cur = null;
  const flush = () => {
    if (cur && cur.length) words.push(cur);
    cur = null;
  };
  let o = 0;
  for (const ch of text) {
    const s = o, e = o + ch.length;
    o = e;
    const cp = ch.codePointAt(0);
    if (cp === 0 || cp === 0xfffd || isControl(ch)) continue;
    if (isWs(ch)) {
      flush();
      continue;
    }
    if (isCjk(cp)) {
      flush();
      words.push([{ c: ch, s, e }]);
      continue;
    }
    const norm = ch.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
    for (const n of norm) {
      if (isPunct(n)) {
        flush();
        words.push([{ c: n, s, e }]);
      } else {
        (cur = cur || []).push({ c: n, s, e });
      }
    }
  }
  flush();
  return words;
}

// -> {ids: [...], offsets: [[s, e], ...], cont: [bool]} (no [CLS]/[SEP]); cont = "##" piece.
export function wordpiece(vocab, text) {
  const ids = [], offsets = [], cont = [];
  const unk = vocab.get("[UNK]");
  for (const w of basicWords(text)) {
    if (w.length > 100) {
      ids.push(unk); offsets.push([w[0].s, w[w.length - 1].e]); cont.push(false);
      continue;
    }
    const pieces = [];
    let start = 0, bad = false;
    while (start < w.length) {
      let end = w.length, found = null;
      while (start < end) {
        let sub = w.slice(start, end).map((x) => x.c).join("");
        if (start > 0) sub = "##" + sub;
        if (vocab.has(sub)) {
          found = [vocab.get(sub), start, end];
          break;
        }
        end--;
      }
      if (!found) {
        bad = true;
        break;
      }
      pieces.push(found);
      start = found[2];
    }
    if (bad) {
      ids.push(unk); offsets.push([w[0].s, w[w.length - 1].e]); cont.push(false);
      continue;
    }
    for (const [id, a, b] of pieces) {
      ids.push(id); offsets.push([w[a].s, w[b - 1].e]); cont.push(a > 0);
    }
  }
  return { ids, offsets, cont };
}

// Sliding windows over the pieces: each window is [CLS] + up to (maxLen - 2) pieces + [SEP].
export function windows(n, maxLen = 64, overlap = 16) {
  const size = maxLen - 2, out = [];
  if (n <= size) return [[0, n]];
  for (let a = 0; ; a += size - overlap) {
    const b = Math.min(n, a + size);
    out.push([a, b]);
    if (b >= n) break;
  }
  return out;
}

// ---- Joining title + message (the model was trained on "Title. Message") ------------------------------------------
export function joinFields(title, body) {
  const t = String(title || "").trim(), b = String(body || "").trim();
  if (!t) return { text: b, bodyAt: 0, titleLen: 0 };
  if (!b) return { text: t, bodyAt: t.length + 1, titleLen: t.length };
  const sep = /[.!?…:]$/.test(t) ? " " : ". ";
  return { text: t + sep + b, bodyAt: t.length + sep.length, titleLen: t.length };
}

// ---- Decoding ------------------------------------------------------------------------------------------
const softmax = (row) => {
  const m = Math.max(...row);
  const ex = row.map((v) => Math.exp(v - m));
  const s = ex.reduce((a, b) => a + b, 0);
  return ex.map((v) => v / s);
};

const EDGE = /[\s.,!?;:'"‘’“”()[\]\-–—…]/;

// probs: per piece [nTags] (already merged over windows); tags: ["O", "B-x", "I-x", ...].
// Returns spans [{start, end, label, score}] in joined-text offsets, extended to whole words.
export function decodeSpans(text, pieces, probs, tags, minScore = 0.5) {
  const n = pieces.ids.length, lab = [], conf = [];
  for (let i = 0; i < n; i++) {
    let best = 0;
    for (let k = 1; k < probs[i].length; k++) if (probs[i][k] > probs[i][best]) best = k;
    lab.push(tags[best]);
    conf.push(probs[i][best]);
  }
  // a word takes the label of its first piece
  for (let i = 1; i < n; i++) {
    if (pieces.cont[i]) {
      const prev = lab[i - 1];
      lab[i] = prev === "O" ? "O" : "I-" + prev.slice(2);
    }
  }
  const spans = [];
  let i = 0;
  while (i < n) {
    if (lab[i] === "O") {
      i++;
      continue;
    }
    const L = lab[i].slice(2);
    let j = i + 1;
    while (j < n && lab[j] === "I-" + L) j++;
    const sc = conf.slice(i, j).reduce((a, b) => a + b, 0) / (j - i);
    let a = pieces.offsets[i][0], z = pieces.offsets[j - 1][1];
    // no quotes or sentence punctuation at the edges ("'xmas'" -> "xmas", "today." -> "today")
    while (a < z && EDGE.test(text[a])) a++;
    while (z > a && EDGE.test(text[z - 1])) z--;
    // no leading article or trailing function word ("a 50% sale" -> "50% sale", "Spring is" -> "Spring")
    let m;
    while ((m = /^(?:a|an|the)\s+/i.exec(text.slice(a, z))) && a + m[0].length < z) a += m[0].length;
    while ((m = /\s+(?:is|are|the|a|an|and|to|for|of|on|in|at)$/i.exec(text.slice(a, z))) && m.index > 0) z = a + m.index;
    const s = text.slice(a, z);
    const bad =
      // a bare percentage ("100%", "%") is not a discount without "off"/"sale" around it; >95% never is
      (L === "discount" && (/^\d*\s?%$/.test(s) || /\b(?:9[6-9]|\d{3,})\s?%/.test(s))) ||
      // one-word calls to action or curiosity ("See", "Stock") are noise
      ((L === "cta" || L === "curiosity") && !/\s/.test(s));
    if (sc >= minScore && z > a && !bad) spans.push({ start: a, end: z, label: L, score: sc });
    i = j;
  }
  return spans.map((s) => ({ ...s, text: text.slice(s.start, s.end) }));
}

// logits: Float32Array per window [len x nTags] with [CLS]/[SEP]; merges windows (later window wins past overlap/2).
export function mergeWindowLogits(n, wins, logitsPerWin, nTags, overlap = 16) {
  const probs = new Array(n);
  wins.forEach(([a, b], w) => {
    const L = logitsPerWin[w];
    for (let i = a; i < b; i++) {
      if (probs[i] && w > 0 && i - a < overlap / 2) continue;
      const row = Array.from(L.subarray((i - a + 1) * nTags, (i - a + 2) * nTags));
      probs[i] = softmax(row);
    }
  });
  return probs;
}

// Runs the model over text (any length, in windows) -> spans. ort = onnxruntime-web module, session = its
// InferenceSession, meta = push-tagger.json, vocab = loadVocab(). Shared by the worker and the Node checks.
export async function runTagger(ort, session, meta, vocab, text, raw = null) {
  const pieces = wordpiece(vocab, text);
  const n = pieces.ids.length;
  if (!n) return [];
  const cls = vocab.get("[CLS]"), sep = vocab.get("[SEP]"), nTags = meta.tags.length;
  const wins = windows(n, meta.max_len, meta.overlap);
  const logits = [];
  for (const [a, b] of wins) {
    const ids = [cls, ...pieces.ids.slice(a, b), sep];
    const L = ids.length;
    const feeds = {
      input_ids: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, L]),
      attention_mask: new ort.Tensor("int64", new BigInt64Array(L).fill(1n), [1, L]),
    };
    const out = await session.run(feeds);
    logits.push(out[session.outputNames[0]].data);
    if (raw) raw.push({ ids, logits: out[session.outputNames[0]].data });
  }
  const probs = mergeWindowLogits(n, wins, logits, nTags, meta.overlap);
  return decodeSpans(text, pieces, probs, meta.tags, meta.min_score);
}

// ---- Spans -> detector Result (detectors.js) ------------------------------------------------------------
// Model labels -> the detector's span labels. free_shipping keeps the rules' name "offer".
export const LABEL_TO_SPAN = { free_shipping: "offer" };

function headlinePct(spans) {
  const ns = spans.flatMap((s) => [...s.text.matchAll(/(\d{1,2})\s?%/g)].map((m) => parseInt(m[1], 10))).filter((n) => n >= 1 && n <= 95);
  return ns.length ? Math.max(...ns) : null;
}
function offerTypeOf(disc, ship) {
  const t = disc.map((s) => s.text).join(" ");
  if (/\bbogof?\b|buy\s+(?:one|1)|\b[234]\s+for\s+[123]\b|\b1\s?\+\s?1\b|b1g1/i.test(t)) return "bogo";
  if (/%|half/i.test(t)) return "percentage";
  if (/[€£$]|\d\s?(?:eur|euro)/i.test(t)) return "flat";
  if (disc.length) return "percentage";
  if (ship.length) return "free_shipping";
  return "none";
}
const PERSONAL_KIND = (txt) =>
  /welcome\s+back|missed\s+you|see\s+you\s+back/i.test(txt)
    ? "welcome_back"
    : /\byou|your|for you|picked|recommend/i.test(txt)
      ? "their_items"
      : "first_name";
const REASONS = { first_name: "first-name greeting", welcome_back: "welcome back", their_items: "their basket, items or picks for them" };
const EVENT_NAMES = [
  ["Black Friday", /black\s*fri|\bbf\b|black\s*week/i], ["Cyber Monday", /cyber/i], ["Christmas", /christmas|xmas|festive|santa|noel|holiday/i],
  ["Boxing Day", /boxing/i], ["New Year / January sales", /new\s*year|january|jan\b/i], ["Valentine's Day", /valentine/i],
  ["Mother's Day", /mother/i], ["Father's Day", /father/i], ["Easter", /easter/i], ["Halloween", /hallowe/i],
  ["Singles' Day", /singles|11\.11/i], ["Back to school", /school/i], ["Summer sale", /summer/i],
];

// spans: joined-text spans from decodeSpans. Returns {labels, spans} like rulesDetector.detect().
// ruleSpans (optional): the rules' field spans (detectors.js); a rule span is kept where the model has no span of the
// same label over it (the model's span wins where both found it, e.g. the code token "xmas" over "Use 'xmas'").
export function toResult(title, body, spans, ruleSpans = null) {
  const { titleLen, bodyAt } = joinFields(title, body);
  const t = String(title || "").trim(), b = String(body || "").trim();
  const joined = joinFields(title, body).text;
  const out = [];
  for (const s of spans) {
    // a bare "you"/"your" is not personalisation (the hint covers it)
    if (s.label === "personalised" && /^(?:(?:see|thank|thanks)\s+)?(?:you|your|yours)$/i.test(s.text)) continue;
    const after = joined.slice(s.end, s.end + 40);
    // "Only 10% of tickets left" is scarcity, not a discount
    if (s.label === "discount" && /^\s+of\s+(?:the\s+)?\w+\s+(?:left|remaining|gone|sold|claimed)\b/i.test(after)) continue;
    // "Use APPLE PAY": a capitalised name, not a code
    if (s.label === "promo_code" && /^\s+[A-Z]{2,}\b/.test(after)) continue;
    const label = LABEL_TO_SPAN[s.label] || s.label;
    const kind = s.label === "free_shipping" ? "free_shipping" : s.label === "personalised" ? PERSONAL_KIND(s.text) : undefined;
    const push = (field, src, a, z) => {
      if (z > a) out.push({ field, start: a, end: z, label, text: src.slice(a, z), kind, score: s.score });
    };
    if (t && s.start < titleLen) push("title", t, s.start, Math.min(s.end, titleLen));
    if (b && s.end > bodyAt) push("body", b, Math.max(0, s.start - bodyAt), s.end - bodyAt);
  }
  for (const r of ruleSpans || []) {
    const clash = out.some((m) => m.label === r.label && m.field === r.field && m.start < r.end && m.end > r.start);
    if (!clash) out.push({ ...r, rule: true });
  }
  out.sort((x, y) => (x.field === y.field ? x.start - y.start : x.field === "title" ? -1 : 1));
  const by = (l) => out.filter((x) => x.label === l);
  const disc = by("discount"), ship = by("offer"), pers = by("personalised"), codes = by("promo_code"), seas = by("seasonal");
  const kinds = new Set(pers.map((x) => x.kind));
  const reasons = ["first_name", "welcome_back", "their_items"].filter((k) => kinds.has(k)).map((k) => REASONS[k]);
  const allText = `${t} ${b}`;
  const events = [];
  for (const s of seas) {
    const e = EVENT_NAMES.find(([, re]) => re.test(s.text));
    const name = e ? e[0] : s.text.replace(/^(?:happy|merry)\s+/i, "").replace(/^\w/, (c) => c.toUpperCase());
    if (!events.includes(name)) events.push(name);
  }
  const pct = headlinePct(disc);
  return {
    labels: {
      personalised: reasons.length > 0,
      discount: disc.length > 0,
      promo_code: codes.length > 0,
      seasonal: events,
      offer_type: offerTypeOf(disc, ship),
      headline_pct: pct,
      pct_named: pct != null || disc.some((x) => /half/i.test(x.text)),
      up_to: disc.some((x) => /up\s*to/i.test(x.text)) || /up\s*to\s+(?:an?\s+)?(?:extra\s+)?\d{1,2}\s?%/i.test(allText),
      code: codes.length ? codes[0].text.replace(/^['"‘’“”]+|['"‘’“”]+$/g, "") : null,
      personal_reasons: reasons,
      personal_hint: reasons.length === 0 && /\b(?:your|you|yours)\b/i.test(allText),
      urgency: by("urgency").length > 0,
      cta: by("cta").length > 0,
      free_shipping: ship.length > 0,
      curiosity: by("curiosity").length > 0,
      social_proof: by("social_proof").length > 0,
      reward: by("reward").length > 0,
    },
    spans: out,
  };
}

// The wording signals the rules can't see, for a short list under the highlights: [{label, name, texts}].
export const SIGNAL_NAMES = { urgency: "Urgency", cta: "Call to action", social_proof: "Social proof", reward: "Reward", curiosity: "Curiosity" };
export function signalList(det) {
  if (!det || !Array.isArray(det.spans)) return [];
  return Object.keys(SIGNAL_NAMES)
    .map((label) => ({ label, name: SIGNAL_NAMES[label], texts: [...new Set(det.spans.filter((x) => x.label === label).map((x) => x.text))] }))
    .filter((x) => x.texts.length);
}

// The rules' structured reading (headline %, offer type, "up to") over the model's, when the rules found one.
export function withRuleLabels(r, rules) {
  const L = r.labels, R = rules.labels;
  if (R.headline_pct != null) L.headline_pct = R.headline_pct;
  if (R.offer_type && R.offer_type !== "none") L.offer_type = R.offer_type;
  L.up_to = L.up_to || !!R.up_to;
  L.pct_named = L.pct_named || !!R.pct_named;
  if (!L.code && R.code) L.code = R.code;
  return r;
}
