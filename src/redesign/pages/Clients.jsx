// Agency tools (AGENCY_UI, Priya, run 7): /clients keeps up to five client watchlists of up to five brands each, plus
// the agency's name and logo for the white-label brief (/clients/brief). Stored by GET/PUT /web/agency/clients when the
// API has that route; until then in this browser, and the page says which. Agency callers only (GET /web/watchlist/me).
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell from "../Shell.jsx";
import { BrandMark, Card, Locked, Skeleton, useGet } from "../ui.jsx";
import { useBrandName, useClients, useTier } from "../syui.jsx";
import { MAX_CLIENTS, MAX_CLIENT_BRANDS, addBrandTo, addClient, removeClient, updateClient } from "../strongyes.js";
import { WHITE_LABEL_PDF as SAMPLE_BRIEF_PDF } from "../../utils/pricingPlans.js";
import { btn } from "../../components/ui/tokens";

const input = "min-h-[44px] w-full rounded-lg border-slate-300 text-base focus:border-pink-700 focus:ring-pink-700";

function BrandAdder({ onAdd, disabled }) {
  const [q, setQ] = useState("");
  const t = q.trim();
  const hits = useGet(t.length >= 2 ? `/web/explore/brands?q=${encodeURIComponent(t)}` : "", { skip: t.length < 2 });
  return (
    <div className="relative">
      <label className="block">
        <span className="sr-only">Add a brand</span>
        <input value={q} disabled={disabled} onChange={(e) => setQ(e.target.value)} placeholder={disabled ? `Up to ${MAX_CLIENT_BRANDS} brands` : "Add a brand, e.g. Boots"} className={input} autoComplete="off" />
      </label>
      {t.length >= 2 && (hits.data?.brands || []).length ? (
        <ul className="absolute left-0 right-0 z-20 mt-1 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          {hits.data.brands.map((b) => (
            <li key={b.key}>
              <button type="button" onClick={() => { onAdd(b.key); setQ(""); }} className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-pink-50">
                <BrandMark src={b.icon} name={b.name} size={22} /> {b.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// One client brand: its name (run 7 gaps: not the lowercase key), a link to its page and a 44 px remove button.
function BrandChip({ slug, onRemove }) {
  const name = useBrandName(slug);
  return (
    <li className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-slate-200 bg-white pl-3 text-sm font-semibold text-slate-800">
      <Link to={`/brands/${slug}`} className="inline-flex min-h-[44px] items-center hover:text-pink-800">{name}</Link>
      <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:text-red-800">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </li>
  );
}

function ClientCard({ set, state, save }) {
  const [name, setName] = useState(set.name);
  const [ask, setAsk] = useState(false);
  return (
    <Card>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[12rem] flex-1">
          <span className="text-sm font-semibold text-slate-900">Client name</span>
          <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== set.name && save(updateClient(state, set.id, { name: name.trim() }))} className={`${input} mt-1`} />
        </label>
        <Link to={`/clients/brief?client=${encodeURIComponent(set.id)}`} className={btn.primary}>Client brief (PDF)</Link>
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-900">Brands <span className="font-normal text-slate-600">(up to {MAX_CLIENT_BRANDS})</span></p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {set.brands.map((b) => (
          <BrandChip key={b} slug={b} onRemove={() => save(updateClient(state, set.id, { brands: set.brands.filter((x) => x !== b) }))} />
        ))}
        {!set.brands.length ? <li className="text-sm text-slate-600">No brands yet.</li> : null}
      </ul>
      <div className="mt-3 max-w-md">
        <BrandAdder disabled={set.brands.length >= MAX_CLIENT_BRANDS} onAdd={(k) => save(addBrandTo(state, set.id, k))} />
      </div>
      <div className="mt-4 border-t border-slate-100 pt-3 text-sm">
        {ask ? (
          <span className="flex flex-wrap items-center gap-2">
            Delete {set.name}?
            <button type="button" onClick={() => save(removeClient(state, set.id))} className="min-h-[44px] rounded-lg bg-red-800 px-3 font-semibold text-white">Delete</button>
            <button type="button" onClick={() => setAsk(false)} className="min-h-[44px] rounded-lg px-3 font-semibold text-slate-700">Keep</button>
          </span>
        ) : (
          <button type="button" onClick={() => setAsk(true)} className="min-h-[44px] font-semibold text-red-800 underline-offset-2 hover:underline">Delete this client</button>
        )}
      </div>
    </Card>
  );
}

function Branding({ state, save }) {
  const [name, setName] = useState(state.agency.name);
  const [err, setErr] = useState("");
  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type) || f.size > 280000) {
      setErr("Use a PNG, JPG, WebP or SVG logo under 280 KB.");
      return;
    }
    const r = new FileReader();
    r.onload = () => {
      setErr("");
      save({ ...state, agency: { ...state.agency, logo: String(r.result) } });
    };
    r.readAsDataURL(f);
  };
  return (
    <Card title="Your agency on the brief" labelledBy="brand-h">
      <p className="text-sm text-slate-700">The client brief carries your name and logo only, with no NotiFlow branding.</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <label>
          <span className="text-sm font-semibold text-slate-900">Agency name</span>
          <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={() => name !== state.agency.name && save({ ...state, agency: { ...state.agency, name: name.trim() } })} className={`${input} mt-1`} />
        </label>
        <div className="flex items-center gap-3">
          {state.agency.logo ? <img src={state.agency.logo} alt="Your logo" className="h-11 max-w-[140px] object-contain" /> : null}
          <label className={`${btn.secondary} cursor-pointer`}>
            {state.agency.logo ? "Change logo" : "Upload logo"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={pick} className="sr-only" />
          </label>
          {state.agency.logo ? <button type="button" onClick={() => save({ ...state, agency: { ...state.agency, logo: "" } })} className="min-h-[44px] text-sm font-semibold text-slate-700 underline-offset-2 hover:underline">Remove</button> : null}
        </div>
      </div>
      {err ? <p role="alert" className="mt-2 text-sm text-red-800">{err}</p> : null}
    </Card>
  );
}

export default function Clients() {
  const { isAuthenticated, isLoading } = useAuth0();
  const tier = useTier();
  const clients = useClients();
  const [newName, setNewName] = useState("");
  const { state, save } = clients;
  const shell = (children) => (
    <Shell title="Clients" subtitle="Several client watchlists, each with its own brands and a white-label brief" meta={{ title: "Clients", path: "/clients", noindex: true }}>
      {children}
    </Shell>
  );
  if (isLoading || (isAuthenticated && tier.loading)) return shell(<Skeleton h={300} />);
  if (!isAuthenticated) return shell(<Locked title="Client watchlists are part of Agency" text="Sign in to manage your clients." />);
  if (!tier.agency)
    return shell(
      <Card>
        <p className="text-slate-800">Client watchlists and the white-label client brief come with the Agency plan: five brands for each of up to five clients, and a brief per client with your logo.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/pricing?for=brands" className={btn.primary}>See Agency</Link>
          <a href={SAMPLE_BRIEF_PDF} className={btn.secondary}>See a sample brief (PDF)</a>
        </div>
      </Card>,
    );
  const add = (e) => {
    e.preventDefault();
    if (newName.trim()) save(addClient(state, newName.trim()));
    setNewName("");
  };
  return shell(
    <div className="space-y-4">
      <p role="status" className="text-sm text-slate-600">
        {clients.stored === "account" ? "Saved to your account." : "Saved in this browser for now; your clients move to your account when that switches on."}
      </p>
      <Branding state={state} save={save} />
      {state.sets.map((s) => <ClientCard key={s.id} set={s} state={state} save={save} />)}
      {state.sets.length < MAX_CLIENTS ? (
        <Card>
          <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex-1">
              <span className="text-sm font-semibold text-slate-900">Add a client <span className="font-normal text-slate-600">({state.sets.length} of {MAX_CLIENTS} used)</span></span>
              <input value={newName} maxLength={60} onChange={(e) => setNewName(e.target.value)} placeholder="Client name" className={`${input} mt-1`} />
            </label>
            <button type="submit" className={btn.primary}>Add client</button>
          </form>
        </Card>
      ) : null}
    </div>,
  );
}
