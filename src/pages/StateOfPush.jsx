// /state-of-push: landing page for the State of App Push 2026 report (flagged, see utils/stateOfPush.js).
// Teaser image, three headline numbers and an email form; the report itself is emailed, not hosted here.
import React, { useEffect, useRef, useState } from "react";
import { ToolShell, ToolHero, Card, Msg, btnPrimary, inputClass, labelClass } from "../components/tools/ToolParts";
import { SOP_STATS, SOP_TOTALS } from "../utils/stateOfPush";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INSIDE = [
  "How often apps push, by app category, archive vs live",
  "Whether the typical app is pushing more, year on year",
  "When apps send: the busiest hours and days",
  "How push copy is changing: length, emoji and tone",
  "Each category's house style",
  "A seasonal calendar: 13 moments across 52 weeks",
];

function SourceTag({ source }) {
  const live = source === "Live";
  return (
    <span
      className={`inline-block text-[12px] font-bold uppercase tracking-wider rounded-full px-2.5 py-0.5 ${
        live ? "bg-amber-100 text-amber-900" : "bg-pink-100 text-pink-700"
      }`}
    >
      {source}
    </span>
  );
}

function ReportSignup() {
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const [state, setState] = useState("idle"); // idle | sending | done
  const [msg, setMsg] = useState(null);
  const [url, setUrl] = useState("");
  const emailRef = useRef(null);
  const thanksRef = useRef(null);

  useEffect(() => {
    if (state === "done" && thanksRef.current) thanksRef.current.focus();
  }, [state]);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    const v = email.trim();
    if (!EMAIL_RE.test(v)) {
      setMsg({ text: "Please enter a valid email address.", err: true });
      emailRef.current && emailRef.current.focus();
      return;
    }
    setState("sending");
    try {
      const r = await fetch("/api/state-of-push-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: v, company_site: hp }),
      });
      if (r.status === 400) {
        setMsg({ text: "Please enter a valid email address.", err: true });
        setState("idle");
        return;
      }
      if (!r.ok) throw new Error("signup_failed");
      const data = await r.json().catch(() => ({}));
      if (data && typeof data.url === "string" && data.url.startsWith("https://")) setUrl(data.url);
    } catch {
      setMsg({ text: "Sorry, that didn't go through. Please try again in a minute.", err: true });
      setState("idle");
      return;
    }
    setState("done");
  };

  return (
    <section
      id="get-report"
      className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-7 scroll-mt-4"
      aria-labelledby="sop-get-h"
    >
      <h2 id="sop-get-h" className="text-xl sm:text-2xl font-extrabold text-slate-950">
        Get the free report
      </h2>
      <p className="text-sm text-slate-700 mt-1">12 pages, PDF. We'll email it to you.</p>
      {state === "done" ? (
        <div ref={thanksRef} tabIndex={-1} role="status" className="mt-4">
          <p className="text-slate-900">
            <strong>Thanks, you're on the list.</strong> We'll email the State of App Push 2026 report to{" "}
            <strong className="break-all">{email.trim()}</strong>. If it hasn't arrived in a couple of days, check your spam folder.
          </p>
          {url && (
            <a className={`${btnPrimary} mt-4`} href={url} target="_blank" rel="noopener noreferrer">
              Download the report now (PDF)
            </a>
          )}
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-4">
          <label htmlFor="sop-email" className={labelClass}>
            Your work email
          </label>
          <input
            id="sop-email"
            ref={emailRef}
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="you@company.com"
            className={inputClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
            <label htmlFor="sop-company-site">Leave this empty</label>
            <input id="sop-company-site" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
          </div>
          <p className="text-sm text-slate-700 mt-2.5">
            We'll email you the report and the occasional NotiFlow update. Unsubscribe any time.
          </p>
          <button type="submit" className={`${btnPrimary} mt-4`} disabled={state === "sending"}>
            {state === "sending" ? "Sending..." : "Email me the report"}
          </button>
          <Msg msg={msg} />
        </form>
      )}
    </section>
  );
}

export default function StateOfPush() {
  return (
    <ToolShell
      title="State of App Push 2026"
      description="Free report: how often apps push, when they send and what they say, by app category. Archive 2020-2026 and live autumn 2026."
      path="/state-of-push"
      skipLabel="Skip to the report"
      wide
    >
      <ToolHero
        hub
        eyebrow="Free report"
        lead="Benchmarks for how often apps push, when, and what they say, by app category. Archive 2020-2026 plus live autumn 2026."
      >
        State of App Push 2026
      </ToolHero>

      <p>
        <a href="#get-report" className={btnPrimary}>
          Get the free report
        </a>
      </p>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        <img
          src="/state-of-push/teaser.png"
          width="1080"
          height="1350"
          alt="State of App Push 2026 teaser: the typical app pushes every 1.9 days, 20:00 is the busiest hour, 29% of apps mention Christmas in the peak week, and the same apps changed by -3% year on year."
          className="order-2 md:order-1 w-full h-auto rounded-2xl border border-slate-200 shadow-[0_6px_24px_rgba(15,23,42,0.06)]"
        />

        <div className="order-1 md:order-2 space-y-4 min-w-0">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950">Three numbers from the report</h2>
          <ul className="grid grid-cols-1 gap-3">
            {SOP_STATS.map((s) => (
              <li key={s.value} className="min-w-0">
                <Card className="!p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-3xl sm:text-4xl font-extrabold text-pink-700">{s.value}</span>
                    <SourceTag source={s.source} />
                  </div>
                  <p className="text-slate-800 mt-2">{s.text}</p>
                  <p className="text-[13px] text-slate-600 mt-1">
                    {s.source}: {s.window}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
          <p className="text-sm text-slate-700">
            Built on {SOP_TOTALS.pushes} pushes from {SOP_TOTALS.brands} brands across {SOP_TOTALS.categories} app categories (
            {SOP_TOTALS.window}), plus live data from autumn 2026.
          </p>
        </div>
      </div>

      <Card aria-labelledby="sop-inside-h">
        <h2 id="sop-inside-h" className="text-xl sm:text-2xl font-extrabold text-slate-950">
          What's inside
        </h2>
        <ul className="mt-3 space-y-2 list-disc pl-5 text-slate-800">
          {INSIDE.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </Card>

      <ReportSignup />

      <p className="text-[13px] text-slate-600">
        Counts are pushes observed by NotiFlow. Apps segment and personalise sends, so treat volumes as directional, not an
        app's total output. Times are Irish time.
      </p>
    </ToolShell>
  );
}
