// The one brand picker (decision 33, K2): a searchable combobox grouped by market.
// - Nothing is listed until you type (recent picks only), so the covered-brand list is never shown at a glance.
// - Type to search: `search(text)` asks the server, which answers at most 8 matches and never a total (decision 47,
//   2026-12-14). Names that start with the text come first. A small local list can still be passed as `brands`.
// - suggest (signed in, channels, 2026-12-20): on focus with nothing typed, the top 8 brands of the market and
//   channel by public brand size (never send volume), under `suggestLabel`; no browse-all list, no count. With
//   minChars=1 typing searches from the first letter.
// - Keyboard: arrows move, Enter picks, Escape closes. Rows are 44 px tall for touch. The list never grows past
//   the viewport (max-height from the dynamic viewport, scrolls inside).
//   <BrandCombobox id="x" label="Brand" search={(q) => Promise<[{name, slug, market}]>} onPick={(b) => ...} exclude={[slug]} />
// - Aliases (audit 2026-12-29): "Penneys" also finds Primark, and one brand under two names (Irish Times / The Irish
//   Times) shows once (utils/brandAliases.js). On a miss, a link to /coverage to check or request the brand
//   (SEARCH_COVERAGE).
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { filterBrands, recentBrands } from "../../utils/brands";
import { dedupeBrands, searchWithAliases } from "../../utils/brandAliases";
import { SEARCH_COVERAGE } from "../../flags.js";

export default function BrandCombobox({
  id,
  label = "Brand",
  hideLabel = false,
  brands = [],
  search = null,              // (text) => Promise<[{name, slug, market}]>, the server-side typeahead
  searchKey = "",             // change it to search again for the same text (e.g. a market filter)
  onPick,
  exclude = [],
  placeholder = "Type a brand name",
  loading = false,
  disabled = false,
  showRecent = true,
  className = "",
  action = null,              // (brand) => node at the end of each result row, e.g. the star (decision 37)
  suggest = null,             // () => Promise<[{name, slug, market}]>: shown on focus with nothing typed (top 8)
  suggestKey = "",            // change it to load the suggestions again (market or channel changed)
  suggestLabel = "Top brands",
  minChars = 2,               // the server answers from this many letters (1 signed in)
  autoFocus = false,
}) {
  const auto = useId().replace(/:/g, "");
  const inputId = id || `bc-${auto}`;
  const listId = `${inputId}-list`;
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef(null);
  const input = useRef(null);
  const [hits, setHits] = useState({ q: "", items: [] });
  const [searching, setSearching] = useState(false);

  // Server search, debounced; a reply for older text is dropped. The latest `search` is read from a ref, so callers
  // need not memoise it.
  const searchRef = useRef(search);
  searchRef.current = search;
  const hasSearch = Boolean(search);
  useEffect(() => {
    const search = searchRef.current;
    if (!search) return undefined;
    const text = q.trim();
    if (!text) {
      setHits({ q: "", items: [] });
      setSearching(false);
      return undefined;
    }
    let live = true;
    setSearching(true);
    const t = setTimeout(() => {
      searchWithAliases(search, text)
        .then((items) => live && setHits({ q: text, items: items || [] }))
        .catch(() => live && setHits({ q: text, items: [] }))
        .finally(() => live && setSearching(false));
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, hasSearch, searchKey]);

  // Top brands on focus: loaded once per suggestKey, only when the list opens with nothing typed.
  const suggestRef = useRef(suggest);
  suggestRef.current = suggest;
  const hasSuggest = Boolean(suggest);
  const [tops, setTops] = useState({ key: null, items: [], loading: false });
  useEffect(() => {
    const load = suggestRef.current;
    if (!load || !open || q.trim() || tops.key === suggestKey) return undefined;
    let live = true;
    setTops({ key: suggestKey, items: [], loading: true });
    Promise.resolve(load())
      .then((items) => live && setTops({ key: suggestKey, items: (items || []).slice(0, 8), loading: false }))
      .catch(() => live && setTops({ key: suggestKey, items: [], loading: false }));
    return () => {
      live = false;
      setTops((t) => (t.loading ? { key: null, items: [], loading: false } : t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, q, hasSuggest, suggestKey]);

  const groups = useMemo(() => {
    // Alias hits (flagged `alias`) pass the letter filter: "Penneys" lists Primark.
    if (q.trim()) return filterBrands(hasSearch ? hits.items : dedupeBrands(brands), q, { exclude });
    if (hasSuggest) {
      const items = tops.key === suggestKey ? tops.items.filter((b) => !exclude.includes(b.slug)) : [];
      return items.length ? [{ market: suggestLabel, items }] : [];
    }
    if (!showRecent) return [];
    const known = new Set(brands.map((b) => b.slug));
    const rec = recentBrands().filter((b) => !exclude.includes(b.slug) && (hasSearch || !brands.length || known.has(b.slug)));
    return rec.length ? [{ market: "Recent", items: rec }] : [];
  }, [q, brands, exclude, showRecent, hasSearch, hits, hasSuggest, tops, suggestKey, suggestLabel]);
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const pick = (b) => {
    if (!b) return;
    onPick && onPick(b);
    setQ("");
    setOpen(false);
  };

  const onKey = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(flat.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      if (open && flat[active]) {
        e.preventDefault();
        pick(flat[active]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  let idx = -1;
  const showList = open && !disabled;
  const text = q.trim();
  const pending = Boolean(hasSearch && text && (searching || hits.q !== text));
  let hint = "Type to find a brand.";
  if (loading) hint = "Loading brands…";
  else if (text && flat.length) hint = null;
  else if (text && pending) hint = "Searching…";
  else if (!text && hasSuggest && flat.length) hint = null;
  else if (!text && hasSuggest && (tops.loading || tops.key !== suggestKey)) hint = "Loading brands…";
  else if (text && hasSearch && text.length < minChars) hint = "Keep typing…";
  else if (text) hint = "No brand matches. Try other letters.";
  const missed = hint === "No brand matches. Try other letters.";

  return (
    <div ref={wrap} className={`relative ${className}`}>
      <label htmlFor={inputId} className={hideLabel ? "sr-only" : "block text-sm font-semibold text-slate-700 mb-1"}>
        {label}
      </label>
      <input
        ref={input}
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && flat[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus={autoFocus}
        disabled={disabled}
        value={q}
        placeholder={placeholder}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        className="w-full min-h-[44px] rounded-lg border border-slate-400 bg-white px-3 text-base text-slate-900 placeholder:text-slate-600 focus:border-pink-700 focus:ring-pink-700 disabled:opacity-60"
      />
      {showList && (
        <div
          id={listId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[min(22rem,calc(100dvh-12rem))] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          {hint ? <p className="px-3 py-2.5 text-sm text-slate-600">{hint}</p> : null}
          {SEARCH_COVERAGE && missed ? (
            <Link
              to={`/coverage?q=${encodeURIComponent(text)}`}
              onMouseDown={(e) => e.preventDefault()}
              className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-semibold text-pink-700 hover:bg-pink-50 hover:underline"
            >
              Not tracked yet? Request {text}&nbsp;→
            </Link>
          ) : null}
          {groups.map((g) => (
            <div key={g.market} role="group" aria-labelledby={`${listId}-g-${g.market.replace(/\W+/g, "")}`}>
              <p id={`${listId}-g-${g.market.replace(/\W+/g, "")}`} className="px-3 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
                {g.market}
              </p>
              {g.items.map((b) => {
                idx += 1;
                const me = idx;
                return (
                  <div
                    key={b.slug}
                    id={`${listId}-${me}`}
                    role="option"
                    aria-selected={me === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(b)}
                    onMouseEnter={() => setActive(me)}
                    className={`flex min-h-[44px] cursor-pointer items-center rounded-md px-3 text-base ${
                      me === active ? "bg-pink-50 text-pink-800" : "text-slate-900"
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate">{b.name}</span>
                    {action ? action(b) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
