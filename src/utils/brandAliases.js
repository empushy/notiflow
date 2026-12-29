// Brand aliases and duplicate names (audit 2026-12-29, item C2). Pure, so `node --test` can import it.
// - ALIASES: what people type -> the name we track (Penneys is Primark's name in Ireland).
// - DUPLICATES: one brand that shows under two names in our data (Irish Times / The Irish Times). Pickers and the
//   coverage check show one row; a brand filter matches every name of the brand.
// Keys are folded (accents off, lower case, "&" -> "and", punctuation to spaces). Add new rows here, nowhere else.

export const ALIASES = {
  penneys: "Primark",
  "penneys ie": "Primark",
};

// canonical name -> other names of the same brand in our data
export const DUPLICATES = {
  "The Irish Times": ["Irish Times"],
};

export function foldName(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\.(com|ie|co\.uk|co|net|org)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// folded variant -> canonical name (aliases and duplicates together)
const LOOKUP = (() => {
  const m = new Map();
  for (const [k, v] of Object.entries(ALIASES)) m.set(foldName(k), v);
  for (const [canon, others] of Object.entries(DUPLICATES)) {
    m.set(foldName(canon), canon);
    for (const o of others) m.set(foldName(o), canon);
  }
  return m;
})();

// The name we track for what was typed, or null when it is not an alias or a duplicate.
export function canonicalName(text) {
  return LOOKUP.get(foldName(text)) || null;
}

// True when `text` is an alias in the strict sense (a different name, e.g. Penneys), not a duplicate spelling.
export function isAlias(text) {
  return Object.keys(ALIASES).some((k) => foldName(k) === foldName(text));
}

// The text to send to a search: the canonical name for an alias or duplicate, else the text itself.
export function resolveQuery(text) {
  return canonicalName(text) || String(text || "").trim();
}

// Every name of a brand (canonical first), for brand filters that must match both spellings.
export function brandNames(name) {
  const canon = canonicalName(name) || name;
  return [canon, ...(DUPLICATES[canon] || [])];
}

// One key per brand: two spellings of the same brand share it.
export function brandKey(name) {
  const canon = canonicalName(name);
  return foldName(canon || name);
}

// Canonical names whose alias or duplicate spelling starts with the typed text (from 3 letters), so "penn" also finds
// Primark while the visitor is still typing. Never the text's own canonical twice.
export function aliasTargets(text) {
  const q = foldName(text);
  if (q.length < 3) return [];
  const out = [];
  for (const [k, canon] of LOOKUP) {
    if (k.startsWith(q) && foldName(canon) !== q && !out.includes(canon)) out.push(canon);
  }
  return out;
}

// Drop the second spelling of a brand from a list of {name, slug, ...} rows; the canonical spelling wins its place
// when both are present. Order is otherwise kept.
export function dedupeBrands(rows) {
  const out = [];
  const at = new Map();
  for (const r of rows || []) {
    const name = typeof r === "string" ? r : r?.name;
    if (!name) continue;
    const key = brandKey(name);
    if (!at.has(key)) {
      at.set(key, out.length);
      out.push(r);
    } else if (canonicalName(name) === name) {
      out[at.get(key)] = r;
    }
  }
  return out;
}

// Wrap a typeahead `search(text) -> Promise<rows>` so aliases and duplicates are handled: the text is searched as
// typed, plus each alias target (e.g. "penn" -> Primark); results are merged, alias targets first, and deduped.
export async function searchWithAliases(search, text) {
  const targets = aliasTargets(text);
  const lists = await Promise.all([search(text), ...targets.map((t) => Promise.resolve(search(t)).catch(() => []))]);
  const [own, ...extra] = lists.map((l) => l || []);
  const wanted = new Set(targets.map(foldName));
  // flagged, so the picker's letter filter keeps them ("penn" does not appear in "Primark")
  const fromAlias = extra.flat().filter((r) => wanted.has(foldName(r?.name))).map((r) => ({ ...r, alias: true }));
  return dedupeBrands([...fromAlias, ...own]);
}
