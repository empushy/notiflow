// "See a sample brand page" (audit 2026-12-29, C1): the secondary link next to every sign-up gate and EUR 99 CTA.
// Renders nothing when VITE_FEATURE_SAMPLE_BRAND_PAGE is "0".
import React from "react";
import { Link } from "react-router-dom";
import { SAMPLE_BRAND_PAGE } from "../../flags.js";
import { SAMPLE_LINK_TEXT, SAMPLE_PATH } from "../../utils/sampleBrand";
import { btn } from "./tokens";

export default function SampleLink({ className = btn.cta, onClick, children = SAMPLE_LINK_TEXT }) {
  if (!SAMPLE_BRAND_PAGE) return null;
  return (
    <Link to={SAMPLE_PATH} className={className} onClick={onClick}>
      {children}&nbsp;→
    </Link>
  );
}
