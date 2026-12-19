// Explore > Email, labelled views (/explore/email/labels). The API decides who sees them (GET /web/email/labels/access:
// signed-in accounts, validated labels only, since 2026-12-19; the allowlist also sees early reads); this file only asks.
// Preview builds (any host but the live site) can show a sample layout with ?sample=1, so a design review works without
// an account. The sample is invented: round shares, no brand, no e-mail text, and the page says so.

export const LIVE_HOSTS = ["notiflow.empushy.com"];

export function sampleAllowed(loc = globalThis.location) {
  if (!loc || LIVE_HOSTS.includes(loc.hostname)) return false;
  return new URLSearchParams(loc.search || "").get("sample") === "1";
}

export async function fetchLabelsAccess(apiUrl, { token, fetchImpl = globalThis.fetch } = {}) {
  if (!token) return { access: false, early_read: false };
  try {
    const res = await fetchImpl(`${apiUrl}/web/email/labels/access`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return { access: false, early_read: false };
    const b = await res.json();
    return { access: !!b.access, early_read: !!b.early_read };
  } catch {
    return { access: false, early_read: false };
  }
}

// One label -> meter rows: a yes/no label is one row; a label with values is one row per value.
export function labelRows(label) {
  if (!label) return [];
  if (label.kind === "bool") return [{ key: label.key, label: label.label, share: label.share }];
  return (label.values || []).map((v) => ({ key: `${label.key}:${v.key}`, label: v.label, share: v.share }));
}

const v = (key, label, share) => ({ key, label, share });
export const SAMPLE = {
  sample: true, ready: true, early_read: true, market: "all", window: "8w",
  sections: [
    { key: "types", title: "What they send", question: "Which kinds of email brands send", labels: [
      { key: "mail_type", label: "Kind of email", kind: "cat", validated: true, values: [
        v("promo", "Promotion", 0.45), v("newsletter", "Newsletter", 0.3), v("welcome", "Welcome", 0.1),
        v("transactional", "Order or account", 0.1), v("re_engagement", "Win-back", 0.05)] }] },
    { key: "tone", title: "Tone", question: "The same tone families as push", labels: [
      { key: "tone", label: "Tone (the push tone families)", kind: "list", multi: true, validated: false, values: [
        v("excitement", "Excitement & joy", 0.6), v("urgency", "Urgency & alerts", 0.35),
        v("curiosity", "Curiosity & intrigue", 0.2), v("calm", "Calm & supportive", 0.15)] }] },
    { key: "offer", title: "The offer", question: "How often brands make an offer, and what kind", labels: [
      { key: "has_offer", label: "Makes an offer", kind: "bool", validated: false, share: 0.55 },
      { key: "discount_type", label: "Kind of offer", kind: "list", multi: true, validated: false, values: [
        v("percentage_discount", "Percentage discount", 0.35), v("free_shipping", "Free shipping", 0.15)] }] },
    { key: "language", title: "Language", question: "Local language or English", labels: [
      { key: "localised", label: "Brands writing in the market's language", kind: "bool", validated: false, share: 0.8 }] },
  ],
};
