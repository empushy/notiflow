// Mentions v3: a label read by a model (the redesign's Inferred chip look), linking to Methodology > Labels read by models.
import React from "react";
import { Link } from "react-router-dom";

import { INFERRED_HREF, inferredTip } from "../../utils/trending.js";

// model (round 4, MENTIONS_R4): the model that labelled it, named in the tooltip; omitted = the generic line.
export default function InferredChip({ model = null }) {
  const tip = inferredTip(model);
  return (
    <Link to={INFERRED_HREF} title={tip} data-inferred data-model={model || undefined}
      className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[12px] font-semibold text-amber-900 hover:border-amber-400">
      Inferred<span className="sr-only">: {tip}</span>
    </Link>
  );
}
