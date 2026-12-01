// /tools/glance: "See your push on 5 surfaces". Type a title and message and see roughly what survives on a phone
// lock screen, a collapsed Android heads-up, a watch, smart-glasses style display and a grouped (AI-sorted) stack,
// plus the 40 / 60 / 90 character glance cuts. Behind VITE_FEATURE_GLANCE (src/utils/glance.js).
// Client-side only: no data files, no benchmarks, no real pushes; the defaults are invented.
//
// Sources (checked 2026-12-01). No platform owner publishes a character limit; every width below is an estimate.
//  - Android Developers, "Create a notification": collapsed text "is truncated to fit one line".
//    https://developer.android.com/develop/ui/views/notifications/build-notification
//  - Apple HIG, "Notifications": brief titles, "especially on Apple Watch, where space is limited"; the system truncates.
//    https://developer.apple.com/design/human-interface-guidelines/notifications
//  - Apple Watch User Guide (small banner when active, full screen when idle):
//    https://support.apple.com/guide/watch/apde978ebff5/watchos
//  - Wear OS notifications ("short, glanceable" collapsed state): https://developer.android.com/training/wearables/notifications
//  - Android Auto passes only MessagingStyle (messaging) notifications to the car:
//    https://developer.android.com/training/cars/communication/notification-messaging
//  - CarPlay: Siri announces time-sensitive and direct messages by default: https://support.apple.com/en-gb/HT205634
//  - Meta Ray-Ban Display: "real-time message previews": https://www.meta.com/ai-glasses/productivity-with-ai-glasses/
//  - iPhone: priority notifications at the top of the stack, summaries of long or stacked notifications:
//    https://support.apple.com/guide/iphone/summarize-notifications-reduce-interruptions-iph1fbe7d2b9/ios
//  - Pixel Notification Organizer (Promotions and News bundles on by default): https://support.google.com/pixelphone/answer/16691280?hl=en
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Card, Caveat, PrivateNote, ToolFooter, ToolHero, ToolShell, inputClass, labelClass } from "../../components/tools/ToolParts";
import { CUTS, firstSpecific, graphemes, joined } from "../../utils/glance";
import "../../components/tools/glance.css";

const FAMILY = '-apple-system, BlinkMacSystemFont, "SF Pro Text", Roboto, Inter, "Segoe UI", sans-serif';

// t/b = title/message text column: width in px, lines shown, CSS font. lines 0 = not shown on that surface.
const SURF = [
  { key: "phone", name: "Phone lock screen", tag: "est", title: { w: 256, lines: 1, font: "600 15px" }, body: { w: 256, lines: 4, font: "400 15px" } },
  { key: "and", name: "Android heads-up, collapsed", tag: "doc", title: { w: 284, lines: 1, font: "500 15px" }, body: { w: 284, lines: 1, font: "400 14px" } },
  { key: "watch", name: "Watch glance", tag: "est", title: { w: 140, lines: 2, font: "600 16px" }, body: { w: 140, lines: 1, font: "400 14px" } },
  { key: "glass", name: "Smart-glasses display", tag: "est", title: { w: 246, lines: 1, font: "600 14px" }, body: { w: 246, lines: 1, font: "400 13px" } },
  { key: "stack", name: "Grouped or AI-sorted stack", tag: "est", title: { w: 302, lines: 1, font: "600 15px" }, body: { w: 302, lines: 0, font: "400 15px" } },
];
const NOTE = {
  phone: "One bold title line, then up to about four message lines when the push is shown on its own.",
  and: "Android documents the collapsed message as one line. The title gets one line too.",
  watch: "Assumed: about two short title lines and one message line on a wrist raise. Apple only says space is limited.",
  glass: "Assumed: one line each. Glasses makers document message previews; other app notifications are not described.",
  stack: "Assumed: when your push sits under another in a group or a Promotions bundle, about one title line shows.",
};

// Scales the fixed-size mockup (natural px wide) down to the column width, as /tools/preview does.
const NATURAL = 420;
function FitBox({ children }) {
  const ref = useRef(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    const update = () => setZoom(Math.min(1, box.clientWidth / NATURAL));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ width: "100%", overflow: "hidden" }}>
      <div style={{ zoom, width: NATURAL }}>{children}</div>
    </div>
  );
}

let ctx = null;
const width = (s) => ctx.measureText(s).width;
function largest(n, test) {
  let lo = 0, hi = n;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (test(mid)) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
// Greedy word wrap into `lines` lines of `w` px (graphemes); ellipsis on the last line if text remains.
function fit(text, spec) {
  const g = graphemes(text);
  if (!g.length) return { shown: 0, cut: false, text: "", total: 0 };
  if (!spec.lines) return { shown: 0, cut: true, text: "", total: g.length };
  if (!ctx) ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `${spec.font} ${FAMILY}`;
  let pos = 0, line = 0;
  while (pos < g.length && line < spec.lines) {
    line++;
    while (pos < g.length && g[pos] === " ") pos++;
    const rest = g.slice(pos);
    const k = largest(rest.length, (n) => width(rest.slice(0, n).join("")) <= spec.w);
    if (k >= rest.length) return { shown: g.length, cut: false, text: g.join(""), total: g.length };
    if (line === spec.lines) {
      const k2 = largest(k, (n) => width(rest.slice(0, n).join("").replace(/\s+$/, "") + "…") <= spec.w);
      pos += k2;
      return { shown: pos, cut: true, text: g.slice(0, pos).join("").replace(/\s+$/, "") + "…", total: g.length };
    }
    const sp = rest.slice(0, k + 1).lastIndexOf(" ");
    pos += sp > 0 ? sp : Math.max(1, k);
  }
  return { shown: g.length, cut: false, text: g.join(""), total: g.length };
}

// Is the first specific detail (number, price, %, date) fully visible on this surface?
function keyVisible(key, f) {
  if (!key) return null;
  if (key.part === "title") return key.end <= f.t.shown;
  return key.end <= f.b.shown;
}

function Mock({ s, f, app }) {
  const t = f.t.text, b = f.b.text;
  if (s.key === "phone")
    return (
      <div className="gl-stage gl-phone"><div className="card"><div className="gl-ic" /><div><div className="t">{t}</div><div className="b">{b}</div></div></div></div>
    );
  if (s.key === "and")
    return (
      <div className="gl-stage gl-and"><div className="card"><div className="gl-ic" /><div style={{ minWidth: 0 }}><div className="hdr">{app} · now</div><div className="t">{t}</div><div className="b">{b}</div></div></div></div>
    );
  if (s.key === "watch")
    return (
      <div className="gl-stage gl-watchbg"><div className="gl-watch"><div className="gl-ic" /><div className="app">{app}</div><div className="t">{t}</div><div className="b">{b}</div></div></div>
    );
  if (s.key === "glass")
    return (
      <div className="gl-stage gl-glassbg"><div className="gl-hud"><div className="app"><span className="gl-ic" />{app}</div><div className="t">{t}</div><div className="b">{b}</div></div></div>
    );
  return (
    <div className="gl-stage gl-stackbg">
      <div className="gl-stack">
        <div className="top"><div className="hdr"><span>Promotions</span><span>now</span></div><div className="t">{t}</div><div className="more">{app} and 3 more</div></div>
        <div className="peek" /><div className="peek2" />
      </div>
    </div>
  );
}

function CutRow({ g, n, key0, label }) {
  const shown = g.slice(0, n).join("");
  const gone = g.slice(n).join("");
  const mark = (str, offset) => {
    if (!key0 || key0.jEnd <= offset || key0.jStart >= offset + graphemes(str).length) return str;
    const gg = graphemes(str);
    const a = Math.max(0, key0.jStart - offset), z = Math.min(gg.length, key0.jEnd - offset);
    return (
      <>
        {gg.slice(0, a).join("")}
        <span className="key">{gg.slice(a, z).join("")}</span>
        {gg.slice(z).join("")}
      </>
    );
  };
  return (
    <div className="mt-3">
      <p className="text-sm font-bold text-slate-900">{label}</p>
      <div className="gl-cut">
        {mark(shown, 0)}
        {gone && (
          <>
            <span className="snip" aria-hidden="true" />
            <span className="sr-only"> (cut here) </span>
            <span className="gone">{mark(gone, n)}</span>
          </>
        )}
      </div>
    </div>
  );
}

function Glance() {
  // Invented example (no real brand, no real push).
  const [title, setTitle] = useState("Juniper & Co: the rain jacket edit");
  const [body, setBody] = useState("Forty new styles in six colours, now 30% off with free returns until Sunday 6 December.");
  const [app, setApp] = useState("Juniper & Co");
  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setFontsReady((n) => n + 1));
  }, []);

  const fits = useMemo(() => {
    const out = {};
    SURF.forEach((s) => (out[s.key] = { t: fit(title, s.title), b: fit(body, s.body) }));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, body, fontsReady]);

  const all = joined(title, body);
  const g = graphemes(all);
  const key = useMemo(() => {
    const kt = firstSpecific(title);
    if (kt) return { ...kt, part: "title", jStart: kt.start, jEnd: kt.end };
    const kb = firstSpecific(body);
    if (!kb) return null;
    const off = g.length - graphemes(body).length;
    return { ...kb, part: "body", jStart: off + kb.start, jEnd: off + kb.end };
  }, [title, body, g.length]);
  const visibleOn = SURF.filter((s) => keyVisible(key, fits[s.key]));
  const appName = app.trim() || "App";

  return (
    <ToolShell
      title="See your push on 5 surfaces: phone, Android, watch, glasses and grouped stacks"
      description="Type a push notification and see roughly what survives on a phone lock screen, a collapsed Android notification, a watch, a smart-glasses display and a grouped stack, plus the 40, 60 and 90 character glance cuts. Free, runs in your browser."
      path="/tools/glance"
      wide
    >
      <ToolHero lead="Notifications now land on watches, glasses and AI-sorted stacks, and each shows less than the last. Type your push and see what survives a glance.">
        See your push on <span className="nf-grad">5 surfaces</span>
      </ToolHero>

      <Card as="form" noValidate onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="gl-title" className={labelClass}>Title</label>
        <input id="gl-title" type="text" maxLength={200} autoComplete="off" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="gl-body" className={`${labelClass} mt-4`}>Message</label>
        <textarea id="gl-body" maxLength={600} rows={3} autoComplete="off" className={`${inputClass} resize-y min-h-[92px]`} value={body} onChange={(e) => setBody(e.target.value)} />
        <label htmlFor="gl-app" className={`${labelClass} mt-4`}>App name</label>
        <input id="gl-app" type="text" maxLength={40} autoComplete="off" className={inputClass} value={app} onChange={(e) => setApp(e.target.value)} />
        <PrivateNote>
          <strong>Your push stays in your browser.</strong> Nothing you type is sent to us or stored.
        </PrivateNote>
      </Card>

      <Card aria-labelledby="gl-sum">
        <h2 id="gl-sum" className="text-xl sm:text-2xl font-extrabold text-slate-950">Glance check</h2>
        {key ? (
          <p className="text-base text-slate-800 mt-1">
            Your first specific detail, <strong className="text-slate-950">“{key.token}”</strong>, starts at character{" "}
            <strong className="text-slate-950">{key.jStart + 1}</strong>. It is fully visible on{" "}
            <strong className="text-slate-950">{visibleOn.length} of {SURF.length}</strong> surfaces
            {visibleOn.length ? ` (${visibleOn.map((s) => s.name).join(", ")})` : ""}.
          </p>
        ) : (
          <p className="text-base text-slate-800 mt-1">
            We found no price, percentage, number or date. If your push has an offer or a fact, try putting it in the first 40 characters.
          </p>
        )}
        <CutRow g={g} n={CUTS[0]} key0={key} label="40 characters: roughly a watch or glasses glance" />
        <CutRow g={g} n={CUTS[1]} key0={key} label="60 characters: roughly a collapsed Android title plus the start of the message" />
        <CutRow g={g} n={CUTS[2]} key0={key} label="90 characters: roughly the first lines of a phone lock screen" />
        <p className="text-sm text-slate-600 mt-2">Cuts count characters of the title, then the message. The highlight is the first number, price, percentage or date we spotted.</p>
      </Card>

      <Card aria-labelledby="gl-h">
        <h2 id="gl-h" className="text-xl sm:text-2xl font-extrabold text-slate-950">How it looks</h2>
        <p className="text-sm text-slate-600 mt-1">
          <span className="gl-tag doc">documented</span> means the platform documents the line count.{" "}
          <span className="gl-tag est">estimate</span> means no platform publishes a limit, so we assumed one. Screens, fonts and text-size settings differ.
        </p>
        <div className="gl-grid">
          {SURF.map((s) => (
            <div className="gl-dev" key={s.key}>
              <h3 className="text-lg font-extrabold text-slate-950 mb-1">
                {s.name}
                <span className={`gl-tag ${s.tag}`}>{s.tag === "doc" ? "documented" : "estimate"}</span>
              </h3>
              <div role="img" aria-label={`${s.name}: ${fits[s.key].t.text} ${fits[s.key].b.text}`}>
                <FitBox>
                  <Mock s={s} f={fits[s.key]} app={appName} />
                </FitBox>
              </div>
              <p className="text-sm text-slate-600 mt-2">
                {NOTE[s.key]}{" "}
                {key && (keyVisible(key, fits[s.key]) ? <strong className="text-emerald-700">Detail visible.</strong> : <strong className="text-pink-700">Detail cut.</strong>)}
              </p>
            </div>
          ))}
          <div className="gl-dev">
            <h3 className="text-lg font-extrabold text-slate-950 mb-1">In the car</h3>
            <div className="gl-car">
              <p className="text-sm text-slate-800">
                <strong>Probably not shown.</strong> Android Auto documents only messaging-style notifications for the car, and CarPlay
                announces time-sensitive and direct messages by default. Marketing pushes generally wait for the phone.
              </p>
            </div>
          </div>
        </div>
        <Caveat>
          Directional only. On phones with AI notification summaries, the system may show its own summary instead of your text;
          this page does not simulate that. Put the offer, product or fact in the first 40 or so characters: that part shows nearly everywhere.
        </Caveat>
      </Card>

      <ToolFooter current="glance" page="/tools/glance" />
    </ToolShell>
  );
}

export default Glance;
