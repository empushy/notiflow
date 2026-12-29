// Explore sign-up sheet copy (components/explore/SignUpGate.jsx). Pure: `node --test src/auditSignedIn1229.test.mjs`.
// What free gets, said per section (audit 2026-12-29 row 19: "Rankings are free" over-promised, free gets the top 3).
// Limits as the API and pages apply them: rankings top 3 (utils/explore RANK_CAP), compare 2 brands, the main tone
// families, push search over 90 days, star 3 brands (utils/starred), Email market views (Your brands is Watchlist).
export const LOCKED_LINE = "Top 3 in every ranking, compare 2 brands and search 90 days of pushes. Free with an account.";
export const TITLE = {
  tone: "Tone needs a free account",
  rankings: "Rankings need a free account",
  compare: "Comparing brands needs a free account",
  search: "Search needs a free account",
  brand: "Brand views need a free account",
  filters: "More markets, brands and look-backs need a free account",
  star: "Following brands needs a free account",
  email: "Email views need a free account",
};
// Each section's own line; anything not listed uses LOCKED_LINE.
export const LINE = {
  rankings: "Top 3 in every ranking. Free with an account.",
  compare: "Compare 2 brands side by side. Free with an account.",
  tone: "The main tones in every market. Free with an account.",
  search: "Search 90 days of pushes, word for word. Free with an account.",
  brand: "Any brand against its market. Free with an account.",
  star: "Star up to 3 brands and see each one's rhythm and latest pushes on Watch. Free with an account.",
  filters: "Every market, brand and look-back, plus the top 3 in every ranking and compare 2 brands. Free with an account.",
  email: "Send times by market, offers, subject lines and email tools. Free with an account.",
};
