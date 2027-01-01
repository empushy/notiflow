// /samples (run 7 gaps, GAPS_WEB): the sample files under public/samples/ had no index, so /samples was a 404
// (Marco, Daniel). One list of what each file is, with the README, the licence and the sample pages.
import React from "react";
import { Link } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { HISTORY_CSV_PATH, SAMPLE_CSV_PATH, SAMPLE_README_PATH, WHITE_LABEL_PDF } from "../../utils/pricingPlans.js";
import { SAMPLE_BRIEF_PATH, SAMPLE_PATH } from "../../utils/sampleBrand";
import { DATA_LICENCE } from "../../flags.js";

export const SAMPLE_FILES = Object.freeze([
  {
    href: SAMPLE_CSV_PATH,
    name: "Sample figures (CSV)",
    line: "The last 8 weeks: market figures plus a few sample brands. Indices and shares only.",
  },
  {
    href: HISTORY_CSV_PATH,
    name: "Market history (CSV)",
    line: "Every industry's weekly index from October 2020 to now, in eras with their own baseline.",
  },
  {
    href: SAMPLE_README_PATH,
    name: "Read me (columns, units, licence)",
    line: "What every column means. Hours are Irish time.",
  },
  {
    href: WHITE_LABEL_PDF,
    name: "Sample white-label brief (PDF)",
    line: "What an Agency brief looks like. Rivals are anonymised.",
  },
]);

const linkCls = "inline-flex min-h-[44px] items-center font-semibold text-pink-800 underline underline-offset-4";

export default function SampleFiles() {
  return (
    <AppShell
      title="Sample files"
      description="Download NotiFlow sample files: recent market and brand figures, the market history and a sample white-label brief."
      path="/samples"
      width="max-w-3xl"
      className="space-y-6"
      index
    >
      <PageHead kicker="Samples" title="Sample files" purpose="Try the data before you buy. Every file is free to download." />
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5 sm:px-6">
        {SAMPLE_FILES.map((f) => (
          <li key={f.href} className="py-3">
            <a href={f.href} className={linkCls} download={f.href.endsWith(".txt") ? undefined : ""}>
              {f.name}
            </a>
            <p className="text-base text-slate-700 sm:text-sm">{f.line}</p>
          </li>
        ))}
      </ul>
      <p className="text-base text-slate-700 sm:text-sm">
        In the app: <Link to={SAMPLE_PATH} className={linkCls}>a sample brand page</Link> and{" "}
        <Link to={SAMPLE_BRIEF_PATH} className={linkCls}>a sample weekly brief</Link>. Use is covered by the{" "}
        <Link to={DATA_LICENCE ? "/terms/data" : "/terms"} className={linkCls}>data licence</Link>; credit &ldquo;Source: NotiFlow&rdquo;.
      </p>
      <NextStep to="/pricing">See plans and data prices</NextStep>
    </AppShell>
  );
}
