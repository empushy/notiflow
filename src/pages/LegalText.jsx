// /terms/use and /terms/data (persona re-run 2026-12-29 item 13): the terms of use and the data licence, text from
// src/content/legalTerms.js. Behind DATA_LICENCE (default OFF, routes.jsx): Kieran approves the legal text first.
import React from "react";
import { Link } from "react-router-dom";

import PublicShell from "../components/layout/PublicShell";
import { btn, type } from "../components/ui/tokens";
import { DATA_LICENCE_TERMS, TERMS_OF_USE, TERMS_VERSION } from "../content/legalTerms.js";

function LegalPage({ doc, description }) {
  return (
    <PublicShell title={doc.title} description={description} path={doc.path} width="max-w-3xl" innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-6">
      <header className="space-y-2">
        <h1 className={type.pageH1}>{doc.title}</h1>
        <p className="text-sm text-slate-600">{TERMS_VERSION}</p>
        {doc.intro ? <p className="text-base text-slate-700">{doc.intro}</p> : null}
      </header>
      <ol className="list-decimal space-y-4 pl-6 text-base text-slate-700">
        {doc.sections.map(([head, body]) => (
          <li key={head}>
            <strong className="text-slate-900">{head}</strong>{" "}
            {Array.isArray(body) ? (
              <>
                <ul className="mt-2 list-disc space-y-1 pl-6">
                  {body.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </>
            ) : (
              body
            )}
          </li>
        ))}
      </ol>
      <p>
        <Link to="/terms" className={btn.cta}>
          ← All terms and policies
        </Link>
      </p>
    </PublicShell>
  );
}

export function TermsOfUse() {
  return <LegalPage doc={TERMS_OF_USE} description="The terms for using NotiFlow, with or without an account." />;
}

export function DataLicence() {
  return <LegalPage doc={DATA_LICENCE_TERMS} description="How you may use NotiFlow data delivered as exports, Custom data and API responses." />;
}
