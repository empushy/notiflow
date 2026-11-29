// /tools/emoji: which emoji in a pasted push are common, uncommon or rare in retail pushes, with rendering notes.
// Data: /tools/data/emoji.json from insights: {population, emoji: {char: {share, rank_bucket}}, note}.
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Banner, Bar, Card, Caveat, Msg, PrivateNote, ToolFooter, ToolHero, ToolShell, btnPrimary, inputClass, labelClass,
} from "../../components/tools/ToolParts";
import { count, directional, isDemo, loadData, pctText, publicNote, reveal, useToolData } from "../../utils/tools/toolsCore";

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

function graphemes(s) {
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    return Array.from(new Intl.Segmenter("en", { granularity: "grapheme" }).segment(s), (x) => x.segment);
  }
  // Fallback: emoji ZWJ sequences, flags, keycaps, or single code points.
  return (
    s.match(/\p{Regional_Indicator}{2}|(?:\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]*(?:\u200D\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]*)*)|[\s\S]/gu) || []
  );
}
const bare = (s) => s.replace(/\uFE0F/g, "");
// emoji.json keys are single code points with U+FE0F and U+200D removed and skin tones ignored; flags stay as
// pairs. So a joined emoji (e.g. woman + laptop) is looked up part by part.
function parts(g) {
  const s = g.replace(/[\uFE0F\u200D\u20E3]|[\u{1F3FB}-\u{1F3FF}]/gu, "");
  if (/^\p{Regional_Indicator}{2}$/u.test(s)) return [s];
  return Array.from(s).filter((c) => EMOJI_RE.test(c));
}
const isPlainArrow = (g) => /^[\u2190-\u21FF]$/.test(g); // insights doesn't count text arrows as emoji
const codepoints = (g) => Array.from(g).map((c) => "U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")).join(" ");
function notes(g) {
  const out = [], cps = Array.from(g);
  if (/\u200D/.test(g)) out.push(`Joined from ${cps.filter((c) => EMOJI_RE.test(c)).length} emoji. Older phones may show the parts side by side.`);
  if (/[\u{1F3FB}-\u{1F3FF}]/u.test(g)) out.push("Has a skin tone. Some older Android phones show the tone as a separate swatch.");
  if (/\p{Regional_Indicator}/u.test(g)) out.push("A flag. Windows shows flags as two letters; phones show the flag.");
  if (cps.length === 1 && !/\p{Emoji_Presentation}/u.test(g)) out.push("No emoji style marker (U+FE0F), so some phones may show it as a plain black-and-white symbol.");
  if (/\u20E3/.test(g)) out.push("A keycap. Renders well on recent phones; check older Android.");
  return out;
}
// Buckets from insights: common = in 1% or more of retail pushes, uncommon = 0.1% to 1%, rare = under 0.1%
// (an emoji not in the file was seen in fewer than 5 pushes or from a single app: rare).
function bucketOf(hit) {
  if (!hit) return "rare";
  const s = String(hit.rank_bucket || "").toLowerCase();
  if (s === "common" || s === "uncommon" || s === "rare") return s;
  return hit.share >= 0.01 ? "common" : hit.share >= 0.001 ? "uncommon" : "rare";
}
const BUCKET_TEXT = { common: "Common in retail pushes", uncommon: "Uncommon in retail pushes", rare: "Rare in retail pushes" };

function EmojiCheck() {
  const { data: E, error } = useToolData(() => loadData("emoji.json"));
  const idx = useMemo(() => {
    if (!E) return null;
    const MAP = {};
    let maxShare = 0;
    Object.keys(E.emoji || {}).forEach((k) => {
      MAP[k] = E.emoji[k];
      if (!MAP[bare(k)]) MAP[bare(k)] = E.emoji[k];
      if (E.emoji[k].share > maxShare) maxShare = E.emoji[k].share;
    });
    const top = Object.keys(E.emoji || {}).sort((a, b) => E.emoji[b].share - E.emoji[a].share).slice(0, 10);
    return { MAP, maxShare, top };
  }, [E]);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState(null);
  const [found, setFound] = useState(null);
  const tRef = useRef(null);
  const resultsRef = useRef(null);
  const demoRan = useRef(false);

  const lookup = (g) => (idx && (idx.MAP[g] || idx.MAP[bare(g)])) || null;

  const check = (value) => {
    setMsg(null);
    if (!idx) return;
    const seen = new Set(), list = [];
    graphemes(value).forEach((g) => {
      if (!EMOJI_RE.test(g) || isPlainArrow(g) || seen.has(bare(g))) return;
      seen.add(bare(g));
      list.push(g);
    });
    if (!list.length) {
      setMsg({ text: value.trim() ? "No emoji found in that text." : "Paste a push first.", err: true });
      tRef.current && tRef.current.focus();
      return;
    }
    setFound(list);
    count("emoji");
  };

  useEffect(() => {
    if (!idx || !isDemo() || demoRan.current) return;
    demoRan.current = true;
    const v = "🔥 Black Friday is here! 40% off everything 🛍\uFE0F ❤ 🧦 👩\u200D💻 🇮🇪";
    setText(v);
    check(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  useEffect(() => {
    if (found) reveal(resultsRef.current);
  }, [found]);

  const caveat = E
    ? directional({
        what: "retail pushes",
        period: E.period,
        note:
          (E.population ? `Population: ${String(E.population).replace(/\.$/, "")}. ` : "") +
          (publicNote(E.note) || "Counts show what we tracked, not every push every app sent."),
      })
    : null;

  return (
    <ToolShell
      title="Emoji check for push notifications"
      description="Paste a push notification and see which of its emoji are common or rare in retail pushes, and which may render differently on some phones. Free, runs in your browser."
      path="/tools/emoji"
    >
      <ToolHero lead="Paste a push. See which of its emoji are common or rare in retail pushes, and which may look different on some phones.">
        Emoji <span className="nf-grad">check</span>
      </ToolHero>
      <Banner text={E && E.synthetic ? "Preview: these are sample numbers, not real data yet." : ""} />

      <Card
        as="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          check(text);
        }}
      >
        <label htmlFor="emo-text" className={labelClass}>
          Your push (title and message)
        </label>
        <textarea id="emo-text" ref={tRef} maxLength={800} autoComplete="off" rows={3}
          placeholder={"e.g. 🔥 Black Friday is here! 40% off everything 🛍\uFE0F"} className={`${inputClass} resize-y min-h-[92px]`}
          value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className={`${btnPrimary} mt-5`} disabled={!idx}>
          {!idx && !error ? "Loading..." : "Check my emoji"}
        </button>
        <Msg msg={error ? { text: "Sorry, the emoji data didn't load. Please refresh the page.", err: true } : msg} />
        <PrivateNote>
          <strong>Your push stays in your browser.</strong> Nothing you paste is sent to us or stored; we only count,
          anonymously, that the check was used.
        </PrivateNote>
        {idx && (
          <p className="text-sm text-slate-600 mt-3">
            The most used emoji in retail pushes:{" "}
            <span className="nf-topemo" role="img" aria-label={`most used emoji: ${idx.top.join(" ")}`}>
              {idx.top.join(" ")}
            </span>
          </p>
        )}
      </Card>

      {found && (
        <Card ref={resultsRef} tabIndex={-1} aria-labelledby="emo-results-h" className="focus:outline-none">
          <h2 id="emo-results-h" className="text-xl sm:text-2xl font-extrabold text-slate-950 mb-2">
            Your emoji
          </h2>
          <ul>
            {found.map((g) => {
              const ps = parts(g);
              const hit = lookup(g) || (ps.length === 1 ? lookup(ps[0]) : null);
              const ns = notes(g);
              return (
                <li key={g} className="grid grid-cols-[56px_1fr] gap-3 py-3.5 border-b border-slate-200 last:border-b-0">
                  <div className="nf-glyph" aria-hidden="true">
                    {g}
                  </div>
                  <div>
                    <span className="sr-only">{g}: </span>
                    {hit || ps.length < 2 ? (
                      <>
                        <strong className="text-slate-950">{BUCKET_TEXT[bucketOf(hit)]}</strong>
                        {hit ? (
                          <>
                            <Bar fill={Math.max(2, Math.round((hit.share / (idx.maxShare || 1)) * 100))} />
                            <div className="text-sm text-slate-600">In {pctText(hit.share)} of the retail pushes NotiFlow saw.</div>
                          </>
                        ) : (
                          <div className="text-sm text-slate-600">
                            Seen in very few retail pushes, if any. It stands out, but check it means what you think on every platform.
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <strong className="text-slate-950">A joined emoji; its parts in retail pushes:</strong>
                        <ul className="list-disc pl-5 mt-1.5 text-sm text-slate-600">
                          {ps.map((p) => {
                            const h2 = lookup(p);
                            return (
                              <li key={p}>
                                {p} {bucketOf(h2)}
                                {h2 ? ` (${pctText(h2.share)} of retail pushes)` : ""}
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                    <div className="font-mono text-[13px] text-slate-600">{codepoints(g)}</div>
                    {ns.length > 0 && (
                      <ul className="list-disc pl-5 mt-1.5 text-sm text-slate-600">
                        {ns.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-slate-600 mt-2">
            <strong className="text-slate-900">Common</strong> = in 1% or more of retail pushes.{" "}
            <strong className="text-slate-900">Uncommon</strong> = 0.1% to 1%. <strong className="text-slate-900">Rare</strong> = under
            0.1%, or too few to list.
          </p>
          <p className="text-sm text-slate-600 mt-2">
            Shown in your own device's emoji font. Apple, Google, Samsung and Microsoft each draw emoji differently, so check the
            ones that matter on a real phone.
          </p>
          <Caveat>{caveat}</Caveat>
        </Card>
      )}
      {!found && <Caveat>{caveat}</Caveat>}

      <ToolFooter current="emoji" page="/tools/emoji" />
    </ToolShell>
  );
}

export default EmojiCheck;
