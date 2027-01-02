// Mentions v3: a label read by a model (the redesign's Inferred chip look), linking to Methodology > Labels read by models.
import React from "react";
import { Link } from "react-router-dom";

import { RUN9_WEB } from "../../flags.js";
import { INFERRED_HREF, inferredTip } from "../../utils/trending.js";

// Persona run 9 (R9-13): the chip names the model that read the label; offers and triggers are not mentions.
export const CHIP_TIPS = {
  offer: "Read by NotiFlow's offer model, a trained classifier on the push text, checked on hand-labelled pushes. See Methodology.",
  push: "Read by NotiFlow's push model, a trained classifier on the push text, checked on hand-labelled pushes. See Methodology.",
};

// model (round 4, MENTIONS_R4): the model that labelled it, named in the tooltip; omitted = the generic line.
// kind (RUN9_WEB): "offer" or "push" for labels read by those models instead of the mentions type model.
export default function InferredChip({ model = null, kind = "" }) {
  const tip = (RUN9_WEB && CHIP_TIPS[kind]) || inferredTip(model);
  return (
    <Link to={INFERRED_HREF} title={tip} data-inferred data-model={model || undefined}
      className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[12px] font-semibold text-amber-900 hover:border-amber-400">
      Inferred<span className="sr-only">: {tip}</span>
    </Link>
  );
}
