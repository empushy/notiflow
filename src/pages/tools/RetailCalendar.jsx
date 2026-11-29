// /tools/calendar: key retail moments, the median lead days before each when retail apps start pushing it, and a
// .ics download built in the browser. Data: /tools/data/calendar.json from insights:
//   {events: [{key, name, dates | date_rule, median_lead_days, lead_days_quartiles, years_observed, n_pushes, note?}], note}
import React, { useMemo, useState } from "react";
import { Banner, Card, Caveat, Msg, ToolFooter, ToolHero, ToolShell, btnPrimary } from "../../components/tools/ToolParts";
import { count, directional, loadData, publicNote, useToolData } from "../../utils/tools/toolsCore";
import { addDays, ics, iso, occurrences } from "../../utils/tools/calendarCore";

const fmt = new Intl.DateTimeFormat("en-IE", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const days = (n) => n + (n === 1 ? " day" : " days");
const PAGE_URL = "https://notiflow.empushy.com/tools/calendar";

function leadText(ev, lead, d0) {
  let s;
  if (lead == null && ev.n_pushes === 0) s = "Not enough data: no retail app in our data named it in the years we checked.";
  else if (lead == null) s = "Not enough data: too few retail apps named it to say how early they start.";
  else if (lead > 0) s = `Retail apps typically start pushing about ${days(lead)} before (median), so around ${fmt.format(addDays(d0, -lead))}.`;
  else if (lead === 0) s = "Retail apps typically name it on the day itself (median).";
  else s = `Retail apps typically start naming it about ${days(-lead)} after this date (median).`;
  const q = ev.lead_days_quartiles;
  if (lead != null && q && q.length === 2 && q[0] !== q[1]) {
    const fq = (x) => (x === 0 ? "the day itself" : x < 0 ? `${days(-x)} after` : `${days(x)} before`);
    s += ` Middle half of first mentions: ${fq(q[1])} to ${fq(q[0])}.`;
  }
  if (ev.years_observed) s += ` Based on ${ev.years_observed}${ev.years_observed === 1 ? " year." : " years."}`;
  return s;
}

const roundLead = (ev) => (ev.median_lead_days != null ? Math.round(ev.median_lead_days) : null);
const uidBase = (ev) => (ev.key || ev.name).replace(/[^\w-]/g, "");

function RetailCalendar() {
  const { data, error } = useToolData(() => loadData("calendar.json"));
  const rows = useMemo(() => {
    if (!data) return [];
    const today = new Date();
    return (data.events || [])
      .map((ev) => ({ ev, occ: occurrences(ev, today, 2) }))
      .filter((r) => r.occ.length)
      .sort((a, b) => a.occ[0] - b.occ[0]);
  }, [data]);
  const maxLead = Math.max(1, ...rows.map((r) => r.ev.median_lead_days || 0));
  const [off, setOff] = useState(() => new Set()); // keys the visitor unticked
  const [withLead, setWithLead] = useState(true);
  const [msg, setMsg] = useState(null);

  const keyOf = (r) => r.ev.key || r.ev.name;
  const toggle = (k) =>
    setOff((s) => {
      const n = new Set(s);
      n.has(k) ? n.delete(k) : n.add(k);
      return n;
    });

  const download = () => {
    const items = [];
    rows.forEach((r) => {
      if (off.has(keyOf(r))) return;
      const ev = r.ev, lead = roundLead(ev);
      r.occ.forEach((d) => {
        const y = d.getUTCFullYear();
        items.push({
          uid: `${uidBase(ev)}-${y}@notiflow.empushy.com`,
          date: d,
          summary: ev.name,
          description:
            (lead != null && lead > 0 ? `Retail apps typically start pushing about ${lead} days before (NotiFlow, median). ` : "") +
            `From the retail push calendar: ${PAGE_URL}`,
        });
        if (withLead && lead > 0) {
          items.push({
            uid: `${uidBase(ev)}-${y}-lead@notiflow.empushy.com`,
            date: addDays(d, -lead),
            summary: `Retail apps start pushing: ${ev.name}`,
            description: `Typically ${lead} days before ${ev.name} (${iso(d)}), NotiFlow median. ${PAGE_URL}`,
          });
        }
      });
    });
    if (!items.length) {
      setMsg({ text: "Pick at least one moment first.", err: true });
      return;
    }
    const blob = new Blob([ics(items)], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "retail-push-calendar.ics";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
    setMsg({ text: `Downloaded ${items.length}${items.length === 1 ? " calendar entry." : " calendar entries."} Open the file to add them.` });
    count("calendar");
  };

  const caveat = data
    ? directional({
        what: "retail pushes",
        period: data.period,
        note:
          "Lead days are the median number of days before each date when retail apps NotiFlow tracks started mentioning it. " +
          (publicNote(data.note) || "Counts show what we tracked, not every push every app sent."),
      })
    : null;
  const linkBtn = "py-1 text-[15px] text-pink-700 underline";

  return (
    <ToolShell
      title="Retail push calendar: when apps start pushing each sale"
      description="Key retail moments (Black Friday, Cyber Monday, Christmas cut-offs, Boxing Day, January sales, Valentine's, Mother's Day) and how many days ahead retail apps typically start pushing each one. Download it as a calendar file."
      path="/tools/calendar"
      skipLabel="Skip to the calendar"
    >
      <ToolHero lead="The key retail moments, and how many days before each one retail apps typically start pushing about it. Pick the ones you plan for and add them to your calendar.">
        Retail push <span className="nf-grad">calendar</span>
      </ToolHero>
      <Banner text={data && data.synthetic ? "Preview: these are sample numbers, not real data yet." : ""} />

      <Card aria-labelledby="cal-h">
        <h2 id="cal-h" className="text-xl sm:text-2xl font-extrabold text-slate-950">
          Coming up
        </h2>
        <div className="flex flex-wrap gap-4">
          <button type="button" className={linkBtn} onClick={() => setOff(new Set())}>
            Select all
          </button>
          <button type="button" className={linkBtn} onClick={() => setOff(new Set(rows.map(keyOf)))}>
            Select none
          </button>
        </div>
        <ul>
          {!data && <li className="py-3.5">{error ? "Sorry, the calendar didn't load. Please refresh the page." : "Loading..."}</li>}
          {data && !rows.length && <li className="py-3.5">No upcoming dates in this data yet.</li>}
          {rows.map((r, i) => {
            const ev = r.ev, d0 = r.occ[0], lead = roundLead(ev), id = `ev-${i}`;
            const evNote = publicNote(ev.note);
            return (
              <li key={keyOf(r)} className="flex gap-3 items-start py-3.5 border-b border-slate-200 last:border-b-0">
                <input
                  type="checkbox"
                  id={id}
                  checked={!off.has(keyOf(r))}
                  onChange={() => toggle(keyOf(r))}
                  className="flex-none w-[22px] h-[22px] mt-1 rounded text-pink-700 border-slate-500 focus:ring-0"
                />
                <div>
                  <label htmlFor={id} className="font-extrabold text-lg text-slate-950 cursor-pointer">
                    {ev.name}
                  </label>
                  <div className="font-semibold text-slate-800">{fmt.format(d0)}</div>
                  {lead != null && lead > 0 && (
                    <div className="nf-lead-bar" aria-hidden="true">
                      <div className="fill" style={{ width: `${Math.max(3, Math.round((lead / maxLead) * 100))}%` }} />
                    </div>
                  )}
                  <div className="text-[15px] text-slate-600">{leadText(ev, lead, d0)}</div>
                  {evNote && <div className="text-[15px] text-slate-600">{evNote}</div>}
                </div>
              </li>
            );
          })}
        </ul>
        <label className="flex gap-2.5 items-center mt-3.5 text-[15px] text-slate-800">
          <input type="checkbox" checked={withLead} onChange={(e) => setWithLead(e.target.checked)}
            className="w-5 h-5 rounded text-pink-700 border-slate-500 focus:ring-0" />
          Also add a reminder on the day apps typically start pushing
        </label>
        <div>
          <button type="button" className={`${btnPrimary} mt-5`} disabled={!rows.length} onClick={download}>
            Download calendar (.ics)
          </button>
        </div>
        <Msg msg={msg} />
        <p className="text-sm text-slate-600">
          Works with Google Calendar, Apple Calendar and Outlook. The file is made on this page; nothing is sent to us.
        </p>
        <Caveat>{caveat}</Caveat>
      </Card>

      <ToolFooter current="calendar" page="/tools/calendar" />
    </ToolShell>
  );
}

export default RetailCalendar;
