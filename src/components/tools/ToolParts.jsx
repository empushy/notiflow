// Shared pieces for the free tools (/tools): page shell (skip link, site header and footer), hero, cards,
// the privacy note, the directional note, the optional recap sign-up and the "more free tools" links.
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../../partials/Header";
import Footer from "../../partials/Footer";
import { TOOLS } from "../../utils/tools/toolsCore";
import "./tools.css";

const SITE = "https://notiflow.empushy.com";

export const btnPrimary =
  "inline-flex justify-center w-full sm:w-auto sm:min-w-[15rem] px-5 py-3.5 rounded-xl text-lg font-bold bg-pink-700 text-white hover:bg-pink-800 disabled:opacity-60 disabled:cursor-default";
export const inputClass =
  "w-full text-base sm:text-[17px] px-3.5 py-3 border border-slate-500 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:ring-0";
export const labelClass = "block font-bold text-[15px] text-slate-900 mb-1.5";

function setMeta(selector, attr, value, create) {
  let el = document.head.querySelector(selector);
  if (!el && create) {
    el = create();
    document.head.appendChild(el);
  }
  if (el) el.setAttribute(attr, value);
  return el;
}

// Title, description and canonical for a tool page (the app is a SPA, so set them on mount).
function useToolMeta({ title, description, path }) {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${title} | NotiFlow`;
    const desc = setMeta('meta[name="description"]', "content", description, () => {
      const m = document.createElement("meta");
      m.setAttribute("name", "description");
      return m;
    });
    const canon = setMeta('link[rel="canonical"]', "href", SITE + path, () => {
      const l = document.createElement("link");
      l.setAttribute("rel", "canonical");
      return l;
    });
    return () => {
      document.title = prevTitle;
      desc && desc.remove();
      canon && canon.remove();
    };
  }, [title, description, path]);
}

export function ToolShell({ title, description, path, skipLabel = "Skip to the tool", wide = false, children }) {
  useToolMeta({ title, description, path });
  const mainRef = useRef(null);
  const skip = (e) => {
    e.preventDefault();
    mainRef.current && mainRef.current.focus();
    mainRef.current && mainRef.current.scrollIntoView();
  };
  return (
    <div className="nf-tools flex h-[100dvh] overflow-hidden">
      <a
        href="#main"
        onClick={skip}
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-slate-900 focus:text-white focus:font-semibold"
      >
        {skipLabel}
      </a>
      <div className="relative flex flex-col flex-1 overflow-y-auto overflow-x-hidden">
        <Header />
        <main id="main" ref={mainRef} tabIndex={-1} className="grow focus:outline-none">
          <div className={`px-4 sm:px-6 lg:px-8 pt-8 pb-12 w-full mx-auto space-y-6 ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
            {children}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}

export function ToolHero({ eyebrow = "Free tool", hub = false, children, lead }) {
  const pill = "inline-block text-[13px] font-bold uppercase tracking-wider text-pink-700 bg-pink-100 rounded-full px-3 py-1";
  return (
    <header className="pt-2">
      {hub ? (
        <span className={pill}>{eyebrow}</span>
      ) : (
        <Link to="/tools" className={`${pill} hover:underline`}>
          {eyebrow}
        </Link>
      )}
      <h1 className="font-extrabold text-[2rem] leading-tight sm:text-5xl sm:leading-tight tracking-tight text-slate-950 mt-3 mb-3">
        {children}
      </h1>
      {lead && <p className="text-lg text-slate-700">{lead}</p>}
    </header>
  );
}

export const Card = React.forwardRef(function Card({ as: Tag = "section", className = "", children, ...rest }, ref) {
  return (
    <Tag
      ref={ref}
      className={`rounded-2xl border border-slate-200 bg-white/95 p-5 sm:p-7 shadow-[0_6px_24px_rgba(15,23,42,0.06)] ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
});

export function Banner({ text }) {
  if (!text) return null;
  return (
    <p className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-dashed border-amber-600 text-sm font-medium text-slate-900" role="status">
      {text}
    </p>
  );
}

export function Msg({ msg }) {
  // Always rendered so screen readers announce changes.
  return (
    <p role="status" aria-live="polite" className={`mt-3 font-medium ${msg && msg.err ? "text-pink-700" : "text-slate-800"}`}>
      {msg ? msg.text : ""}
    </p>
  );
}

export function PrivateNote({ children }) {
  return (
    <p className="flex gap-2.5 items-start text-sm text-slate-600 mt-4">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="flex-none mt-0.5">
        <rect x="4" y="10" width="16" height="11" rx="2" stroke="#475569" strokeWidth="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#475569" strokeWidth="2" />
      </svg>
      <span>{children}</span>
    </p>
  );
}

export function Caveat({ children }) {
  if (!children) return null;
  return <p className="text-[13px] text-slate-600 mt-4">{children}</p>;
}

// Bar with an optional fill (share, 0-100) and mark (position, 0-100) and a two-ended legend.
export function Bar({ fill, mark, legend, label }) {
  return (
    <>
      <div className="nf-bar" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : "true"}>
        {fill != null && <div className="fill" style={{ width: `${Math.max(2, Math.min(100, fill))}%` }} />}
        {mark != null && <div className="mark" style={{ left: `${Math.max(1, Math.min(99, mark))}%` }} />}
      </div>
      {legend && (
        <div className="flex justify-between text-xs text-slate-600" aria-hidden="true">
          <span>{legend[0]}</span>
          <span>{legend[1]}</span>
        </div>
      )}
    </>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Optional "send me the Black Friday recap". Only the email is sent, never what the visitor typed into the tool.
export function RecapSignup({ page }) {
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const [state, setState] = useState("idle"); // idle | sending | done
  const [msg, setMsg] = useState(null);
  const emailRef = useRef(null);
  const thanksRef = useRef(null);

  useEffect(() => {
    if (state === "done" && thanksRef.current) thanksRef.current.focus();
  }, [state]);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    const v = email.trim();
    if (!EMAIL_RE.test(v)) {
      setMsg({ text: "Please enter a valid email address.", err: true });
      emailRef.current && emailRef.current.focus();
      return;
    }
    setState("sending");
    try {
      const r = await fetch("/api/recap-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: v, company_site: hp, page }),
      });
      if (r.status === 400) {
        setMsg({ text: "Please enter a valid email address.", err: true });
        setState("idle");
        return;
      }
    } catch {
      /* the visitor still gets the sample link */
    }
    setState("done");
  };

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-7" aria-labelledby="recap-h">
      <h2 id="recap-h" className="text-xl sm:text-2xl font-extrabold text-slate-950">
        Send me the Black Friday recap
      </h2>
      <p className="text-sm text-slate-700 mt-1">
        Optional. A free PDF on the pushes SHEIN and Temu sent from Black Friday week to Cyber Monday.
      </p>
      {state === "done" ? (
        <div ref={thanksRef} tabIndex={-1} role="status" className="mt-4">
          <p className="text-slate-900">
            <strong>Thanks, you're on the list.</strong> The full recap goes out in the first week of December. Here's a sample now:
          </p>
          <a
            className={`${btnPrimary} mt-4`}
            href="https://www.empushy.com/recap/sample-shein-vs-temu.pdf"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open the SHEIN vs Temu sample (PDF)
          </a>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-4">
          <label htmlFor="recap-email" className={labelClass}>
            Your work email
          </label>
          <input
            id="recap-email"
            ref={emailRef}
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="you@company.com"
            className={inputClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
            <label htmlFor="recap-company-site">Leave this empty</label>
            <input id="recap-company-site" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
          </div>
          <p className="text-sm text-slate-700 mt-2.5">
            We'll email you the recap and the occasional NotiFlow update. Unsubscribe any time. Only your email is sent, never
            anything you typed into the tool.
          </p>
          <button type="submit" className={`${btnPrimary} mt-4`} disabled={state === "sending"}>
            {state === "sending" ? "Sending..." : "Send me the recap"}
          </button>
          <Msg msg={msg} />
        </form>
      )}
    </section>
  );
}

export function MoreTools({ current }) {
  return (
    <nav aria-labelledby="more-h" className="pt-4">
      <h2 id="more-h" className="text-xl sm:text-2xl font-extrabold text-slate-950 mb-3">
        More free tools
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TOOLS.filter((t) => t.key !== current).map((t) => (
          <li key={t.key}>
            <Link to={t.href} className="block h-full px-4 py-3.5 border border-slate-200 rounded-2xl bg-white hover:border-pink-500">
              <span className="block font-extrabold text-slate-950">{t.name}</span>
              <span className="block text-sm text-slate-600">{t.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm mt-3">
        <Link to="/tools" className="font-semibold text-pink-700 underline">
          All free tools
        </Link>
      </p>
    </nav>
  );
}

export function WhoNote() {
  return (
    <p className="text-sm text-slate-600 border-t border-slate-200 pt-5">
      Questions or ideas for another tool?{" "}
      <a href="mailto:hello@empushy.com" className="text-pink-700 underline">
        hello@empushy.com
      </a>
    </p>
  );
}

// The bottom of every tool page: recap sign-up, other tools, contact.
export function ToolFooter({ current, page }) {
  return (
    <>
      <RecapSignup page={page} />
      <MoreTools current={current} />
      <WhoNote />
    </>
  );
}
