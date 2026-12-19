// The one NotiFlow lockup (ui.md change 1): EmPushy line icon + "NotiFlow" wordmark.
import React from "react";
import { NavLink } from "react-router-dom";
import logo from "../../images/empushy_logo_3.png";

export default function BrandLockup({ to = "/", onClick, compact = false, className = "" }) {
  return (
    <NavLink end to={to} onClick={onClick} className={`inline-flex min-h-[44px] items-center gap-2 text-slate-900 hover:text-pink-700 ${className}`}>
      <img src={logo} alt="" className="w-7 h-7 shrink-0" width="28" height="28" />
      <span className={`text-lg font-bold tracking-tight ${compact ? "lg:sr-only lg:sidebar-expanded:not-sr-only 2xl:not-sr-only" : ""}`}>
        NotiFlow
      </span>
    </NavLink>
  );
}
