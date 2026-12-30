// Non-commercial research and teaching request (persona run 3, Dr Byrne; ACADEMIC_FORM). Growth copy
// REPLY-2026-12-30-run3-growth 1.5. Used on /academic (prices there, Kieran 2026-12-29) and Methodology. There is no API route for it yet,
// so "Send request" opens the visitor's email with every answer filled in, to CONTACT_EMAIL (Kieran decides the
// destination); nothing is stored by the site.
import React, { useState } from "react";

import { btn } from "./ui/tokens";
import { CONTACT_EMAIL } from "../constants.js";
import { academicMailto } from "../utils/academic.js";

const field = "mt-1 block w-full rounded-lg border-slate-300 text-base focus:border-pink-700 focus:ring-pink-700";
const label = "block text-sm font-semibold text-slate-900";

export const ROLES = ["Masters student", "PhD student", "Researcher or lecturer"];
export const NEEDS = ["Account access", "A dataset for one paper", "Material for teaching"];

// `needs`: answers ticked on open (run 4: /academic?need=teaching ticks "Material for teaching").
export default function AcademicForm({ needs = [] }) {
  const [f, setF] = useState({ name: "", email: "", institution: "", role: ROLES[0], title: "", summary: "", needs, end: "", agree: false });
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const toggle = (n) => setF({ ...f, needs: f.needs.includes(n) ? f.needs.filter((x) => x !== n) : [...f.needs, n] });
  const submit = (e) => {
    e.preventDefault();
    window.location.href = academicMailto(CONTACT_EMAIL, f);
    setSent(true);
  };
  if (sent)
    return (
      <p className="rounded-xl border border-green-200 bg-green-50 p-4 text-base text-slate-800" role="status">
        Thanks, {f.name.trim().split(/\s+/)[0]}. Your email app has the request ready: send it, and we&apos;ll reply to {f.email} within five working days.
      </p>
    );
  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="acad-h">
      <div>
        <h3 id="acad-h" className="text-lg font-semibold text-slate-900">Non-commercial research and teaching</h3>
        <p className="text-sm text-slate-600 max-sm:text-base">Tell us about your project. We reply within five working days.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>
          Name
          <input required className={field} value={f.name} onChange={set("name")} autoComplete="name" />
        </label>
        <label className={label}>
          University or institute email
          <input required type="email" className={field} value={f.email} onChange={set("email")} autoComplete="email" />
          <span className="mt-1 block text-xs font-normal text-slate-600">We reply to this address.</span>
        </label>
        <label className={label}>
          Institution
          <input required className={field} value={f.institution} onChange={set("institution")} />
        </label>
        <label className={label}>
          Your role
          <select className={field} value={f.role} onChange={set("role")}>
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      <label className={label}>
        Project title
        <input required className={field} value={f.title} onChange={set("title")} />
      </label>
      <label className={label}>
        Your project in two lines
        <textarea required rows={2} className={field} value={f.summary} onChange={set("summary")} />
      </label>
      <fieldset>
        <legend className={label}>What you need</legend>
        <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2">
          {NEEDS.map((n) => (
            <label key={n} className="inline-flex min-h-[44px] items-center gap-2 text-base text-slate-800">
              <input type="checkbox" className="rounded border-slate-400 text-pink-700" checked={f.needs.includes(n)} onChange={() => toggle(n)} />
              {n}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={label}>
        Expected end date
        <input type="month" className={`${field} sm:max-w-xs`} value={f.end} onChange={set("end")} />
      </label>
      <label className="flex items-start gap-2 text-base text-slate-800">
        <input required type="checkbox" className="mt-1 rounded border-slate-400 text-pink-700" checked={f.agree} onChange={set("agree")} />
        <span>This is non-commercial research or teaching. If we publish, we will cite NotiFlow&apos;s methodology page.</span>
      </label>
      <button type="submit" className={btn.primary}>
        Send request
      </button>
    </form>
  );
}
