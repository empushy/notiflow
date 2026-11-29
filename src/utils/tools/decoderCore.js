// Push Decoder inference: scikit-learn TfidfVectorizer + LogisticRegression, re-implemented for the browser.
// Pure ES module, so Node can import it too: `node scripts/tools/check_decoder.js` checks the model's test vectors.
//
// Model file: /tools/data/decoder-model.json, exported by insights:
//   { version, labels: {offer_type: [...], discount: [...]}, vocab: {term: index}, idf: [...],
//     tokenizer: {rules?, lowercase, token?, ngram: [1, 2], token_pattern?, strip_accents?, stop_words?, sublinear_tf?, norm?, use_idf?, binary?},
//     models: {offer_type: {classes, coef: [[...]], intercept: [...], multi_class?}, discount: {...}},
//     test_vectors: [{text, expected: {offer_type: "label" | {label, proba}, ...}, terms?}] }
// Defaults follow scikit-learn's: token_pattern (?u)\b\w\w+\b, smooth idf (taken from the file), l2 norm,
// raw term counts, multinomial softmax (one coef row = binary, sigmoid).

const DEFAULT_PATTERN = "(?u)\\b\\w\\w+\\b";
// Python's Unicode \w: letters, numbers and underscore.
const WORD_RUN = /[\p{L}\p{N}_]+/gu;

function stripAccents(s) {
  return s.normalize("NFKD").replace(/\p{M}/gu, "");
}

export function tokenize(text, tk = {}) {
  tk = tk || {};
  let s = String(text || "");
  // Insights' normalisation rules (numbers, prices, links... -> placeholder words), applied in order before lowercasing.
  (tk.rules || []).forEach((r) => {
    const flags = (r.flags || "").replace(/g/g, "") + "g";
    s = s.replace(new RegExp(r.pattern, flags), r.replace);
  });
  if (tk.lowercase !== false) s = s.toLowerCase();
  if (tk.strip_accents === "unicode" || tk.strip_accents === "ascii") s = stripAccents(s);
  let toks;
  const pat = tk.token || tk.token_pattern || DEFAULT_PATTERN;
  if (tk.token) {
    toks = s.match(new RegExp(tk.token, "g")) || [];
  } else if (pat === DEFAULT_PATTERN) {
    toks = (s.match(WORD_RUN) || []).filter((t) => Array.from(t).length >= 2);
  } else {
    const src = pat.replace(/^\(\?u\)/, "").replace(/\\w/g, "[\\p{L}\\p{N}_]");
    const re = new RegExp(src, "gu");
    toks = [];
    let m;
    while ((m = re.exec(s)) !== null) {
      toks.push(m[1] != null ? m[1] : m[0]);
      if (m[0] === "") re.lastIndex++;
    }
  }
  if (tk.stop_words && tk.stop_words.length) {
    const stop = new Set(tk.stop_words);
    toks = toks.filter((t) => !stop.has(t));
  }
  const ng = tk.ngram || tk.ngram_range || [1, 1];
  const out = [];
  const joiner = tk.bigram_joiner != null ? tk.bigram_joiner : " ";
  for (let n = ng[0]; n <= ng[1]; n++) {
    for (let i = 0; i + n <= toks.length; i++) out.push(toks.slice(i, i + n).join(joiner));
  }
  return out;
}

// Sparse TF-IDF vector: {index: weight}
export function vectorize(model, text) {
  const tk = model.tokenizer || {};
  const counts = {};
  tokenize(text, tk).forEach((term) => {
    const idx = model.vocab[term];
    if (idx == null) return;
    counts[idx] = (counts[idx] || 0) + 1;
  });
  const vec = {};
  let norm2 = 0;
  let normAbs = 0;
  Object.keys(counts).forEach((k) => {
    let tf = counts[k];
    if (tk.binary) tf = 1;
    else if (tk.sublinear_tf) tf = 1 + Math.log(tf);
    const w = tf * (tk.use_idf === false || !model.idf ? 1 : model.idf[k]);
    vec[k] = w;
    norm2 += w * w;
    normAbs += Math.abs(w);
  });
  const norm = tk.norm === undefined ? "l2" : tk.norm;
  const d = norm === "l2" ? Math.sqrt(norm2) : norm === "l1" ? normAbs : 0;
  if (d > 0) Object.keys(vec).forEach((k) => (vec[k] /= d));
  return vec;
}

function dot(row, vec) {
  let s = 0;
  if (Array.isArray(row)) {
    for (const k in vec) s += (row[k] || 0) * vec[k];
  } else if (row && row.i) {
    // optional sparse row {i: [indices], v: [values]}
    if (!row._map) {
      row._map = {};
      for (let j = 0; j < row.i.length; j++) row._map[row.i[j]] = row.v[j];
    }
    for (const k in vec) s += (row._map[k] || 0) * vec[k];
  }
  return s;
}

const sigmoid = (z) => 1 / (1 + Math.exp(-z));

function predictOne(m, vec) {
  const scores = m.coef.map((row, r) => dot(row, vec) + (m.intercept ? m.intercept[r] || 0 : 0));
  let probs;
  if (scores.length === 1 && m.classes.length === 2) {
    const p1 = sigmoid(scores[0]);
    probs = [1 - p1, p1];
  } else if (m.multi_class === "ovr") {
    probs = scores.map(sigmoid);
    const sum = probs.reduce((a, b) => a + b, 0) || 1;
    probs = probs.map((p) => p / sum);
  } else {
    const mx = Math.max(...scores);
    const ex = scores.map((s) => Math.exp(s - mx));
    const tot = ex.reduce((a, b) => a + b, 0);
    probs = ex.map((e) => e / tot);
  }
  let best = 0;
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
  return {
    label: m.classes[best],
    proba: probs[best],
    probs: m.classes.map((c, i) => ({ label: c, proba: probs[i] })).sort((a, b) => b.proba - a.proba),
  };
}

export function predict(model, text) {
  const vec = vectorize(model, text);
  const out = { matched_terms: Object.keys(vec).length };
  Object.keys(model.models || {}).forEach((name) => {
    out[name] = predictOne(model.models[name], vec);
  });
  return out;
}

// Checks the model against its own test_vectors. Returns {total, passed, failures: [...]}.
export function selfTest(model, tol = 1e-3) {
  const res = { total: 0, passed: 0, failures: [] };
  (model.test_vectors || []).forEach((t, i) => {
    const got = predict(model, t.text);
    Object.keys(t.expected || {}).forEach((name) => {
      res.total++;
      const exp = t.expected[name];
      const g = got[name];
      const expLabel = exp && typeof exp === "object" ? exp.label : exp;
      const expP = exp && typeof exp === "object" ? (exp.proba != null ? exp.proba : exp.p) : null;
      const ok = g && String(g.label) === String(expLabel) && (expP == null || Math.abs(g.proba - expP) <= tol);
      if (ok) res.passed++;
      else res.failures.push({ index: i, model: name, expected: exp, got: g ? { label: g.label, proba: g.proba } : null });
    });
  });
  return res;
}
