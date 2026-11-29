// /tools/preview: type a title and message, see roughly how they look on the iPhone lock screen, an Android
// heads-up and the Android shade (collapsed and expanded), and where each one cuts them off.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Card, Caveat, PrivateNote, ToolFooter, ToolHero, ToolShell, inputClass, labelClass } from "../../components/tools/ToolParts";
import { count } from "../../utils/tools/toolsCore";

/* Surface models. ALL APPROXIMATE: neither platform publishes a character limit for what is visible.
 * Sources used for the line counts (checked 2026-11-29):
 *  - Android Developers, "Create a notification": by default the content text is truncated to fit one line;
 *    use NotificationCompat.BigTextStyle for longer text in the expanded view.
 *    https://developer.android.com/develop/ui/views/notifications/build-notification
 *  - Android Developers, "Notifications overview" (heads-up notifications, collapsed vs expanded templates).
 *    https://developer.android.com/develop/ui/views/notifications
 *  - Apple Human Interface Guidelines, "Notifications" (gives no character count; recommends short, scannable text).
 *    https://developer.apple.com/design/human-interface-guidelines/notifications
 *  - Vendor guidance, which agrees only roughly: Batch (iOS lock screen up to ~180 characters over 4 lines),
 *    https://doc.batch.com/guides-and-best-practices/message/push-notifications/ ; Airship, "Brevity = Wit:
 *    The Ideal Push Notification Length", https://www.airship.com/blog/brevity-wit-the-ideal-push-notification-length/ ;
 *    CleverTap, "What are push notification character limits", https://clevertap.com/blog/what-are-push-notification-character-limits/ ;
 *    Braze, "Message format", https://www.braze.com/docs/help/best_practices/push/message_format/
 *    (Android collapsed ~1 line of message, roughly 40-65 characters; expanded about 8 lines).
 * Widths are the text column of the template on a 390 pt iPhone and a 412 dp Pixel at default text size.
 */
const SURF = {
  ios: { name: "iPhone lock screen", title: { w: 258, lines: 1, font: "600 15px" }, body: { w: 298, lines: 4, font: "400 15px" } },
  hu: { name: "Android heads-up", title: { w: 312, lines: 1, font: "500 15px" }, body: { w: 312, lines: 1, font: "400 14px" } },
  sc: { name: "Android shade, collapsed", title: { w: 312, lines: 1, font: "500 15px" }, body: { w: 312, lines: 1, font: "400 14px" } },
  se: { name: "Android shade, expanded", title: { w: 312, lines: 1, font: "500 15px" }, body: { w: 312, lines: 8, font: "400 14px" } },
};
const FAMILY = '-apple-system, BlinkMacSystemFont, "SF Pro Text", Roboto, Inter, "Segoe UI", sans-serif';

let ctx = null;
const width = (s) => ctx.measureText(s).width;

// Largest k (0..n) for which test(k) holds; test is monotone (true then false).
function largest(n, test) {
  let lo = 0, hi = n;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (test(mid)) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

// Greedy word wrap into at most `lines` lines of `w` px; the last line ends in an ellipsis if text remains.
// Returns { shown: code points visible, cut, text: what is displayed, total }.
function fit(text, spec) {
  if (!ctx) ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `${spec.font} ${FAMILY}`;
  const cps = Array.from(text.replace(/\s+/g, " ").trim());
  let pos = 0, line = 0;
  while (pos < cps.length && line < spec.lines) {
    line++;
    while (pos < cps.length && cps[pos] === " ") pos++;
    const rest = cps.slice(pos);
    const k = largest(rest.length, (n) => width(rest.slice(0, n).join("")) <= spec.w);
    if (k >= rest.length) {
      pos = cps.length;
      break;
    }
    if (line === spec.lines) {
      const k2 = largest(k, (n) => width(rest.slice(0, n).join("").replace(/\s+$/, "") + "…") <= spec.w);
      pos += k2;
      return { shown: pos, cut: true, text: cps.slice(0, pos).join("").replace(/\s+$/, "") + "…", total: cps.length };
    }
    const sp = rest.slice(0, k + 1).lastIndexOf(" ");
    pos += sp > 0 ? sp : Math.max(1, k);
  }
  return { shown: cps.length, cut: false, text: cps.join(""), total: cps.length };
}

function Where({ part, r }) {
  if (!r.total) return <>no {part}</>;
  return r.cut ? (
    <>
      {part} cut after about <strong className="text-slate-950">{r.shown}</strong> of {r.total} characters
    </>
  ) : (
    <>
      {part} fits ({r.total} characters)
    </>
  );
}

// Scales a fixed-size phone mockup down to the column width.
function FitBox({ natural, children }) {
  const ref = useRef(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    const update = () => setZoom(Math.min(1, box.clientWidth / natural));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(box);
    return () => ro.disconnect();
  }, [natural]);
  return (
    <div className="nf-fitbox" ref={ref}>
      <div style={{ zoom }}>{children}</div>
    </div>
  );
}

function DeviceBox({ name, natural, fit: f, children }) {
  return (
    <div className="dev">
      <h3 className="text-lg font-extrabold text-slate-950 mb-1">{name}</h3>
      <FitBox natural={natural}>{children}</FitBox>
      <p className="text-sm text-slate-600 mt-2">
        <Where part="Title" r={f.t} />; <Where part="message" r={f.b} />.
      </p>
    </div>
  );
}

function CutView({ text, r, label }) {
  const cps = Array.from(text.replace(/\s+/g, " ").trim());
  return (
    <div className="nf-cutview">
      <span className="sr-only">{label}: </span>
      {!cps.length ? (
        "(empty)"
      ) : (
        <>
          {cps.slice(0, r.shown).join("")}
          {r.cut && (
            <>
              <span className="snip" aria-hidden="true" />
              <span className="sr-only"> (cut here) </span>
              <span className="gone">{cps.slice(r.shown).join("")}</span>
            </>
          )}
        </>
      )}
    </div>
  );
}

function AndroidCard({ app, t, b }) {
  return (
    <div className="ncard">
      <div className="ic" />
      <div className="tx">
        <div className="hdr">{app} · now</div>
        <div className="t">{t}</div>
        <div className="b">{b}</div>
      </div>
    </div>
  );
}

const Status = () => (
  <div className="status" aria-hidden="true">
    <span>9:41</span>
    <span>5G 100%</span>
  </div>
);

function Preview() {
  const [title, setTitle] = useState("Black Friday starts now");
  const [body, setBody] = useState(
    "40% off everything in the app until midnight, plus free delivery on orders over 30 euro. Your favourites are waiting in your bag."
  );
  const [app, setApp] = useState("Your App");
  const [fontsReady, setFontsReady] = useState(0);
  const used = useRef(false);

  useEffect(() => {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setFontsReady((n) => n + 1));
  }, []);

  const fits = useMemo(() => {
    const out = {};
    Object.keys(SURF).forEach((k) => {
      out[k] = { t: fit(title, SURF[k].title), b: fit(body, SURF[k].body) };
    });
    return out;
    // fontsReady: re-measure once web fonts have loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, body, fontsReady]);

  const onInput = (setter) => (e) => {
    setter(e.target.value);
    if (!used.current) {
      used.current = true;
      count("preview");
    }
  };
  const appName = app.trim() || "App";
  const aria = (k) => `${SURF[k].name} preview. ${fits[k].t.text}. ${fits[k].b.text}`;

  return (
    <ToolShell
      title="Push notification preview and truncation check (iOS and Android)"
      description="Type a push notification title and message and see roughly how it looks on the iPhone lock screen, an Android heads-up and the Android notification shade, and where each one cuts it off. Free, runs in your browser."
      path="/tools/preview"
      wide
    >
      <ToolHero lead="Type a title and message and see roughly how they look on the iPhone lock screen, an Android heads-up and the Android notification shade, and where each one cuts them off.">
        Push preview &amp; <span className="nf-grad">truncation check</span>
      </ToolHero>

      <Card as="form" noValidate onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="pv-title" className={labelClass}>
          Title
        </label>
        <input id="pv-title" type="text" maxLength={200} autoComplete="off" className={inputClass} value={title} onChange={onInput(setTitle)} />
        <label htmlFor="pv-body" className={`${labelClass} mt-4`}>
          Message
        </label>
        <textarea id="pv-body" maxLength={600} autoComplete="off" rows={3} className={`${inputClass} resize-y min-h-[92px]`}
          value={body} onChange={onInput(setBody)} />
        <label htmlFor="pv-app" className={`${labelClass} mt-4`}>
          App name <span className="font-medium text-slate-600">(shown on Android)</span>
        </label>
        <input id="pv-app" type="text" maxLength={40} autoComplete="off" className={inputClass} value={app} onChange={onInput(setApp)} />
        <p className="text-sm text-slate-600 mt-2.5">The previews update as you type.</p>
        <PrivateNote>
          <strong>Your push stays in your browser.</strong> Nothing you type is sent to us or stored; we only count,
          anonymously, that the preview was used.
        </PrivateNote>
      </Card>

      <Card aria-labelledby="pv-h">
        <h2 id="pv-h" className="text-xl sm:text-2xl font-extrabold text-slate-950">
          How it looks
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          All limits are <strong className="text-slate-900">approximate</strong>. Phones differ in screen size, font, text size
          settings and OS version, and neither Apple nor Google publishes a fixed character limit. Use this as a guide, then test
          on a real phone.
        </p>
        <div className="nf-devices">
          <DeviceBox name={SURF.ios.name} natural={390} fit={fits.ios}>
            <div className="nf-screen nf-ios" role="img" aria-label={aria("ios")}>
              <div className="clock" aria-hidden="true">9:41</div>
              <div className="date" aria-hidden="true">Friday 27 November</div>
              <div className="note">
                <div className="ic" />
                <div className="tx">
                  <div className="row1">
                    <div className="t">{fits.ios.t.text}</div>
                    <div className="when">now</div>
                  </div>
                  <div className="b">{fits.ios.b.text}</div>
                </div>
              </div>
            </div>
          </DeviceBox>
          <DeviceBox name={SURF.hu.name} natural={412} fit={fits.hu}>
            <div className="nf-screen nf-and nf-headsup" role="img" aria-label={aria("hu")}>
              <Status />
              <AndroidCard app={appName} t={fits.hu.t.text} b={fits.hu.b.text} />
              <div className="app" aria-hidden="true">
                <div />
                <div />
                <div />
              </div>
            </div>
          </DeviceBox>
          <DeviceBox name={SURF.sc.name} natural={412} fit={fits.sc}>
            <div className="nf-screen nf-and nf-shade" role="img" aria-label={aria("sc")}>
              <Status />
              <div className="tiles" aria-hidden="true">
                <div />
                <div />
                <div />
                <div />
              </div>
              <AndroidCard app={appName} t={fits.sc.t.text} b={fits.sc.b.text} />
            </div>
          </DeviceBox>
          <DeviceBox name={SURF.se.name} natural={412} fit={fits.se}>
            <div className="nf-screen nf-and nf-shade" role="img" aria-label={aria("se")}>
              <Status />
              <AndroidCard app={appName} t={fits.se.t.text} b={fits.se.b.text} />
            </div>
          </DeviceBox>
        </div>
        <h3 className="text-lg font-extrabold text-slate-950 mt-6">Where it gets cut</h3>
        <p className="text-sm text-slate-600">
          The marker shows where the shortest view (Android collapsed) stops; struck-through text is hidden there.
        </p>
        <CutView text={title} r={fits.sc.t} label="Title cut point" />
        <CutView text={body} r={fits.sc.b} label="Message cut point" />
        <Caveat>
          Directional only: modelled on an iPhone 14-class screen (390 pt) and a Pixel-class screen (412 dp) at default text
          size, with the system font this browser has. Put the offer and the product in the first 40 or so characters; that part
          shows everywhere.
        </Caveat>
      </Card>

      <ToolFooter current="preview" page="/tools/preview" />
    </ToolShell>
  );
}

export default Preview;
