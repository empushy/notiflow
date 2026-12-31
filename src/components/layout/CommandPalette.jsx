// Command palette (feat/dashboard-wow, 2026-12-19): one box to jump anywhere. Ctrl+K / Cmd+K, or "/" when not typing,
// or the "Search" buttons in the sidebar and header (they dispatch OPEN_EVENT). Three groups:
//   Questions  the intents ("When should I send?" ...) -> the Explore view that answers them
//   Brands     server typeahead (/web/explore/brands?q=, at most 8 matches, never a list or a total) -> brand page
//   Pages      every sidebar page plus pricing, methodology and settings
// Keyboard: arrows move, Enter opens, Escape closes and returns focus to where it was. ARIA combobox + listbox.
// Audit 2026-12-29: signed out, a result that needs a free account carries a lock and "Free account" (B); brand
// aliases (Penneys -> Primark) are searched too, and a brand miss offers the coverage check (C2, SEARCH_COVERAGE).
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { useAuth0 } from "@auth0/auth0-react";

import { API_URL, RUN7_WEB, STRONGYES_WEB, BRAND_PREVIEW, CAMPAIGN_INSIGHTS, COVERAGE_SEARCH, EMAIL_INSIGHTS, SEARCH_COVERAGE, TRACKER } from "../../flags.js";
import useTrendLive from "../explore/useTrendLive";
import { coverageResults, searchCoverage } from "../../utils/coverage.js";
import { FreeAccountTag } from "../explore/SignUpGate";
import { needsAccount } from "../../utils/gated";
import { searchWithAliases } from "../../utils/brandAliases";
import { coverageHref } from "../../utils/searchMiss";
import { navGroups } from "../../nav.js";
import { loadMeta, searchExploreBrands } from "../../utils/explore";
import { matchPages } from "../../utils/vizInsights";
import { MARKET_KEY } from "../../utils/marketWeek";

export const OPEN_EVENT = "nf:open-palette";
// Run 7 (bug 8): with the redesign on, a brand result opens the new brand page, not the old /watch/<slug> page.
export function brandTo(to) {
  if (!RUN7_WEB || typeof to !== "string") return to;
  const m = /^\/watch\/([^/?#]+)$/.exec(to);
  return m ? `/brands/${m[1]}` : to;
}
export const openPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

// STRONGYES_WEB (run 7 bug 10, MOM-5): "What tone works" implied performance data and tone is held: dropped. The year's
// key dates are findable by name (bug 34: "black friday" opened the brand Blackfriday or nothing).
const KEY_DATES = [
  ["valentines", "Valentine\u2019s Day", "valentine valentines love"],
  ["easter", "Easter", "easter"],
  ["halloween", "Halloween", "halloween"],
  ["black_friday", "Black Friday", "black friday blackfriday bf"],
  ["cyber_monday", "Cyber Monday", "cyber monday"],
  ["christmas", "Christmas", "christmas xmas"],
  ["boxing_day", "Boxing Day", "boxing day"],
].map(([k, label, keywords]) => ({ label, hint: "Key date: how brands send around it", to: `/moments/${k}`, keywords }));
const QUESTIONS = [
  { label: "When should I send?", hint: "Busiest and quietest hours in a market", to: "/explore/when", keywords: "time hour day schedule send best" },
  { label: "How do my rivals push?", hint: "Brands side by side with their market", to: "/explore/compare", keywords: "competitors compare rivals" },
  { label: "What offers do rivals run?", hint: "Who names a price, % off or code most", to: "/explore/rankings", keywords: "discount sale offer deal price code" },
  ...(STRONGYES_WEB ? KEY_DATES : [{ label: "What tone works in my market?", hint: "The tone families pushes use", to: "/explore/tone", keywords: "tone urgency excitement emotion" }]),
];
const EXTRA = [
  { label: "Pricing", hint: "Watchlist plans", to: "/pricing", group: "Account" },
  { label: "How the data is built", hint: "Methodology", to: "/methodology", group: "Account", keywords: "methodology method" },
  { label: "Plan & billing", hint: "Your plan", to: "/settings/billing", group: "Account" },
  { label: "API keys", hint: "Keys for the NotiFlow API", to: "/settings/api-keys", group: "Account" },
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [brands, setBrands] = useState([]);
  const [brandsFor, setBrandsFor] = useState("");   // the text the brand list answers (a miss only once it's back)
  const [miss, setMiss] = useState(null); // COVERAGE_SEARCH: /coverage's "no" answer (headline + similar brands)
  const { isAuthenticated, isLoading } = useAuth0();
  const signedOut = !isAuthenticated && !isLoading;
  const nav = useNavigate();
  const input = useRef(null);
  const back = useRef(null);
  const live = useTrendLive();
  const pages = useMemo(
    () => [
      ...navGroups({ CAMPAIGN_INSIGHTS, EMAIL_INSIGHTS, EMAIL_SENDERS: false, TRACKER, TRENDING: live.trending, MENTIONS: live.mentions }) /* email senders: admin page, not listed */.flatMap((g) => g.items.map((i) => ({ label: i.label, hint: i.hint, to: i.to, group: g.label }))),
      ...EXTRA,
    ],
    [live.trending, live.mentions],
  );

  useEffect(() => {
    const show = () => {
      back.current = document.activeElement;
      setQ("");
      setActive(0);
      setOpen(true);
    };
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "") || e.target?.isContentEditable;
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        show();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, show);
    };
  }, []);

  // Brand typeahead, debounced; a reply for older text is dropped.
  useEffect(() => {
    const text = q.trim();
    if (!open || text.length < 2) {
      setBrands([]);
      setBrandsFor("");
      setMiss(null);
      return undefined;
    }
    let live = true;
    const t = setTimeout(() => {
      // Persona re-run item 1 (COVERAGE_SEARCH): the /coverage source first, so Ctrl+K and /coverage never disagree;
      // the local Explore list (with its alias table) while the route 404s (api not deployed yet).
      const local = () =>
        loadMeta(API_URL)
          .catch(() => null)
          .then((meta) => searchWithAliases((s) => searchExploreBrands(API_URL, meta, s), text))
          .then((rows) => ({ rows, miss: null }));
      (COVERAGE_SEARCH ? searchCoverage(API_URL, text) : Promise.resolve(null))
        .then((body) => {
          if (!body) return local();
          const r = coverageResults(body, text, { brandPages: BRAND_PREVIEW });
          return { rows: r.brands, miss: r.miss };
        })
        .then(
          ({ rows, miss: m }) => live && (setBrands((rows || []).slice(0, 6)), setMiss(m), setBrandsFor(text)),
          () => live && (setBrands([]), setMiss(null), setBrandsFor(text)),
        );
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, open]);

  const groups = useMemo(() => {
    const out = [];
    const qs = matchPages(QUESTIONS, q, 4);
    if (qs.length) out.push({ label: "Questions", items: qs.map((x) => ({ ...x, id: `q-${x.to}`, question: true })) });
    // coverage rows carry channel + since (hint), the alias and the thin-history line (note), in /coverage's words
    if (brands.length)
      out.push({
        label: "Brands",
        items: brands.map((b) => ({
          label: b.name,
          hint: b.channels || b.market,
          note: [b.alias, b.history].filter(Boolean).join(" · "),
          to: brandTo(b.to || `/watch/${b.slug}`),
          id: `b-${b.slug || b.name}`,
          brand: true,
        })),
      });
    const ps = matchPages(pages, q, q.trim() ? 6 : 5);
    if (ps.length) out.push({ label: "Pages", items: ps.map((x) => ({ ...x, id: `p-${x.to}` })) });
    // nothing matches the text (no brand, question or page): check whether we track it, or ask for it (open to all)
    const text = q.trim();
    // a coverage miss: /coverage's headline, the similar brands we track, then the request row
    if (COVERAGE_SEARCH && miss && brandsFor === text && !brands.length) {
      const sim = miss.similar.map((h) => ({
        label: h.name,
        hint: "Similar brand we track",
        to: h.key ? brandTo(`/watch/${h.slug || h.key}`) : coverageHref(h.name),
        id: `s-${h.slug || h.name}`,
      }));
      out.push({ label: miss.headline, items: [...sim, { label: `Request ${text}`, hint: "Check or ask", to: coverageHref(text), id: "coverage" }] });
      return out;
    }
    if (SEARCH_COVERAGE && text.length >= 2 && brandsFor === text && !brands.length && !out.length)
      out.push({ label: "Brands", items: [{ label: `Request ${text}`, hint: "Not tracked yet? Check or ask", to: coverageHref(text), id: "coverage" }] });
    return out;
  }, [q, brands, brandsFor, pages, miss]);
  const flat = groups.flatMap((g) => g.items);
  const cur = flat[Math.min(active, flat.length - 1)] || null;

  const close = () => {
    setOpen(false);
    setTimeout(() => back.current?.focus?.(), 0);
  };
  const go = (item) => {
    if (!item) return;
    setOpen(false);
    // a question opens on the market picked on Watch (remembered locally), so the answer is about your market
    let market = "";
    try {
      market = item.question ? localStorage.getItem(MARKET_KEY) || "" : "";
    } catch {
      market = "";
    }
    nav(market && /^[a-z0-9-]{1,40}$/.test(market) && item.to !== "/explore/compare" ? `${item.to}?sector=${market}` : item.to);
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-modal="true" aria-label="Search NotiFlow" className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4">
          <Search className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          <input
            ref={input}
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="cp-list"
            aria-activedescendant={cur ? `cp-${cur.id}` : undefined}
            aria-label="Search brands, questions and pages"
            placeholder="Search brands, questions and pages"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, flat.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(cur);
              } else if (e.key === "Escape") {
                e.preventDefault();
                close();
              } else if (e.key === "Tab") {
                e.preventDefault(); // focus stays in the dialog: the list is driven from the box
              }
            }}
            className="h-14 w-full border-0 bg-transparent text-base text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-0"
          />
          <kbd className="hidden rounded border border-slate-300 px-1.5 text-xs text-slate-600 sm:inline">Esc</kbd>
        </div>
        <ul id="cp-list" role="listbox" aria-label="Results" className="max-h-[min(60dvh,26rem)] overflow-y-auto py-2">
          {groups.map((g) => (
            <li key={g.label} role="presentation">
              <p className="px-4 pb-1 pt-2 text-xs font-medium text-slate-600" aria-hidden="true">{g.label}</p>
              <ul role="group" aria-label={g.label}>
                {g.items.map((it) => {
                  const on = cur && cur.id === it.id;
                  const locked = signedOut && needsAccount(it.to);
                  return (
                    <li
                      key={it.id}
                      id={`cp-${it.id}`}
                      role="option"
                      aria-selected={on}
                      onMouseEnter={() => setActive(flat.indexOf(it))}
                      onClick={() => go(it)}
                      className={`mx-2 flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm ${on ? "bg-pink-50 text-pink-900" : "text-slate-800"}`}
                    >
                      <span className="flex min-w-0 flex-col py-1">
                        <span className="min-w-0 truncate font-semibold">{it.label}</span>
                        {it.note ? <span className={`min-w-0 truncate text-xs ${on ? "text-pink-900" : "text-slate-600"}`}>{it.note}</span> : null}
                      </span>
                      <span className="flex min-w-0 shrink items-center gap-2">
                        <span className={`min-w-0 truncate text-xs ${on ? "text-pink-900" : "text-slate-600"}`}>{it.hint}</span>
                        {locked && <FreeAccountTag className="shrink-0" />}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
          {!flat.length && <li className="px-4 py-6 text-sm text-slate-700">No match. Try a brand name or a word like &quot;offers&quot;.</li>}
        </ul>
      </div>
    </div>
  );
}

// The trigger used in the sidebar and header.
export function PaletteButton({ compact = false, className = "" }) {
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || "");
  return (
    <button
      type="button"
      onClick={openPalette}
      aria-haspopup="dialog"
      title={compact ? "Search brands and pages" : undefined}
      className={`flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white text-sm text-slate-700 hover:border-slate-500 hover:text-slate-950 ${compact ? "w-full justify-center" : "w-full px-2.5"} ${className}`}
    >
      <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className={compact ? "sr-only" : "flex-1 truncate text-left"}>Search brands, pages</span>
      {!compact && <kbd className="rounded border border-slate-300 px-1 text-xs text-slate-600">{mac ? "⌘K" : "Ctrl K"}</kbd>}
    </button>
  );
}
