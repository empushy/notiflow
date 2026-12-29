// Terms of use and data licence (persona re-run 2026-12-29 item 13), from growth's
// marketing/social/queue/LEGAL-DRAFT-2026-12-29-terms-and-data-licence.md (Parts A and B), word for word.
// Behind DATA_LICENCE (default OFF): Kieran approves the legal text before these pages go live. Edit the text here only
// after an approved change to the draft. Pure data (node --test reads it).

export const TERMS_VERSION = "Version 1.0, December 2026";

export const TERMS_OF_USE = {
  path: "/terms/use",
  title: "NotiFlow terms of use",
  intro: "",
  sections: [
    ["Who we are.", "NotiFlow is run by EmPushy, based in Ireland. Contact: hello@empushy.com."],
    ["These terms.", "They apply when you use notiflow.empushy.com, with or without an account. Buying Watchlist adds our Watchlist terms of sale; a data or API deal adds the data licence."],
    ["Business use.", "NotiFlow is for professional use. If you use it for an organisation, you accept these terms for it."],
    ["Your account.", "Keep your sign-in to yourself. One account per person. Tell us if you think someone else has used it."],
    ["What you may do.", "Look at, quote and use NotiFlow figures and charts in your own work, including for clients, with a credit: \"Source: NotiFlow\"."],
    [
      "What you may not do.",
      [
        "scrape, crawl or download NotiFlow in bulk, or get around sign-in, plan limits or rate limits;",
        "copy figures or push texts into a dataset, product or model offered to others, or use them to build a competing product;",
        "resell or republish NotiFlow pages as a whole;",
        "try to identify any person from the data;",
        "paste personal data (names, phone numbers, customer details) into Check.",
      ],
    ],
    ["Figures are directional.", "Brands segment and personalise their sends, so a figure describes what we see, not a brand's total output. Coverage labels say how far to trust each one. NotiFlow is information, not advice; check anything you rely on for a big decision."],
    ["Brand names.", "Brand names and trademarks belong to their owners. Their appearance in NotiFlow does not mean they endorse or work with us. Brands can ask for a correction at hello@empushy.com; we reply within 5 working days."],
    ["Free tools can change.", "We may change or stop free features at any time. Paid plans follow their own terms."],
    ["Liability.", "We provide NotiFlow with reasonable care. We are not liable for indirect loss, lost profit or lost data. For free use our total liability is EUR 100; for paid use it is what you paid us in the 12 months before the claim. Nothing here limits liability that the law does not allow us to limit."],
    ["Ending.", "You can stop using NotiFlow and delete your account at any time. We can suspend an account that breaks section 6."],
    ["Changes.", "We post changes here with a new version and date, and email account holders about changes that matter."],
    ["Law.", "Irish law; Irish courts."],
  ],
};

export const DATA_LICENCE_TERMS = {
  path: "/terms/data",
  title: "NotiFlow data licence",
  intro: "Applies to any NotiFlow data we deliver outside the website: CSV or PDF exports, Custom data deliveries and API responses (\"the Data\"), unless a signed order form says otherwise.",
  sections: [
    ["Licence.", "We give your organisation a non-exclusive, non-transferable licence to use the Data for its internal business purposes, and in work for its own clients, for as long as your plan or order runs."],
    ["Client work.", "You may put figures and charts from the Data in reports and presentations for your clients, credited \"Source: NotiFlow\". You may not hand clients the Data itself (files, raw rows, API access)."],
    [
      "Not allowed.",
      [
        "resell, sublicense, publish or share the Data as a dataset;",
        "use the Data to train or improve a model, dataset or product offered to others, or a competing product;",
        "combine the Data with other data to identify any person;",
        "publish push or email texts from the Data in bulk (short quotes inside your own commentary are fine);",
        "remove coverage labels in a way that makes a figure misleading.",
      ],
    ],
    ["Aggregates.", "Figures you create yourself from the Data (for example, your own index or chart) may be kept after the licence ends if they cannot be turned back into the Data."],
    ["When the licence ends.", "Stop using the Data and delete copies within 30 days, apart from aggregates under section 4 and copies you must keep by law. On request, confirm deletion in writing."],
    ["API.", "Keys are for your organisation only. Respect rate limits. We may change endpoints with 30 days' notice for paid plans."],
    ["No warranty on completeness.", "The Data reflects what we see; it is not a complete record of any brand's messages. Coverage labels and the methodology page describe its limits."],
    ["Liability, law.", "As in the terms of use (sections 10 and 13)."],
  ],
};

export const LEGAL_TEXTS = [TERMS_OF_USE, DATA_LICENCE_TERMS];
