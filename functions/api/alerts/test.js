// POST { endpoint }: send a test alert to this phone right away.
import { json, idFor, notReady } from "../../../lib/alerts-shared.mjs";
import { sendPush } from "../../../lib/webpush.mjs";

export async function onRequestPost({ request, env }) {
  const nr = notReady(env); if (nr) return nr;
  if (!env.VAPID_PRIVATE_KEY) return json({ error: "Alerts aren't switched on for the site yet (no VAPID_PRIVATE_KEY)." }, 503);
  let body; try { body = await request.json(); } catch (e) { return json({ error: "Bad request" }, 400); }
  const id = await idFor(String(body && body.endpoint || ""));
  const rec = await env.PUSH_KV.get("sub:" + id, "json");
  if (!rec) return json({ error: "This phone isn't signed up. Turn alerts off and on again." }, 404);
  const r = await sendPush(rec.subscription, {
    title: "Momentous alerts are on",
    body: "You'll get alerts here for standout games, milestones and birthdays.",
    url: "index.html", tag: "test"
  }, { privateKey: env.VAPID_PRIVATE_KEY });
  if (r.gone) await env.PUSH_KV.delete("sub:" + id);
  return json({ ok: r.ok, status: r.status, detail: r.ok ? "" : r.text.slice(0, 200) }, r.ok ? 200 : 502);
}
