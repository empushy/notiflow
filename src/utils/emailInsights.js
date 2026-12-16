// Manual sign-up queue for the Email senders page (flag VITE_FEATURE_EMAIL_SENDERS, default off; admins only on the
// API side). Explore > Email for customers lives in utils/emailDash.js.
// API: GET /web/email/queue                          (manual sign-up queue; admins only, 403 otherwise)
//      POST /web/email/senders/<id>/status {status}  (admins only)
import { API_URL } from "../flags.js";

async function call(getToken, path, init = {}, fetchImpl = globalThis.fetch) {
  const token = await getToken();
  const res = await fetchImpl(`${API_URL}${path}`, {
    ...init,
    headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.code = res.status === 403 ? "no_access" : res.status === 404 ? "off" : body.field || body.error || `http_${res.status}`;
    throw err;
  }
  return body;
}

export function fetchManualQueue(getToken, fetchImpl) {
  return call(getToken, "/web/email/queue", {}, fetchImpl);
}

export function markSender(getToken, senderId, status = "subscribed", fetchImpl) {
  return call(
    getToken,
    `/web/email/senders/${encodeURIComponent(senderId)}/status`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) },
    fetchImpl,
  );
}
