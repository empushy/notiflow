"""Build the small, redacted JSON snapshot behind /this-week, /brand/<slug>, /alerts and /tracker.

    python build_snapshot.py --out push-snapshot.json            # fetch the last 31 days from Firebase
    python build_snapshot.py --cache RAW_DUMP.json --out x.json   # use a raw archive dump instead (no key needed)
    python build_snapshot.py --demo --out push-snapshot.sample.json   # synthetic demo data, no real brands

Env (names only): FIREBASE_EMULATOR_KEY = path to the service-account JSON (never printed);
PUSH_FEATURES_DIR = folder holding the insights team's push_features.py + bf_data.py
(default: <repo>/../hub/team/insights). Needs pandas, requests, google-auth.

Redaction and quoting rules are NOT implemented here: they come from push_features (scrub, is_quotable,
frame_from_snapshot, leaks). Personalised pushes are counted but never quoted. The output never contains
package ids; the build fails if it would.
"""
import argparse, json, os, random, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_PF = HERE.parents[2] / "hub" / "team" / "insights"

SCHEMA = 2                     # 2 (2026-11-28): adds brand_pages[*].public_page/hours/active_days/last_push/category/offers.max_pct_off,
                               # quote "at" (ISO, Dublin) and the "tracker" block. Additive: schema-1 readers still work.
WEEK_DAYS = 7
BRAND_DAYS = 30
BRAND_MIN_PUSHES = 20          # brand pages only for apps with 20+ pushes in 30 days
WEEK_EXAMPLES = 6
BRAND_RECENT = 5               # the public /brand page shows this many
# /tracker: a brand is offered only with enough data to read a pattern from (documented in docs/tracker.md)
TRACKER_MIN_PUSHES = 10        # pushes in the last 30 days (about 2-3 a week)
TRACKER_MIN_ACTIVE_DAYS = 7    # ...spread over at least 7 different days (not one burst)
TRACKER_MAX_SILENT_DAYS = 7    # ...and at least one push in the last 7 days (still live)
TRACKER_RECENT = 10            # latest pushes kept per brand for the tracker timeline
CAVEAT = ("Counts are pushes observed by NotiFlow. Brands segment and personalise sends, so treat volumes "
          "as directional, not a brand's total output.")
NAME_OVERRIDE = {"com.boots.flagshiproi.android": "Boots Ireland"}
# Coverage is described by category, never by a count of apps.
CATEGORY = {
    "Fashion": ["ASOS", "boohoo", "boohooMAN", "PrettyLittleThing", "New Look", "Next", "Urban Outfitters",
                "Pull&Bear", "Hollister", "JACK & JONES", "VERO MODA", "ONLY", "Forever 21", "River Island",
                "END.", "Zalando", "Zara", "SHEIN"],
    "Marketplaces": ["Temu", "AliExpress", "eBay", "Etsy", "Depop"],
    "Sports": ["JD Sports", "Sports Direct", "Nike"],
    "Beauty and health": ["Lookfantastic", "The Perfume Shop", "Boots", "Boots Ireland", "Holland & Barrett", "FOREO"],
    "Home and department stores": ["John Lewis", "Wayfair", "Zara Home"],
}
CATEGORY_OF = {b: c for c, bs in CATEGORY.items() for b in bs}
PKG_RX = re.compile(r"\bcom\.[a-z0-9_]+\.[a-z0-9_.]+|\b[a-z]{2,}\.[a-z0-9_]+\.android\b", re.I)


def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower().replace("&", "and")).strip("-")


def fetch_firebase(days):
    import requests
    from google.oauth2 import service_account
    from google.auth.transport.requests import Request
    creds = service_account.Credentials.from_service_account_file(os.environ["FIREBASE_EMULATOR_KEY"], scopes=[
        "https://www.googleapis.com/auth/firebase.database", "https://www.googleapis.com/auth/userinfo.email"])
    creds.refresh(Request())
    start_ms = int((datetime.now(timezone.utc) - timedelta(days=days)).timestamp() * 1000)
    r = requests.get("https://empushy-emulator.firebaseio.com/archive/fBH3JoQDjZegNio4gYH99hTDS872.json",
                     timeout=600, headers={"Authorization": f"Bearer {creds.token}"},
                     params={"orderBy": json.dumps("$key"), "startAt": json.dumps(str(start_ms))})
    r.raise_for_status()
    return r.json() or {}


def _quote(r, brand=None):
    import push_features as pf
    q = {"when": f"{r.dublin:%a %d %b %H:%M}", "at": f"{r.dublin:%Y-%m-%dT%H:%M}",
         "title": pf.show(r.title), "body": pf.show(r.body)}
    if brand:
        q["brand"] = brand
    return q


def _safe(q):
    import push_features as pf
    t = f"{q['title']} {q['body']}"
    return not pf.leaks(t) and not PKG_RX.search(t)


def build(snap):
    import pandas as pd
    import bf_data
    import push_features as pf

    names = {**bf_data.RETAIL, **NAME_OVERRIDE}
    df, asof, privacy = pf.frame_from_snapshot(snap, list(names), names=names)
    if not len(df):
        raise SystemExit("no tracked pushes in the input")
    asof_local = pd.Timestamp(asof).tz_localize("UTC").tz_convert("Europe/Dublin")
    end = asof_local.tz_localize(None).normalize()

    def days(n):
        return pd.date_range(end - timedelta(days=n - 1), end)

    out = {
        "schema": SCHEMA,
        "generated_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
        "data_to": f"{asof_local:%Y-%m-%d %H:%M} Dublin",
        "caveat": CAVEAT,
        "demo": False,
    }

    # ---- this week
    wd = days(WEEK_DAYS)
    w = df[df["date"] >= wd[0]]
    brands = []
    for app, g in w.groupby("app"):
        per = g.groupby("date").size().reindex(wd, fill_value=0)
        brands.append({"name": app, "slug": slugify(app), "pushes": int(len(g)), "per_day": [int(v) for v in per]})
    brands.sort(key=lambda b: -b["pushes"])
    examples = []
    for b in brands:  # up to 2 per brand, busiest brands first
        g = w[w["app"] == b["name"]]
        examples += [q | {"brand": b["name"]} for q in pf.quotes(g, 2, prefer=("offer",)) if _safe(q)]
    out["week"] = {
        "from": f"{wd[0]:%Y-%m-%d}", "to": f"{wd[-1]:%Y-%m-%d}", "days": [f"{d:%Y-%m-%d}" for d in wd],
        "pushes": int(len(w)), "brands": brands,
        "hours": [int(v) for v in w.groupby("hour").size().reindex(range(24), fill_value=0)],
        "examples": examples[:WEEK_EXAMPLES],
        "personalised_not_quoted": int((~w["quotable"]).sum()),
    }

    # ---- brand pages (30 days). public_page = 20+ pushes (the public /brand page); entries with fewer
    # pushes exist only for the signed-in /tracker, which uses its own threshold (see tracker_block).
    bd = days(BRAND_DAYS)
    m = df[df["date"] >= bd[0]]
    pages = {}
    for app, g in m.groupby("app"):
        if len(g) < min(BRAND_MIN_PUSHES, TRACKER_MIN_PUSHES):
            continue
        per = g.groupby("date").size().reindex(bd, fill_value=0)
        pct = g["pct"].dropna().astype(int).value_counts()
        recent = g[g["quotable"]].drop_duplicates("text").tail(TRACKER_RECENT * 2)
        recent = [q for q in (_quote(r) for r in recent.itertuples()) if _safe(q)][-TRACKER_RECENT:][::-1]
        hours = g.groupby("hour").size().sort_values(ascending=False)
        last = g["dublin"].max()
        pages[slugify(app)] = {
            "name": app, "slug": slugify(app), "category": CATEGORY_OF.get(app, "Other retail"),
            "public_page": len(g) >= BRAND_MIN_PUSHES, "pushes": int(len(g)),
            "days": [f"{d:%Y-%m-%d}" for d in bd], "per_day": [int(v) for v in per],
            "busiest_hours": [int(h) for h in hours.index[:3]],
            "hours": [int(v) for v in g.groupby("hour").size().reindex(range(24), fill_value=0)],
            "active_days": int((per > 0).sum()),
            "last_push": f"{last:%Y-%m-%dT%H:%M}",
            "offers": {
                "with_pct_off": int(g["has_pct"].sum()), "free_delivery": int(g["freedel"].sum()),
                "promo_code": int(g["code"].sum()),
                "max_pct_off": int(pct.index.max()) if len(pct) else None,
                "top_pct_off": [{"pct": int(p), "pushes": int(n)} for p, n in pct.head(3).items()],
            },
            "recent": recent,
            "personalised_not_quoted": int((~g["quotable"]).sum()),
        }
    out["brand_pages"] = pages
    out["tracker"] = tracker_block(pages, end)
    out["alert_brands"] = sorted({b["name"] for b in brands} | {p["name"] for p in pages.values() if p["public_page"]})
    return out


def tracker_block(pages, end):
    """Which brand pages are eligible for /tracker. Sorted by name, never by volume (no leaderboards)."""
    cutoff = f"{end - timedelta(days=TRACKER_MAX_SILENT_DAYS - 1):%Y-%m-%d}"
    ok = [p for p in pages.values()
          if p["pushes"] >= TRACKER_MIN_PUSHES and p["active_days"] >= TRACKER_MIN_ACTIVE_DAYS
          and p["last_push"][:10] >= cutoff]
    ok.sort(key=lambda p: p["name"].lower())
    return {
        "brands": [p["slug"] for p in ok],
        "categories": sorted({p["category"] for p in ok}),
        "rule": {"days": BRAND_DAYS, "min_pushes": TRACKER_MIN_PUSHES, "min_active_days": TRACKER_MIN_ACTIVE_DAYS,
                 "max_silent_days": TRACKER_MAX_SILENT_DAYS},
        "max_brands": 4,
    }


def demo():
    """Synthetic snapshot in the same schema: invented brands and pushes, for reviewing layouts."""
    rnd = random.Random(7)
    end = datetime(2026, 11, 27)
    wd = [end - timedelta(days=i) for i in range(WEEK_DAYS - 1, -1, -1)]
    bd = [end - timedelta(days=i) for i in range(BRAND_DAYS - 1, -1, -1)]
    lines = [("Weekend edit", "New arrivals just landed. Shop the edit."),
             ("Up to 50% off", "Our biggest sale of the season is on now."),
             ("Free delivery today", "No minimum spend, today only."),
             ("Gift ideas under 20", "Wrapped and ready for Christmas."),
             ("Extra 10% with code", "Use code DEMO10 at checkout.")]
    specs = [("Demo Fashion", 34), ("Demo Marketplace", 21), ("Demo Beauty", 6), ("Demo Home", 2)]
    brands, examples, pages = [], [], {}
    for i, (name, n7) in enumerate(specs):
        per = [0] * WEEK_DAYS
        for _ in range(n7):
            per[rnd.randrange(WEEK_DAYS)] += 1
        brands.append({"name": name, "slug": slugify(name), "pushes": n7, "per_day": per})
        if i < 3:
            for t, b in lines[i:i + 2]:
                examples.append({"brand": name, "when": f"{wd[rnd.randrange(7)]:%a %d %b} {rnd.randrange(8, 21):02d}:00",
                                 "title": t, "body": b})
        if i < 3:  # Demo Home stays below the brand-page / tracker threshold
            per30 = [rnd.randint(0, 9) for _ in bd]
            per30[-1] = max(per30[-1], 1)
            hrs = [0] * 24
            for _ in range(sum(per30)):
                hrs[rnd.choice([8, 9, 9, 12, 13, 17, 19, 19, 20, 21][i:] or [9])] += 1
            busiest = sorted(range(24), key=lambda h: -hrs[h])[:3]
            pages[slugify(name)] = {
                "name": name, "slug": slugify(name), "category": ["Fashion", "Marketplaces", "Beauty and health"][i],
                "public_page": True, "pushes": sum(per30),
                "days": [f"{d:%Y-%m-%d}" for d in bd], "per_day": per30, "busiest_hours": busiest,
                "hours": hrs, "active_days": sum(1 for v in per30 if v), "last_push": f"{bd[-1]:%Y-%m-%d}T09:0{i}",
                "offers": {"with_pct_off": 18, "free_delivery": 7, "promo_code": 4, "max_pct_off": 60,
                           "top_pct_off": [{"pct": 50, "pushes": 6}, {"pct": 30, "pushes": 4}, {"pct": 20, "pushes": 3}]},
                "recent": [{"when": f"{bd[-1 - 2 * k]:%a %d %b} 09:0{i}", "at": f"{bd[-1 - 2 * k]:%Y-%m-%d}T09:0{i}",
                            "title": t, "body": b} for k, (t, b) in enumerate(lines[i:] + lines[:i])],
                "personalised_not_quoted": 5,
            }
    hours = [0] * 24
    for b in brands:
        for _ in range(b["pushes"]):
            hours[rnd.choice([8, 9, 9, 12, 13, 17, 19, 19, 20, 21])] += 1
    return {
        "schema": SCHEMA, "generated_utc": "2026-11-27T06:00Z", "data_to": "2026-11-27 05:59 Dublin",
        "caveat": CAVEAT, "demo": True,
        "week": {"from": f"{wd[0]:%Y-%m-%d}", "to": f"{wd[-1]:%Y-%m-%d}", "days": [f"{d:%Y-%m-%d}" for d in wd],
                 "pushes": sum(b["pushes"] for b in brands), "brands": brands, "hours": hours,
                 "examples": examples[:WEEK_EXAMPLES], "personalised_not_quoted": 9},
        "brand_pages": pages,
        "tracker": tracker_block(pages, end),
        "alert_brands": sorted(b["name"] for b in brands),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--cache", help="raw archive dump (dict of epoch-ms key -> record)")
    ap.add_argument("--demo", action="store_true")
    a = ap.parse_args()
    if a.demo:
        snap = demo()
    else:
        sys.path.insert(0, os.environ.get("PUSH_FEATURES_DIR", str(DEFAULT_PF)))
        raw = json.load(open(a.cache, encoding="utf-8")) if a.cache else fetch_firebase(BRAND_DAYS + 1)
        snap = build(raw)
    text = json.dumps(snap, ensure_ascii=False, indent=1)
    if PKG_RX.search(text):
        raise SystemExit("refusing to write: a package id is in the output")
    Path(a.out).write_text(text, encoding="utf-8")
    w = snap["week"]
    print(f"wrote {a.out}: {w['pushes']} pushes in 7 days, {len(w['brands'])} brands, "
          f"{sum(p.get('public_page', True) for p in snap['brand_pages'].values())} brand pages, {len(snap['tracker']['brands'])} tracker brands, "
          f"{len(w['examples'])} examples")


if __name__ == "__main__":
    main()
