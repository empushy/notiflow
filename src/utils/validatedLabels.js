// Outward data contract, web side (REPLY-2027-01-01-data-contract-fix; API twin app/services/validated_labels.py).
// Pure, so node --test can import it. With DATA_CONTRACT on (default; VITE_FEATURE_DATA_CONTRACT=0 = kill switch) the
// pages keep only labels a validated model backs:
//   triggers: urgency, social proof, reward (tagger v3 held-out + 10 Dec top-up) and seasonal (trigger head v4,
//             PREREG-TRIG-4; the API serves it only while the v4 head is on and its head file says PASS, and tagRows
//             needs labels.trigger_models.seasonal); personalised and curiosity failed.
//   tone:     per push only, the tone-3 tones urgent, curious (shown as Teaser) and informative (flags.js TONE3;
//             PREREG-TONE-3 held-out passes). The tone mixes / families stay held (flags.js TONE_HELD). context: none.
// The API strips the rest already; this is the belt to its braces for cached or older answers.
import { DATA_CONTRACT, TONE3 } from "../flags.js";

// Tone per push (tone-3, 2027-01-01): the tones the API may send and how a card names them. "Teaser" for curious keeps
// it apart from the curiosity trigger, which failed its check.
export const VALIDATED_TONES = ["urgent", "curious", "informative"];
export const TONE_LABEL = { urgent: "Urgent", curious: "Teaser", informative: "Informative" };
export const TONE_ACCURACY = "right about 9 in 10 times";

// A push row's tone as a card shows it ({key, label}), or null: only a validated tone, only while TONE3 is on.
export function pushTone(n, on = TONE3) {
  const k = n && typeof n.tone === "string" ? n.tone.toLowerCase() : "";
  return on && VALIDATED_TONES.includes(k) ? { key: k, label: TONE_LABEL[k] } : null;
}

export const VALIDATED_TRIGGERS = ["urgency", "social_proof", "reward", "seasonal"];
// tagger labels that are triggers or personalisation (the offer labels - discount, promo code, offer type - stay)
const TAGGER_TRIGGERS = ["urgency", "social_proof", "reward", "seasonal", "curiosity", "cta"];
const TAGGER_PERSONAL = ["personalised", "personal_reasons", "personal_hint"];

export function contractOn(on = DATA_CONTRACT) {
  return !!on;
}

// A tagger label (or span label) the tools may show.
export function toolLabelShown(label, on = DATA_CONTRACT) {
  if (!on) return true;
  if (label === "personalised") return false;
  return !TAGGER_TRIGGERS.includes(label) || VALIDATED_TRIGGERS.includes(label);
}

// Seasonal event row on the Decoder: only once seasonal is a validated trigger.
export function seasonalShown(on = DATA_CONTRACT) {
  return !on || VALIDATED_TRIGGERS.includes("seasonal");
}

// Personalised rows / shares (Decoder, Grade, Check): gone with the contract (personalised failed validation).
export function personalisedShown(on = DATA_CONTRACT) {
  return !on;
}

// POST /web/tools/tag labels -> only the shown ones.
export function toolLabels(labels, on = DATA_CONTRACT) {
  if (!on || !labels || typeof labels !== "object") return labels;
  const out = {};
  for (const [k, v] of Object.entries(labels)) {
    if (TAGGER_PERSONAL.includes(k)) continue;
    if (TAGGER_TRIGGERS.includes(k) && !VALIDATED_TRIGGERS.includes(k)) continue;
    out[k] = v;
  }
  return out;
}

// Trigger rows ({key}) -> validated ones only.
export function validTriggerRows(rows, on = DATA_CONTRACT) {
  const list = rows || [];
  return on ? list.filter((r) => r && VALIDATED_TRIGGERS.includes(r.key)) : list;
}

// Explore rankings definitions: no tone:* ranking (no validated tone).
export function rankingDefs(defs, on = DATA_CONTRACT) {
  const list = defs || [];
  return on ? list.filter((d) => !(d && typeof d.key === "string" && d.key.startsWith("tone:"))) : list;
}

// Similar pushes "Also:" names (api similar_pushes.TAG_BITS). The index keeps tagger v3 bits, so its seasonal is the v3
// label, not the validated v4 head: hidden with personalised, call to action and curiosity.
const SIMILAR_HIDDEN = ["personalised", "seasonal", "call to action", "curiosity"];
export function similarAlso(names, on = DATA_CONTRACT) {
  const list = names || [];
  return on ? list.filter((x) => !SIMILAR_HIDDEN.includes(String(x).toLowerCase())) : list;
}
