// Similar-brands cohorts (REQUEST-2026-12-29-every-persona-buys B; VITE_FEATURE_COHORT, default on). API: /web/cohort
// (its own COHORT_ENABLED flag). A rival we do not track gets "We don't track X yet. Here are similar brands we do
// track" and a cohort view: the typical brand in the cohort, aggregates only. Pure helpers + fetches, so node --test
// can import this file.
//
// Rules (the request's B rules): always labelled a similar-brands cohort, never "we track X"; aggregates only; the API
// sends nothing under 5 members with data and the page then says nothing about it; no member count anywhere, no
// per-member figure, no volume, nothing about how data is captured.
import { CONTACT_EMAIL } from "../constants.js";
import { RUN6_WEB } from "../flags.js";
import { marketName, OTHER_NAMES, marketEntry } from "./marketList.js";
import { REPORT_LINE } from "./pricingPlans.js";

export const MIN_MEMBERS = 5;
export const MAX_MEMBERS = 8; // decision 47: never a list of more than 8 brand names
export const SLOT_NAME = "Your rivals' cohort";
export const TONE_LABELS = {
  excitement: "Excitement & joy",
  urgency: "Urgency & alerts",
  concern: "Concern & tension",
  curiosity: "Curiosity & intrigue",
  calm: "Calm & supportive",
};
// Explore sector keys the API names for a market view (push_market_view.key).
const MARKET_LABELS = { games: "Games", lifestyle: "Lifestyle & health", retail: "Shopping & beauty", news: "News",
  streaming: "Streaming & entertainment", books: "Books & reading", web: "Web push" };
export function marketLabel(key) {
  // run 6 item 5: the one market list's names (utils/marketList), not a list of our own ("News", "Books & reading")
  if (RUN6_WEB) {
    const k = String(key || "").toLowerCase();
    return marketEntry(k) || OTHER_NAMES[k] ? marketName(k) : "this market";
  }
  return MARKET_LABELS[key] || "this market";
}

// Run 6 (Jonas): titles installed but without pushes yet (API `adding`, names only), e.g. "Being added: Candy Crush
// Saga and Royal Match." "" when there are none.
export function addingLine(v) {
  const names = (Array.isArray(v?.adding) ? v.adding : []).filter((n) => typeof n === "string" && n.trim()).slice(0, 4);
  if (!names.length) return "";
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Being added: ${list}. They join this cohort once their pushes arrive.`;
}

// Run 6 item 17 (Peloton): the report offer on a cohort page. Fewer than 5 brands on push here (the API's few: push, or
// a cohort that names under 5 members) -> no "five brands" report; a market-level report for the cohort's market
// instead. Otherwise the one-off competitor report (REPORT_LINE). {title, line, button, href}.
export function cohortReport(v, query, members) {
  const fewPush = !!v && (v.members_few === true || (Array.isArray(v.few) && v.few.includes("push")) || (members || []).length < MIN_MEMBERS);
  if (!fewPush) {
    return { title: "Competitor report for this cohort", line: REPORT_LINE, button: "Ask for the report", href: reportMailto(query, members) };
  }
  const key = v?.push_market_view?.key || v?.market_key || v?.sector?.key || "";
  const label = marketLabel(key);
  const named = label !== "this market";
  const subject = `NotiFlow market report: ${named ? label : "my market"}`;
  const body = `Hello, I'd like a market-level report for ${named ? label : "my market"} (rivals: ${String(query || "").trim() || "not named"}).`;
  return {
    title: named ? `Market report: ${label}` : "Market report",
    line: `Fewer than 5 brands use push here, so this cohort has no five-brand report yet. Ask for a market-level report${named ? ` for ${label}` : ""} instead, or request the brands you want added.`,
    button: "Ask for the market report",
    href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function cohortHeadline(query, tracked = false, archive = false) {
  const q = String(query || "").trim();
  if (tracked) return q ? `We track ${q}. Here are similar brands we also track.` : "Similar brands we track.";
  // run 4 item 15: an archive-only brand reads as /coverage does ("in our archive"), never "we don't track"
  if (archive) return q ? `${q} is in our archive. Here are similar brands we track now.` : "Similar brands we track.";
  return q ? `We don't track ${q} yet. Here are similar brands we do track.` : "Similar brands we track.";
}

// Run 3 item 2: promise only what a cohort delivers. Before the charts load (the /coverage card) the line names no
// chart; on /cohort it lists the charts this cohort's answer carries.
export const COHORT_PROMISE = "See how this group sends, as the typical brand in the cohort.";

// Run 4 item 3 (Kieran's wording): a channel under 5 brands is named, not hidden. No count beyond "fewer than 5".
export function fewLine(channel) {
  return `Fewer than 5 brands use ${channel === "email" ? "email" : "push"} here.`;
}
export const FEW_EMAIL_WHEN = "Fewer than 5 brands here send enough email for a send-time chart.";
export const FEW_EMAIL_DEPTH = "Fewer than 5 brands here state a % off in email.";

// Run 5 items 2 + 3 (RUN5_WEB). One layout rule for the cohort charts, from the answer alone:
//   item 3: a figure OR its "Fewer than 5 brands" line, never both ("Emails stating a % off 45%" sat right above
//           "Fewer than 5 brands here state a % off in email": the depth note now shows only when there is no % figure);
//   item 2: when push is under 5 brands but the market view is there, push is said ONCE, at the top, with the market's
//           chart under an honest label (until the group reaches 5 brands on push), instead of the same line in every
//           section. Nothing poolable across channels exists in the answer, so the "pooled" view is the market's.
// on = false: the run 4 layout (every flag off reproduces it).
export function cohortLayout(v, on = true) {
  const few = new Set((v && v.few) || []);
  const push = v?.push || null;
  const email = v?.email || null;
  const mv = v?.push_market_view || null;
  const pushFew = !push && few.has("push");
  const emailFew = !email && few.has("email");
  const emailOfferFigure = !!email?.offers && email.offers.percent_share != null;
  const depthFew = !!email && !email.offers?.depth && !!email.offers?.depth_few && (!on || !emailOfferFigure);
  const pooled = on && pushFew && !emailFew && !!mv;
  return {
    pushFew, emailFew, pooled, depthFew, emailOfferFigure,
    pushFewInSections: pushFew && !pooled,     // the per-section push line (run 4) unless said once at the top
    marketViewBottom: !push && !!mv && !pooled,
  };
}

export function pooledLine(marketKey) {
  const m = marketLabel(marketKey);
  return `Fewer than 5 brands in this group use push, so push shows the typical ${m} brand until the group reaches 5. Email below is this group's own.`;
}

// "at least 6%" for a games share that counts the games offer head (run 4 item 12: a lower bound)
// Twice-failed B (api run 5 s7): a cohort share under 5% comes with offer_share_label ("Under 1%" | "Under 5%"), so the
// page never reads "0%" next to a market that offers more. The label wins when present.
export function cohortOfferText(offers) {
  const lab = typeof offers?.offer_share_label === "string" ? offers.offer_share_label.trim() : "";
  return lab || offerPct(offers?.offer_share, offers?.at_least);
}
export function offerPct(share, atLeast) {
  const p = pct(share);
  return atLeast && share > 0 && p !== "0%" && p !== "–" ? `at least ${p}` : p; // "at least 0%" reads as broken
}

export function cohortPromise(v) {
  if (!v) return COHORT_PROMISE;
  const push = v.push || {};
  const email = v.email || {};
  const parts = [];
  if (push.when || email.when) parts.push("when they send");
  if (push.offers || email.offers) parts.push("their offers");
  if (push.tone?.length) parts.push("tone");
  if (email.subjects) parts.push("subject lines");
  if (v.push_vs_email?.push && v.push_vs_email?.email) parts.push("push next to email");
  if (!parts.length) return COHORT_PROMISE;
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `See ${list}, for the typical brand in the cohort.`;
}

// One line under the headline that says what the charts are (never implies the searched brand is in them).
export function cohortExplainer(query, label) {
  const q = String(query || "").trim();
  const what = label ? `${label}: ` : "";
  return `${what}a similar-brands cohort. The charts show the typical brand in this cohort${q ? `, not ${q} itself` : ""}.`;
}

export function cohortHref(query) {
  const q = String(query || "").trim().slice(0, 80);
  return q ? `/cohort?q=${encodeURIComponent(q)}` : "/cohort";
}

export function pct(share) {
  return typeof share === "number" && Number.isFinite(share) ? `${Math.round(share * 100)}%` : "–";
}

export function hourLabel(h) {
  if (typeof h !== "number" || !Number.isFinite(h)) return "";
  const hh = Math.round(h) % 24;
  return `${String(hh).padStart(2, "0")}:00`;
}

// Rows for a share chart: [{label, share}] with labels resolved; empty/invalid shares dropped.
export function toneRows(tone) {
  return (tone || [])
    .filter((t) => typeof t?.share === "number")
    .map((t) => ({ label: TONE_LABELS[t.key] || t.key, share: t.share }))
    .sort((a, b) => b.share - a.share);
}

export function weekdayRows(weekday) {
  return (weekday || []).map((share, i) => ({ label: DAYS[i], share })).filter((r) => typeof r.share === "number");
}

// The member list a user edits: add (known key, no duplicate, at most MAX_MEMBERS), remove (never below 0).
export function addMember(members, m) {
  const list = members || [];
  if (!m?.key || list.some((x) => x.key === m.key) || list.length >= MAX_MEMBERS) return list;
  return [...list, { key: m.key, name: m.name, channels: m.channels || [] }];
}

export function removeMember(members, key) {
  return (members || []).filter((m) => m.key !== key);
}

export function sameMembers(a, b) {
  const ka = (a || []).map((m) => m.key).sort().join(",");
  const kb = (b || []).map((m) => m.key).sort().join(",");
  return ka === kb;
}

// The EUR 400 one-off report (pricingPlans REPORT_LINE) asked for this cohort, by email.
export function reportMailto(query, members) {
  // the report covers five brands (run 7 bug 47: the email listed six)
  const names = (members || []).slice(0, 5).map((m) => m.name).join(", ");
  const subject = `NotiFlow competitor report: brands similar to ${String(query || "").trim() || "my rival"}`;
  const body = `Hello, I'd like the one-off competitor report for this cohort: ${names}.`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

async function token(getToken) {
  if (!getToken) return null;
  try {
    return await getToken();
  } catch {
    return null;
  }
}

async function call(apiUrl, path, { getToken, method = "GET", body, fetchImpl = globalThis.fetch } = {}) {
  const t = await token(getToken);
  const headers = { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) };
  const r = await fetchImpl(`${apiUrl || ""}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null;
  try {
    json = await r.json();
  } catch {
    json = null;
  }
  if (!r.ok) throw Object.assign(new Error(json?.error || `cohort ${r.status}`), { status: r.status, body: json });
  // a 200 that is not JSON (no API behind this build: the SPA's index.html) is an error, never a null body (run 5)
  if (json === null && method === "GET") throw Object.assign(new Error("cohort: not JSON"), { status: r.status, body: null });
  return json;
}

export function fetchSimilar(apiUrl, q, { sector, market, fetchImpl } = {}) {
  const p = new URLSearchParams({ q });
  if (sector) p.set("sector", sector);
  if (market) p.set("market", market);
  return call(apiUrl, `/web/cohort/similar?${p}`, { fetchImpl });
}

// The view for a searched rival (?q=, the cohort the API picks) or for a user-edited member list (signed in).
export function fetchCohortView(apiUrl, { q, members, sector, window = "8w", getToken, fetchImpl } = {}) {
  const p = new URLSearchParams({ window });
  if (members) p.set("members", members.map((m) => m.key).join(","));
  else p.set("q", q || "");
  if (sector && !members) p.set("sector", sector);
  return call(apiUrl, `/web/cohort/view?${p}`, { getToken, fetchImpl });
}

export async function suggestMembers(apiUrl, q, fetchImpl) {
  const body = await call(apiUrl, `/web/cohort/suggest?q=${encodeURIComponent(q || "")}`, { fetchImpl });
  return (body?.brands || []).slice(0, 8);
}

export function saveCohortSlot(apiUrl, { members, query, getToken, fetchImpl }) {
  return call(apiUrl, "/web/watchlist/cohort", {
    method: "PUT",
    getToken,
    fetchImpl,
    body: { name: SLOT_NAME, query, members: (members || []).map((m) => m.key) },
  });
}

export function loadCohortSlot(apiUrl, { getToken, fetchImpl }) {
  return call(apiUrl, "/web/watchlist/cohort", { getToken, fetchImpl });
}
