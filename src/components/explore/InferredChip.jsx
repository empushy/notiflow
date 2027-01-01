// Mentions v3: a label read by a model (the redesign's Inferred chip look), linking to Methodology > Labels read by models.
import React from "react";
import { Link } from "react-router-dom";

import { INFERRED_HREF, INFERRED_TIP } from "../../utils/trending.js";

export default function InferredChip() {
  return (
    <Link to={INFERRED_HREF} title={INFERRED_TIP} data-inferred
      className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[12px] font-semibold text-amber-900 hover:border-amber-400">
      Inferred<span className="sr-only">: {INFERRED_TIP}</span>
    </Link>
  );
}
