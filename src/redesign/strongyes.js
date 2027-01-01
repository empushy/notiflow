// Persona run 7 "strong yes" helpers (STRONGYES_WEB, AGENCY_UI). Pure, so node --test can import them.
// - one time zone for the app: UK & Irish time (the two share one clock), never UTC on a card
// - the push country filter (UK, Ireland, France, Spain, Italy, Belgium) and the line that says what it did
// - plain-words tips for "usual", "how sure" and "pts"
// - similar brands for a brand we don't track (coverage search first: bug 25)
// - the thin-brand test (a brand page that would be rows of "–")
// - agency client brand sets (several client watchlists)
// No counts, no panel size, no per-app ranks anywhere in here.

export const TZ = "Europe/London";
export const TZ_LABEL = "UK & Irish time";

function parts(iso, opts) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return null;
  const out = {};
  for (const p of new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", ...opts }).formatToParts(new Date(t))) out[p.type] = p.value;
  return out;
}

// "2026-12-31T21:24:42Z" -> "21:24" in UK & Irish time
export function timeLocal(iso) {
  const p = parts(iso, { hour: "2-digit", minute: "2-digit" });
  return p ? `${p.hour}:${p.minute}` : "";
}

// The hour (0-23) in UK & Irish time, for time-of-day filters.
export function hourLocal(iso) {
  const p = parts(iso, { hour: "2-digit" });
  return p ? Number(p.hour) % 24 : NaN;
}

function dayKey(t) {
  const p = parts(new Date(t).toISOString(), { year: "numeric", month: "2-digit", day: "2-digit" });
  return p ? `${p.year}-${p.month}-${p.day}` : "";
}

// A card's date and time (run 7 bug 26: a time alone made yesterday's pushes look like today's):
// "Today, 21:24" | "Yesterday, 08:02" | "29 Dec, 18:40" (UK & Irish time).
export function whenLocal(iso, now = Date.now()) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  const time = timeLocal(iso);
  const d = dayKey(t);
  if (d === dayKey(now)) return `Today, ${time}`;
  if (d === dayKey(now - 86400000)) return `Yesterday, ${time}`;
  const p = parts(iso, { day: "numeric", month: "short" });
  return `${p.day} ${p.month}, ${time}`;
}

// --- Push country filter -------------------------------------------------------------------------------------------
// The six countries Aoife, Claire and Tom asked for. ?country=GB in the URL; the last pick is remembered.
export const COUNTRIES = [
  { key: "GB", label: "United Kingdom", short: "UK" },
  { key: "IE", label: "Ireland", short: "Ireland" },
  { key: "FR", label: "France", short: "France" },
  { key: "ES", label: "Spain", short: "Spain" },
  { key: "IT", label: "Italy", short: "Italy" },
  { key: "BE", label: "Belgium", short: "Belgium" },
];
const ALIASES = { UK: "GB" };

export function normCountry(v) {
  const k = String(v || "").trim().toUpperCase();
  const key = ALIASES[k] || k;
  return COUNTRIES.some((c) => c.key === key) ? key : "";
}

export function countryLabel(cc) {
  return (COUNTRIES.find((c) => c.key === cc) || {}).label || "";
}

// Adds country=<cc> to an API path (nothing when no country is picked or the path is empty).
export function withCountry(path, cc) {
  if (!path || !cc) return path;
  return `${path}${path.includes("?") ? "&" : "?"}country=${encodeURIComponent(cc)}`;
}

// Did the API apply the country? It echoes `filters.country` (applied) or lists it in `filters.not_applied`
// (CONTRACT in REPLY-2026-12-31-strongyes-web.md). Routes that don't know the parameter echo nothing: not applied.
export function countryApplied(body, cc) {
  if (!cc || !body || typeof body !== "object") return false;
  const f = body.filters || {};
  if ((f.not_applied || []).some((x) => x?.filter === "country")) return false;
  return String(f.country || body.country || "").toUpperCase() === cc;
}

// One line under the page title saying what the country filter did, never a withheld-style note:
// applied -> "Showing United Kingdom only." | starts later -> "United Kingdom figures start 8 Jan 2027. ..." |
// else "Figures by country are being added to this page. ..."
export function countryLine(cc, { applied = false, soon = [], fmtDate = (d) => d } = {}) {
  if (!cc) return "";
  const name = countryLabel(cc);
  if (applied) return `Showing ${name} only.`;
  const s = (soon || []).find((x) => String(x?.key || "").toUpperCase() === cc && x.from);
  if (s) return `${name} figures start ${fmtDate(s.from)}. Until then this page shows every country.`;
  return `${name} figures are being added to this page. For now it shows every country.`;
}

// --- Plain-words tips --------------------------------------------------------------------------------------------
export const TIPS = {
  usual: "The usual week is the average week for the same brands over the past year. +20% means 20% more pushes than that average week; 0% means about the same.",
  sure: "How sure we are: high when we have most of the past year's weeks for these brands, medium when some weeks are missing, low when the history is short. It is about how much history we hold, not about the brand.",
  pts: "pts = percentage points. If 20% of pushes had an offer last year and 25% do now, that is +5 pts.",
  gaps: "Gaps in the line are weeks we leave out: our collection was paused (April to October 2026), or that week's brands can't be compared fairly with the usual week. We leave a gap rather than guess.",
  observed: "Counted from the notifications brands sent.",
  inferred: "Read by NotiFlow's push model, a trained classifier checked against hand-labelled pushes.",
  overnight: "Overnight = 23:00 to 06:59, UK & Irish time.",
};

// --- Brands we don't track: good similar brands (bug 25) ----------------------------------------------------------
const COUNTRY_TOKENS = new Set(["uk", "gb", "ie", "irl", "ireland", "fr", "es", "it", "be", "de", "nl", "eu", "com", "app", "online", "official", "store", "shop"]);

// "sephora-uk" -> ["sephora uk", "sephora"]; "cult-beauty" -> ["cult beauty"]
export function similarQueries(slug) {
  const words = String(slug || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out = [words.join(" ")];
  const core = words.filter((w, i) => i === 0 || !COUNTRY_TOKENS.has(w));
  if (core.length && core.join(" ") !== out[0]) out.push(core.join(" "));
  return out;
}

// Similar brands for the not-tracked page: the coverage search's own similar list first (tracked brands with a page,
// same industry), then the cohort list; deduped, at most `max`. -> [{key, name, market}]
export function pickSimilar(misses, cohort, max = 6) {
  const out = [];
  const seen = new Set();
  const add = (key, name, market) => {
    if (!key || !name || seen.has(key) || out.length >= max) return;
    seen.add(key);
    out.push({ key, name, market: market || "" });
  };
  for (const m of misses || []) for (const s of m?.similar || []) add(s.key, s.name, s.market?.label);
  // cohort members on email only were the bad Cult Beauty list (Polish and French indie shops): push brands first
  const members = (cohort?.members || []).slice().sort((a, b) => Number(isEmailOnly(a)) - Number(isEmailOnly(b)));
  for (const m of members) add(m.key, m.name, cohort?.sector?.label);
  return out;
}
const isEmailOnly = (m) => Array.isArray(m?.channels) && m.channels.length > 0 && m.channels.every((c) => /email/i.test(c));

// A brand page that would be all "–": no summary, no own grid, figures withheld, no offers calendar.
export function isThinBrand(figures, profile) {
  const F = figures || {};
  const P = profile || {};
  if (P.withheld === "not_built_yet") return false;
  const noFigures = F.withheld || !["offer", "emoji", "quiet_share"].some((k) => Number.isFinite(F[k]));
  return Boolean(noFigures && !P.summary && !P.timing?.levels && !(P.offers?.enough));
}

// --- Week bars: month labels -------------------------------------------------------------------------------------
// [{label: "2026-11-03"}, ...] -> [{i, text: "Nov"}] at the first bar of each month
export function monthMarks(rows) {
  const out = [];
  let prev = "";
  (rows || []).forEach((r, i) => {
    const iso = String(r?.label || "").slice(0, 10);
    const t = Date.parse(`${iso}T00:00:00Z`);
    if (!Number.isFinite(t)) return;
    const m = new Date(t).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
    if (m !== prev) out.push({ i, text: m });
    prev = m;
  });
  return out;
}

// --- Agency client sets ------------------------------------------------------------------------------------------
// An agency keeps up to MAX_CLIENTS client watchlists of up to MAX_CLIENT_BRANDS brands each (the Agency plan:
// five brands for each of up to five clients). Stored by the API (GET/PUT /web/agency/clients) with a per-browser
// copy as the fallback until that route is live.
export const MAX_CLIENTS = 5;
export const MAX_CLIENT_BRANDS = 5;

const clean = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

export function normalizeClients(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const sets = (Array.isArray(r.sets) ? r.sets : [])
    .map((s) => ({
      id: clean(s?.id, 40),
      name: clean(s?.name, 60),
      brands: [...new Set((Array.isArray(s?.brands) ? s.brands : []).map((b) => clean(b, 60)).filter(Boolean))].slice(0, MAX_CLIENT_BRANDS),
    }))
    .filter((s) => s.id && s.name)
    .slice(0, MAX_CLIENTS);
  const active = sets.some((s) => s.id === r.active) ? r.active : sets[0]?.id || "";
  const agency = { name: clean(r.agency?.name, 80), logo: /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(String(r.agency?.logo || "")) && String(r.agency.logo).length < 400000 ? r.agency.logo : "" };
  return { active, sets, agency };
}

export function newClientId(name, existing = []) {
  const base = clean(name, 40).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "client";
  let id = base;
  for (let i = 2; existing.some((s) => s.id === id); i++) id = `${base}-${i}`;
  return id;
}

export function addClient(state, name) {
  const s = normalizeClients(state);
  const n = clean(name, 60);
  if (!n || s.sets.length >= MAX_CLIENTS) return s;
  const id = newClientId(n, s.sets);
  return normalizeClients({ ...s, sets: [...s.sets, { id, name: n, brands: [] }], active: id });
}

export function updateClient(state, id, patch) {
  const s = normalizeClients(state);
  return normalizeClients({ ...s, sets: s.sets.map((x) => (x.id === id ? { ...x, ...patch, id } : x)) });
}

export function removeClient(state, id) {
  const s = normalizeClients(state);
  return normalizeClients({ ...s, sets: s.sets.filter((x) => x.id !== id), active: s.active === id ? "" : s.active });
}

export function addBrandTo(state, id, brand) {
  const s = normalizeClients(state);
  const set = s.sets.find((x) => x.id === id);
  if (!set || set.brands.length >= MAX_CLIENT_BRANDS) return s;
  return updateClient(s, id, { brands: [...set.brands, brand] });
}

// Agency = the API says so (GET /web/watchlist/me plan "agency", or a client allowance above one).
export function isAgency(me) {
  if (!me || me.access !== true) return false;
  return me.plan === "agency" || Number(me.max_clients) > 1;
}

// Run 7 gaps (GAPS_WEB): client sets store brand keys ("boots", "the-irish-times"); people read brand names. The API's
// name wins (useBrandName); until it answers, a key reads as words with capitals, never as a lowercase slug.
export function slugLabel(s) {
  const t = String(s || "").trim();
  if (!t) return "";
  if (/[A-Z\s]/.test(t)) return t;   // already a name
  return t.split(/[-_]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
