// "Do you track my rivals?" (/coverage; VITE_FEATURE_COVERAGE_CHECK, default off). API: /web/coverage (its own flag).
// The API answers yes/no, the channels and the month each starts; never a total or a count. Pure helpers + fetches,
// so node --test can import this file.

export const MARKETS = [
  ["IE", "Ireland"], ["GB", "United Kingdom"], ["FR", "France"], ["DE", "Germany"], ["ES", "Spain"], ["IT", "Italy"],
  ["NL", "Netherlands"], ["BE", "Belgium"], ["PL", "Poland"], ["AT", "Austria"], ["CH", "Switzerland"],
  ["SE", "Sweden"], ["DK", "Denmark"], ["PT", "Portugal"], ["US", "United States"], ["other", "Somewhere else"],
];

// Same text the API stores with the request (services/coverage.CONSENT_TEXT).
export const CONSENT_TEXT = "NotiFlow may email me about this request. My email is used for this request only.";

// One line per channel: "Mobile push, since February 2025".
export function channelLines(brand) {
  return (brand?.channels || []).map((c) => `${c.label}, since ${c.since_label}`);
}

// A "no" for a brand we hold history for but have nothing recent from. The API sends `archive` only with its
// COVERAGE_ARCHIVE_ENABLED flag on (default off): "Mobile push, in our archive to July 2024".
export function archiveLines(answer) {
  if (!answer || answer.found) return [];
  return (answer.archive || []).map((c) => `${c.label}, in our archive to ${c.until_label}`);
}

// Footnote under a "yes": a "since" month is the first in our archive and the run may have gaps (2026-12-22). The API
// sends `archive_note` only with the same COVERAGE_ARCHIVE_ENABLED flag on (default off); no new flag.
export const ARCHIVE_NOTE = "Months are the first in our archive; some brands have gaps.";

export function archiveNote(answer) {
  return answer?.found && answer.archive_note === true ? ARCHIVE_NOTE : "";
}

export function headline(answer) {
  if (!answer) return "";
  if (answer.found) return `Yes, we track ${answer.brand.name}.`;
  if (archiveLines(answer).length && answer.brand?.name) return `We have ${answer.brand.name} in our archive, but nothing recent.`;
  return `We don't track ${answer.query} yet.`;
}

async function getJson(apiUrl, path, fetchImpl) {
  const r = await fetchImpl(`${apiUrl}${path}`);
  if (r.status === 429) throw Object.assign(new Error("too_many"), { status: 429 });
  if (!r.ok) throw Object.assign(new Error(`coverage ${r.status}`), { status: r.status });
  return r.json();
}

export function checkBrand(apiUrl, q, fetchImpl = globalThis.fetch) {
  return getJson(apiUrl, `/web/coverage/check?q=${encodeURIComponent(q)}`, fetchImpl);
}

// Persona re-run 2026-12-29 item 1 (S1, COVERAGE_SEARCH): Ctrl+K and Search read the same source as /coverage,
// GET /web/coverage/search?q= -> {brands: [brand row], alias_of, miss} (api engineer/coverage-1229). null when the
// route is missing (404, api not deployed yet) or unreachable: callers then fall back to their local brand list.
export async function searchCoverage(apiUrl, q, fetchImpl = globalThis.fetch) {
  const text = String(q || "").trim();
  if (text.length < 2) return null;
  try {
    const body = await getJson(apiUrl, `/web/coverage/search?q=${encodeURIComponent(text)}`, fetchImpl);
    return body && typeof body === "object" && Array.isArray(body.brands) ? body : null;
  } catch {
    return null;
  }
}

// One result row per brand, in /coverage's words: channel + since ("Mobile push, since December 2026"), the thin
// history line only when thin, and the alias ("Penneys -> Primark"). `to`: the brand page when the API has a push
// page (key), else /coverage for that name.
export function coverageResults(body, query = "") {
  if (!body || !Array.isArray(body.brands)) return { brands: [], alias: "", miss: null };
  const alias = body.alias_of ? `${String(query).trim()} -> ${body.alias_of}` : "";
  const brands = body.brands
    .filter((b) => b && typeof b.name === "string" && b.name.trim())
    .map((b) => ({
      name: b.name,
      slug: b.slug || "",
      key: b.key ?? null,
      market: b.market?.label || "",
      channels: channelLines(b).join(" · "),
      history: b.history?.thin_history && typeof b.history.line === "string" ? b.history.line : "",
      alias: alias && b.name === body.alias_of ? alias : "",
      to: b.key ? `/watch/${b.slug || b.key}` : `/coverage?q=${encodeURIComponent(b.name)}`,
    }));
  const m = body.miss;
  const miss =
    !brands.length && m
      ? {
          headline: `We don't track ${m.query || String(query).trim()} yet.`,
          similar: (m.similar || []).filter((s) => s && s.name).slice(0, 8),
        }
      : null;
  return { brands, alias, miss };
}

export async function suggestBrands(apiUrl, q, fetchImpl = globalThis.fetch) {
  const body = await getJson(apiUrl, `/web/coverage/suggest?q=${encodeURIComponent(q || "")}`, fetchImpl);
  return (body.brands || []).slice(0, 8);
}

// `page` says where the request was made ("coverage" or "search", audit 2026-12-29); an API that does not know the
// field ignores it.
export async function askToAdd(apiUrl, { brand, market, email, consent, query, honeypot, page }, fetchImpl = globalThis.fetch) {
  const r = await fetchImpl(`${apiUrl}/web/coverage/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ brand, market, email: email || undefined, consent: Boolean(consent), query, company_site: honeypot || undefined, page: page || undefined }),
  });
  if (r.ok) return { ok: true };
  let msg = "";
  try {
    msg = (await r.json()).error || "";
  } catch {
    msg = "";
  }
  throw Object.assign(new Error(msg || `request ${r.status}`), { status: r.status, code: msg });
}

export function requestErrorText(err) {
  if (err?.status === 429) return "Too many requests from here. Please try again later.";
  const c = String(err?.code || "");
  if (c.includes("consent")) return "Tick the box to leave your email, or clear the email field.";
  if (c.includes("email")) return "That email doesn't look right.";
  if (c.includes("market")) return "Please pick a market.";
  if (c.includes("brand")) return "Please enter a brand name.";
  return "Couldn't send your request. Please try again.";
}
