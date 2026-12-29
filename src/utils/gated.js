// Which pages need a (free) account (audit 2026-12-29, B): search results and links mark them for signed-out
// visitors before they open one. Pure, so `node --test` can import it. Mirrors routes.jsx `auth: true` and the
// Explore tabs with an `account` section (decision 36); the API still decides, this is only the marker.
import { EXPLORE_TABS } from "../nav.js";

const ACCOUNT_TABS = EXPLORE_TABS.filter((t) => t.account).map((t) => t.to);
// pages under these need an account: /watch/brands and every brand page /watch/<slug>, settings
const UNDER = ["/watch/", "/settings/"];
// these pages (and their sub-pages) need an account
const PAGES = ["/settings", "/campaign-insights", "/email-senders"];

export function needsAccount(to = "") {
  const p = String(to || "").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (ACCOUNT_TABS.includes(p)) return true;
  if (UNDER.some((x) => p.startsWith(x))) return true;
  return PAGES.some((x) => p === x || p.startsWith(`${x}/`));
}
