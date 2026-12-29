// The status chip of a trending term or entity (New, Rising, Peaking, Fading, Seasonal), with its meaning as a tooltip.
import React from "react";

import { STATUS_HINT, STATUS_TONE } from "../../utils/trending";

export default function StatusChip({ status, label }) {
  if (!status) return null;
  return (
    <span title={STATUS_HINT[status]} className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[status] || STATUS_TONE.fading}`}>
      {label || status}
    </span>
  );
}
