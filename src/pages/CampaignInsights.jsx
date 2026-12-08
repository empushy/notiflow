import { useEffect, useMemo, useState, useRef, useCallback } from "react";

import { motion, AnimatePresence } from "framer-motion";

import AppShell from "../components/layout/AppShell";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import Loader from "../partials/dashboard/Loader";
import { btn } from "../components/ui/tokens";
import { API_URL } from "../flags.js";
import { fmtDublinDate, fmtDublinDateTime, fmtDublinDayShort } from "../utils/dublinTime";

// Shares only on this page (KNOWN A3/A4): no push or campaign counts, no brand ranking, no model confidence.
// Brand values in the campaign tables are model-extracted; drop ones that are just numbers ("0.29", "05.12.2025").
const isBrandName = (name) => typeof name === "string" && /[A-Za-zÀ-ɏͰ-῿぀-鿿]/.test(name) && !/^[0-9.,]+$/.test(name.trim());

// Pink 5-step ramp (data-viz.md 0.2); an empty cell is slate-100.
const RAMP = ["#F98EB7", "#F7699F", "#F3156A", "#A70946", "#7D0734"];
const rampColor = (ratio) => RAMP[Math.min(RAMP.length - 1, Math.floor(ratio * RAMP.length))];

// Match Search page dropdown styling
const MultiSelect = ({ options = [], selected = [], onChange, placeholder = "Select", onSearch }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dropdownRef = useRef(null);

  const filtered = options.filter((o) => o.toLowerCase().includes(query.toLowerCase()));

  const toggle = (opt) => {
    onChange(
      selected.includes(opt)
        ? selected.filter((s) => s !== opt)
        : [...selected, opt]
    );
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
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  useEffect(() => {
    if (!onSearch || !open) return;
    const t = setTimeout(() => onSearch(query), 200);
    return () => clearTimeout(t);
  }, [query, onSearch, open]);

  return (
    <div ref={dropdownRef} className="relative z-[60]">
      <div
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white border border-slate-200 flex items-center flex-wrap gap-2 cursor-pointer"
      >
        {selected.length === 0 ? (
          <span className="text-sm text-slate-600">{placeholder}</span>
        ) : (
          selected.map((s) => (
            <span
              key={s}
              onClick={(e) => {
                e.stopPropagation();
                toggle(s);
              }}
              className="px-2 py-1 bg-pink-100 text-pink-700 rounded-full text-xs hover:bg-pink-200 cursor-pointer transition-colors flex items-center gap-1"
            >
              {s}
              <span className="text-pink-500 hover:text-pink-700">&times;</span>
            </span>
          ))
        )}
      </div>
      {open && (
        <div className="absolute z-[3000] mt-2 w-full bg-white border border-slate-200 rounded-lg shadow-lg p-3 max-h-64 overflow-auto">
          <input
            className="w-full px-2 py-1 rounded border border-slate-200 text-sm mb-2"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
            }}
          />
          <div className="max-h-52 overflow-auto space-y-1">
            {filtered.map((opt) => (
              <label
                key={opt}
                className="flex items-center gap-2 px-2 py-1 hover:bg-slate-50 rounded cursor-pointer text-sm"
              >
                <input type="checkbox" checked={selected.includes(opt)} onChange={() => toggle(opt)} />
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

const StatCard = ({ label, value, helper }) => (
  <div className="rounded-xl bg-white/92 backdrop-blur-sm border border-white/80 shadow-sm p-4">
    <p className="text-sm text-slate-600">{label}</p>
    <p className="text-2xl font-semibold text-slate-900 mt-1 leading-tight">{value}</p>
    {helper ? <p className="text-xs text-slate-600 mt-1 leading-snug">{helper}</p> : null}
  </div>
);

// Share bars: each item's share (whole %) of the labelled pushes in the window. Never a count.
const ShareList = ({ items = [], note }) => {
  const max = items.reduce((acc, cur) => Math.max(acc, cur.share || 0), 0) || 1;
  return (
    <div>
      <div className="space-y-3">
        {items.length === 0 && <p className="text-sm text-slate-600">No labels in this range.</p>}
        {items.map((item) => (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-sm text-slate-700">
              <span className="font-medium">{formatLabel(item.label)}</span>
              <span className="text-slate-600 tabular-nums">{item.share}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-pink-500" style={{ width: `${Math.round(((item.share || 0) / max) * 100)}%` }}></div>
            </div>
          </div>
        ))}
      </div>
      {note ? <p className="mt-4 text-xs text-slate-600">{note}</p> : null}
    </div>
  );
};

// share from the API when present (whole %), else computed from the counts client-side.
const withShares = (rows = []) => {
  const total = rows.reduce((a, r) => a + (r.count || 0), 0);
  return rows
    .map((r) => ({ label: r.label, share: r.share != null ? r.share : total ? Math.round((100 * (r.count || 0)) / total) : 0 }))
    .sort((a, b) => b.share - a.share);
};

const formatCampaignTitle = (id) => {
  if (!id) return "Unknown campaign";
  let clean = id.replace(/[_-]?(\d{8}|\d{6}|\d{4}-\d{2}-\d{2})$/, "");
  clean = clean.replace(/_/g, " ").trim();
  if (!clean) clean = id;
  // Capitalize first letter
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

const formatLabel = (label) => (label ? label.replace(/_/g, " ") : "Unknown");

const ROLES_METADATA = {
  start: { label: "Start", description: "Kick-off message to initiate a campaign or journey.", icon: "S" },
  reminder: { label: "Reminder", description: "A later message in the same sequence, repeating the call to action.", icon: "R" },
  escalation: { label: "Escalation", description: "A stronger message later in a sequence.", icon: "E" },
  standalone: { label: "Standalone", description: "One-off communication without a sequence.", icon: "N" },
  followup: { label: "Follow-up", description: "A message after an action or event, continuing the sequence.", icon: "F" },
};

const getInitials = (name = "") => {
  const parts = name.split(" ").filter(Boolean);
  if (parts.length === 0) return name.slice(0, 2).toUpperCase() || "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const pickText = (notif) => {
  const candidates = [
    notif?.text,
    notif?.notification_text,
    notif?.message,
    notif?.body,
    notif?.title,
  ];
  const found = candidates.find((t) => typeof t === "string" && t.trim().length > 0);
  return found ? found.trim() : "No text available";
};

const buildIcon = (notif, brand) => {
  const isChrome =
    notif?.app === "com.android.chrome" || notif?.appPackage === "com.android.chrome";

  const domainFromText = () => {
    if (!notif?.text) return null;
    const match = notif.text.match(
      /\b([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b/
    );
    return match ? match[0] : null;
  };

  const domain = (() => {
    if (brand && brand.includes(".")) return brand;
    return domainFromText();
  })();

  if (isChrome && domain) {
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
  }

  if (notif?.icon) return notif.icon;
  if (domain) {
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
  }
  return null;
};

const buildCampaignIcon = (campaign) => {
  if (!campaign) return null;
  // Use the same logic as notifications: look for notification icon first, then generate from brand
  const notif = campaign.recent_notifications?.[0];
  if (notif) {
    const brand = notif.brand || notif.appName || campaign.brand || campaign.appName;
    const appPkg = notif.appPackage || notif.app;
    if (appPkg === "com.android.chrome" && brand && brand.includes(".")) {
      return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(brand)}&sz=96`;
    }
    const icon = buildIcon(
      { ...notif, appPackage: appPkg },
      brand
    );
    if (icon) return icon;
  }
  // fallback to campaign-level icon/brand
  if (campaign.icon) return campaign.icon;
  const brand = campaign.brand || campaign.appName;
  const appPkg = campaign.appPackage || campaign.app;
  if (appPkg === "com.android.chrome" && brand && brand.includes(".")) {
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(brand)}&sz=96`;
  }
  if (brand) return buildIcon({ icon: campaign.icon, appPackage: appPkg }, brand);
  return null;
};

const RecentNotificationCard = ({ notif, direction, campaignBrand }) => {
  const brand = notif.appName || notif.brand || campaignBrand || "Unknown";
  const text = pickText(notif);
  const timeAgo = notif.timestamp ? fmtDublinDateTime(notif.timestamp) : "";
  const initials = getInitials(brand);
  const iconUrl = buildIcon(notif, brand);

  return (
    <motion.div
      initial={{ x: direction === "left" ? -40 : 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: direction === "left" ? 40 : -40, opacity: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="flex items-start bg-white/88 backdrop-blur-[9px] shadow-sm rounded-2xl px-4 py-3 w-full min-h-[100px] ring-1 ring-inset ring-white/70 border border-white/80"
    >
      <div className="relative flex-shrink-0 w-12 h-12 rounded-full bg-pink-50 text-pink-700 flex items-center justify-center mr-3 shadow-sm border-4 border-white overflow-hidden">
        {iconUrl ? (
          <>
            <img src={iconUrl} alt={brand} className="w-full h-full object-cover bg-white" />
            <div className="absolute inset-0 rounded-full pointer-events-none" style={{ boxShadow: "inset 0 0 0 3px white" }}></div>
          </>
        ) : (
          <>
            <span className="text-sm font-semibold">{initials}</span>
            <div className="absolute inset-0 rounded-full pointer-events-none" style={{ boxShadow: "inset 0 0 0 3px white" }}></div>
          </>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-baseline mb-1">
          <span className="text-xs text-slate-600 font-semibold truncate">{brand}</span>
          <span className="text-xs text-pink-700 font-medium ml-2 whitespace-nowrap">{timeAgo}</span>
        </div>
        <div className="text-sm text-slate-900 font-medium leading-snug line-clamp-3">{text}</div>
        <div className="text-[11px] text-slate-600 mt-1">
          {formatLabel(notif.campaign_role)} | {formatLabel(notif.campaign_type)}
        </div>
      </div>
    </motion.div>
  );
};

const parseRolesCounts = (rolesCounts) => {
  if (!rolesCounts) return [];
  try {
    const parsed = typeof rolesCounts === "string" ? JSON.parse(rolesCounts) : rolesCounts;
    const rows = Object.entries(parsed || {}).map(([role, count]) => ({ role, count: Number(count) || 0 }));
    const total = rows.reduce((a, r) => a + r.count, 0);
    // Shares of the campaign's own pushes, never the counts.
    return rows
      .map((r) => ({ role: r.role, share: total ? Math.round((100 * r.count) / total) : 0 }))
      .sort((a, b) => b.share - a.share);
  } catch {
    return [];
  }
};

const CampaignCard = ({ campaign, onClick, iconOverride }) => {
  const start = campaign.start_ts ? fmtDublinDateTime(campaign.start_ts) : "–";
  const end = campaign.end_ts ? fmtDublinDateTime(campaign.end_ts) : "–";
  const [imgError, setImgError] = useState(false);
  const iconCandidate = iconOverride || buildCampaignIcon(campaign);
  const iconUrl = !imgError ? iconCandidate : null;

  // Reset error state when a new icon candidate arrives
  useEffect(() => {
    setImgError(false);
  }, [iconCandidate]);
  const rolesCounts = useMemo(() => {
    if (!campaign.roles_counts) return [];
    try {
      const parsed = typeof campaign.roles_counts === "string" ? JSON.parse(campaign.roles_counts) : campaign.roles_counts;
      return Object.entries(parsed || {})
        .map(([role, count]) => ({ role, count }))
        .sort((a, b) => (b.count || 0) - (a.count || 0));
    } catch {
      return [];
    }
  }, [campaign.roles_counts]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className="rounded-2xl bg-white/95 border border-slate-200 shadow-md p-5 cursor-pointer hover:-translate-y-1 transition-transform duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-700"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {iconUrl ? (
            <img
              src={iconUrl}
              alt="app icon"
              className="w-10 h-10 rounded-lg border border-slate-200 shadow-sm bg-white"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-pink-50 border border-pink-100 flex items-center justify-center text-pink-700 font-semibold">
              NF
            </div>
          )}
          <div>
            <p className="text-xs uppercase text-slate-600 tracking-wide mb-1">
              {campaign.brand || "Unknown brand"}
            </p>
            <h4 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <span className="truncate">{formatCampaignTitle(campaign.campaign_id)}</span>
            </h4>
            <p className="text-sm text-slate-600">
              {campaign.type_mode ? formatLabel(campaign.type_mode) : "--"}
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-3">
        <span className="px-2 py-1 rounded-full bg-pink-100 text-pink-800 border border-pink-200">
          {campaign.channel || "channel n/a"}
        </span>
        <span>
          {start} to {end} (Dublin)
        </span>
      </div>
      {rolesCounts.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold text-slate-700">Roles</p>
          <div className="flex flex-wrap gap-2">
            {rolesCounts.map((r) => (
              <span
                key={r.role}
                className="px-2 py-1 rounded-full bg-gradient-to-r from-pink-50 to-pink-100 text-pink-700 text-xs border border-pink-100"
              >
                {formatLabel(r.role)}
              </span>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};

const EMPTY_FILTERS = { brand: [], channel: "", type: "", role: "", start_date: "", end_date: "" };

function CampaignInsights() {

  // No dates on first load: the API then picks the latest 90 days of labelled data and returns that window, which
  // seeds the date inputs (builder C, 2026-12-08).
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const seededRef = useRef(false);

  const [taxonomy, setTaxonomy] = useState({ types: [], roles: [] });
  const [brandOptions, setBrandOptions] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [campaignDetail, setCampaignDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [notifPage, setNotifPage] = useState(1);
  const [campaignPage, setCampaignPage] = useState(1);
  const campaignsPerPage = 6;
  const [campaignIcons, setCampaignIcons] = useState({});
  const [totalCampaigns, setTotalCampaigns] = useState(0);
  const [overview, setOverview] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [error, setError] = useState("");
  const [chartTab, setChartTab] = useState("types");
  const roleAppliedRef = useRef(false);

  const buildQuery = (extra = {}, base = filters) => {
    const params = new URLSearchParams();
    Object.entries({ ...base, ...extra }).forEach(([k, v]) => {
      if (Array.isArray(v)) {
        v.forEach((val) => {
          if (val) params.append(k, val);
        });
      } else if (v) {
        params.append(k, v);
      }
    });
    return params.toString();
  };

  const fetchTaxonomy = async () => {
    try {
      const res = await fetch(`${API_URL}/web/campaigns/taxonomy`);
      if (!res.ok) throw new Error("Failed to load taxonomy");
      const data = await res.json();
      setTaxonomy({ types: data.types || [], roles: data.roles || [] });
    } catch (err) {
      setTaxonomy({ types: [], roles: [] });
      console.error(err);
    }
  };

  const fetchBrands = useCallback(async (search = "") => {
    try {
      const res = await fetch(
        `${API_URL}/web/campaigns/brands?limit=1000${search ? `&q=${encodeURIComponent(search)}` : ""}`
      );
      if (!res.ok) throw new Error("Failed to load brands");
      const data = await res.json();
      setBrandOptions((data.data || []).filter(isBrandName));
    } catch (err) {
      setBrandOptions([]);
      console.error(err);
    }
  }, [API_URL]);

  const fetchOverview = async (base = filters) => {
    setLoading(true);
    setError("");
    try {
      const q = buildQuery({}, base);
      const res = await fetch(`${API_URL}/web/campaigns/overview?${q}`);
      if (!res.ok) throw new Error("Failed to load overview");
      const data = await res.json();
      setOverview(data);
      // Seed the date inputs with the window the API chose, once per "latest window" load.
      if (!seededRef.current && !base.start_date && !base.end_date && data?.window?.start && data?.window?.end) {
        seededRef.current = true;
        setFilters((f) => ({ ...f, start_date: data.window.start, end_date: data.window.end }));
      }
    } catch (err) {
      setError("Please try again in a moment.");
      setOverview(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchCampaigns = async (page = campaignPage, base = filters) => {
    setLoadingCampaigns(true);
    try {
      const q = buildQuery({ limit: campaignsPerPage, page }, base);
      const res = await fetch(`${API_URL}/web/campaigns/list?${q}`);
      if (!res.ok) throw new Error("Failed to load campaigns");
      const data = await res.json();
      setCampaigns(data.data || []);
      setTotalCampaigns(data.total || (data.data || []).length);
    } catch (err) {
      setCampaigns([]);
      setTotalCampaigns(0);
      console.error(err);
    } finally {
      setLoadingCampaigns(false);
    }
  };

  const fetchCampaignDetail = async (campaignId) => {
    setDetailLoading(true);
    setDetailError("");
    setCampaignDetail(null);
    try {
      const q = buildQuery();
      const res = await fetch(
        `${API_URL}/web/campaigns/detail?campaign_id=${encodeURIComponent(campaignId)}&${q}`
      );
      if (!res.ok) throw new Error("Failed to load campaign detail");
      const data = await res.json();
      setCampaignDetail(data);
    } catch (err) {
      setDetailError(err.message || "Unable to load campaign detail");
      setCampaignDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const fetchCampaignIcon = useCallback(
    async (campaignId) => {
      try {
        const q = buildQuery();
        const res = await fetch(
          `${API_URL}/web/campaigns/detail?campaign_id=${encodeURIComponent(campaignId)}&${q}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const notif = data?.notifications?.[0];
        const icon =
          data?.campaign?.icon ||
          notif?.icon ||
          buildIcon(
            notif,
            notif?.brand || notif?.appName || data?.campaign?.brand || data?.campaign?.appName
          ) ||
          null;
        if (icon) {
          setCampaignIcons((prev) => ({ ...prev, [campaignId]: icon }));
        }
      } catch {
        // ignore
      }
    },
    [API_URL, buildQuery]
  );

  useEffect(() => {
    fetchTaxonomy();
    fetchBrands();
  }, [fetchBrands]);

  useEffect(() => {
    fetchOverview();
    fetchCampaigns(campaignPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ensure role filter immediately applies to campaign list (and overview) without needing to re-click Apply
  useEffect(() => {
    if (!roleAppliedRef.current) {
      roleAppliedRef.current = true;
      return;
    }
    setCampaignPage(1);
    fetchOverview();
    fetchCampaigns(1);
  }, [filters.role]);

  const openCampaign = (campaignId) => {
    setSelectedCampaign(campaignId);
    setModalOpen(true);
    fetchCampaignDetail(campaignId);
    setNotifPage(1);
  };

  const closeModal = () => {
    setModalOpen(false);
    setCampaignDetail(null);
    setSelectedCampaign(null);
    setDetailError("");
    setNotifPage(1);
  };

  const pagedNotifications = campaignDetail?.notifications || [];
  const notifPageSize = 2;
  const notifTotalPages = Math.max(1, Math.ceil(pagedNotifications.length / notifPageSize));
  const currentNotifSlice = pagedNotifications.slice(
    (notifPage - 1) * notifPageSize,
    notifPage * notifPageSize
  );
  const campaignTotalPages = Math.max(1, Math.ceil(totalCampaigns / campaignsPerPage));
  const pagedCampaigns = campaigns.slice(
    (campaignPage - 1) * campaignsPerPage,
    campaignPage * campaignsPerPage
  );
  const modalChannel = (() => {
    const channel = campaignDetail?.campaign?.channel;
    if (channel) return channel;
    const n = pagedNotifications[0];
    if (n && (n.app === "com.android.chrome" || n.appPackage === "com.android.chrome")) return "web";
    return n ? "mobile" : "mobile";
  })();

  useEffect(() => {
    const missing = campaigns.filter(
      (c) =>
        !(campaignIcons[c.campaign_id]) &&
        !(c.icon) &&
        !(c.recent_notifications && c.recent_notifications[0]?.icon)
    );
    if (missing.length === 0) return;
    missing.forEach((c) => fetchCampaignIcon(c.campaign_id));
  }, [campaigns, campaignIcons, fetchCampaignIcon]);

  const applyFilters = () => {
    fetchOverview();
    setCampaignPage(1);
    fetchCampaigns(1);
  };

  // "Show latest 90 days" and "Reset": clear the filters and let the API pick the latest window again.
  const showLatest = () => {
    seededRef.current = false;
    setFilters(EMPTY_FILTERS);
    setCampaignPage(1);
    fetchOverview(EMPTY_FILTERS);
    fetchCampaigns(1, EMPTY_FILTERS);
  };

  // Timeline: each day's share of the campaign starts in the window (never the count).
  const timelineRaw = overview?.timeline || [];
  const timelineTotal = timelineRaw.reduce((a, t) => a + (t.count || 0), 0);
  const timelineItems = timelineRaw.map((t) => ({
    date: t.date,
    share: timelineTotal ? (t.count || 0) / timelineTotal : 0,
  }));
  const timelineMax = Math.max(0, ...timelineItems.map((t) => t.share));
  const typeItems = withShares(overview?.types);
  const roleItems = withShares(overview?.roles);
  const hasData = overview && (overview.total_notifications > 0 || overview.total_campaigns > 0);
  const dataWindow = overview?.data_window;

  return (
    <>
      <AppShell title="Campaign Insights" path="/campaign-insights" width="none">
          <div className="px-4 sm:px-6 lg:px-8 py-8 w-full max-w-9xl mx-auto space-y-8">
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-sm text-pink-700 font-semibold">Campaigns</p>
                <h1 className="text-3xl font-semibold text-slate-900">Campaign insights</h1>
                <p className="text-slate-600">
                  Campaigns grouped from the push text, with the mix of campaign types and message roles as shares.
                </p>
              </div>

              {/* Filters: collapsed by default (MINIMAL.md) */}
              <details className="group rounded-2xl border border-slate-200 bg-white/95 relative z-[2000]">
                <summary className="cursor-pointer list-none flex items-center justify-between px-5 py-3 font-semibold text-slate-900">
                  Filters
                  <span aria-hidden="true" className="text-slate-500 group-open:rotate-180 transition">▾</span>
                </summary>
                <div className="px-5 pb-5">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Brands</label>
                    <MultiSelect
                      options={brandOptions}
                      selected={filters.brand}
                      onChange={(vals) => setFilters((f) => ({ ...f, brand: vals }))}
                      placeholder="Search brands"
                      onSearch={(q) => fetchBrands(q)}
                    />
                  </div>
                  <div>
                    <label htmlFor="ci-channel" className="block text-sm font-semibold text-slate-700 mb-2">Channel</label>
                    <select
                      id="ci-channel"
                      className="form-select w-full"
                      value={filters.channel}
                      onChange={(e) => setFilters((f) => ({ ...f, channel: e.target.value }))}
                    >
                      <option value="">Any</option>
                      <option value="mobile">Mobile</option>
                      <option value="web">Web</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ci-type" className="block text-sm font-semibold text-slate-700 mb-2">Type</label>
                    <select
                      id="ci-type"
                      className="form-select w-full"
                      value={filters.type}
                      onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
                    >
                      <option value="">Any</option>
                      {taxonomy.types.map((t) => (
                        <option key={t} value={t}>
                          {formatLabel(t)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ci-role" className="block text-sm font-semibold text-slate-700 mb-2">Role</label>
                    <select
                      id="ci-role"
                      className="form-select w-full"
                      value={filters.role}
                      onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
                    >
                      <option value="">Any</option>
                      {taxonomy.roles.map((t) => (
                        <option key={t} value={t}>
                          {formatLabel(t)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ci-start" className="block text-sm font-semibold text-slate-700 mb-2">From</label>
                    <input
                      id="ci-start"
                      type="date"
                      className="form-input w-full"
                      value={filters.start_date}
                      onChange={(e) => setFilters((f) => ({ ...f, start_date: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="ci-end" className="block text-sm font-semibold text-slate-700 mb-2">To</label>
                    <input
                      id="ci-end"
                      type="date"
                      className="form-input w-full"
                      value={filters.end_date}
                      onChange={(e) => setFilters((f) => ({ ...f, end_date: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-4">
                  <button type="button" onClick={applyFilters} className={btn.primary}>
                    Apply filters
                  </button>
                  <button type="button" onClick={showLatest} className="text-sm font-semibold text-slate-700 hover:underline">
                    Reset
                  </button>
                </div>
                </div>
              </details>

              {dataWindow?.first && dataWindow?.last ? (
                <p className="text-sm text-slate-600">
                  Campaign labels cover {fmtDublinDate(dataWindow.first)} to {fmtDublinDate(dataWindow.last)}.
                  {overview?.window?.start && overview?.window?.end
                    ? ` Showing ${fmtDublinDate(overview.window.start)} to ${fmtDublinDate(overview.window.end)}.`
                    : ""}
                </p>
              ) : null}
            </div>

            {/* Overview: shares only */}
            {loading ? (
              <LoadingState label="Loading campaigns…" />
            ) : error ? (
              <ErrorState title="We couldn't load campaigns" onRetry={applyFilters}>
                {error}
              </ErrorState>
            ) : overview && !hasData ? (
              <EmptyState
                title="No campaigns in this range yet"
                action={{ label: "Show latest 90 days", onClick: showLatest }}
              >
                Campaign labels arrive in batches; try the latest 90 days.
              </EmptyState>
            ) : overview ? (
              <section aria-labelledby="ci-mix" className="space-y-4">
                <h2 id="ci-mix" className="text-lg font-semibold text-slate-900">
                  {chartTab === "days" ? "When campaigns ran (Dublin)" : chartTab === "roles" ? "Message roles" : "Campaign types"}
                  <span className="font-normal text-slate-600"> (share of labelled pushes)</span>
                </h2>
                <div role="tablist" aria-label="Campaign charts" className="flex flex-wrap gap-2">
                  {[
                    ["types", "Types"],
                    ["roles", "Roles"],
                    ["days", "By day"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={chartTab === key}
                      onClick={() => setChartTab(key)}
                      className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition ${
                        chartTab === key ? "bg-pink-700 border-pink-700 text-white" : "bg-white border-slate-300 text-slate-800 hover:border-slate-500"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div role="tabpanel" className="max-w-3xl">
                  {chartTab === "types" && <ShareList items={typeItems} />}
                  {chartTab === "roles" && <ShareList items={roleItems} />}
                  {chartTab === "days" &&
                    (timelineItems.length === 0 ? (
                      <p className="text-sm text-slate-600">No campaign days in this range.</p>
                    ) : (
                      <ul className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2" aria-label="Share of campaign activity by day">
                        {timelineItems.map((t) => {
                          const ratio = timelineMax ? t.share / timelineMax : 0;
                          const pct = Math.round(t.share * 1000) / 10;
                          const filled = t.share > 0;
                          const dark = ratio >= 0.6;
                          return (
                            <li
                              key={t.date}
                              className={`p-2 rounded-xl ${filled ? "" : "bg-slate-100 ring-1 ring-inset ring-slate-200"}`}
                              style={filled ? { backgroundColor: rampColor(ratio) } : undefined}
                            >
                              <p className={`text-xs font-semibold ${filled && dark ? "text-white" : "text-slate-900"}`}>
                                {fmtDublinDayShort(t.date)}
                              </p>
                              <p className={`text-sm font-semibold tabular-nums ${filled && dark ? "text-white" : "text-slate-900"}`}>
                                {pct < 1 && pct > 0 ? "<1%" : `${Math.round(pct)}%`}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    ))}
                </div>
                <p className="text-xs text-slate-500">
                  Pushes tracked by NotiFlow. Campaign labels are in beta and arrive in batches, so treat every share as
                  directional.
                </p>
              </section>
            ) : null}
            {/* Campaign list (hidden when the overview already shows the empty or error state) */}
            {!loading && !error && overview && !hasData ? null : (
            <details className="group border-t border-slate-200 pt-4 space-y-3">
                <summary className="cursor-pointer list-none flex items-center justify-between text-lg font-semibold text-slate-900">
                  Browse the campaigns in this range
                  <span aria-hidden="true" className="text-slate-500 group-open:rotate-180 transition">▾</span>
                </summary>
              <div className="relative mt-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`campaign-page-${campaignPage}-${loadingCampaigns}`}
                    initial={{ x: 60, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: -60, opacity: 0 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
                  >
                    {loadingCampaigns ? (
                      <div className="col-span-full">
                        <LoadingState />
                      </div>
                    ) : campaigns.length === 0 ? (
                      <div className="col-span-full">
                        <EmptyState title="No campaigns match these filters">Try removing a filter or widening the dates.</EmptyState>
                      </div>
                    ) : (
                      <AnimatePresence mode="sync">
                        {campaigns.map((c) => (
                          <motion.div
                            key={c.campaign_id}
                            initial={{ x: 60, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: -60, opacity: 0 }}
                            transition={{ duration: 0.2, ease: "easeOut" }}
                          >
                            <CampaignCard
                              campaign={c}
                              iconOverride={campaignIcons[c.campaign_id]}
                              onClick={() => openCampaign(c.campaign_id)}
                            />
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {!loadingCampaigns && campaignTotalPages > 1 && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    className="px-3 py-1 text-sm rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
                    onClick={() => {
                      const next = Math.max(1, campaignPage - 1);
                      setCampaignPage(next);
                      fetchCampaigns(next);
                    }}
                    disabled={campaignPage === 1}
                  >
                    Prev
                  </button>
                  <span className="text-xs text-slate-600">
                    Page {campaignPage} / {campaignTotalPages}
                  </span>
                  {(() => {
                    const buttons = [];
                    const start = Math.max(1, campaignPage - 2);
                    const end = Math.min(campaignTotalPages, campaignPage + 2);
                    for (let p = start; p <= end; p++) {
                      buttons.push(
                        <button
                          key={p}
                          className={`px-3 py-1 text-sm rounded-lg border ${p === campaignPage ? "bg-pink-700 text-white border-pink-500" : "border-slate-200 bg-white hover:bg-slate-50"}`}
                          onClick={() => {
                            setCampaignPage(p);
                            fetchCampaigns(p);
                          }}
                        >
                          {p}
                        </button>
                      );
                    }
                    return buttons;
                  })()}
                  <button
                    className="px-3 py-1 text-sm rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
                    onClick={() => {
                      const next = Math.min(campaignTotalPages, campaignPage + 1);
                      setCampaignPage(next);
                      fetchCampaigns(next);
                    }}
                    disabled={campaignPage === campaignTotalPages}
                  >
                    Next
                  </button>
                </div>
              )}
            </details>
            )}
          </div>

    </AppShell>
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center"
          >
            <div className="absolute inset-0 bg-black/50" onClick={closeModal} />
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 25 }}
              className="relative z-10 w-full max-w-4xl mx-4 bg-white rounded-2xl shadow-2xl p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase text-slate-600 tracking-wide mb-1">
                    {campaignDetail?.campaign?.brand || "Unknown brand"}
                  </p>
                  <div className="flex items-start gap-3">
                    {(() => {
                      const campaignWithRecents = {
                        ...campaignDetail?.campaign,
                        recent_notifications: campaignDetail?.notifications,
                      };
                      const modalIcon = buildCampaignIcon(campaignWithRecents);
                      return modalIcon ? (
                        <img
                          src={modalIcon}
                          alt="app icon"
                          className="w-12 h-12 rounded-xl border border-slate-200 shadow-sm bg-white"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-pink-50 border border-pink-100 flex items-center justify-center text-pink-700 font-semibold">
                          NF
                        </div>
                      );
                    })()}
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                        <span>{formatCampaignTitle(selectedCampaign)}</span>
                      </h3>
                      <p className="text-sm text-slate-600">
                        Campaign type:{" "}
                        <span className="font-semibold text-slate-900">
                          {campaignDetail?.campaign?.type_mode
                            ? formatLabel(campaignDetail.campaign.type_mode)
                            : "--"}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="text-sm font-semibold text-slate-700 hover:underline ml-4"
                >
                  Close
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <StatCard
                  label="Channel"
                  value={<span className="text-xl capitalize">{modalChannel}</span>}
                />
                <StatCard
                  label="Ran"
                  value={
                    campaignDetail?.campaign ? (
                      <span className="text-base block leading-tight">
                        {fmtDublinDate(campaignDetail.campaign.start_ts)} to {fmtDublinDate(campaignDetail.campaign.end_ts)}
                      </span>
                    ) : (
                      <span className="text-base">&ndash;</span>
                    )
                  }
                  helper="Dublin time"
                />
              </div>

              {detailError && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 text-red-700 p-3">
                  {detailError}
                </div>
              )}

              {detailLoading && (
                <div className="flex justify-center py-6">
                  <Loader />
                </div>
              )}

              {!detailLoading && campaignDetail && (
                <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <h4 className="text-sm font-semibold text-slate-900 mb-3">
                      Recent pushes in this campaign
                    </h4>
                    <div className="space-y-3">
                      {campaignDetail.notifications?.length === 0 && (
                        <p className="text-sm text-slate-600">No pushes to show.</p>
                      )}
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={`notif-page-${notifPage}`}
                          initial={{ x: 40, opacity: 0 }}
                          animate={{ x: 0, opacity: 1 }}
                          exit={{ x: -40, opacity: 0 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          className="space-y-3"
                        >
                          {currentNotifSlice.map((n, idx) => (
                            <RecentNotificationCard key={`${n.timestamp}-${idx}`} notif={n} direction="left" campaignBrand={campaignDetail?.campaign?.brand} />
                          ))}
                        </motion.div>
                      </AnimatePresence>
                      {campaignDetail.notifications && campaignDetail.notifications.length > notifPageSize && (
                        <div className="flex items-center justify-end gap-2 pt-2">
                          <button
                            className="px-3 py-1 text-sm rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
                            onClick={() => setNotifPage((p) => Math.max(1, p - 1))}
                            disabled={notifPage === 1}
                          >
                            Prev
                          </button>
                          <span className="text-xs text-slate-600">
                            Page {notifPage} / {notifTotalPages}
                          </span>
                          <button
                            className="px-3 py-1 text-sm rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
                            onClick={() => setNotifPage((p) => Math.min(notifTotalPages, p + 1))}
                            disabled={notifPage === notifTotalPages}
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-white p-4">
                    <h4 className="text-sm font-semibold text-slate-900 mb-3">
                      Message roles
                    </h4>
                    <div className="space-y-2" title="Roles are how the campaign messages behave within the lifecycle.">
                      {parseRolesCounts(campaignDetail.campaign.roles_counts).map((r) => {
                        const meta = ROLES_METADATA[r.role] || {
                          label: formatLabel(r.role),
                          description: "Role definition coming soon.",
                          icon: "-",
                        };
                        return (
                          <div
                            key={r.role}
                            className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                          >
                            <div className="text-lg">{meta.icon}</div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-semibold text-slate-900" title={meta.description}>{meta.label}</span>
                                <span className="text-xs text-slate-600 tabular-nums">{r.share}% of its pushes</span>
                              </div>
                              <p className="text-xs text-slate-600 mt-1">{meta.description}</p>
                            </div>
                          </div>
                        );
                      })}
                      {parseRolesCounts(campaignDetail.campaign.roles_counts).length === 0 && (
                        <p className="text-sm text-slate-600">No roles data.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default CampaignInsights;

