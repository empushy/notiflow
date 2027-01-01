// Terms of use and data licence: FINAL text approved by Kieran on 29 Dec 2026 21:21 ("push them"), verbatim from
// marketing/social/queue/LEGAL-FINAL-2026-12-29-terms-of-use-and-data-licence.md (Part A at /terms/use, Part B at
// /terms/data). Behind DATA_LICENCE (default ON since that approval). Change this text only with a new approved
// version: bump TERMS_VERSION and date it.
// v1.2 (31 Dec 2026, LICENCE_V12, run 7 gaps): the rankings line matches the Rankings page, and Agency briefs made in
// the app may omit the credit like the ones we produce. Needs Kieran's OK before push (else VITE_FEATURE_LICENCE_V12=0).
import { LICENCE_V12 } from "../flags.js";

// Body shapes: a string (with **bold** runs), or a list of items; an item is a string or [bold lead, text].

export const TERMS_VERSION = "Version 1.0, 29 December 2026";
// The data licence has its own version (v1.1 approved by Kieran 30 Dec 2026, LEGAL-FINAL-2026-12-30-data-licence-v1.1.md).
export const DATA_LICENCE_VERSION = LICENCE_V12 ? "Version 1.2, 31 December 2026" : "Version 1.1, 30 December 2026";

export const TERMS_OF_USE = {
  path: "/terms/use",
  title: "NotiFlow terms of use",
  intro: "",
  sections: [
    ["Who we are.", "NotiFlow is run by EmPushy, based in Ireland. Contact: hello@empushy.com."],
    ["These terms.", "They apply when you use notiflow.empushy.com, with or without an account, including the free tools, the sample pages and any sandbox key. Buying a plan adds its terms of sale. Data we deliver outside the website (exports, Custom data, API responses, research data cuts) is covered by our data licence. How we handle your personal data is set out in our privacy notice."],
    ["Professional use.", "NotiFlow is a business tool. If you use it for an organisation, you accept these terms on its behalf and confirm you are allowed to."],
    ["Your account and keys.", "Keep your sign-in and any API or sandbox key to yourself. One account per person. Tell us straight away if you think someone else has used your account or key."],
    ["What you may do.", "Look at, quote and use NotiFlow figures and charts in your own work, including work for your clients, with the credit \"Source: NotiFlow\"."],
    ["Research and teaching.", "You may use NotiFlow figures in non-commercial research and teaching, citing our methodology page and its version. Research access beyond a free account is covered by section 9 of the data licence."],
    [
      "What you may not do.",
      [
        "scrape, crawl or download NotiFlow in bulk, or get around sign-in, plan limits or rate limits;",
        "copy figures or message texts into a dataset, product or model offered to others, or use them to build a competing product;",
        "resell or republish NotiFlow pages as a whole;",
        "try to identify any person from the data;",
        "paste personal data (names, phone numbers, customer details) into Check or any other input box.",
      ],
    ],
    ["What the figures mean.", "Brands segment and personalise what they send, so a figure describes what we see, not a brand's total output. Coverage labels say how far to trust each figure. A **market view** shows a brand's market while the brand's own history builds. A **similar-brands cohort** shows brands we track that resemble the one you searched for; it does not describe that brand. NotiFlow is information, not advice: check anything you rely on for an important decision."],
    ["Brand names.", "Brand names and trademarks belong to their owners. Their appearance in NotiFlow does not mean they endorse or work with us. A brand can ask for a correction at hello@empushy.com; we reply within 5 working days."],
    ["Free features can change.", "We may change or stop free features at any time. Paid plans follow their own terms."],
    ["Liability.", "We provide NotiFlow with reasonable care. We are not liable for indirect loss, lost profit or lost data. For free use our total liability is EUR 100; for paid use it is the amount you paid us in the 12 months before the claim. Nothing in these terms limits liability that the law does not allow us to limit."],
    ["Ending.", "You can stop using NotiFlow and delete your account at any time. We can suspend an account or key that breaks section 7, and we will tell you why."],
    ["Changes.", "We post changes here with a new version number and date, and email account holders about changes that matter."],
    ["Law.", "Irish law applies, and the Irish courts decide disputes."],
  ],
};

export const DATA_LICENCE_TERMS = {
  path: "/terms/data",
  title: "NotiFlow data licence",
  version: DATA_LICENCE_VERSION,
  changes: LICENCE_V12
    ? "Changes in 1.2 (31 December 2026): section 3, Agency white-label briefs made in the app; section 4, what a NotiFlow ranking may be presented as. Changes in 1.1 (30 December 2026): section 3, white-label briefs we produce for Agency plans; section 9, public deposit of aggregated research cuts with a DOI."
    : "Changes in 1.1 (30 December 2026): section 3, white-label briefs we produce for Agency plans; section 9, public deposit of aggregated research cuts with a DOI.",
  intro: "This licence covers any NotiFlow data we deliver outside the website: CSV and PDF exports, Custom data deliveries, API responses and research data cuts (\"the Data\"). It applies unless a signed order form says otherwise. The terms of use also apply.",
  sections: [
    ["What the Data is.", "The Data can be market-level (a market or cohort as a whole) or brand-level (one tracked brand's send hours, days, offers, tone, themes, subject-line traits and trends). Brand-level Data shows shares, profiles and indices, not message counts, and it never includes data about any person."],
    ["Licence.", "We give your organisation a non-exclusive, non-transferable licence to use the Data for its internal business purposes, and in work for its own clients, for as long as your plan or order runs."],
    ["Client work and agencies.", "You may put figures and charts from the Data, including brand-level figures, in reports, briefs and presentations for your clients, credited \"Source: NotiFlow\". " + (LICENCE_V12 ? "Agency white-label briefs, whether we produce them or you make them in the app, may omit the credit." : "Agency white-label briefs we produce may omit the credit.") + " Agency plans may also give each named client its own login. You may not hand any client the Data itself (files, raw rows, API access or keys)."],
    [
      "Not allowed.",
      [
        "resell, sublicense, publish or share the Data as a dataset;",
        "use the Data to train, fine-tune, evaluate or feed (for example by retrieval) a model, dataset or product offered to others, or a competing product;",
        "combine the Data with other data to identify any person;",
        "publish message texts from the Data in bulk (short quotes inside your own commentary are fine);",
        LICENCE_V12
          ? "present a NotiFlow ranking as a measure of a brand's total sending, audience or results (rankings cover the pushes NotiFlow tracks; credit \"Source: NotiFlow\");"
          : "present brand-level figures as a ranking of brands by how much they send;",
        "remove or change coverage labels in a way that makes a figure misleading.",
      ],
    ],
    ["Your own derived figures.", "Figures you create yourself from the Data (for example, your own index or chart) may be kept after the licence ends, as long as they cannot be turned back into the Data."],
    ["When the licence ends.", "Stop using the Data and delete copies within 30 days, except derived figures under section 5 and copies the law requires you to keep. On request, confirm deletion in writing."],
    [
      "API.",
      [
        "Keys belong to your organisation only.",
        "Respect the rate limits shown in the API documentation.",
        "Sandbox keys return sample brands only and are for evaluation, not production use.",
        "For paid plans, we give 30 days' notice before removing or breaking an endpoint.",
      ],
    ],
    ["What the Data can and cannot tell you.", "The Data reflects what we see. It is not a complete record of any brand's messages. Coverage labels, market views, cohort labels and the methodology page describe its limits. The Data is provided as is, without any promise that it is complete or fit for a particular purpose, except where the law does not allow that exclusion."],
    [
      "Non-commercial research and teaching.",
      [
        ["Who qualifies:", "staff and students of universities and public research institutes, for a named, non-commercial project. We ask for a university or institute email address and a short project description."],
        ["What you get:", "research and teaching plans and research data cuts, as listed on our academic page."],
        ["Data cuts are frozen", "and may be kept for replication of the named paper. An aggregated cut (market or cohort level, shares and indices only, with no brand-level rows and no message text) may be deposited in a public repository with a DOI, such as Zenodo, under the licence and any embargo date we agree in writing. Any other cut stays within the research team and reviewers."],
        ["Citation:", "cite the methodology page version you used, and the data cut's DOI if it has one."],
        ["Message text", "in a publication only from the examples we approve, or masked."],
        ["Commercial use is not research:", "consultancy, contract or commercial work, even by an academic, needs a commercial plan."],
        "We may refuse or end research access that does not meet these conditions.",
      ],
    ],
    ["Liability and law.", "As in the terms of use, sections 11 and 14."],
  ],
};

export const LEGAL_TEXTS = [TERMS_OF_USE, DATA_LICENCE_TERMS];
