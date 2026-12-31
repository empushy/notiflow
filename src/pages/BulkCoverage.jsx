// /coverage/bulk (persona run 3, Priya; BULK_COVERAGE): paste up to 25 brands, get one coverage row each, in
// /coverage's words. Growth copy REPLY-2026-12-30-run3-growth 1.3. Names, channels and months only: no counts.
import React, { useState } from "react";
import { Link } from "react-router-dom";

import AppShell from "../components/layout/AppShell";
import { PageHead } from "../components/ui/PageHead";
import { btn } from "../components/ui/tokens";
import { API_URL, ARCHIVE_VIEW, RUN6_WEB } from "../flags.js";
import { CONTACT_EMAIL } from "../constants.js";
import { BULK_MAX, agencyMailto, checkBulk, parseNames, tableCsv, tableRow } from "../utils/bulkCoverage.js";
import { coverageHref } from "../utils/searchMiss";
import GuideLink from "../components/ui/GuideLink";

function GetCell({ t }) {
  if (t.status === "tracked" || t.status === "thin")
    return (
      <span>
        {t.get}
        {t.line ? <span className="block text-xs text-slate-600">{t.line}</span> : null}{" "}
        {t.slug ? (
          <Link to={`/watch/${t.slug}`} className={btn.link}>
            Open page
          </Link>
        ) : null}
      </span>
    );
  if (t.status === "archive")
    return (
      <span>
        {t.get}
        {t.line ? <span className="block text-xs text-slate-600">{t.line}</span> : null}{" "}
        {ARCHIVE_VIEW && t.slug ? (
          <Link to={`/archive/${t.slug}`} className={btn.link}>
            Open archive view
          </Link>
        ) : null}
      </span>
    );
  return (
    <span>
      {t.get}
      {t.similar?.length ? <span className="block text-xs text-slate-600">{t.similar.join(", ")}</span> : null}{" "}
      <Link to={RUN6_WEB && t.cohort ? t.cohort : coverageHref(t.query)} className={btn.link}>
        See similar brands
      </Link>{" "}
      <Link to={`/coverage?q=${encodeURIComponent(t.query)}#request`} className="text-xs text-slate-600 underline">
        Request
      </Link>
    </span>
  );
}

export default function BulkCoverage() {
  const [text, setText] = useState("");
  const [state, setState] = useState({ status: "idle" });
  const submit = async (e) => {
    e.preventDefault();
    const { names, more } = parseNames(text);
    if (!names.length) return;
    setState({ status: "loading", more });
    try {
      const rows = (await checkBulk(API_URL, names)).map(tableRow);
      setState({ status: "done", rows, more });
    } catch (err) {
      setState({ status: "error", slow: err?.status === 429 });
    }
  };
  const rows = state.rows || [];
  const csvHref = rows.length ? `data:text/csv;charset=utf-8,${encodeURIComponent(tableCsv(rows))}` : "";

  return (
    <AppShell
      title="Check up to 25 brands at once"
      description="Paste your clients' rivals, one per line: see which NotiFlow tracks, on which channels and since when."
      path="/coverage/bulk"
      width="max-w-5xl"
      className="space-y-6"
      index
    >
      <PageHead kicker="Coverage" title="Check up to 25 brands at once" purpose="Paste your clients' rivals, one per line. We show what we track for each." />
      <GuideLink id="bulk-coverage" />
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor="bulk-names" className="sr-only">
          Brands, one per line
        </label>
        <textarea
          id="bulk-names"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"One brand per line, e.g.\nZara\nASOS\nPrimark"}
          className="block w-full rounded-xl border-slate-300 text-base focus:border-pink-700 focus:ring-pink-700"
        />
        <button type="submit" className={btn.primary} disabled={state.status === "loading"}>
          {state.status === "loading" ? "Checking…" : "Check coverage"}
        </button>
      </form>

      {state.more ? <p className="text-sm text-slate-700">Checking the first {BULK_MAX}. Paste the rest in a second batch.</p> : null}
      {state.status === "error" ? (
        <p role="alert" className="text-base text-slate-800">
          {state.slow ? "That's a lot of checks in an hour. Please try again a little later." : "Couldn't check right now. Please try again."}
        </p>
      ) : null}

      {state.status === "done" && rows.length ? (
        <section className="space-y-4" aria-label="Coverage table">
          <div className="overflow-x-auto">
            <table className="nf-stack w-full text-left text-sm max-sm:text-base">
              <thead>
                <tr className="text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Brand</th>
                  <th className="py-2 pr-4 font-semibold">Push</th>
                  <th className="py-2 pr-4 font-semibold">Email</th>
                  <th className="py-2 pr-4 font-semibold">Since</th>
                  <th className="py-2 font-semibold">What you get</th>
                </tr>
              </thead>
              <tbody className="text-slate-700">
                {rows.map((t) => (
                  <tr key={t.query} className="border-t border-slate-200 align-top">
                    <td className="py-2 pr-4 font-semibold text-slate-900">
                      {t.brand}
                      {t.alias ? <span className="block text-xs font-normal text-slate-600">{t.alias}</span> : null}
                    </td>
                    <td className="py-2 pr-4" data-label="Push">{t.push || "–"}</td>
                    <td className="py-2 pr-4" data-label="Email">{t.email || "–"}</td>
                    <td className="py-2 pr-4 whitespace-nowrap" data-label="Since">{t.since || "–"}</td>
                    <td className="py-2" data-label="What you get">
                      <GetCell t={t} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-base text-slate-800">
            Happy with the list?{" "}
            <a href={agencyMailto(CONTACT_EMAIL, rows)} className={btn.link}>
              Send it with your Agency request
            </a>
            {" · "}
            <a href={csvHref} download="notiflow-coverage.csv" className={btn.link}>
              Download this table (CSV)
            </a>
          </p>
        </section>
      ) : null}
    </AppShell>
  );
}
