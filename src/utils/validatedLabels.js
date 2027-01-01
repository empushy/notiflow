// Outward data contract, web side (REPLY-2027-01-01-data-contract-fix; API twin app/services/validated_labels.py).
// Pure, so node --test can import it. With DATA_CONTRACT on (default; VITE_FEATURE_DATA_CONTRACT=0 = kill switch) the
// pages keep only labels a validated model backs:
//   triggers: urgency, social proof, reward (tagger v3 held-out + 10 Dec top-up). Seasonal joins only when its v4
//             head ships (add it here with the API's PUSH_TRIGGERS_V4); personalised and curiosity failed.
//   tone:     none (tone is held: flags.js TONE_HELD). context: none.
// The API strips the rest already; this is the belt to its braces for cached or older answers.
import { DATA_CONTRACT } from "../flags.js";

export const VALIDATED_TRIGGERS = ["urgency", "social_proof", "reward"];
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
