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
