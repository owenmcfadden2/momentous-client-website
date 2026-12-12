// Shared helpers for the alert endpoints. Everything under /api sits behind the same
// Cloudflare Access sign-in as the rest of the site, so only allowed people can sign up.
export const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function idFor(endpoint) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)));
  return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function notReady(env) {
  if (!env.PUSH_KV) return json({ error: "Alerts aren't switched on for the site yet (no PUSH_KV storage)." }, 503);
  return null;
}

// Alert types a phone can receive. Add new ones here and in the checker script.
export const TYPES = ["gameday", "tipoff", "halftime", "bighalf", "close", "clutch", "final", "standout", "milestone", "birthday"];
export const DEFAULT_TYPES = ["standout", "milestone", "birthday"];
