// /terms/use and /terms/data: the terms of use and the data licence, approved text from src/content/legalTerms.js
// (Kieran, 29 Dec 2026). Behind DATA_LICENCE (default ON). Each section has an anchor (#section-9) so other pages
// can link a section (the academic page links /terms/data#section-9).
import React from "react";
import { Link } from "react-router-dom";

import PublicShell from "../components/layout/PublicShell";
import GuideLink from "../components/ui/GuideLink";
import { btn, type } from "../components/ui/tokens";
import { DATA_LICENCE_TERMS, TERMS_OF_USE, TERMS_VERSION } from "../content/legalTerms.js";

// "a **market view** shows" -> text with <strong> runs.
export function Rich({ text }) {
  return String(text)
    .split(/\*\*(.+?)\*\*/g)
    .map((part, i) => (i % 2 ? <strong key={i} className="text-slate-900">{part}</strong> : <React.Fragment key={i}>{part}</React.Fragment>));
}

function Body({ body }) {
  if (!Array.isArray(body)) return <Rich text={body} />;
  return (
    <ul className="mt-2 list-disc space-y-1 pl-6">
      {body.map((b) => {
        const [lead, text] = Array.isArray(b) ? b : [null, b];
        return (
          <li key={lead || text}>
            {lead ? <strong className="text-slate-900">{lead}</strong> : null}
            {lead ? " " : null}
            <Rich text={text} />
          </li>
        );
      })}
    </ul>
  );
}

// guide: the /guide entry with the plain-English summary ("What you can do with the data"); the legal text is unchanged.
function LegalPage({ doc, description, guide = null }) {
  return (
    <PublicShell title={doc.title} description={description} path={doc.path} width="max-w-3xl" innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-6">
      <header className="space-y-2">
        <h1 className={type.pageH1}>{doc.title}</h1>
        <p className="text-sm text-slate-600">{doc.version || TERMS_VERSION}</p>
        {doc.intro ? <p className="text-base text-slate-700">{doc.intro}</p> : null}
        {guide ? <GuideLink id={guide} /> : null}
      </header>
      <ol className="list-decimal space-y-4 pl-6 text-base text-slate-700">
        {doc.sections.map(([head, body], i) => (
          <li key={head} id={`section-${i + 1}`} className="scroll-mt-24">
            <strong className="text-slate-900">{head}</strong> <Body body={body} />
          </li>
        ))}
      </ol>
      {doc.changes ? <p className="text-sm italic text-slate-600">{doc.changes}</p> : null}
      <p>
        <Link to="/terms" className={btn.cta}>
          ← All terms and policies
        </Link>
      </p>
    </PublicShell>
  );
}

export function TermsOfUse() {
  return <LegalPage doc={TERMS_OF_USE} guide="data-licence" description="The terms for using NotiFlow, with or without an account." />;
}

export function DataLicence() {
  return <LegalPage doc={DATA_LICENCE_TERMS} guide="data-licence" description="How you may use NotiFlow data delivered as exports, Custom data, API responses and research data cuts." />;
}
