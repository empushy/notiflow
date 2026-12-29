// /academic (Kieran 2026-12-29 21:23 "Approved"; ACADEMIC_PRICES, default on): the academic and research plans and the
// eligibility form (university email, project, non-commercial checkbox). Conditions: data licence section 9.
import React from "react";

import PublicShell from "../components/layout/PublicShell";
import AcademicForm from "../components/AcademicForm";
import { btn, eyebrow, ruleList, type } from "../components/ui/tokens";
import { ACADEMIC_PLANS, ACADEMIC_TERMS_PATH } from "../utils/pricingPlans.js";

export default function Academic() {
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
            </li>
          ))}
        </ul>
        <p className="text-sm text-slate-700 max-sm:text-base">
          Conditions: <a href={ACADEMIC_TERMS_PATH} className={btn.link}>data licence, section 9</a>. Consultancy, contract or commercial work,
          even by an academic, needs a commercial plan.
        </p>
      </section>

      <section aria-labelledby="acad-form-h" className="space-y-3">
        <h2 id="acad-form-h" className={type.h2}>
          Check you qualify
        </h2>
        <AcademicForm />
      </section>
    </PublicShell>
  );
}
