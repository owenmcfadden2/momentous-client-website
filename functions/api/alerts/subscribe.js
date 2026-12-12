// POST: save this phone's push sign-up. DELETE: remove it.
import { json, idFor, notReady, TYPES, DEFAULT_TYPES } from "../../../lib/alerts-shared.mjs";

export async function onRequestPost({ request, env }) {
  const nr = notReady(env); if (nr) return nr;
  let body; try { body = await request.json(); } catch (e) { return json({ error: "Bad request" }, 400); }
  const sub = body && body.subscription;
  if (!sub || !/^https:\/\//.test(sub.endpoint || "") || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return json({ error: "Missing subscription" }, 400);
  const id = await idFor(sub.endpoint);
  const types = Array.isArray(body.types) ? body.types.filter((t) => TYPES.includes(t)) : DEFAULT_TYPES;
  const follow = Array.isArray(body.follow) ? body.follow.filter((x) => typeof x === "string" && /^[a-z0-9-]{1,60}$/.test(x)).slice(0, 100) : [];
  // The phone's own time zone, so tip times in alerts read in local time
  let tz = typeof body.tz === "string" && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(body.tz) ? body.tz : "";
  try { if (tz) new Intl.DateTimeFormat("en-US", { timeZone: tz }); } catch (e) { tz = ""; }
  const rec = {
    id, subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, types, follow, tz,
    email: request.headers.get("Cf-Access-Authenticated-User-Email") || "", device: String(body.device || "").slice(0, 120), created: new Date().toISOString()
  };
  await env.PUSH_KV.put("sub:" + id, JSON.stringify(rec));
  return json({ ok: true, id, types });
}

export async function onRequestDelete({ request, env }) {
  const nr = notReady(env); if (nr) return nr;
  let body; try { body = await request.json(); } catch (e) { return json({ error: "Bad request" }, 400); }
  if (!body || !body.endpoint) return json({ error: "Missing endpoint" }, 400);
  await env.PUSH_KV.delete("sub:" + await idFor(body.endpoint));
  return json({ ok: true });
}
