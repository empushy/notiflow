// 24 px outline icons for the three sections (stroke 2, aria-hidden), and the sidebar row icons below.
import React from "react";
import { Activity, AtSign, BookOpen, Building2, CalendarDays, ClipboardCheck, Clock, Columns2, CreditCard, Inbox, KeyRound, LayoutGrid, Mail, Megaphone, MessageSquareText, Search, Settings, Tag, TrendingUp, Trophy } from "lucide-react";

const icon = (d) => (
  <svg className="h-6 w-6 shrink-0" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24">
    <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={d} />
  </svg>
);

export const NAV_ICONS = {
  Watch: icon("M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"),
  Explore: icon("M4 20V10m6 10V4m6 16v-7m4 7H2"),
  Check: icon("m5 12.5 4.5 4.5L19 7.5"),
};
NAV_ICONS.Tools = NAV_ICONS.Check;
NAV_ICONS.Account = icon("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0");

// Sidebar row icons (lucide, 18 px, stroke 2), keyed by navGroups()' `icon`.

const lucide = (C) => <C className="h-[18px] w-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />;
export const SIDEBAR_ICONS = {
  week: lucide(CalendarDays),
  brands: lucide(Building2),
  tracker: lucide(Activity),
  overview: lucide(LayoutGrid),
  when: lucide(Clock),
  tone: lucide(MessageSquareText),
  rankings: lucide(Trophy),
  compare: lucide(Columns2),
  search: lucide(Search),
  campaigns: lucide(Megaphone),
  email: lucide(Mail),
  trending: lucide(TrendingUp),
  mentions: lucide(AtSign),
  senders: lucide(Inbox),
  check: lucide(ClipboardCheck),
  "/settings/billing": lucide(CreditCard),
  "/settings/api-keys": lucide(KeyRound),
  "/settings/account": lucide(Settings),
  "/pricing": lucide(Tag),
  "/methodology": lucide(BookOpen),
};
