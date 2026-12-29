// Search miss helpers (audit 2026-12-29, C2). Pure, so `node --test` can import it.

// The words of a push search as a brand name, for "Request this brand" and the coverage link on a miss: no quotes,
// no wildcards, spaces collapsed, at most 80 characters (the request API's limit). "*" (a brand's latest) gives "".
export function searchTerm(q) {
  return String(q || "")
    .replace(/["*?]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

// The coverage page for a term: /coverage?q=<term>, or /coverage with nothing to check.
export function coverageHref(term) {
  const t = searchTerm(term);
  return t ? `/coverage?q=${encodeURIComponent(t)}` : "/coverage";
}
