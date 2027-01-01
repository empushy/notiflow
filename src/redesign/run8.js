// Persona run 8 fixes (RUN8_WEB; REPLY-2027-01-01-persona-run8). Pure, so node --test can import them.
// - R8-1: a plan that waits on the Auth0 email check says so ("Verify your email to switch on your plan"), with a
//   resend action when the API can send it (GET /web/watchlist/me: reason email_not_verified, resend_verification).
// - R8-6/R8-7 (task item 5): a followed brand with no figures in the last 8 weeks (ZARA, ASOS: quiet lately, not a slug
//   or channel mismatch; /web/explore/brand withheld not_enough_pushes, /web/brand-profile blank "quiet") shows one
//   plain line, never a row of dashes, and never a "How sure" word without figures.
// No counts, no panel size, no click or open rates.

export const VERIFY_LINE = "Verify your email to switch on your plan.";

// /web/watchlist/me body -> null, or {text, detail, canResend}.
export function verifyState(me) {
  if (!me || me.access === true || me.reason !== "email_not_verified") return null;
  return {
    text: VERIFY_LINE,
    detail: "Use the link in the email we sent when you signed up, then check again. Your plan stays off until the address is verified, so nobody else can claim it.",
    canResend: me.resend_verification === true,
  };
}

// POST /web/watchlist/resend-verification answer -> a status line.
export function resendText(status, body = {}) {
  if (status === 202) return "Sent. Check your inbox (and spam) for the verification email.";
  if (status === 409) return "This email is already verified. Check again to switch on your plan.";
  if (status === 429) {
    const m = Math.max(1, Math.ceil(Number(body?.retry_after || 600) / 60));
    return `An email was sent a moment ago. You can ask again in ${m} minute${m === 1 ? "" : "s"}.`;
  }
  return "We couldn't send it just now. Email hello@empushy.com and we'll verify you by hand.";
}

const finite = (v) => typeof v === "number" && Number.isFinite(v);

// The offers calendar has something to draw only when a week carries a share (ZARA had enough: true with every week
// "gap" or "quiet", so its page showed dashes instead of the thin-brand card).
export function offersHaveData(offers) {
  if (!offers) return false;
  if (finite(offers.now)) return true;
  return (offers.weeks || []).some((w) => w && finite(w.share));
}

// A brand page that would be all "–" (run 8 version of strongyes isThinBrand: the offers test needs real weeks).
export function isThinBrandR8(figures, profile) {
  const F = figures || {};
  const P = profile || {};
  if (P.withheld === "not_built_yet") return false;
  const noFigures = Boolean(F.withheld) || !["offer", "emoji", "quiet_share"].some((k) => finite(F[k]));
  return Boolean(noFigures && !P.summary && !P.timing?.levels && !offersHaveData(P.offers));
}

// The brand's own 8-week tiles (offer, emoji, overnight) are all empty: ZARA's page had every tile "–" next to
// "How sure we are: high" while its offers calendar still had weeks.
export function figuresEmpty(figures) {
  const F = figures || {};
  return Boolean(F.withheld) || !["offer", "emoji", "quiet_share"].some((k) => finite(F[k]));
}

// A Your brands row with nothing to show: no pace change, no busiest slot, no offer share.
export function brandRowBlank({ figures, change, busy } = {}) {
  const F = figures || {};
  const offer = !F.withheld && finite(F.offer);
  return !finite(change) && !busy && !offer;
}

export const QUIET_ROW_LINE = "Quiet lately: too few pushes in the last 8 weeks for figures.";

// "How sure" only next to figures: an empty page or row gets no confidence word.
export function sureShown(sure, { thin = false } = {}) {
  return thin ? "" : sure || "";
}
