import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth0 } from "@auth0/auth0-react";
import moment from "moment";
import { Link, useSearchParams } from "react-router-dom";
import { brandSlug } from "../nav.js";
import { Search as SearchIcon, ChevronDown } from "lucide-react";

import AppShell from "../components/layout/AppShell";
import BrandCombobox from "../components/ui/BrandCombobox";
import { searchBrands } from "../utils/brands";
import { cleanJoin } from "../utils/explore";
import Loader from "../partials/dashboard/Loader";
import PushDetail from "../components/push/PushDetail";
import AskToAdd from "../components/coverage/AskToAdd";
import CoverageLine from "../components/coverage/CoverageLine";
import SimilarBrands from "../components/cohort/SimilarBrands";
import { brandKey, brandNames, canonicalName, isAlias } from "../utils/brandAliases";
import { coverageHref, searchTerm } from "../utils/searchMiss";
import { COHORT, SEARCH_COVERAGE } from "../flags.js";
import { cleanPushes } from "../utils/starred.js";
import { btn } from "../components/ui/tokens";

const btnSecondary = btn.secondary;

const API_URL = import.meta.env.VITE_NOTIFLOW_API_URL;

const NotificationCard = ({ message, iconUrl, posted, appName, onClick, index = 0 }) => {
  const timeAgo = moment(posted, "ddd, DD MMM YYYY HH:mm:ss [GMT]").fromNow();
  const [imgError, setImgError] = useState(false);

  return (
    <motion.div
      initial={{ x: 100, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -100, opacity: 0 }}
      transition={{ 
        duration: 0.3,
        delay: index * 0.05,
        ease: "easeOut"
      }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) onClick(); }}
      className={
        `flex items-start bg-white/80 backdrop-blur-[9px]
        shadow-lg rounded-2xl px-5 py-4 w-full min-h-[96px]
        ring-1 ring-inset ring-white/70
        hover:scale-[1.02] hover:shadow-2xl transition-all duration-200
        border border-white/80 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-pink-200`
      }
    >
      <div className="relative flex-shrink-0 w-16 h-16 rounded-full bg-white flex items-center justify-center mr-3 shadow-sm border-3 border-white overflow-hidden">
        {iconUrl && !imgError ? (
          <>
            <img
              src={iconUrl}
              alt="Notification Icon"
              className="w-full h-full object-cover bg-white"
              onError={() => setImgError(true)}
            />
            <div className="absolute inset-0 rounded-full pointer-events-none" style={{boxShadow: 'inset 0 0 0 4px white'}}></div>
          </>
        ) : (
          <>
            <span className="text-xs font-semibold text-slate-500">NF</span>
            <div className="absolute inset-0 rounded-full pointer-events-none" style={{boxShadow: 'inset 0 0 0 4px white, 0 0 0 4px white'}}></div>
          </>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-baseline mb-1">
          <span className="text-xs text-slate-600 font-semibold truncate">
            {appName}
          </span>
          <span className="text-xs text-pink-700 font-medium ml-2">
            {timeAgo}
          </span>
        </div>
        <div className="text-sm text-slate-900 font-medium leading-snug line-clamp-2">
          {message}
        </div>
      </div>
    </motion.div>
  );
};

// Simple MultiSelect component with search in main textbox
const MultiSelect = ({ options = [], selected = [], setSelected, placeholder = "Select", onSearch }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dropdownRef = useRef(null);

  const filtered = options.filter((o) => o.toLowerCase().includes(query.toLowerCase()));

  const toggle = (opt) => {
    setSelected((prev) => (prev.includes(opt) ? prev.filter((p) => p !== opt) : [...prev, opt]));
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={dropdownRef} className="relative">
      <div className="w-full min-h-[40px] px-2 py-1 rounded-lg bg-white border border-gray-200 focus-within:border-gray-200 focus-within:outline-none focus-within:ring-0 flex items-center flex-wrap gap-2">
        {selected.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => toggle(s)}
            className="px-2 py-1 bg-pink-100 text-pink-700 rounded-full text-xs hover:bg-pink-200 transition-colors flex items-center gap-1"
          >
            {s}
            <span className="text-pink-500 hover:text-pink-700">&times;</span>
          </button>
        ))}
        <input
          className="flex-1 min-w-[120px] px-2 py-1 text-sm text-slate-900 placeholder:text-slate-500 bg-transparent outline-none ring-0 border-none focus:outline-none focus:ring-0 focus-visible:ring-0 focus:border-none"
          placeholder={selected.length === 0 ? placeholder : "Type to filter brands..."}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            onSearch?.(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        />
      </div>
      {open && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-auto">
          <div className="p-2 space-y-1">
            {filtered.map((opt) => (
              <label key={opt} className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer text-sm">
                <input type="checkbox" checked={selected.includes(opt)} onChange={() => toggle(opt)} />
                <span className="truncate">{opt}</span>
              </label>
            ))}
            {filtered.length === 0 && <div className="text-xs text-slate-500 px-2 py-1">No results</div>}
          </div>
        </div>
      )}
    </div>
  );
};

// Single select component matching MultiSelect styling
const SingleSelect = ({ options = [], value, setValue, placeholder = "Select", defaultValue = "" }) => {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  const selectedLabel = options.find(opt => opt.value === value)?.label || placeholder;
  const isDefaultValue = value === defaultValue || !value;

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  return (
    <div ref={dropdownRef} className="relative">
      <div
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white border border-gray-200 flex items-center justify-between cursor-pointer"
      >
        <span className={`text-sm ${isDefaultValue ? 'text-slate-500' : 'text-slate-900'}`}>
          {selectedLabel}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </div>
      {open && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg p-2 max-h-60 overflow-auto">
          {options.map((opt) => (
            <div
              key={opt.value}
              onClick={() => {
                setValue(opt.value);
                setOpen(false);
              }}
              className={`px-3 py-2 rounded cursor-pointer text-sm ${
                value === opt.value
                  ? 'bg-pink-50 text-pink-700 font-medium'
                  : 'text-slate-700 hover:bg-gray-100'
              }`}
            >
              {opt.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Searchable single select (matches BrandInsights style)
const SearchableSingleSelect = ({ options = [], value = "", onChange, placeholder = "Select", onSearch, loading = false }) => {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value || "");
  const dropdownRef = useRef(null);

  useEffect(() => {
    setInputValue(value || "");
  }, [value]);

  const filtered = options.filter((o) => o.toLowerCase().includes((inputValue || "").toLowerCase()));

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
    <div ref={dropdownRef} className="relative">
      <input
        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white border border-gray-200 text-sm text-slate-900 placeholder:text-slate-500"
        value={inputValue}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setInputValue(e.target.value);
          onSearch?.(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      />
      {loading && (
        <div className="absolute top-2 right-2 text-[10px] text-slate-500 pointer-events-none">
          Loading...
        </div>
      )}
      {open && (
        <div className="absolute z-30 mt-2 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-auto">
          <div className="p-3 pt-2 space-y-1">
            {filtered.map((opt) => (
              <label
                key={opt}
                className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer text-sm"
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
              <div className="text-xs text-slate-500 px-2 py-1">No results</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const chromeDomainFromText = (text = "") => {
  if (!text || typeof text !== "string") return null;
  const match = text.match(/\b([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b/);
  return match ? match[0] : null;
};

const buildIcon = (notif = {}) => {
  const isChrome =
    notif.appPackage === "com.android.chrome" ||
    notif.app === "com.android.chrome" ||
    notif.appName === "Chrome";

  const domain = (() => {
    if (notif.appName && notif.appName.includes(".")) return notif.appName;
    return chromeDomainFromText(notif.text || notif.message || "");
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

  const normalizeNotification = (notif = {}) => {
    const isChrome =
      notif.appPackage === "com.android.chrome" ||
      notif.app === "com.android.chrome" ||
      notif.appName === "Chrome";
    const domain = chromeDomainFromText(notif.text || notif.message || "");
    const iconUrl = buildIcon(notif);
    return {
      ...notif,
      icon: iconUrl || notif.icon,
      displayAppName: isChrome && domain ? domain : notif.appName,
    };
  };

// Explore > Search pushes (decision 33). `embedded`: rendered inside the Explore page (no shell, no H1 of its own).
// ?brand=<name> (from a brand page) opens that brand's latest pushes; ?q= runs a search.
function Search({ embedded = false }) {
  const [urlParams, setUrlParams] = useSearchParams();
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const openModal = (notif) => {
    setSelectedNotification(notif);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelectedNotification(null);
  };

  // Keep the page from scrolling behind the open sheet
  useEffect(() => {
    if (!modalOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [modalOpen]);

  // Close modal on ESC
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape' && modalOpen) closeModal();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [modalOpen]);

  const [searchQuery, setSearchQuery] = useState("");
  const [allNotifications, setAllNotifications] = useState([]);
  const [filteredNotifications, setFilteredNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState(false);   // the API failed: say so, never "no pushes found"
  const [aliasNote, setAliasNote] = useState(null);         // {typed, name}: "Penneys is Primark" (audit 2026-12-29)
  const [requestOpen, setRequestOpen] = useState(false);    // "Request this brand" form on a miss
  const resultsTop = useRef(null);
  const { getAccessTokenSilently } = useAuth0();

  // Filter and sort state
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [selectedType, setSelectedType] = useState("");
  const [sortBy, setSortBy] = useState("relevance"); // "relevance" or "date"
  const [genres, setGenres] = useState([]);
  const [loadingMetadata, setLoadingMetadata] = useState(false);

  // Brand filter: the shared combobox, server-side search (decision 47: never the brand list).

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Fetch brands and genres
  const fetchMetadata = async () => {
    setLoadingMetadata(true);
    try {
      // Public endpoints - no Authorization header required
      const genresRes = await fetch(`${API_URL}/web/categories`, { method: "GET" });
      const genresData = await genresRes.json();
      setGenres(genresData.data || []);
    } catch (error) {
      console.error("Error fetching metadata:", error);
    } finally {
      setLoadingMetadata(false);
    }
  };

  // Fetch metadata on component mount
  useEffect(() => {
    fetchMetadata();
  }, []);

  const buildSearchParams = (rawQuery, brandFilter = []) => {
    const params = new URLSearchParams();
    const raw = rawQuery.trim();
    const searchPhrase = raw.startsWith('"') || /[*?]/.test(raw) ? raw : `"${raw}"`;
    params.set("q", searchPhrase);
    (brandFilter || []).forEach((b) => params.append("brand", b));
    if (selectedType) {
      params.set("type", selectedType);
    }
    return params.toString();
  };

  // Apply filters and sorting
  useEffect(() => {
    if (!hasSearched) return;
    let filtered = [...allNotifications];

    // Apply brand filter
    // (one brand under two names, e.g. Irish Times / The Irish Times, matches either: utils/brandAliases.js)
    if (selectedBrands.length > 0) {
      const selectedKeys = selectedBrands.map(brandKey);
      filtered = filtered.filter((notif) => selectedKeys.includes(brandKey(notif.displayAppName || notif.appName || "")));
    }

    // Apply genre filter
    if (selectedGenres.length > 0) {
      filtered = filtered.filter((notif) => selectedGenres.includes(notif.genre || notif.category));
    }

    // Apply type filter mapping to Chrome vs non-Chrome
    if (selectedType === "web push") {
      filtered = filtered.filter((notif) =>
        notif.appPackage === "com.android.chrome" || notif.app === "com.android.chrome" || notif.appName === "Chrome"
      );
    } else if (selectedType === "mobile push") {
      filtered = filtered.filter((notif) =>
        notif.appPackage !== "com.android.chrome" && notif.app !== "com.android.chrome" && notif.appName !== "Chrome"
      );
    }

    // Apply sorting
    if (sortBy === "date") {
      filtered.sort((a, b) => {
        const dateA = moment(a.posted, "ddd, DD MMM YYYY HH:mm:ss [GMT]");
        const dateB = moment(b.posted, "ddd, DD MMM YYYY HH:mm:ss [GMT]");
        return dateB - dateA; // Newest first
      });
    }
    // "relevance" is default API order, no additional sorting needed

    setFilteredNotifications(filtered);
    setCurrentPage(1); // Reset to first page when filters change
  }, [allNotifications, selectedBrands, selectedGenres, selectedType, sortBy, hasSearched]);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    performSearch(searchQuery);
  };

  // UX audit 2026-12-18: an API error used to show "No notifications found", and the query was not in the URL (a
  // reload or a shared link lost it). Now an error says so with a retry, and ?q= (plus ?brand=) is kept.
  // Audit 2026-12-29 (C2): a brand alias typed as the query (Penneys) opens the brand we track (Primark): its latest
  // pushes, as from a brand page. A brand filter matches every name of the brand (Irish Times / The Irish Times).
  const performSearch = async (query, brandFilter = []) => {
    const alias = isAlias(query) ? canonicalName(query) : null;
    setAliasNote(alias ? { typed: query.trim(), name: alias } : null);
    if (alias) setSelectedBrands([alias]);
    const apiQuery = alias ? "*" : query;
    const apiBrands = [...new Set((alias ? [alias] : brandFilter).flatMap(brandNames))];
    setRequestOpen(false);
    setSearchQuery(query);
    setHasSearched(true);
    setSearchError(false);
    setLoading(true);
    const next = new URLSearchParams(urlParams);
    if (query && query !== "*") next.set("q", query);
    else next.delete("q");
    if (next.toString() !== urlParams.toString()) setUrlParams(next, { replace: true });

    try {
      const at = await getAccessTokenSilently();
      const params = buildSearchParams(apiQuery, apiBrands);
      const response = await fetch(`${API_URL}/web/notification-text?${params}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${at}` },
      });
      if (!response.ok) throw new Error(`search ${response.status}`);
      const data = await response.json();
      // Signed-in audit 2026-12-29 row 1: never show a personal push or a code (the API filters too).
      const normalized = cleanPushes(data.data || []).map(normalizeNotification);
      setAllNotifications(normalized);
    } catch (error) {
      console.error("Error searching pushes:", error);
      setAllNotifications([]);
      setSearchError(true);
    } finally {
      setLoading(false);
    }
  };

  // A new page of results starts at its top (on a phone the pager sits a screen below it).
  const goToPage = (page) => {
    setCurrentPage(page);
    resultsTop.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  useEffect(() => {
    const b = urlParams.get("brand");
    const q = urlParams.get("q");
    if (b) {
      setSelectedBrands([b]);
      performSearch(q || "*", [b]);
    } else if (q) {
      performSearch(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearFilters = () => {
    setSelectedBrands([]);
    setSelectedGenres([]);
    setSelectedType("");
    setSortBy("relevance");
  };

  // what a miss offers to check or request: the alias target, the brand of a ?brand= view, else the words searched
  const missTerm = searchTerm(aliasNote ? aliasNote.name : searchQuery === "*" ? selectedBrands[0] : searchQuery);

  const hasActiveFilters = (selectedBrands.length > 0) || (selectedGenres.length > 0) || selectedType || sortBy !== "relevance";

  return (
    <Wrap embedded={embedded}>
          <p className="text-sm text-slate-600">Search the pushes brands sent in the last 90 days, word for word.</p>
          {!hasSearched ? (
            // ChatGPT-like minimalist home state
            <div className="flex flex-col pt-4">
              <div className="w-full max-w-xl">

                {/* Search Box */}
                <form onSubmit={handleSearch} className="mb-6">
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Search pushes"
                      placeholder="A word or phrase, e.g. free delivery"
                      className="w-full px-4 py-3 text-base rounded-xl bg-white border border-slate-400 text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-pink-700 focus:ring-1 focus:ring-pink-700"
                    />
                    <button
                      type="submit"
                      aria-label="Search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-pink-700 transition-colors"
                    >
                      <SearchIcon className="w-6 h-6" />
                    </button>
                  </div>
                </form>

                {/* Suggested searches */}
                <div className="space-y-3">
                  <p className="text-sm text-slate-700">
                    Try:{" "}
                    {["free delivery", "last chance", "% off", "Christmas"].map((suggestion, i) => (
                      <span key={suggestion}>
                        {i ? ", " : ""}
                        <button type="button" onClick={() => performSearch(suggestion)} className="font-semibold text-pink-700 hover:underline">
                          {suggestion}
                        </button>
                      </span>
                    ))}
                  </p>
                  <p className="text-sm text-slate-600 mt-2">
                    Tip: Use wildcards like sale* or *discount for pattern matching. Wrap in quotes for exact phrases.
                  </p>
                  {SEARCH_COVERAGE && (
                    <p className="text-sm text-slate-700">
                      <Link to="/coverage" className={btn.link}>Which brands do we track?&nbsp;→</Link>
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            // Results view
            <div className={`${embedded ? "pt-4" : "px-4 sm:px-6 lg:px-8 py-8"} w-full max-w-9xl mx-auto flex-1`}>
              {/* Search bar */}
              <form onSubmit={handleSearch} className="mb-8">
                <div className="relative max-w-2xl">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search pushes"
                    placeholder="A word or phrase, e.g. free delivery"
                    className="w-full px-4 py-3 text-base rounded-xl bg-white border border-slate-400 text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-pink-700 focus:ring-1 focus:ring-pink-700"
                  />
                  <button
                    type="submit"
                    aria-label="Search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-pink-700 transition-colors"
                  >
                    <SearchIcon className="w-5 h-5" />
                  </button>
                </div>
              </form>

              {loading && (
                <div className="flex justify-center py-12">
                  <Loader />
                </div>
              )}

              {!loading && searchError && (
                <div role="alert" className="text-center py-16">
                  <p className="text-slate-800 text-lg font-semibold">Search is not answering right now.</p>
                  <p className="mt-1 text-slate-600">Please try again in a moment.</p>
                  <button
                    type="button"
                    onClick={() => performSearch(searchQuery, selectedBrands)}
                    className="mt-4 min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 font-semibold text-slate-900 hover:border-slate-900"
                  >
                    Try again
                  </button>
                </div>
              )}

              {!loading && !searchError && allNotifications.length === 0 && (
                <div className="text-center py-16">
                  <p className="text-slate-600 text-lg">
                    No pushes found for "<span className="font-semibold">{missTerm || searchQuery}</span>"
                  </p>
                  <button
                    onClick={() => {
                      setHasSearched(false);
                      setSearchQuery("");
                      setAliasNote(null);
                      clearFilters();
                      setUrlParams(new URLSearchParams(), { replace: true });
                    }}
                    className="mt-4 px-5 py-2 text-pink-700 hover:text-pink-700 font-medium transition-colors"
                  >
                    Try another search
                  </button>
                  {/* A miss may be a brand we don't track yet (audit 2026-12-29, C2): check it or ask for it. */}
                  {SEARCH_COVERAGE && (
                    <div className="mx-auto mt-8 max-w-xl space-y-4 border-t border-slate-200 pt-6">
                      <p className="text-base text-slate-700">Looking for a brand?</p>
                      {/* Coverage answer from the shared source; when the cohort is on it lists the similar brands instead. */}
                      <CoverageLine term={missTerm} showSimilar={!COHORT} />
                      {/* Not tracked: similar brands we do track and their cohort charts (REQUEST-2026-12-29 B). */}
                      {COHORT && missTerm && <div className="text-left"><SimilarBrands query={missTerm} /></div>}
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <Link to={coverageHref(missTerm)} className={btnSecondary}>
                          Check which brands we track
                        </Link>
                        {!requestOpen && (
                          <button type="button" onClick={() => setRequestOpen(true)} className={btnSecondary}>
                            Request this brand
                          </button>
                        )}
                      </div>
                      {requestOpen && (
                        <AskToAdd initial={missTerm} page="search" idPrefix="search-req" title="Request this brand" button="Request this brand" />
                      )}
                    </div>
                  )}
                </div>
              )}

              {!loading && allNotifications.length > 0 && (
                <div>
                  {/* Filters Section */}
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative z-20 mb-8 bg-white/90 backdrop-blur-sm rounded-xl p-6 shadow-sm border border-white/80"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                      {/* Brand Filter */}
                      <div>
                        <BrandCombobox
                          id="search-brand"
                          label="Brand"
                          search={(q) => searchBrands(API_URL, q)}
                          exclude={selectedBrands.map((b) => brandSlug(b))}
                          onPick={(b) => setSelectedBrands((prev) => (prev.includes(b.name) ? prev : [...prev, b.name]))}
                        />
                        {selectedBrands.length > 0 && (
                          <ul className="mt-2 flex flex-wrap gap-1.5">
                            {selectedBrands.map((b) => (
                              <li key={b}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedBrands((prev) => prev.filter((x) => x !== b))}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-pink-50 px-2.5 text-xs font-semibold text-pink-800 hover:bg-pink-100"
                                >
                                  {b} <span aria-hidden="true">×</span>
                                  <span className="sr-only">Remove {b}</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Genre Filter */}
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">
                          Genre
                        </label>
                        <MultiSelect
                          options={genres}
                          selected={selectedGenres}
                          setSelected={setSelectedGenres}
                          placeholder="Select Genres"
                        />
                      </div>

                      {/* Type Filter */}
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">
                          Type
                        </label>
                        <SingleSelect
                          options={[
                            { value: "", label: "All Types" },
                            { value: "web push", label: "Web Push" },
                            { value: "mobile push", label: "Mobile Push" }
                          ]}
                          value={selectedType}
                          setValue={setSelectedType}
                          placeholder="All Types"
                        />
                      </div>

                      {/* Sort */}
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">
                          Sort By
                        </label>
                        <SingleSelect
                          options={[
                            { value: "relevance", label: "Relevance" },
                            { value: "date", label: "Newest First" }
                          ]}
                          value={sortBy}
                          setValue={setSortBy}
                          placeholder="Relevance"
                          defaultValue="relevance"
                        />
                      </div>

                      {/* Clear Filters Button */}
                      {hasActiveFilters && (
                        <div className="flex items-end">
                          <button
                            onClick={clearFilters}
                            className="w-full px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-slate-700 text-sm font-medium transition-colors"
                          >
                            Clear Filters
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>

                  {/* Results line: never a count of pushes (outward rule: no absolute push counts; real-data UX
                      test 2026-12-19 found "Found 64 pushes" here). */}
                  <div ref={resultsTop} className="mb-6 scroll-mt-20 text-center">
                    {aliasNote && (
                      <p className="mb-1 text-base text-slate-800">
                        {aliasNote.typed} is {aliasNote.name}: its latest pushes.
                      </p>
                    )}
                    {filteredNotifications.length > 0 && (
                      <p className="text-slate-600 text-sm">
                        {sortBy === "date" ? "Newest first" : "Closest matches first"}{selectedBrands.length || selectedGenres.length || selectedType ? ", filters applied" : ""}.
                      </p>
                    )}
                  </div>

                  {/* Notifications Grid */}
                  {filteredNotifications.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-center py-12"
                    >
                      <p className="text-slate-600">
                        No pushes match your filters.{" "}
                        <button
                          onClick={clearFilters}
                          className="text-pink-700 hover:text-pink-700 font-medium"
                        >
                          Clear filters
                        </button>
                      </p>
                    </motion.div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5 max-w-7xl mx-auto">
                        <AnimatePresence mode="wait">
                          {filteredNotifications
                            .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                            .map((notif, idx) => (
                            <NotificationCard
                              key={`${notif.id}-page-${currentPage}`}
                              message={cleanJoin(notif.text)}
                              iconUrl={notif.icon}
                              posted={notif.posted}
                              appName={notif.displayAppName || notif.appName}
                              onClick={() => openModal(notif)}
                              index={idx}
                            />
                          ))}
                        </AnimatePresence>
                      </div>

                      {/* Pagination Controls */}
                      {filteredNotifications.length > itemsPerPage && (
                        <nav aria-label="Result pages" className="mt-8 flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => goToPage(Math.max(1, currentPage - 1))}
                            disabled={currentPage === 1}
                            className="px-4 py-2 rounded-lg bg-white border border-gray-200 text-slate-700 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            Previous
                          </button>
                          
                          <span className="text-sm text-slate-700 sm:hidden" aria-live="polite">
                            Page {currentPage} of {Math.ceil(filteredNotifications.length / itemsPerPage)}
                          </span>
                          <div className="hidden items-center gap-1 sm:flex">
                            {Array.from({ length: Math.ceil(filteredNotifications.length / itemsPerPage) }, (_, i) => i + 1)
                              .filter((page) => {
                                const totalPages = Math.ceil(filteredNotifications.length / itemsPerPage);
                                if (totalPages <= 7) return true;
                                if (page === 1 || page === totalPages) return true;
                                if (Math.abs(page - currentPage) <= 1) return true;
                                return false;
                              })
                              .map((page, idx, arr) => (
                                <div key={page} className="flex items-center">
                                  {idx > 0 && arr[idx - 1] !== page - 1 && (
                                    <span className="px-2 text-slate-500">...</span>
                                  )}
                                  <button
                                    type="button"
                                    aria-current={currentPage === page ? "page" : undefined}
                                    onClick={() => goToPage(page)}
                                    className={`w-10 h-10 rounded-lg text-sm font-medium transition-colors ${
                                      currentPage === page
                                        ? 'bg-pink-700 text-white'
                                        : 'bg-white border border-gray-200 text-slate-700 hover:bg-gray-50'
                                    }`}
                                  >
                                    {page}
                                  </button>
                                </div>
                              ))
                            }
                          </div>

                          <button
                            type="button"
                            onClick={() => goToPage(Math.min(Math.ceil(filteredNotifications.length / itemsPerPage), currentPage + 1))}
                            disabled={currentPage === Math.ceil(filteredNotifications.length / itemsPerPage)}
                            className="px-4 py-2 rounded-lg bg-white border border-gray-200 text-slate-700 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            Next
                          </button>
                        </nav>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        
      {/* Push detail: a bottom sheet on phones (close button and brand link within thumb reach, scrolls inside),
          a centred dialog from sm up. */}
      <AnimatePresence>
        {modalOpen && selectedNotification && (
          <motion.div
            key="notif-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          >
            <div className="absolute inset-0 bg-slate-900/50" onClick={closeModal} aria-hidden="true" />
            <motion.div
              key="notif-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="notif-modal-title"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="relative z-10 flex max-h-[88dvh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:mx-4 sm:max-h-[80vh] sm:max-w-2xl sm:rounded-2xl"
            >
              <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
              <PushDetail n={selectedNotification} onClose={closeModal} titleId="notif-modal-title" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Wrap>
  );
}

function Wrap({ embedded, children }) {
  if (embedded) return <div className="flex flex-col">{children}</div>;
  return (
    <AppShell title="Search pushes" path="/explore/search" width="none" mainClassName="flex flex-col">
      {children}
    </AppShell>
  );
}

export default Search;

