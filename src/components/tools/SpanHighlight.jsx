// Highlights what a push detector found (detectors.js spans) in the title and message, with a small key.
// Used by the Push Decoder and Grade your push. Colour is never the only cue: each mark has a title and
// screen-reader label, and the key names every colour shown.
import React from "react";
import { spanSegments } from "../../utils/tools/detectors";

// Literal class strings so Tailwind keeps them.
const STYLE = {
  discount: { cls: "bg-amber-200 text-amber-950", key: "Discount" },
  offer: { cls: "bg-teal-200 text-teal-950", key: "Offer" },
  promo_code: { cls: "bg-violet-200 text-violet-950", key: "Promo code" },
  personalised: { cls: "bg-sky-200 text-sky-950", key: "Personalised" },
  seasonal: { cls: "bg-emerald-200 text-emerald-950", key: "Seasonal" },
  // labels only the push tagger (our API, pushTagger.js) finds
  urgency: { cls: "bg-rose-200 text-rose-950", key: "Urgency" },
  cta: { cls: "bg-indigo-200 text-indigo-950", key: "Call to action" },
  social_proof: { cls: "bg-lime-200 text-lime-950", key: "Social proof" },
  reward: { cls: "bg-orange-200 text-orange-950", key: "Reward" },
  curiosity: { cls: "bg-fuchsia-200 text-fuchsia-950", key: "Curiosity" },
  // evidence for the campaign type on Check ("Reads as: ..."), when the model gives spans (checkType.js)
  evidence: { cls: "bg-pink-200 text-pink-950", key: "Words behind the label" },
};
const ORDER = ["discount", "offer", "promo_code", "personalised", "seasonal", "urgency", "cta", "social_proof", "reward", "curiosity", "evidence"];

function Marked({ text, spans }) {
  return spanSegments(text, spans).map((seg, i) => {
    if (!seg.labels.length) return <React.Fragment key={i}>{seg.text}</React.Fragment>;
    const labels = ORDER.filter((l) => seg.labels.includes(l));
    const st = STYLE[labels[0]] || STYLE.discount;
    const names = labels.map((l) => (STYLE[l] ? STYLE[l].key : l)).join(", ");
    return (
      <mark key={i} className={`${st.cls} rounded px-0.5`} title={names}>
        {seg.text}
        <span className="sr-only"> ({names})</span>
      </mark>
    );
  });
}

// title/body: the pasted text; spans: [{field, start, end, label}]. titleClass/bodyClass style the two lines;
// showKey={false} leaves the key out (render <HighlightKey> elsewhere).
export function HighlightedPush({ title, body, spans, titleClass = "", bodyClass = "", showKey = true }) {
  const list = spans || [];
  const used = ORDER.filter((l) => list.some((x) => x.label === l));
  return (
    <>
      {title ? (
        <div className={titleClass}>
          <Marked text={title} spans={list.filter((x) => x.field === "title")} />
        </div>
      ) : null}
      {body ? (
        <div className={bodyClass}>
          <Marked text={body} spans={list.filter((x) => x.field === "body")} />
        </div>
      ) : null}
      {showKey && used.length > 0 && (
        <ul className="flex flex-wrap gap-2 mt-2 text-[13px]" aria-label="Highlight key">
          {used.map((l) => (
            <li key={l} className={`${STYLE[l].cls} rounded px-1.5`}>
              {STYLE[l].key}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default HighlightedPush;
