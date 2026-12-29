// Build-time half of the cookie consent flag (src/analytics/consent.js has the runtime half).
// VITE_FEATURE_COOKIE_CONSENT !== "1": index.html is returned unchanged (GA4 loads exactly as before).
// "1": the inline GA4 snippet is removed, so nothing from googletagmanager.com loads until the visitor accepts.
// Throws if the flag is on and the snippet cannot be found, so a changed index.html cannot ship GA4 ungated.

const GA_BLOCK =
  /[ \t]*<!-- Google Analytics 4 -->\s*<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=[^"]+"><\/script>\s*<script>[\s\S]*?<\/script>\n?/;

export function consentHtml(html, flag) {
  if (flag !== "1") return html;
  if (!GA_BLOCK.test(html)) throw new Error("COOKIE_CONSENT is on but the GA4 snippet in index.html was not found");
  const out = html.replace(GA_BLOCK, "    <!-- GA4 loads after cookie consent (src/analytics/consent.js). -->\n");
  if (/googletagmanager|gtag\(|fbq\(|connect\.facebook/.test(out)) {
    throw new Error("COOKIE_CONSENT is on but index.html still loads an analytics tag");
  }
  return out;
}

export function consentHtmlPlugin(flag) {
  return { name: "notiflow-cookie-consent", transformIndexHtml: (html) => consentHtml(html, flag) };
}
