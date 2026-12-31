// /academic (Kieran 2026-12-29 21:23 "Approved"; ACADEMIC_PRICES, default on): the academic and research plans and the
// eligibility form (university email, project, non-commercial checkbox). Conditions: data licence section 9.
import React, { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";

import PublicShell from "../components/layout/PublicShell";
import AcademicForm, { NEEDS } from "../components/AcademicForm";
import { btn, eyebrow, ruleList, type } from "../components/ui/tokens";
import CheckoutButton from "../components/ui/CheckoutButton";
import { CHECKOUT, RUN4_WEB } from "../flags.js";
import { ACADEMIC_CHECKOUT, CHECKOUT_PLANS } from "../utils/checkout.js";
import { ACADEMIC_PLANS, ACADEMIC_TERMS_PATH, TEACHING_CONTENTS, TEACHING_FREE_LINE, TEACHING_INTRO } from "../utils/pricingPlans.js";
import GuideLink from "../components/ui/GuideLink";

// Run 4 (Dr Byrne, RUN4_WEB): what the Teaching plan includes (growth B2, from the teaching offer approved 3 Dec).
function TeachingContents() {
  return (
    <section aria-labelledby="acad-teach-h" className="space-y-3">
      <h2 id="acad-teach-h" className={type.h2}>
        What the Teaching plan includes
      </h2>
      <p className="text-slate-700">{TEACHING_INTRO}</p>
      <ul className="list-disc space-y-2 pl-5 text-slate-700">
        {TEACHING_CONTENTS.map(([head, body]) => (
          <li key={head}>
            <strong className="text-slate-900">{head}</strong> {body}
          </li>
        ))}
      </ul>
      <p className="text-slate-700">
        {TEACHING_FREE_LINE}{" "}
        <Link to="/academic?need=teaching#acad-form-h" className={btn.link}>
          Ask for the Black Friday case
        </Link>
      </p>
    </section>
  );
}

export default function Academic() {
  const [params] = useSearchParams();
  const teaching = RUN4_WEB && params.get("need") === "teaching";
  useEffect(() => {
    if (teaching) document.getElementById("acad-form-h")?.scrollIntoView({ block: "start" });
  }, [teaching]);
  return (
    <PublicShell
      title="Academic and research plans"
      description="NotiFlow for non-commercial research and teaching: free for a thesis, research and teaching plans, and data cuts for a paper."
      path="/academic"
      width="max-w-4xl"
      innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-10"
    >
      <header className="space-y-3">
        <p className={eyebrow}>Academic &amp; research</p>
        <h1 className={type.pageH1}>NotiFlow for research and teaching</h1>
        <p className={type.lead}>For staff and students of universities and public research institutes, for a named, non-commercial project.</p>
        <GuideLink id="academic" />
      </header>

      <section aria-labelledby="acad-plans-h" className="space-y-4">
        <h2 id="acad-plans-h" className={type.h2}>
          Plans
        </h2>
        <ul className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${ruleList.wrap}`}>
          {ACADEMIC_PLANS.map((p) => (
            <li key={p.name} className={ruleList.item}>
              <p className="text-sm font-semibold text-slate-900">{p.name}</p>
              <p className="text-slate-950">
                <span className="text-2xl font-extrabold tracking-tight">{p.price}</span>
                <span className="text-sm font-medium text-slate-600"> {p.per}</span>
              </p>
              <p className="mt-1 text-sm text-slate-600 max-sm:text-base">{p.line}</p>
              {CHECKOUT && ACADEMIC_CHECKOUT[p.name] ? (
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm max-sm:text-base">
                  {ACADEMIC_CHECKOUT[p.name].map((k, _i, keys) => (
                    <CheckoutButton key={k} planKey={k} className={btn.link} suffix={keys.length > 1 ? `: ${CHECKOUT_PLANS[k].price}` : ""} />
                  ))}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="text-sm text-slate-700 max-sm:text-base">
          Conditions: <a href={ACADEMIC_TERMS_PATH} className={btn.link}>data licence, section 9</a>. Consultancy, contract or commercial work,
          even by an academic, needs a commercial plan.
        </p>
      </section>

      {RUN4_WEB ? <TeachingContents /> : null}

      <section aria-labelledby="acad-form-h" className="space-y-3">
        <h2 id="acad-form-h" className={`${type.h2} scroll-mt-24`}>
          Check you qualify
        </h2>
        <AcademicForm key={teaching ? "teaching" : "all"} needs={teaching ? [NEEDS[2]] : []} />
      </section>
    </PublicShell>
  );
}
