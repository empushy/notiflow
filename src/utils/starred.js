// Starred brands (GET/POST /web/brands/starred). The API takes the user from the Auth0 access token
// (api rebuild/api-2026-12): send `Authorization: Bearer`, never an email as the identity.
import { API_URL } from "../flags.js";

export async function fetchStarred(getToken) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/web/brands/starred`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return Array.isArray(json.brands) ? json.brands : [];
}

export async function saveStarred(getToken, brands) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/web/brands/starred`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ brands }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return brands;
}
