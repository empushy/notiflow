// Per-page <title>, meta description, canonical and Open Graph / Twitter tags for the SPA.
// index.html carries the site defaults (for crawlers that do not run JS); a page overrides them on mount and the
// previous values come back on unmount, so navigating never leaves a stale or missing tag behind.
//   usePageMeta({ title: "Pricing", description: "...", path: "/pricing" })
//   usePageMeta({ title: "Your tracker", noindex: true })     signed-in pages
import { useEffect } from "react";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, OG_IMAGE, SITE_URL } from "../../constants.js";

function upsert(selector, make, attr, value) {
  let el = document.head.querySelector(selector);
  let created = false;
  if (!el) {
    el = make();
    document.head.appendChild(el);
    created = true;
  }
  const prev = el.getAttribute(attr);
  el.setAttribute(attr, value);
  return () => {
    if (created) el.remove();
    else if (prev === null) el.removeAttribute(attr);
    else el.setAttribute(attr, prev);
  };
}

const meta = (key, keyAttr = "name") => [
  `meta[${keyAttr}="${key}"]`,
  () => {
    const m = document.createElement("meta");
    m.setAttribute(keyAttr, key);
    return m;
  },
];

export function fullTitle(title) {
  return title ? `${title} | NotiFlow` : DEFAULT_TITLE;
}

export default function usePageMeta({ title, description, path, image, noindex = false } = {}) {
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const t = fullTitle(title);
    const d = description || DEFAULT_DESCRIPTION;
    const p = path ?? (typeof window !== "undefined" ? window.location.pathname : "/");
    const url = SITE_URL + p;
    const img = (image || OG_IMAGE).startsWith("http") ? image || OG_IMAGE : SITE_URL + (image || OG_IMAGE);

    const prevTitle = document.title;
    document.title = t;
    const undo = [
      upsert(...meta("description"), "content", d),
      upsert('link[rel="canonical"]', () => {
        const l = document.createElement("link");
        l.setAttribute("rel", "canonical");
        return l;
      }, "href", url),
      upsert(...meta("og:title", "property"), "content", t),
      upsert(...meta("og:description", "property"), "content", d),
      upsert(...meta("og:url", "property"), "content", url),
      upsert(...meta("og:image", "property"), "content", img),
      upsert(...meta("twitter:title"), "content", t),
      upsert(...meta("twitter:description"), "content", d),
      upsert(...meta("twitter:image"), "content", img),
    ];
    if (noindex) undo.push(upsert(...meta("robots"), "content", "noindex"));
    return () => {
      document.title = prevTitle;
      undo.reverse().forEach((f) => f());
    };
  }, [title, description, path, image, noindex]);
}
