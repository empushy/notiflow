// The one canonical market list (GET /web/explore/markets, public, cached an hour by the API; one fetch per page load,
// utils/trending loadCanonMarkets). null until it answers, and on any failure (pages then keep their own lists).
import { useEffect, useState } from "react";

import { API_URL } from "../../flags.js";
import { loadCanonMarkets } from "../../utils/trending";

export default function useCanonMarkets(enabled = true) {
  const [canon, setCanon] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    loadCanonMarkets(API_URL).then((m) => live && setCanon(m));
    return () => {
      live = false;
    };
  }, [enabled]);
  return canon;
}
