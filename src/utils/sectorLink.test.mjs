// node --test src/utils/sectorLink.test.mjs
// R9 (UI/UX audit 2026-12-29): a sector deep link (/explore/when?sector=retail) must never resolve to all-market data,
// signed in or out. Pure helpers in utils/explore.js; the page wiring is in pages/explore/Explore.jsx and
// components/explore/Sections.jsx (Loadable's sector check).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { askedSector, readFilters, sectorLinkState, sectorServed, signedOutView } from "./explore.js";
import { isComingSoon } from "./marketList.js";

const META = {
  default_window: "8w",
  windows: {
    "2w": { markets: [{ key: "retail", label: "Shopping & beauty" }, { key: "web", label: "Web push (browser)" }] },
    "8w": {
      markets: [
        { key: "books", label: "Books & comics" }, { key: "games", label: "Games" }, { key: "retail", label: "Shopping & beauty" },
        { key: "news", label: "News & weather" }, { key: "web", label: "Web push (browser)" },
      ],
    },
  },
};

test("askedSector reads the link's sector, old ?market= too, never an email country or web", () => {
  assert.equal(askedSector("?sector=retail"), "retail");
  assert.equal(askedSector("?sector=Retail&window=8w"), "retail");
  assert.equal(askedSector("?market=news"), "news");
  assert.equal(askedSector("?market=FR"), "");
  assert.equal(askedSector(""), "");
  assert.equal(askedSector("?sector=all"), "");
  assert.equal(askedSector("?channel=web&sector=retail"), "");
  assert.equal(askedSector("?sector=%3Cscript%3E"), "");
});

test("signed out, a sector link keeps its sector (no all-market fallback)", () => {
  for (const s of ["retail", "news", "books", "games"]) {
    const asked = readFilters(`?sector=${s}`, META);
    const v = signedOutView(asked, META);
    assert.equal(v.filters.market, s, s);
    assert.equal(v.locked, false, `${s}: a sector alone opens no sign-up sheet`);
  }
  // a locked window or brand still opens the sheet, and the sector stays
  const w = signedOutView(readFilters("?sector=retail&window=2w", META), META);
  assert.equal(w.locked, true);
  assert.equal(w.filters.window, "8w");
  assert.equal(w.filters.market, "retail");
  const b = signedOutView(readFilters("?sector=news&brand=bbc", META), META);
  assert.deepEqual([b.locked, b.filters.market, b.filters.brand], [true, "news", ""]);
  // web push is a channel open signed out (2026-12-31): no sheet, the web channel stays
  const web = signedOutView(readFilters("?channel=web", META), META);
  assert.deepEqual([web.locked, web.filters.channel], [false, "web"]);
  // web push with a look-back still opens the sheet and keeps the channel
  const web4 = signedOutView(readFilters("?channel=web&window=2w", META), META);
  assert.deepEqual([web4.locked, web4.filters.channel, web4.filters.window], [true, "web", "8w"]);
  // the open view stays open
  assert.deepEqual(signedOutView(readFilters("", META), META), { filters: readFilters("", META), locked: false });
});

test("a sector the window lacks, or a coming-soon one, is a note, never the all-market view", () => {
  const f = (q) => readFilters(q, META);
  assert.equal(sectorLinkState("", f(""), isComingSoon), "ok");
  assert.equal(sectorLinkState("retail", f("?sector=retail"), isComingSoon), "ok");
  // readFilters drops an unknown sector to "all": the link state catches it
  assert.equal(f("?sector=travel").market, "all");
  assert.equal(sectorLinkState("travel", f("?sector=travel"), isComingSoon), "missing");
  assert.equal(sectorLinkState("books", f("?sector=books&window=2w"), isComingSoon), "missing");
  // persona re-run 2026-12-29: Games and Health & fitness are live wherever the API has them
  assert.equal(sectorLinkState("games", f("?sector=games"), isComingSoon), "ok");
  assert.equal(sectorLinkState("lifestyle", f("?sector=lifestyle"), isComingSoon), "missing");   // not in this META
  // flag off (no coming-soon check): games with figures is ok
  assert.equal(sectorLinkState("games", f("?sector=games")), "ok");
});

test("sectorServed: only an answer cut to the sector asked for is drawn under its name", () => {
  const body = (sector, market = "all") => ({ filters: { applied: { sector, market } }, market });
  assert.equal(sectorServed("all", body("all")), true);
  assert.equal(sectorServed("retail", body("retail")), true);
  assert.equal(sectorServed("retail", body("all")), false);          // all-market figures under a sector: never
  assert.equal(sectorServed("retail", body("news")), false);
  assert.equal(sectorServed("retail", { market: "retail" }), true);   // older builds: the top-level market
  assert.equal(sectorServed("retail", { market: "all" }), false);
  assert.equal(sectorServed("retail", {}), false);
  assert.equal(sectorServed("retail", null), false);
  // sector skipped by the API (not applied) echoes "all": not served
  assert.equal(sectorServed("retail", { filters: { applied: { sector: "all" }, not_applied: [{ filter: "sector" }] } }), false);
});

test("the page wires it: signedOutView in Explore, sector check in Loadable for When and Tone", () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  const page = read("../pages/explore/Explore.jsx");
  assert.match(page, /signedOutView\(/);
  assert.match(page, /sectorLinkState\(/);
  assert.doesNotMatch(page, /openFilters\(asked/);
  const sections = read("../components/explore/Sections.jsx");
  assert.match(sections, /sectorServed\(sector\.key, state\.data\)/);
  assert.equal((sections.match(/sector=\{askedSectorOf\(filters, label\)\}/g) || []).length, 2);
});
