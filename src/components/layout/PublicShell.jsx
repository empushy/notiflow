// Public layout: skip link, header, main, footer, normal document scroll.
//   <PublicShell title="Pricing" description="..." path="/pricing" width="max-w-5xl">...</PublicShell>
// width: "max-w-3xl" (tools, default), "max-w-5xl" (wide content pages), "max-w-6xl" (landing), or "none" to let
// the page lay out its own full-width sections.
import React, { useRef } from "react";
import Header from "../../partials/Header";
import Footer from "../../partials/Footer";
import usePageMeta from "./usePageMeta";
import { STRONGYES_WEB } from "../../flags.js";
import { WebFooter, WebHeader } from "../../redesign/WebShell.jsx";

export default function PublicShell({
  title,
  description,
  path,
  image,
  noindex = false,
  width = "max-w-3xl",
  skipLabel = "Skip to content",
  className = "",
  innerClassName = "px-6 lg:px-8 pt-8 pb-12 space-y-6",
  children,
}) {
  usePageMeta({ title, description, path, image, noindex });
  const mainRef = useRef(null);
  const skip = (e) => {
    e.preventDefault();
    if (mainRef.current) {
      mainRef.current.focus();
      mainRef.current.scrollIntoView();
    }
  };
  return (
    <div className={`flex flex-col min-h-[100dvh] ${className}`}>
      <a
        href="#main"
        onClick={skip}
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-slate-900 focus:text-white focus:font-semibold"
      >
        {skipLabel}
      </a>
      {STRONGYES_WEB ? <WebHeader /> : <Header />}
      <main id="main" ref={mainRef} tabIndex={-1} className="grow focus:outline-none">
        {width === "none" ? children : <div className={`w-full mx-auto ${width} ${innerClassName}`}>{children}</div>}
      </main>
      {STRONGYES_WEB ? <WebFooter /> : <Footer />}
    </div>
  );
}
