// /home "start here" panel (ux.md change 3, MINIMAL.md): one row of three short cards, the first leading to the
// tracker. One pink button (card 1); the others are text links. No counts.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { btn, type } from "../ui/tokens";
import { TRACKER, TRACKER_BILLING, WATCHLIST } from "../../flags.js";
import { TRACKER_BUY_URL } from "../../constants.js";
import { fetchTrackerMe } from "../../utils/tracker";

const SAMPLE_URL = "https://www.empushy.com/tracker#sample";

function Card({ title, body, children }) {
  return (
    <li className="flex flex-col gap-3 border-l-4 border-pink-500 pl-4">
      <p className="font-semibold text-slate-900">{title}</p>
      <p className="text-sm text-slate-600">{body}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2">{children}</div>
    </li>
  );
}

export default function StartHere({ getToken }) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!TRACKER) return undefined;
    let alive = true;
    fetchTrackerMe(getToken)
      .then((me) => alive && setActive(Boolean(me?.access)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [getToken]);

  return (
    <section aria-labelledby="start-h" className="mx-auto mb-12 max-w-7xl px-4 sm:px-6 lg:px-8">
      <h1 id="start-h" className={type.appH1}>
        Start here
      </h1>
      <ul className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
        {active ? (
          <Card title="Your tracker" body="Updated every morning.">
            <Link to="/tracker" className={btn.primary}>
              Open tracker
            </Link>
            <Link to="/tracker/digest" className={`${btn.link} text-sm`}>
              Preview Monday's email
            </Link>
          </Card>
        ) : (
          <Card title="Your market, every Monday." body="A two-page digest of what your market pushed last week. €99 a month.">
            {TRACKER_BILLING ? (
              <Link to="/pricing" className={btn.primary}>
                See the tracker
              </Link>
            ) : (
              <a href={TRACKER_BUY_URL} className={btn.primary}>
                See the tracker
              </a>
            )}
            <a href={SAMPLE_URL} className={`${btn.link} text-sm`}>
              See a sample
            </a>
          </Card>
        )}
        <Card title="Find any push." body="Search tracked push text by brand, category and date.">
          <Link to="/search" className={`${btn.link} text-sm`}>
            Search pushes →
          </Link>
        </Card>
        {active && WATCHLIST ? (
          <Card title="Watchlist" body="Up to five brands, with alerts when something starts.">
            <Link to="/watchlist" className={`${btn.link} text-sm`}>
              Open watchlist →
            </Link>
          </Card>
        ) : (
          <Card title="Free tools." body="Decode an offer, preview the cut-off, check emoji.">
            <Link to="/tools" className={`${btn.link} text-sm`}>
              Open tools →
            </Link>
          </Card>
        )}
      </ul>
    </section>
  );
}
