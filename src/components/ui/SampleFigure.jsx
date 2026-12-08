// The sample digest image. Desktop shows the full page; below 640 px (MINIMAL.md "Mobile") a page whose text would be
// unreadable becomes a cropped thumbnail of its top half that links to the full sample.
//   <SampleFigure caption="..." className="mx-auto w-full max-w-md" loading="eager" />
import React from "react";
import { SAMPLE } from "../../utils/markets";

export const SAMPLE_URL = "https://www.empushy.com/tracker#sample";

export default function SampleFigure({ caption, className = "", loading = "lazy" }) {
  return (
    <>
      <figure className={`hidden sm:block ${className}`}>
        <img
          src={SAMPLE.src}
          width={SAMPLE.width}
          height={SAMPLE.height}
          alt={SAMPLE.alt}
          loading={loading}
          className="w-full rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.12)]"
        />
        {caption && <figcaption className="mt-2 text-sm text-slate-600">{caption}</figcaption>}
      </figure>
      <a href={SAMPLE_URL} className="group block sm:hidden">
        <span
          className="block overflow-hidden rounded-xl border border-slate-200 bg-white"
          style={{ aspectRatio: `${SAMPLE.width} / ${SAMPLE.height / 2}` }}
        >
          <img src={SAMPLE.src} width={SAMPLE.width} height={SAMPLE.height} alt={SAMPLE.alt} loading={loading} className="w-full" />
        </span>
        <span className="mt-3 block font-semibold text-pink-700 group-hover:underline">See the sample&nbsp;→</span>
      </a>
    </>
  );
}
