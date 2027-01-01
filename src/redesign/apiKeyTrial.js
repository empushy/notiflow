// R8-19 (REPLY-2027-01-01-persona-run8): /settings/api-keys states what the key can do. GET /auth/api-key returns
// `key` (SY_TRIAL_KEYS_ENABLED): {plan, daily_limit, self_serve_trial, trial_ends_on?, trial_active?, reads?}.
// A self-serve key runs a 14-day trial (TRIAL_DAYS in api user_service), then keeps working at the free cap.
// Pure, so node --test can import it. Only the key's own cap is a number here; no counts of anything else.

export const TRIAL_DAYS = 14;
export const FREE_DAILY = 1;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2027-01-15" -> "15 Jan 2027" (absolute date, no time zone shift).
export function dayLabel(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!m) return "";
  const mi = Number(m[2]) - 1;
  if (mi < 0 || mi > 11) return "";
  return `${Number(m[3])} ${MONTHS[mi]} ${m[1]}`;
}

const calls = (n) => `${n} call${n === 1 ? "" : "s"} a day`;

// `key` block -> null, or {title, lines: [string]} for the plan box on the key page.
export function keyPlanLines(key) {
  if (!key || typeof key !== "object") return null;
  const limit = Number.isFinite(key.daily_limit) ? key.daily_limit : null;
  const reads = key.reads || "the benchmark sandbox (market medians and quartiles, sample brands) and the content endpoints";
  const until = dayLabel(key.trial_ends_on);
  if (key.self_serve_trial && key.trial_active) {
    return {
      title: `${TRIAL_DAYS}-day trial key`,
      lines: [
        `${calls(limit ?? 50)}, reading ${reads}.`,
        until ? `Trial ends on ${until}. After that the key keeps working at ${calls(FREE_DAILY)} and the sandbox closes.` : `After ${TRIAL_DAYS} days the key keeps working at ${calls(FREE_DAILY)} and the sandbox closes.`,
        "Routes tagged \"Paid plan\" in the docs need a paid key.",
      ],
    };
  }
  if (key.self_serve_trial) {
    return {
      title: "Trial ended",
      lines: [
        until ? `Your ${TRIAL_DAYS}-day trial ended on ${until}.` : `Your ${TRIAL_DAYS}-day trial has ended.`,
        `The key now runs at ${calls(limit ?? FREE_DAILY)}; the sandbox is closed.`,
      ],
    };
  }
  if (key.plan === "free" || key.plan == null) {
    return { title: "Free key", lines: [`${calls(limit ?? FREE_DAILY)}.`] };
  }
  return { title: `Plan: ${key.plan}`, lines: [limit != null ? `${calls(limit)}.` : "Limits as agreed for your plan."] };
}
