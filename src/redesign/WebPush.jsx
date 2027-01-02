// Web push as a channel (WEBPUSH_CHANNEL; REQUEST-2026-12-31-webpush-and-email-countries part 1). Shared blocks:
// - ChannelPicker: App push / Web push / Email (Email opens Promotions, the email explorer).
// - ChannelSplit: one industry's figures per channel side by side (GET /web/webpush/industry/<key>), shares of
//   pushes, average brand. A channel too thin for the cell rule says "Web push: being added", never hides.
// - WebLatest: the industry's newest web pushes in browser frames (GET /web/webpush/latest?industry=).
// - WebFigures: the four share tiles for web push in one industry (Dashboard, Web push picked).
// Outward channels are App push, Web push and Email; desktop and phone web push are both "Web push".
import React from "react";
import { Link } from "react-router-dom";

import { Card, Label, PushCard, Skeleton, useGet, useTags } from "./ui.jsx";
import { pct, webInIndustry } from "./lib.js";
import { withCountry } from "./strongyes.js";
import { BEING_ADDED, CHANNELS, splitRows } from "./webpush.js";
import { cleanPushes } from "../utils/starred";

export function ChannelPicker({ value, onChange, industryKey = "" }) {
  return (
    <div role="group" aria-label="Channel" className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
      {CHANNELS.map((c) =>
        c.key === "email" ? (
          <Link key={c.key} to={`/explore/email${industryKey ? `?sector=${industryKey}` : ""}`}
            className="inline-flex min-h-[40px] items-center rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            {c.label}
          </Link>
        ) : (
          <button key={c.key} type="button" aria-pressed={value === c.key} onClick={() => onChange(c.key)}
            className={`min-h-[40px] rounded-lg px-3 text-sm font-semibold ${value === c.key ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-50"}`}>
            {c.label}
          </button>
        ),
      )}
    </div>
  );
}

export function BeingAdded({ what = "", className = "" }) {
  return (
    <p className={`rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 ${className}`}>
      {BEING_ADDED}{what ? ` ${what}` : "."}
    </p>
  );
}

function useSplit(k) {
  return useGet(k ? `/web/webpush/industry/${k}` : "", { skip: !k });
}

// Industries: App push / Web push / Email for this industry. emailStatus: the one email status from /web/explore/markets.
export function ChannelSplit({ k, label, emailStatus = "" }) {
  const r = useSplit(k);
  if (r.loading) return <Skeleton h={180} />;
  if (r.error || !r.data) return null;
  const S = splitRows(r.data);
  const cell = (v, live) => (live ? (v == null ? "\u2013" : pct(v)) : "");
  return (
    <Card className="mb-4" title="By channel" action={<Label kind="Observed" />}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <caption className="sr-only">{label}: share of pushes by channel, average brand, last 8 weeks</caption>
          <thead>
            <tr className="text-left text-[12px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="pb-2 pr-3 font-semibold"><span className="sr-only">Figure</span></th>
              <th className="pb-2 pr-3 text-right font-semibold">App push</th>
              <th className="pb-2 pr-3 text-right font-semibold">Web push</th>
            </tr>
          </thead>
          <tbody>
            {S.rows.map((row, i) => (
              <tr key={row.key} className="border-t border-slate-100">
                <th scope="row" className="py-2.5 pr-3 text-left font-medium text-slate-800">{row.label}</th>
                <td className="py-2.5 pr-3 text-right tabular-nums text-slate-900">{S.mobile.live ? cell(row.mobile, true) : i === 0 ? <span className="text-slate-600">{S.mobile.line}</span> : ""}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums text-slate-900">{S.web.live ? cell(row.web, true) : i === 0 ? <span className="text-slate-600">{S.web.line}</span> : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] text-slate-700">
        <b className="text-slate-900">Email:</b> {emailStatus === "live" ? "figures for this industry are on Promotions." : "coming soon for this industry."}{" "}
        <Link to={`/explore/email?sector=${k}`} className="font-semibold text-pink-800 underline-offset-2 hover:underline">Open Promotions</Link>
      </p>
      <p className="mt-1 text-[12px] text-slate-500">Shares of each brand{"\u2019"}s or site{"\u2019"}s pushes, average brand, last 8 weeks. Web push on a computer or a phone counts as web push.</p>
    </Card>
  );
}

// Dashboard (Web push picked): the industry's four share tiles for web push, or one honest line.
export function WebFigures({ k, label, Tile }) {
  const r = useSplit(k);
  if (r.loading) return [0, 1, 2, 3].map((i) => <Skeleton key={i} h={130} />);
  const S = r.data ? splitRows(r.data) : null;
  if (!S?.web.live) return <div className="sm:col-span-2 lg:col-span-4"><BeingAdded what={`for ${String(label || "this industry").toLowerCase()}: figures appear once enough sites in it are placed and sending.`} /></div>;
  const v = Object.fromEntries(S.rows.map((x) => [x.key, x.web]));
  return (
    <>
      <Tile label="Pushes with an offer" value={pct(v.offer)} note="Web push, average site, 8 weeks" />
      <Tile label="Sent overnight" value={pct(v.overnight)} note="23:00 to 06:59 UK & Irish time, 8 weeks" />
      <Tile label="Pushes with an emoji" value={pct(v.emoji)} note="Web push, average site, 8 weeks" />
      <Tile label="Ask a question" value={pct(v.question)} note="Web push, average site, 8 weeks" />
    </>
  );
}

export function WebLatest({ k, label = "", cc = "", limit = 4 }) {
  const r = useGet(k ? withCountry(`/web/webpush/latest?limit=${limit}&industry=${k}`, cc) : "", { skip: !k });
  const rows = r.data?.industry === k ? webInIndustry(cleanPushes(r.data.results || []), k) : [];
  const tags = useTags(rows, limit);
  if (r.loading) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: limit }, (_, i) => <Skeleton key={i} h={170} />)}</div>;
  if (!rows.length) return <BeingAdded what={`for ${String(label || "this industry").toLowerCase()}: no web push placed in it in the last 7 days yet.`} />;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {rows.slice(0, limit).map((n) => <PushCard key={n.id} n={n} tags={tags[n.id]} />)}
    </div>
  );
}
