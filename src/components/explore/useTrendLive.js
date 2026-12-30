// Is Explore > Trending / Mentions live? The flags (on by default) AND a build the API serves (probeTrendLive).
// { trending, mentions }: false while the probe runs, when a flag is "0", the API has the feature off or no build yet,
// so tabs, nav entries and guide entries stay hidden instead of opening an empty page.
import { useEffect, useState } from "react";

import { API_URL, MENTIONS, TRENDING } from "../../flags.js";
import { probeTrendLive } from "../../utils/trending";

export default function useTrendLive() {
  const [live, setLive] = useState({ trending: false, mentions: false, done: !TRENDING && !MENTIONS });
  useEffect(() => {
    if (!TRENDING && !MENTIONS) return undefined;
    let on = true;
    Promise.all([TRENDING ? probeTrendLive(API_URL, "trending") : false, MENTIONS ? probeTrendLive(API_URL, "mentions") : false])
      .then(([trending, mentions]) => on && setLive({ trending, mentions, done: true }));
    return () => {
      on = false;
    };
  }, []);
  return live;
}
