// /tools/grade: paste a push and compare it with retail benchmarks (length, emoji, % discount, personalised,
// send hour), plus one neutral suggestion about clarity or length. ?demo fills an example (local review only).
import React, { useEffect, useRef, useState } from "react";
import {
  Banner, Bar, Card, Caveat, Msg, PrivateNote, ToolFooter, ToolHero, ToolShell, btnPrimary, inputClass, labelClass,
} from "../../components/tools/ToolParts";
import { bench, count, directional, hh, isDemo, pct, reveal, useToolData } from "../../utils/tools/toolsCore";

const { le, pctile, features } = bench;

function shareRow(key, has, share, yesText, noText, sub) {
  if (share == null) return null;
  const p = pct(share);
  const ps = p < 1 ? "under 1" : String(p);
  const head = has ? `${yesText}, like ${ps}% of retail pushes.` : `${noText}. ${ps}% of retail pushes do.`;
  return { key, head, sub, fill: p, legend: ["0%", `${ps}% of retail pushes`] };
}

function grade(B, title, body, time) {
  const f = features(B, title, body);
  const rows = [];
  const mid = pctile(B.chars, "p50"), p90 = pctile(B.chars, "p90"), p10 = pctile(B.chars, "p10");

  if (B.chars && le(B.chars, f.chars) != null) {
    const atMost = le(B.chars, f.chars), below = le(B.chars, f.chars - 1);
    const longer = 1 - atMost; // share of pushes longer than this one
    rows.push({
      key: "len",
      head: longer >= 0.5 ? `Shorter than ${pct(longer)}% of retail pushes.` : `Longer than ${pct(below)}% of retail pushes.`,
      sub: `${f.chars} characters (title + message)` + (mid ? `. A typical retail push is about ${Math.round(mid)}.` : "."),
      mark: (atMost + below) * 50,
      legend: ["shorter", "longer"],
    });
  }
  rows.push(shareRow("emoji", f.emoji, B.share.emoji, "Uses an emoji", "No emoji"));
  rows.push(shareRow("pct", f.discountNamed, B.share.discount_named, "Names a % discount", "Doesn't name a % discount"));
  rows.push(shareRow("pers", f.personalised, B.share.personalised, "Personalised", "Not personalised",
    'Personalised here means it mentions the reader\'s basket, items they looked at, "for you" picks or their name.'));

  if (time && B.hours) {
    const h = parseInt(time.split(":")[0], 10);
    let busiest = B.busiest != null ? B.busiest : 0;
    if (B.busiest == null) for (let i = 1; i < 24; i++) if (B.hours[i] > B.hours[busiest]) busiest = i;
    const p = B.hours[h] * 100;
    const ps = p < 1 ? "Under 1" : String(Math.round(p));
    rows.push({
      key: "hour",
      head: `${ps}% of retail pushes go out between ${hh(h)} and ${hh((h + 1) % 24)} (Irish time).`,
      sub: `The busiest hour is ${hh(busiest)}.`,
      mark: ((h + 0.5) / 24) * 100,
      legend: ["00:00", "23:59"],
    });
  } else if (f.upTo) {
    rows.push(shareRow("upto", true, B.share.up_to, 'Uses "up to X%"', ""));
  }

  // One neutral suggestion (clarity and length only), first match wins.
  let tip;
  if (!f.hasTitle) tip = "Add a short title. It's the first line people see.";
  else if (p90 && f.chars > p90) tip = `Try cutting it to about ${Math.round(mid || p90)} characters, the length of a typical retail push. Long pushes are often cut off on the lock screen.`;
  else if (f.upTo && !f.plainNum) tip = 'If most items share one discount, say that number instead of "up to". It tells people exactly what they get.';
  else if (f.offerWord && !f.discountNamed && !f.money) tip = 'Name the offer: say what the discount or deal actually is, for example "20% off coats".';
  else if (p10 && f.chars < p10) tip = "There is room to say a little more, such as the product or the offer." + (mid ? ` A typical retail push is about ${Math.round(mid)} characters.` : "");
  else tip = "It's clear and within the typical range. Keep the next one this clear.";

  return { rows: rows.filter(Boolean), tip };
}

function Grade() {
  const { data: B, error } = useToolData(() => bench.load());
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [time, setTime] = useState("");
  const [msg, setMsg] = useState(null);
  const [res, setRes] = useState(null);
  const bodyRef = useRef(null);
  const resultsRef = useRef(null);
  const demoRan = useRef(false);

  const n = Array.from(bench.joined(title.trim(), body.trim())).length;

  const run = (t, b, tm) => {
    setMsg(null);
    if (!B) return;
    t = t.trim();
    b = b.trim();
    if (!t && !b) {
      setMsg({ text: "Paste a title or a message first.", err: true });
      bodyRef.current && bodyRef.current.focus();
      return;
    }
    setRes({ ...grade(B, t, b, tm), title: t, body: b, time: tm });
    count("grade"); // anonymous, event name only, never the text
  };

  useEffect(() => {
    if (!B || !isDemo() || demoRan.current) return;
    demoRan.current = true;
    const t = "Black Friday is here 🔥", b = "Up to 70% off everything in the app. Shop your favourites today.", tm = "19:00";
    setTitle(t);
    setBody(b);
    setTime(tm);
    run(t, b, tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [B]);

  useEffect(() => {
    if (res) reveal(resultsRef.current);
  }, [res]);

  const caveat = B ? directional({ n: B.n, period: B.period, note: B.caveat, verb: "compared with" }) : null;

  return (
    <ToolShell
      title="Grade your push notification"
      description="Paste a push notification and see how it compares with the retail pushes NotiFlow tracks: length, emoji, offer, wording and send time. Free, no sign-up, nothing you paste leaves your browser."
      path="/tools/grade"
    >
      <ToolHero lead="Paste a push and see how it compares with the retail pushes NotiFlow has seen: length, emoji, offer, wording and send time.">
        Grade your <span className="nf-grad">push notification</span>
      </ToolHero>
      <Banner text={B && B.synthetic ? "Preview: these are sample numbers, not real benchmarks yet." : ""} />

      <Card
        as="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          run(title, body, time);
        }}
      >
        <label htmlFor="gr-title" className={labelClass}>
          Title
        </label>
        <input id="gr-title" type="text" maxLength={200} autoComplete="off" placeholder="e.g. Black Friday is here"
          className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="gr-body" className={`${labelClass} mt-4`}>
          Message
        </label>
        <textarea id="gr-body" ref={bodyRef} maxLength={600} autoComplete="off" rows={3}
          placeholder="e.g. 20% off all coats, today only in the app" className={`${inputClass} resize-y min-h-[92px]`}
          value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="text-[13px] text-slate-600 mt-1 text-right">
          {n} {n === 1 ? "character" : "characters"}
        </div>
        <label htmlFor="gr-time" className={`${labelClass} mt-2`}>
          Send time <span className="font-medium text-slate-600">(optional, Irish time)</span>
        </label>
        <input id="gr-time" type="time" step={900} className={`${inputClass} !w-auto min-w-[150px]`} value={time}
          onChange={(e) => setTime(e.target.value)} />
        <div>
          <button type="submit" className={`${btnPrimary} mt-5`} disabled={!B}>
            {!B && !error ? "Loading benchmarks..." : "Grade my push"}
          </button>
        </div>
        <Msg msg={error ? { text: "Sorry, the benchmarks didn't load. Please refresh the page.", err: true } : msg} />
        <PrivateNote>
          <strong>Your push stays in your browser.</strong> The grading happens on this page. Nothing you paste is sent to us
          or stored; we only count, anonymously, that the grader was used.
        </PrivateNote>
      </Card>

      {res && (
        <Card ref={resultsRef} tabIndex={-1} aria-labelledby="gr-results-h" className="focus:outline-none">
          <h2 id="gr-results-h" className="text-xl sm:text-2xl font-extrabold text-slate-950 mb-4">
            How it compares
          </h2>
          <div className="flex gap-3 items-start p-3.5 rounded-2xl bg-slate-100 mb-4" aria-hidden="true">
            <div className="flex-none w-9 h-9 rounded-lg bg-gradient-to-br from-pink-500 to-amber-400" />
            <div className="min-w-0">
              <div className="text-xs text-slate-600">{res.time || "now"}</div>
              <div className="font-bold text-[15px] text-slate-950 [overflow-wrap:anywhere]">{res.title}</div>
              <div className="text-[15px] text-slate-900 [overflow-wrap:anywhere]">{res.body}</div>
            </div>
          </div>
          <ul>
            {res.rows.map((r) => (
              <li key={r.key} className="py-3.5 border-b border-slate-200 last:border-b-0">
                <div className="font-bold text-slate-950">{r.head}</div>
                {(r.fill != null || r.mark != null) && <Bar fill={r.fill} mark={r.mark} legend={r.legend} />}
                {r.sub && <div className="text-sm text-slate-600">{r.sub}</div>}
              </li>
            ))}
          </ul>
          <div className="mt-4 p-4 rounded-xl bg-pink-100">
            <div className="text-[13px] font-bold uppercase tracking-wider text-pink-800">One suggestion</div>
            <p className="mt-1 text-slate-900">{res.tip}</p>
          </div>
          <Caveat>{caveat}</Caveat>
        </Card>
      )}
      {!res && <Caveat>{caveat}</Caveat>}

      <ToolFooter current="grade" page="/tools/grade" />
    </ToolShell>
  );
}

export default Grade;
