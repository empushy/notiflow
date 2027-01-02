// Account settings. Starred brands (decision 37): the Watch rivals list, reorder and remove here. Free accounts
// follow the first `limit` (3); the rest stay saved and show as locked until Watchlist.
import React, { useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link } from "react-router-dom";
import { useStarred } from "../../components/watch/useStarred";
import { StarsLoadError } from "../../components/watch/StarButton";
import { moveStar, starCountText } from "../../utils/starred";

import Image from "../../images/user-avatar-80.png";

const arrowBtn =
  "inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 hover:border-slate-900 disabled:opacity-40 disabled:hover:border-slate-300";

function StarredList() {
  const s = useStarred();
  const list = s.brands || [];
  if (s.loading) return <div className="text-sm text-slate-600">Loading…</div>;
  if (s.error === "load") return <StarsLoadError onRetry={s.reload} />;
  const count = starCountText(list, s.limit, s.tier);
  if (!list.length)
    return (
      <p className="text-sm text-slate-600">
        No starred brands yet{count ? ` (${count})` : ""}.{" "}
        <Link to="/watch/brands" className="font-semibold text-pink-700 hover:underline">Open a brand and tap the star&nbsp;→</Link>
      </p>
    );
  return (
    <>
      {count && <p className="text-sm text-slate-600">{count}</p>}
      <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200">
        {list.map((b, i) => {
          const locked = s.limit != null && i >= s.limit;
          return (
            <li key={b} className="flex min-h-[56px] items-center gap-2 px-3 py-2">
              <span className="w-6 text-right text-sm font-semibold tabular-nums text-slate-600">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm font-semibold ${locked ? "text-slate-600" : "text-slate-900"}`}>{b}</span>
                {locked && <span className="block text-xs text-slate-600">Locked: follow it with Watchlist</span>}
              </span>
              <button type="button" className={arrowBtn} disabled={i === 0} onClick={() => s.save(moveStar(list, i, -1))} aria-label={`Move ${b} up`}>
                ↑
              </button>
              <button type="button" className={arrowBtn} disabled={i === list.length - 1} onClick={() => s.save(moveStar(list, i, 1))} aria-label={`Move ${b} down`}>
                ↓
              </button>
              <button type="button" className={arrowBtn} onClick={() => s.save(list.filter((x) => x !== b))} aria-label={`Remove ${b}`}>
                ×
              </button>
            </li>
          );
        })}
      </ol>
      {s.limit != null && list.length > s.limit && (
        <p className="text-sm text-slate-600">
          Watch follows your first {s.limit}. Move a brand up to follow it, or{" "}
          <Link to="/pricing" className="font-semibold text-pink-700 hover:underline">follow them all with Watchlist</Link>.
        </p>
      )}
      {s.error === "save" && <p className="text-sm text-red-800">Could not save. Please try again.</p>}
    </>
  );
}

function AccountPanel() {
  const { user, isLoading } = useAuth0();
  const [avatarError, setAvatarError] = useState(false);

  const avatar = user?.picture || Image;
  const name = user?.name || user?.nickname || "Unknown user";
  const email = user?.email || "Not available";
  const emailVerified = user?.email_verified;
  const updatedAt = user?.updated_at ? new Date(user.updated_at).toLocaleString() : "Not available";

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="grow">
      <div className="p-6 space-y-6">

        {isLoading ? (
          <div className="text-sm text-slate-600">Loading account details…</div>
        ) : (
          <>
            <section className="rounded-2xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800 shadow-sm p-6 flex items-center gap-4">
              <div className="relative">
                {avatar && !avatarError ? (
                  <img
                    src={avatar}
                    alt={name}
                    className="w-16 h-16 rounded-full object-cover border border-gray-200 bg-gray-50"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    crossOrigin="anonymous"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full border border-gray-200 bg-indigo-50 text-indigo-700 flex items-center justify-center font-semibold">
                    {initials || "NA"}
                  </div>
                )}
              </div>
              <div className="flex-1">
                <p className="text-lg font-semibold text-slate-900 dark:text-white">{name}</p>
                <p className="text-sm text-slate-600 dark:text-gray-300">{email}</p>
                <div className="mt-2 inline-flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      emailVerified
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                        : "bg-amber-50 text-amber-700 border border-amber-100"
                    }`}
                  >
                    {emailVerified ? "Email verified" : "Email not verified"}
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-50 text-slate-700 border border-gray-200">
                    Last login: {updatedAt}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800 shadow-sm p-6 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-lg font-semibold text-slate-900 dark:text-white">Starred brands</p>
                  <p className="text-sm text-slate-600">The brands you follow on Watch, in this order.</p>
                </div>
              </div>
              <StarredList />
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default AccountPanel;
