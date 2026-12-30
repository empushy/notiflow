// "Do you track my rivals?" (/coverage; VITE_FEATURE_COVERAGE_CHECK, default off). API: /web/coverage (its own flag).
// The API answers yes/no, the channels and the month each starts; never a total or a count. Pure helpers + fetches,
// so node --test can import this file.
import { EMAIL_ADDING, EMAIL_LIVE, RUN4_WEB } from "../flags.js";

// Run 4 (Aoife, EMAIL_ADDING; growth REPLY-2026-12-30-run4-growth B1): brands on the email capture list. While a brand
// has no email channel yet, /coverage and the bulk table say "Email: being added". Each entry drops itself 30 days
// after `since`, so no stale promise stays up; once the first emails arrive the email channel shows instead.
export const EMAIL_BEING_ADDED = [
  { slugs: ["zara"], since: "2026-12-30" },
  { slugs: ["asos"], since: "2026-12-30" },
  { slugs: ["primark", "penneys"], since: "2026-12-30" },
  { slugs: ["brown-thomas", "brownthomas"], since: "2026-12-30" },
];
export const EMAIL_ADDING_DAYS = 30;
const slugOf = (s) => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function emailBeingAdded(brand, now = Date.now()) {
  if (!EMAIL_ADDING || !brand) return false;
  if ((brand.channels || []).some((c) => c.channel === "email")) return false;
  // run 5 item 8 (EMAIL_LIVE): the API's own word wins when it sends one (CONTRACT-2026-12-30-run5 W2)
  if (EMAIL_LIVE && apiEmailStatus(brand)) return apiEmailStatus(brand) === "collecting";
  const keys = [slugOf(brand.slug), slugOf(brand.name)];
  const hit = EMAIL_BEING_ADDED.find((e) => e.slugs.some((s) => keys.includes(s)));
  if (!hit) return false;
  return now < Date.parse(`${hit.since}T00:00:00Z`) + EMAIL_ADDING_DAYS * 86400000;
}
export const emailAddingLine = (name) => `We're adding ${name}'s email now. Its push figures are live today.`;

// Run 5 item 8 (EMAIL_LIVE): one email word per tracked brand, the same on /coverage, the bulk table and the CSV.
//   live        the brand has an email channel (its month shows instead)
//   collecting  capture is running, figures not shown yet: "Being added" (the API's email_status, else the list above)
//   none        no email for this brand yet: "Not tracked yet" (never a bare dash next to another brand's "Being added")
export const EMAIL_STATUSES = ["live", "collecting", "none"];
// The API's word (CONTRACT-2026-12-30-run5 s4: live | being_added | none), as one of EMAIL_STATUSES; null when absent.
export function apiEmailStatus(brand) {
  const v = String(brand?.email_status || "").toLowerCase();
  if (v === "being_added") return "collecting";
  return EMAIL_STATUSES.includes(v) ? v : null;
}
export const EMAIL_WORDS = { collecting: "Being added", none: "Not tracked yet" };
export function emailStatus(brand, now = Date.now()) {
  if (!brand) return "none";
  if ((brand.channels || []).some((c) => c?.channel === "email")) return "live";
  if (EMAIL_LIVE && apiEmailStatus(brand)) return apiEmailStatus(brand);
  return emailBeingAdded(brand, now) ? "collecting" : "none";
}
// The API's email_expected_from (s4: sign-up day + 28 days) as a sentence; "" when absent or not a date.
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function emailExpectedText(brand) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(brand?.email_expected_from || ""));
  return m ? `Its email figures are expected from ${Number(m[3])} ${MON[Number(m[2]) - 1]} ${m[1]}.` : "";
}
export const EMAIL_NONE_LINE = "Email: not tracked yet. Its push figures are live today.";

// Aoife (run 5, RUN5_WEB): Primark / Penneys and Brown Thomas say plainly when their full pages start. The date is the
// API's preview end (until_label) when it sends one, else 23 Feb 2027 (12 weeks after their 1 Dec 2026 start).
const FULL_PAGE_SLUGS = ["primark", "penneys", "brown-thomas", "brownthomas"];
export const FULL_PAGE_FALLBACK = "23 Feb 2027";
export function fullPageLine(brand) {
  if (!brand) return "";
  const keys = [slugOf(brand.slug), slugOf(brand.name)];
  if (!FULL_PAGE_SLUGS.some((s) => keys.includes(s))) return "";
  const pre = (brand.channels || []).find((c) => c?.preview && c.until_label);
  return `Full brand pages for ${brand.name} start ${pre ? pre.until_label : FULL_PAGE_FALLBACK}.`;
}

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
  const body = await r.json();
  return RUN4_WEB ? displayNames(body) : body;
}

// Run 4 item 19 (Sinead): brand names as the brand writes them ("RTE News" -> "RTÉ News"), in every name or label
// field of a coverage answer. Search still matches either spelling on the API side.
const SPELLING = [[/\bRTE\b/g, "RTÉ"]];
export function displayName(name) {
  let s = String(name ?? "");
  for (const [re, to] of SPELLING) s = s.replace(re, to);
  return s;
}
export function displayNames(v, key = "") {
  if (Array.isArray(v)) return v.map((x) => displayNames(x, key));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, displayNames(x, k)]));
  return typeof v === "string" && /^(name|label|line|query|brand)$/.test(key) ? displayName(v) : v;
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
// brandPages (run 3 item 6, BRAND_PREVIEW): every tracked brand opens its brand page, push page or not.
export function coverageResults(body, query = "", { brandPages = false } = {}) {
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
      to: brandHref(b, { brandPages }),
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

// Where a tracked brand opens: its brand page (/watch/<slug>) when it has push figures or when brandPages is on
// (email-only and thin brands get a page from their coverage row), else /coverage for the name.
export function brandHref(b, { brandPages = false } = {}) {
  if (!b || !b.name) return "";
  const slug = b.slug || b.key;
  if (slug && (b.key || brandPages)) return `/watch/${slug}`;
  return `/coverage?q=${encodeURIComponent(b.name)}`;
}

// A brand page slug as a coverage query ("the-irish-times" -> "the irish times").
export const slugQuery = (slug) => String(slug || "").replace(/-+/g, " ").trim();

// Run 3 item 16 (ARCHIVE_VIEW): an archive-only answer (found false, archive months) opens the archive view.
export function archiveHref(answer) {
  if (!answer || answer.found || !(answer.archive || []).length) return "";
  const slug = answer.brand?.slug;
  return slug ? `/archive/${slug}` : "";
}

// GET /web/coverage/archive?slug= (api engineer/run3-1229, ARCHIVE_VIEW_ENABLED): how an archive-only brand pushed
// then (weekday shares, a per-day band, length band, traits, a year index). null when the route is missing or says no.
export async function fetchArchive(apiUrl, slug, fetchImpl = globalThis.fetch) {
  if (!slug) return null;
  try {
    const body = await getJson(apiUrl, `/web/coverage/archive?slug=${encodeURIComponent(slug)}`, fetchImpl);
    return body && typeof body === "object" && body.name ? body : null;
  } catch {
    return null;
  }
}

// GET /web/coverage/brand?slug= (api engineer/run3-1229, COVERAGE_BRAND_PAGE_ENABLED): the brand page payload for
// every tracked brand, {found, brand (the /check brand row), push {source, explore_key, market, card, line},
// email {source: brand | market, market, block, line} | null, archive: bool, alias_of}. Returns the brand row with
// `page: {push, email, archive}` attached, or null (404 = not tracked, or the route is not deployed yet).
export async function fetchCoverageBrand(apiUrl, slug, fetchImpl = globalThis.fetch) {
  if (!slug) return null;
  try {
    const body = await getJson(apiUrl, `/web/coverage/brand?slug=${encodeURIComponent(slug)}`, fetchImpl);
    if (!body || !body.found || !body.brand || !body.brand.name) return null;
    return { ...body.brand, page: { push: body.push || null, email: body.email || null, archive: !!body.archive } };
  } catch {
    return null;
  }
}

// Run 4 item 14: the light archive view {length, traits [{label, level}], week} as plain lines (bands and words only).
export function archiveLightLines(light) {
  if (!light || typeof light !== "object") return [];
  const out = [];
  if (light.length) out.push(`Typical length: ${light.length}`);
  const traits = (light.traits || []).filter((t) => t && t.label && t.level);
  if (traits.length) out.push(traits.map((t) => `${t.label}: ${t.level}`).join(" \u00b7 "));
  if (light.week) out.push(String(light.week).charAt(0).toUpperCase() + String(light.week).slice(1));
  return out;
}

// Run 4 item 1 (RUN4_WEB): a quiet brand with an archive entry comes back with push.source "archive" and
// push.archive {period, source, figures | light, line}. Returns that block with the page line, else null.
export function pushArchive(brand) {
  if (!RUN4_WEB) return null;
  const p = brand?.page?.push;
  const a = p && p.source === "archive" ? p.archive : null;
  if (!a || !(a.figures || a.light)) return null;
  return { ...a, line: p.line || a.line || "" };
}

// The email block the brand page payload already carries: the brand's own figures when source is "brand", else null.
export function pageEmailBlock(brand) {
  const e = brand?.page?.email;
  return e && e.source === "brand" && e.block && e.block.ready !== false ? e.block : null;
}

// GET /web/email/sample-brand?brand=<slug> (public, a fixed list of sample brands): the brand's own email figures
// when ready, else null.
export async function fetchSampleEmail(apiUrl, slug, fetchImpl = globalThis.fetch) {
  if (!slug) return null;
  try {
    const body = await getJson(apiUrl, `/web/email/sample-brand?brand=${encodeURIComponent(slug)}`, fetchImpl);
    return body && body.ready ? body : null;
  } catch {
    return null;
  }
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
