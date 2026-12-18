// One short-lived cache for read-only API GETs (UX audit 2026-12-18 B6: every return to Watch re-sent ~14 calls and
// quick tab switching hit the per-user/per-address limit). Same key while a call is in flight = the same promise;
// an answer is kept for ttlMs; a failure is never kept, so Try again really tries again. Keys include the token, so
// a different sign-in never reads someone else's answer. Pure (node --test).

const MAX_ENTRIES = 300;

export function makeGetCache(now = () => Date.now()) {
  const entries = new Map(); // key -> { at, promise }

  function cached(key, ttlMs, load) {
    const t = now();
    const hit = entries.get(key);
    if (hit && t - hit.at < ttlMs) return hit.promise;
    const promise = Promise.resolve()
      .then(load)
      .catch((e) => {
        if (entries.get(key)?.promise === promise) entries.delete(key);
        throw e;
      });
    entries.set(key, { at: t, promise });
    if (entries.size > MAX_ENTRIES) {
      for (const k of entries.keys()) {
        if (entries.size <= MAX_ENTRIES / 2) break;
        if (k !== key) entries.delete(k); // oldest first (Map keeps insertion order)
      }
    }
    return promise;
  }

  return { cached, clear: () => entries.clear(), size: () => entries.size };
}

export const getCache = makeGetCache();
