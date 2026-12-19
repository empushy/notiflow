// Canonical theme tokens as Tailwind class strings (reviews/ui.md §0, binding for the 2026-12 rebuild).
// Reuse these instead of writing new button or card classes. Colours:
// - Action pink is pink-700 (#d10b57): every primary button, text link and eyebrow. White on it is 5.39:1 (AA).
//   pink-500 (#f53f85) is for data marks and decoration only: white text on it fails AA.
// - Gold (#fdc12a) is decoration only, never text. Lowest text grey is slate-500.
// - Template ramps (violet, sky, blue, indigo, teal, orange, template green, text-gray-*) are retired on NotiFlow pages.

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900";

export const btn = {
  primary: `inline-flex items-center justify-center gap-2 rounded-xl bg-pink-700 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-pink-800 ${focus} disabled:opacity-60`,
  primaryLg:
    "inline-flex items-center justify-center w-full sm:w-auto sm:min-w-[15rem] rounded-xl bg-pink-700 px-5 py-3.5 text-lg font-bold text-white hover:bg-pink-800 disabled:opacity-60",
  secondary: `inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-900 hover:border-slate-900 ${focus}`,
  // A link inside running text. A link that stands on its own line uses btn.cta (below), which is 44 px tall.
  link: "font-semibold text-pink-700 underline-offset-4 hover:underline hover:text-pink-800",
  // A standalone text link ("Check a push →", "← Back"): at least 44 px tall and 16 px on phones (UX round 2, 2026-12-19).
  cta: "inline-flex min-h-[44px] items-center font-semibold text-pink-700 underline-offset-4 hover:underline hover:text-pink-800 max-sm:text-base",
  // Header "Sign in": quiet outline, so the page's one pink button is the only pink button in view (MINIMAL.md rule 2).
  nav: "inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:border-slate-900",
};

// Tap targets (UX round 2, 2026-12-19): a standalone control is at least 44 px tall on phones.
export const tap = "inline-flex min-h-[44px] items-center";
// A <details> summary as a 44 px row.
export const summaryTap = "min-h-[44px] cursor-pointer py-3";
// Body copy that is 14 px from `sm` up reads at 16 px on phones; 12-14 px stays for true captions only.
export const small = "text-sm max-sm:text-base";

export const card = {
  base: "rounded-2xl border border-slate-200 bg-white/95 p-5 sm:p-6 shadow-[0_6px_24px_rgba(15,23,42,0.06)]",
  featured: "rounded-2xl border-2 border-pink-500 bg-white p-5 sm:p-6 shadow-[0_24px_80px_-30px_rgba(245,63,133,0.24)]",
  glass: "nf-panel-strong rounded-3xl p-6 sm:p-10",
  stat: "rounded-xl border border-slate-200 bg-white p-4",
  notice: "rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800",
};

export const iconTile = "flex-none w-11 h-11 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center";
// Eyebrow pill: pink-800 on pink-100 (5.9:1). pink-700 was 4.2:1, under WCAG AA for 13 px text (UX audit 2026-12-18).
export const eyebrow = "inline-block text-[13px] font-bold uppercase tracking-wider text-pink-800 bg-pink-100 rounded-full px-3 py-1";
export const gradText = "nf-grad";

// Mobile lists (MINIMAL.md "Mobile": no stacks of boxed or bordered blocks below 640 px). On desktop each item keeps
// its pink left rule; on mobile the list is plain rows with hairline dividers.
export const ruleList = {
  wrap: "max-sm:!gap-0 max-sm:divide-y max-sm:divide-slate-200 max-sm:border-y max-sm:border-slate-200",
  item: "border-l-4 border-pink-500 pl-4 max-sm:border-l-0 max-sm:pl-0 max-sm:py-4",
};

// Type scale (ui.md §0.3).
export const type = {
  display: "font-extrabold tracking-tight text-slate-950 text-[2.125rem] leading-[1.15] sm:text-5xl sm:leading-tight lg:text-6xl",
  pageH1: "font-extrabold tracking-tight text-slate-950 text-[2rem] leading-[1.15] sm:text-5xl sm:leading-tight",
  appH1: "text-2xl sm:text-3xl font-bold tracking-tight text-slate-950",
  h2: "text-xl sm:text-2xl font-semibold text-slate-900",
  h3: "text-lg font-semibold text-slate-900",
  kicker: "text-sm font-semibold text-pink-700",
  lead: "text-[17px] leading-normal text-slate-700 sm:text-lg",
  body: "text-base text-slate-700",
  meta: "text-sm text-slate-600 max-sm:text-base",
  fine: "text-[13px] text-slate-500 sm:text-xs",
  number: "text-2xl sm:text-3xl font-bold text-slate-950 tabular-nums",
};
