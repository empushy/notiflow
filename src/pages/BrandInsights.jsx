import { useCallback, useEffect, useState, useRef } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { useSearchParams } from "react-router-dom";

import AppShell from "../components/layout/AppShell";
import { ErrorState } from "../components/ui/States";
import { btn } from "../components/ui/tokens";
import { fetchStarred as getStarred, saveStarred } from "../utils/starred";
import { API_URL } from "../flags.js";
import { dublinDayKey, dublinHour, dublinToday, fmtDublinDate, fmtDublinDayShort, toDate } from "../utils/dublinTime";

// Rules for this page (2026-12 rebuild): one time zone (Europe/Dublin), and no absolute counts. Every figure is a
// share of this brand's own pushes in the window, or an index against its own average day (= 100).
const tsOf = (n = {}) => n.timestamp || n.posted || n.created_at;
const dayOf = (n) => dublinDayKey(tsOf(n));
const timeOf = (n) => {
  const d = toDate(tsOf(n));
  if (!d) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Dublin", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
};
const pctText = (v) => (v > 0 && v < 0.005 ? "<1%" : `${Math.round(v * 100)}%`);

// Server-written summary lines: keep embargoed framing words out of this page (KNOWN A7).
const cleanSummary = (text = "") =>
  String(text)
    .replace(/urgency-driven promos/gi, "promos")
    .replace(/scarcity or promo language/gi, "promo language")
    .replace(/\burgen\w*\s*/gi, "");


// Calendar days (YYYY-MM-DD) from start to end inclusive.
const daysBetween = (start, end) => {
  const out = [];
  const s = toDate(start);
  const e = toDate(end);
  if (!s || !e) return out;
  for (let t = s.getTime(); t <= e.getTime() && out.length < 400; t += 86400000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
};
const NF_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5'/%3E%3Cpath d='M13 21a3 3 0 11-6 0'/%3E%3C/svg%3E";

const pickText = (notif = {}) => {
  const candidates = [
    notif.text,
    notif.notification_text,
    notif.message,
    notif.body,
    notif.title,
  ];
  const found = candidates.find((t) => typeof t === "string" && t.trim().length > 0);
  return found ? found.trim() : "";
};

const pickEmotionLabel = (notif = {}) => {
  const firstFromArray = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr[0]?.value || arr[0] : null);
  const candidates = [
    firstFromArray(notif.call_to_emotion),
    firstFromArray(notif.emotional_tone),
    notif.category,
    notif.type,
  ];
  const found = candidates.find((t) => typeof t === "string" && t.trim().length > 0);
  return found ? found.trim() : "Unknown";
};

const pickContextLabel = (notif = {}) => {
  const firstFromArray = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr[0]?.value || arr[0] : null);
  const candidates = [firstFromArray(notif.context_awareness), notif.category];
  const found = candidates.find((t) => typeof t === "string" && t.trim().length > 0);
  return found ? found.trim() : "Unknown";
};

const pickTriggerLabel = (notif = {}) => {
  const firstFromArray = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr[0]?.value || arr[0] : null);
  const candidates = [firstFromArray(notif.behavioral_triggers), notif.type];
  const found = candidates.find((t) => typeof t === "string" && t.trim().length > 0);
  return found ? found.trim() : "Unknown";
};

const pickPromotionLabel = (notif = {}) => {
  const promo = notif.specific_promotion_details || {};
  const flatten = (arr) => (Array.isArray(arr) ? arr : []);
  const candidates = [
    ...flatten(promo.discount_type || []).map((x) => (x?.value || x)),
    ...flatten(promo.offer_expiration || []).map((x) => (x?.value || x)),
    ...flatten(promo.terms_and_conditions || []).map((x) => (x?.value || x)),
  ];
  const found = candidates.find((t) => typeof t === "string" && t.trim().length > 0);
  return found ? found.trim() : "Unknown";
};

const buildIcon = (notif = {}, brand = "") => {
  const isChrome = notif.app === "com.android.chrome" || notif.appPackage === "com.android.chrome";

  const domainFromText = () => {
    if (!notif.text) return null;
    const match = notif.text.match(/\b([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b/);
    return match ? match[0] : null;
  };

  const domain = (() => {
    if (brand && brand.includes(".")) return brand;
    return domainFromText();
  })();

  if (isChrome && domain) {
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
  }

  if (notif.icon) return notif.icon;
  if (domain) {
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
  }
  return "";
};

const normalizeLabel = (val) => {
  if (typeof val !== "string") return "";
  const t = val.trim();
  if (!t) return "";
  if (t.toLowerCase() === "none") return "";
  return t;
};

const isValidLabel = (val) => {
  const t = normalizeLabel(val);
  if (!t) return false;
  if (t.toLowerCase() === "unknown") return false;
  return true;
};

const faviconFromBrand = (b = "") => {
  if (!b || typeof b !== "string") return "";
  const trimmed = b.trim();
  if (!trimmed.includes(".")) return "";
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(trimmed)}&sz=128`;
};

// Single-select dropdown with inline search input
const SingleSelect = ({ options = [], value = "", onChange, placeholder = "Select", onSearch, loading = false }) => {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value || "");
  const dropdownRef = useRef(null);

  useEffect(() => {
    setInputValue(value || "");
  }, [value]);

  // The brand list is long (all names, A to Z): render the first 200 matches only.
  const filtered = options.filter((o) => o.toLowerCase().includes((inputValue || "").toLowerCase())).slice(0, 200);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  return (
    <div ref={dropdownRef} className="relative z-[60]">
      <input
        id="bi-brand"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-600"
        value={inputValue}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setInputValue(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      />
      {loading && (
        <div className="absolute top-2 right-2 text-[10px] text-slate-600 pointer-events-none">
          Loading...
        </div>
      )}
      {open && (
        <div className="absolute z-[3000] mt-2 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-auto">
          <div className="p-3 pt-2 space-y-1">
            {filtered.map((opt) => (
              <label
                key={opt}
                className="flex items-center gap-2 px-2 py-1 hover:bg-slate-50 rounded cursor-pointer text-sm"
              >
                <input
                  type="radio"
                  name="brand-select"
                  checked={value === opt}
                  onChange={() => {
                    onChange(opt);
                    setInputValue(opt);
                    setOpen(false);
                  }}
                />
                <span className="truncate">{opt}</span>
              </label>
            ))}
            {filtered.length === 0 && (
              <div className="text-xs text-slate-600 px-2 py-1">No results</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const Timeline = ({ items, onLoadMore, loadingMore }) => {
  if (!items || items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white/86 p-4 text-sm text-slate-600 text-center">
        No timeline data.
      </div>
    );
  }
  return (
    <div className="rounded-2xl bg-transparent border-0 shadow-none p-0">
      <div className="flex items-center gap-2 mb-2">
        <div className="h-9 w-9 rounded-xl bg-pink-50 border border-pink-100 flex items-center justify-center text-pink-700 text-sm font-semibold shadow-sm">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 4v4m0 8v4m12-8h4m-8 0h4m-8 0H2m10 0V6m0 8v6" />
          </svg>
        </div>
        <div className="flex flex-col">
          <p className="text-sm font-semibold text-slate-900">Latest pushes, word for word (Dublin time)</p>
          <div className="w-12 h-[3px] rounded-full bg-gradient-to-r from-slate-300/80 via-slate-200 to-transparent mt-1"></div>
        </div>
      </div>
      <div className="relative py-4">
        <div className="space-y-0">
          {items.map((i, idx) => {
            const isLeft = idx % 2 === 0;
            const nextIsLeft = (idx + 1) % 2 === 0;
            const timeLabel = i.time ? `${i.date || ""} ${i.time}`.trim() : i.date || "";
            const text = pickText(i);
            const iconUrl = buildIcon(i, i.brand);
            const displayTime = i.time || timeLabel || " ";
            const displayIcon = iconUrl || NF_FALLBACK;
            const dateChanged = idx === 0 || i.date !== items[idx - 1]?.date;
            const roleTag = normalizeLabel(i.campaign_role || i.role);
            const typeTag = normalizeLabel(i.campaign_type || i.type);
            const holidayLabel = normalizeLabel(i.holiday || i.holiday_name || i.holidayName);
            return (
              <div key={i.date || idx} className="space-y-1">
                {dateChanged && i.date && (
                  <div className="flex items-center gap-3 text-xs text-slate-600 mb-2 px-4 md:px-10">
                    <div className="flex-1 h-px bg-slate-200" />
                    <span className="px-3 py-1 rounded-full bg-white text-slate-600 border border-slate-200 flex items-center gap-2 shadow-sm">
                      <span className="inline-flex items-center gap-1 text-pink-700">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V5m8 2V5m-9 4h10M5 11h14v8a2 2 0 01-2 2H7a2 2 0 01-2-2v-8z" />
                        </svg>
                        {fmtDublinDate(i.date)}
                      </span>
                      {holidayLabel ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold-100 text-yellow-800 border border-gold-200">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 3v4m8-4v4M3 9h18M5 9v12h14V9" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 15l1.5 1.5L15 12" />
                          </svg>
                          <span className="truncate max-w-[120px]">{holidayLabel}</span>
                        </span>
                      ) : null}
                    </span>
                    <div className="flex-1 h-px bg-slate-200" />
                  </div>
                )}
                <div
                  className="relative flex items-stretch min-h-[170px] gap-4 md:gap-10 md:px-10 py-2"
                >
                  {isLeft ? (
                    <>
                    <div className="w-full md:w-1/2 pr-12">
                        <div
                          className="flex items-start bg-white/80 backdrop-blur-[9px] shadow-xl rounded-2xl px-6 py-5 w-full min-h-[120px] border border-transparent hover:shadow-2xl transition"
                        >
                          <div className="relative flex-shrink-0 w-16 h-16 rounded-full bg-white flex items-center justify-center mr-4 shadow-sm border-4 border-white overflow-hidden">
                            {displayIcon ? (
                              <img
                                src={displayIcon}
                                alt={i.brand || "icon"}
                                className="w-full h-full object-cover bg-white"
                                onError={(e) => {
                                  e.currentTarget.src = NF_FALLBACK;
                                }}
                              />
                            ) : (
                              <span className="text-3xl text-slate-600">NF</span>
                            )}
                            <div className="absolute inset-0 rounded-full pointer-events-none" style={{ boxShadow: "inset 0 0 0 4px white" }}></div>
                          </div>
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                              <span className="flex items-center gap-2">
                                {i.brand || i.appName || "Unknown brand"}
                              </span>
                              {displayTime ? <span className="text-xs text-pink-700 font-medium">{displayTime}</span> : null}
                            </div>
                            <div className="flex flex-wrap gap-2 text-xs text-slate-700">
                              {typeTag && (
                                <span className="px-2 py-1 rounded-full bg-pink-50 text-pink-700 border border-pink-100">{typeTag}</span>
                              )}
                              {roleTag && (
                                <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">{roleTag}</span>
                              )}
                              {normalizeLabel(i.cta) && (
                                <span className="px-2 py-1 rounded-full bg-gold-100 text-yellow-800 border border-gold-200">
                                  {normalizeLabel(i.cta)}
                                </span>
                              )}
                            </div>
                            {text && <p className="text-sm text-slate-900 leading-snug line-clamp-2 block max-w-full">{text}</p>}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="hidden md:block w-1/2" aria-hidden="true"></div>
                    </>
                  )}

                  {/* Center NF with alternating date */}
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center px-10 gap-3 pointer-events-none z-0">
                    <div className="w-10 h-10 rounded-full bg-pink-50 border-2 border-pink-200 flex-shrink-0 flex items-center justify-center text-pink-700">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-6 h-6"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                      </svg>
                    </div>
                  </div>

                  {/* Right column or placeholder */}
                  {!isLeft ? (
                  <div className="w-full md:w-1/2 pl-6 md:pl-12 text-right ml-auto">
                      <div
                        className="flex items-start bg-white/80 backdrop-blur-[9px] shadow-xl rounded-2xl px-6 py-5 w-full min-h-[120px] border border-transparent hover:shadow-2xl transition mr-0 ml-auto relative z-10"
                      >
                        <div className="relative flex-shrink-0 w-16 h-16 rounded-full bg-white flex items-center justify-center mr-4 shadow-sm border-4 border-white overflow-hidden">
                          {displayIcon ? (
                            <img
                              src={displayIcon}
                              alt={i.brand || "icon"}
                              className="w-full h-full object-cover bg-white"
                              onError={(e) => {
                                e.currentTarget.src = NF_FALLBACK;
                              }}
                            />
                          ) : (
                            <span className="text-3xl text-slate-600">NF</span>
                          )}
                          <div className="absolute inset-0 rounded-full pointer-events-none" style={{ boxShadow: "inset 0 0 0 4px white" }}></div>
                        </div>
                        <div className="flex-1 min-w-0 space-y-2 text-right">
                          <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                            <span className="flex items-center gap-2">
                              {i.brand || i.appName || "Unknown brand"}
                            </span>
                            {displayTime ? <span className="text-xs text-pink-700 font-medium">{displayTime}</span> : null}
                          </div>
                          <div className="flex flex-wrap gap-2 justify-end text-xs text-slate-700">
                            {typeTag && (
                              <span className="px-2 py-1 rounded-full bg-pink-50 text-pink-700 border border-pink-100">{typeTag}</span>
                            )}
                            {roleTag && (
                              <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">{roleTag}</span>
                            )}
                            {normalizeLabel(i.cta) && (
                              <span className="px-2 py-1 rounded-full bg-gold-100 text-yellow-800 border border-gold-200">
                                {normalizeLabel(i.cta)}
                              </span>
                            )}
                          </div>
                          {text && <p className="text-sm text-slate-900 leading-snug text-right line-clamp-2 block max-w-full">{text}</p>}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="hidden md:block w-1/2" aria-hidden="true"></div>
                  )}
                </div>

              </div>
            );
          })}
        </div>
        {onLoadMore && (
          <div className="flex justify-center pt-4">
            <button
              onClick={onLoadMore}
              disabled={loadingMore}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-pink-700 border border-pink-100 shadow-sm hover:bg-pink-50 disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              {loadingMore ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-pink-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z"></path>
                  </svg>
                  <span>Loading...</span>
                </>
              ) : (
                <>
                  <span>Continue timeline</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// One horizontal share bar per label: the share of this brand's pushes in the window. Never a count.
const ShareBars = ({ items, empty = "No labels in this window." }) => {
  const [showAll, setShowAll] = useState(false);
  if (!items || items.length === 0) return <p className="text-sm text-slate-600">{empty}</p>;
  const visible = showAll ? items : items.slice(0, 5);
  const max = Math.max(...items.map((i) => i.share), 0.0001);
  return (
    <div className="space-y-3">
      {visible.map((i) => (
        <div key={i.label} className="space-y-1">
          <div className="flex items-center justify-between gap-3 text-sm text-slate-900">
            <span className="font-medium min-w-0 truncate">{i.label}</span>
            <span className="text-slate-600 tabular-nums">{pctText(i.share)}</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-pink-500" style={{ width: `${Math.round((i.share / max) * 100)}%` }} />
          </div>
        </div>
      ))}
      {items.length > 5 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className={`text-sm ${btn.link}`}>
          {showAll ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
};

// The breakdowns, one at a time behind tabs (MINIMAL.md: secondary detail behind tabs).
const BreakdownTabs = ({ tabs }) => {
  const [active, setActive] = useState(tabs[0]?.key);
  const current = tabs.find((t) => t.key === active) || tabs[0];
  return (
    <section aria-labelledby="bi-breakdowns" className="space-y-4">
      <h2 id="bi-breakdowns" className="text-lg font-semibold text-slate-900">
        What the pushes were about (share of this brand&apos;s pushes)
      </h2>
      <div role="tablist" aria-label="Breakdowns" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === current.key}
            onClick={() => setActive(t.key)}
            className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition ${
              t.key === current.key ? "bg-pink-700 border-pink-700 text-white" : "bg-white border-slate-300 text-slate-800 hover:border-slate-500"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="max-w-2xl">
        <ShareBars items={current.items} />
      </div>
    </section>
  );
};

// Headline chart: each day against this brand's own average day in the window (= 100), Dublin days.
const DailyIndex = ({ days }) => {
  if (!days.length) return null;
  const max = Math.max(...days.map((d) => d.index), 100);
  const step = days.length > 14 ? 7 : 1;
  return (
    <figure className="w-full">
      <div className="relative">
        <div
          className="flex items-end gap-[2px] border-b border-slate-300 h-40"
          role="img"
          aria-label={`Pushes per day as an index, ${days.length} days, the brand's average day = 100. Highest: ${Math.max(
            ...days.map((d) => d.index)
          )}.`}
        >
          {days.map((d) => (
            <div key={d.date} className="flex-1 h-full flex items-end" title={`${fmtDublinDate(d.date)}: ${d.index}`}>
              {d.index > 0 ? (
                <div className="w-full rounded-t-[4px] bg-pink-300" style={{ height: `${Math.max(2, (d.index / max) * 100)}%` }} />
              ) : (
                <div className="w-full h-[2px] bg-slate-200" />
              )}
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute left-0 right-0 border-t border-slate-700" style={{ bottom: `${(100 / max) * 100}%` }}>
          <span className="absolute right-0 -top-5 text-[11px] text-slate-600 bg-white/80 px-1">average day = 100</span>
        </div>
      </div>
      <div className="flex gap-[2px] mt-1 text-[11px] text-slate-600">
        {days.map((d, i) => (
          <div key={d.date} className="flex-1 text-center whitespace-nowrap overflow-visible">
            {i % step === 0 ? fmtDublinDayShort(d.date) : ""}
          </div>
        ))}
      </div>
    </figure>
  );
};

// "YYYY-MM-DD" of the Dublin day `n` days before today.
const dublinDaysAgo = (n) => dublinDayKey(new Date(Date.now() - n * 86400000));

const sortNotifications = (items = []) => {
  const toMillis = (n = {}) => {
    const d = toDate(tsOf(n));
    return d ? d.getTime() : 0;
  };
  return [...items].sort((a, b) => toMillis(b) - toMillis(a));
};

// label -> share of the brand's pushes in the window, largest first, unknown labels dropped.
const sharesBy = (list, pick) => {
  if (!list.length) return [];
  const acc = {};
  list.forEach((n) => {
    const key = normalizeLabel(pick(n));
    acc[key] = (acc[key] || 0) + 1;
  });
  return Object.entries(acc)
    .filter(([label]) => isValidLabel(label))
    .map(([label, c]) => ({ label, share: c / list.length }))
    .sort((a, b) => b.share - a.share);
};

const SkeletonCard = ({ title }) => (
  <div className="space-y-2">
    <p className="text-sm font-semibold text-slate-900">{title}</p>
    <div className="h-40 rounded-2xl bg-slate-100 animate-pulse" />
  </div>
);

function BrandInsights() {
  const [brand, setBrand] = useState("");
  const [chartWindowDays, setChartWindowDays] = useState(30);
  const [startDate, setStartDate] = useState(() => dublinDaysAgo(29));
  const [endDate, setEndDate] = useState(() => dublinToday());
  const [starSaving, setStarSaving] = useState(false);
  const [starred, setStarred] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loadingMoreNotifs, setLoadingMoreNotifs] = useState(false);
  const [timelineDayPage, setTimelineDayPage] = useState(0);
  const [brandOptions, setBrandOptions] = useState([]);
  const [brandsLoading, setBrandsLoading] = useState(false);
  const [brandMeta, setBrandMeta] = useState(null);
  const { user, isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialBrandLoaded = useRef(false);
  const userEmail = (user?.email || user?.sub || "").toLowerCase();
  const windowDays = Math.max(parseInt(chartWindowDays, 10) || 30, 1);

  // Brand picker: the full A to Z list from /web/brands (cached by the API), filtered as you type.
  const fetchBrands = useCallback(async () => {
    try {
      setBrandsLoading(true);
      const res = await fetch(`${API_URL}/web/brands`);
      if (!res.ok) throw new Error("Failed to load brands");
      const json = await res.json();
      setBrandOptions((json.data || []).filter((b) => typeof b === "string" && b.trim()));
    } catch (err) {
      console.error(err);
      setBrandOptions([]);
    } finally {
      setBrandsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBrands();
  }, [fetchBrands]);

  const fetchBrandMeta = useCallback(async (metaBrand) => {
    setBrandMeta(null);
    if (!metaBrand) return;
    try {
      const res = await fetch(`${API_URL}/web/brands/metadata?brand=${encodeURIComponent(metaBrand)}`);
      if (res.ok) {
        const json = await res.json();
        setBrandMeta(json.data || null);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadInsights = async (brandOverride) => {
    const override = typeof brandOverride === "string" ? brandOverride : "";
    const normalized = (override || brand || "").trim();
    if (!normalized) {
      setError("Pick a brand first.");
      return;
    }
    setBrand(normalized);
    setSearchParams({ brand: normalized });
    fetchBrandMeta(normalized);
    setLoading(true);
    setError("");
    const startStr = dublinDaysAgo(Math.max(windowDays - 1, 0));
    const endStr = dublinToday();
    setStartDate(startStr);
    setEndDate(endStr);
    try {
      const params = new URLSearchParams({ brand: normalized, start_date: startStr, end_date: endStr });
      const [res, notifRes] = await Promise.all([
        fetch(`${API_URL}/web/brands/insights?${params.toString()}`),
        fetch(`${API_URL}/web/notifications/list?${new URLSearchParams({ brand: normalized, start_date: startStr, end_date: endStr, limit: "200" })}`),
      ]);
      if (!res.ok) throw new Error("insights");
      setData(await res.json());
      setNotifications(notifRes.ok ? sortNotifications((await notifRes.json()).data || []) : []);
      setTimelineDayPage(0);
    } catch (err) {
      setError("load");
      setData(null);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  const loadMoreNotifications = useCallback(async () => {
    if (!brand) return;
    const uniqueDates = Array.from(new Set(notifications.map(dayOf).filter(Boolean)));
    if (uniqueDates.length > (timelineDayPage + 1) * 2) {
      setTimelineDayPage((p) => p + 1);
      return;
    }
    if (loading || loadingMoreNotifs) return;
    try {
      setLoadingMoreNotifs(true);
      const notifParams = new URLSearchParams({
        brand,
        start_date: startDate,
        end_date: endDate,
        limit: "200",
        offset: `${notifications.length}`,
      });
      const notifRes = await fetch(`${API_URL}/web/notifications/list?${notifParams.toString()}`);
      if (notifRes.ok) {
        const more = (await notifRes.json()).data || [];
        if (more.length > 0) {
          setNotifications((prev) => sortNotifications([...prev, ...more]));
          setTimelineDayPage((p) => p + 1);
        }
      }
    } finally {
      setLoadingMoreNotifs(false);
    }
  }, [brand, endDate, startDate, notifications, loading, loadingMoreNotifs, timelineDayPage]);

  // Prefill brand from the URL and load once.
  useEffect(() => {
    const queryBrand = searchParams.get("brand");
    if (queryBrand && !initialBrandLoaded.current) {
      initialBrandLoaded.current = true;
      setBrand(queryBrand);
      loadInsights(queryBrand);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const fetchStarred = useCallback(async () => {
    if (!userEmail || !isAuthenticated) return;
    try {
      setStarred(await getStarred(() => getAccessTokenSilently()));
    } catch (e) {
      console.error(e);
    }
  }, [userEmail, isAuthenticated, getAccessTokenSilently]);

  useEffect(() => {
    fetchStarred();
  }, [fetchStarred]);

  const toggleStar = async () => {
    if (!brand || !userEmail || !isAuthenticated) return;
    setStarSaving(true);
    try {
      const updated = starred.includes(brand) ? starred.filter((b) => b !== brand) : [...starred, brand];
      await saveStarred(() => getAccessTokenSilently(), updated);
      setStarred(updated);
    } catch (e) {
      console.error(e);
    } finally {
      setStarSaving(false);
    }
  };

  // A new brand clears the old results.
  useEffect(() => {
    setData(null);
    setNotifications([]);
    setError("");
    setTimelineDayPage(0);
  }, [brand]);

  useEffect(() => {
    if (brand && data && !loading) loadInsights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartWindowDays]);

  // Everything below is computed in Dublin days, from the pushes in the window.
  const windowList = notifications.filter((n) => {
    const d = dayOf(n);
    return d && d >= startDate && d <= endDate;
  });
  const perDay = windowList.reduce((acc, n) => {
    const k = dayOf(n);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const allDays = daysBetween(startDate, endDate);
  const avgDay = allDays.length ? windowList.length / allDays.length : 0;
  const dailyIndex = allDays.map((date) => ({ date, index: avgDay ? Math.round(((perDay[date] || 0) / avgDay) * 100) : 0 }));
  const activeShare = allDays.length ? allDays.filter((d) => perDay[d]).length / allDays.length : 0;
  const busiestDay = dailyIndex.reduce((m, d) => (d.index > (m?.index ?? -1) ? d : m), null);
  const hourCounts = Array.from({ length: 24 }, () => 0);
  windowList.forEach((n) => {
    const h = dublinHour(tsOf(n));
    if (h != null) hourCounts[h] += 1;
  });
  const busiestHour = windowList.length ? hourCounts.indexOf(Math.max(...hourCounts)) : null;
  const busiestHourShare = busiestHour != null ? hourCounts[busiestHour] / windowList.length : 0;

  const tabs = [
    { key: "types", label: "Campaign types", items: sharesBy(windowList, (n) => n.campaign_type || "Unknown") },
    { key: "context", label: "Context", items: sharesBy(windowList, pickContextLabel) },
    { key: "triggers", label: "Behavioral triggers", items: sharesBy(windowList, pickTriggerLabel) },
    { key: "promotions", label: "Promotions", items: sharesBy(windowList, pickPromotionLabel) },
    { key: "emotion", label: "Call to emotion", items: sharesBy(windowList, pickEmotionLabel) },
  ];

  const timelineItems = (() => {
    const allowed = Array.from(new Set(windowList.map(dayOf).filter(Boolean))).slice(0, (timelineDayPage + 1) * 2);
    return windowList
      .filter((n) => allowed.includes(dayOf(n)))
      .map((n) => ({ ...n, date: dayOf(n), time: timeOf(n) }));
  })();

  const exportTableAsCsv = () => {
    const rowsToExport = windowList.slice(0, 10);
    if (!rowsToExport.length) return;
    const headers = ["Date (Dublin)", "Time (Dublin)", "Push"];
    const rows = rowsToExport.map((n) => {
      const text = (pickText(n) || "No text").replace(/"/g, '""');
      return [dayOf(n) || "", timeOf(n), `"${text}"`].join(",");
    });
    const csv = "﻿" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${brand || "pushes"}-latest.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const summary = data
    ? [cleanSummary(data.primary_strategy), cleanSummary(data.default_playbook)].filter((t) => t && t.trim())
    : [];
  const showResults = loading || data;

  return (
    <AppShell title="Brand Insights" path="/brand-insights" width="none">
      <div className="px-4 sm:px-6 lg:px-8 py-8 w-full max-w-5xl mx-auto space-y-8">
        <header className="space-y-1">
          <h1 className="text-3xl font-semibold text-slate-900">Brand insights</h1>
          <p className="text-slate-600">How often one brand pushes, when, and what about.</p>
        </header>

        {/* Pick a brand: the one input on this page */}
        <div className="relative z-[3000] flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 min-w-0">
            <label htmlFor="bi-brand" className="block text-sm font-semibold text-slate-700 mb-1">
              Brand
            </label>
            <SingleSelect
              options={brandOptions}
              value={brand}
              onChange={(val) => setBrand(val)}
              placeholder="Search brands"
              loading={brandsLoading}
            />
          </div>
          <div>
            <label htmlFor="bi-window" className="block text-sm font-semibold text-slate-700 mb-1">
              Window
            </label>
            <select
              id="bi-window"
              className="form-select text-sm w-full sm:w-auto"
              value={chartWindowDays}
              onChange={(e) => setChartWindowDays(parseInt(e.target.value, 10))}
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 3 months</option>
            </select>
          </div>
          <button type="button" onClick={() => loadInsights()} disabled={loading} className={btn.primary}>
            {loading ? "Loading…" : "Load insights"}
          </button>
        </div>
        {starred.length > 0 && (
          <p className="text-sm text-slate-600 -mt-4">
            Starred:{" "}
            {starred.map((b, i) => (
              <span key={b}>
                {i > 0 ? ", " : ""}
                <button type="button" onClick={() => loadInsights(b)} className={btn.link}>
                  {b}
                </button>
              </span>
            ))}
          </p>
        )}

        {error && !loading ? (
          error === "load" ? (
            <ErrorState title="We couldn't load this brand" onRetry={() => loadInsights()}>
              Try again, or pick another brand.
            </ErrorState>
          ) : (
            <p className="text-sm text-red-700">{error}</p>
          )
        ) : null}

        {showResults ? (
          <section aria-busy={loading ? "true" : "false"} aria-labelledby="bi-brand-h" className="space-y-8">
            <p role="status" aria-live="polite" className="sr-only">
              {loading ? `Loading ${brand}'s last ${windowDays} days. This can take up to 20 seconds.` : `${brand} loaded.`}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {(() => {
                  const iconSrc = brandMeta?.icon || faviconFromBrand(brand) || "";
                  return iconSrc ? (
                    <img
                      src={iconSrc}
                      alt=""
                      className="h-10 w-10 rounded-full border border-slate-200 object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = NF_FALLBACK;
                      }}
                    />
                  ) : null;
                })()}
                <div className="min-w-0">
                  <h2 id="bi-brand-h" className="text-xl font-semibold text-slate-900 truncate">
                    {brandMeta?.title || brand}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {fmtDublinDate(startDate)} to {fmtDublinDate(endDate)} (Dublin)
                    {brandMeta?.overall_category ? ` · ${brandMeta.overall_category}` : ""}
                  </p>
                </div>
              </div>
              {isAuthenticated && (
                <button type="button" onClick={toggleStar} disabled={!brand || starSaving} className={`text-sm ${btn.link} disabled:opacity-60`}>
                  {starSaving ? "Saving…" : starred.includes(brand) ? "Unstar this brand" : "Star this brand"}
                </button>
              )}
            </div>

            {loading ? (
              <div className="space-y-6">
                <SkeletonCard title="Pushes per day against this brand's average day" />
                <SkeletonCard title="What the pushes were about" />
              </div>
            ) : (
              <>
                {/* Headline chart first */}
                <section aria-labelledby="bi-daily" className="space-y-3">
                  <h2 id="bi-daily" className="text-lg font-semibold text-slate-900">
                    Pushes per day against this brand&apos;s average day (= 100)
                  </h2>
                  {windowList.length ? (
                    <DailyIndex days={dailyIndex} />
                  ) : (
                    <p className="text-sm text-slate-600">No pushes from this brand in this window. Try the last 3 months.</p>
                  )}
                </section>

                {windowList.length > 0 && (
                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <dt className="text-sm text-slate-600">Days with a push</dt>
                      <dd className="text-2xl font-bold text-slate-950 tabular-nums">{pctText(activeShare)}</dd>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <dt className="text-sm text-slate-600">Busiest day (index)</dt>
                      <dd className="text-2xl font-bold text-slate-950 tabular-nums">
                        {busiestDay ? `${busiestDay.index}` : "–"}
                        <span className="ml-2 text-sm font-medium text-slate-600">{busiestDay ? fmtDublinDayShort(busiestDay.date) : ""}</span>
                      </dd>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <dt className="text-sm text-slate-600">Busiest hour (Dublin)</dt>
                      <dd className="text-2xl font-bold text-slate-950 tabular-nums">
                        {busiestHour != null ? `${String(busiestHour).padStart(2, "0")}:00` : "–"}
                        <span className="ml-2 text-sm font-medium text-slate-600">
                          {busiestHour != null ? `${pctText(busiestHourShare)} of pushes` : ""}
                        </span>
                      </dd>
                    </div>
                  </dl>
                )}

                {summary.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1 text-slate-700">
                    {summary.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                )}

                {windowList.length > 0 && <BreakdownTabs tabs={tabs} />}

                {windowList.length > 0 && (
                  <details className="group border-t border-slate-200 pt-4">
                    <summary className="cursor-pointer list-none flex items-center justify-between font-semibold text-slate-900">
                      Show the latest pushes, word for word
                      <span aria-hidden="true" className="text-slate-500 group-open:rotate-180 transition">▾</span>
                    </summary>
                    <div className="mt-4 space-y-4">
                      <Timeline items={timelineItems} onLoadMore={loadMoreNotifications} loadingMore={loadingMoreNotifs} />
                      <button type="button" onClick={exportTableAsCsv} className={btn.secondary}>
                        Export the latest 10 (CSV)
                      </button>
                    </div>
                  </details>
                )}

                <p className="text-xs text-slate-500">
                  Pushes tracked by NotiFlow, Dublin time. Brands segment and personalise sends, so treat every figure as
                  directional.
                </p>
              </>
            )}
          </section>
        ) : !error ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 px-5 py-8 text-center">
            <p className="text-base font-semibold text-slate-900">No brand selected</p>
            <p className="mt-1 text-sm text-slate-600">Pick a brand and date range above, then select "Load insights".</p>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}

export default BrandInsights;
