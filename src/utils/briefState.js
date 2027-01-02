// Weekly brief page states (persona run 9, R9-3). GET /web/watch/brief answers:
//   200                      a stored brief, or (provisional: true) a first brief the API built at once from lines
//                            already computed for the same brands; next_brief = the Monday the full brief lands
//   404 no_brief             nothing to show yet for these brands: "Your first brief arrives Monday 4 Jan."
//   404 no_brands            no brands picked yet
//   401 / 403                signed out / not on Watchlist
// Never "There is no brief": a buyer always reads when the first one arrives.
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2027-01-04" -> "Monday 4 Jan" ("" for anything else).
export function dayName(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
}

export function briefState(status, body = {}) {
  const next = dayName(body?.next_brief);
  if (status === 200 && body?.provisional) return { kind: "provisional", next };
  if (status === 200) return { kind: "ready", next };
  if (status === 403) return { kind: "no_access", next };
  if (status === 404 && body?.error === "no_brands") return { kind: "no_brands", next };
  if (status === 404 && body?.error === "no_brief") return { kind: "first", next };
  return { kind: "error", next };
}

// The one line that says when the (full) brief lands.
export function firstBriefLine(next, provisional = false) {
  const when = next || "Monday";
  return provisional ? `Your first full brief arrives ${when}.` : `Your first brief arrives ${when}.`;
}
