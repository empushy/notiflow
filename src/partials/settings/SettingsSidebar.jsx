import React from "react";
import { NavLink } from "react-router-dom";

const ITEMS = [
  {
    to: "/settings/billing",
    label: "Plan & billing",
    d: "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 3h18M7 15h3",
  },
  { to: "/settings/account", label: "My account", d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0" },
  {
    to: "/settings/api-keys",
    label: "API keys",
    d: "M15 7a4 4 0 1 1-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7Zm1.5 1.5h.01",
  },
];

function SettingsSidebar() {
  return (
    <nav
      aria-label="Settings"
      className="px-3 py-4 md:py-6 border-b md:border-b-0 md:border-r border-white/70 md:min-w-[15rem] md:space-y-3"
    >
      <div>
        {/* The page kicker already says Settings on phones; the label only heads the desktop column. */}
        <div className="hidden md:block text-xs font-semibold text-slate-600 uppercase mb-3">Settings</div>
        <ul className="flex flex-wrap gap-1 md:block">
          {ITEMS.map((it) => (
            <li key={it.to} className="mr-0.5 md:mr-0 md:mb-0.5">
              <NavLink
                end
                to={it.to}
                className={({ isActive }) =>
                  `flex items-center px-2.5 py-2 rounded-lg whitespace-nowrap ${isActive ? "bg-pink-50 border border-pink-200/60" : "border border-transparent"}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg mr-3 ${
                        isActive ? "bg-pink-700 text-white" : "bg-white/85 border border-white/75 text-slate-500"
                      }`}
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={it.d} />
                      </svg>
                    </span>
                    <span className={`text-sm font-medium ${isActive ? "text-pink-700" : "text-slate-700 hover:text-slate-900"}`}>{it.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

export default SettingsSidebar;
