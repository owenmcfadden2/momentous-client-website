/*
 * Momentous scheduler (Cloudflare Worker with Cron Triggers).
 * GitHub's own timer wasn't firing for this repo, so Cloudflare's clock starts the jobs instead:
 * on each cron below it asks GitHub to run the matching workflow (same as pressing "Run workflow").
 *
 * Cron Triggers to add on this Worker (Cloudflare runs them in UTC):
 *   * /10 * * * *     -> Phone alerts, every 10 minutes        (type it without the space: "*" + "/10")
 *   * /30 0-8 * * *   -> Daily stats email, every 30 min 7 PM to 3:30 AM Eastern
 *   0 13,14 * * 1     -> Weekly email; only the run that lands on 6 AM Pacific goes through
 * Secret on this Worker: GITHUB_TOKEN, a fine-grained token for this repo with Actions: Read and write.
 */
const REPO = "owenmcfadden2/momentous-client-website";
const REF = "main";

function pacificHour(d) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" }).format(d));
}

function jobsFor(cron, when) {
  if (cron.startsWith("*/10")) return ["push-alerts.yml"];
  if (cron.startsWith("*/30")) return ["daily-email.yml"];
  if (cron.startsWith("0 13,14")) return pacificHour(when) === 6 ? ["weekly-email.yml"] : [];
  return [];
}

async function dispatch(workflow, env) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.GITHUB_TOKEN,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "momentous-scheduler",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ ref: REF })
  });
  const text = r.ok ? "" : await r.text();
  console.log(workflow, r.status, text.slice(0, 200));
  return { workflow, status: r.status, ok: r.ok, detail: text.slice(0, 200) };
}

export default {
  async scheduled(event, env, ctx) {
    for (const wf of jobsFor(event.cron, new Date(event.scheduledTime))) ctx.waitUntil(dispatch(wf, env));
  },
  // Visiting the Worker's address checks the token (read only, starts nothing)
  async fetch(request, env) {
    if (!env.GITHUB_TOKEN) return new Response("Not ready: the GITHUB_TOKEN secret is missing.", { status: 500 });
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows`, {
      headers: { Authorization: "Bearer " + env.GITHUB_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "momentous-scheduler" }
    });
    const msg = r.ok ? "Working. The token can reach your repo, and the timers will start the jobs." : "GitHub refused the token (" + r.status + "). Make a new token and paste it into GITHUB_TOKEN.";
    return new Response(msg, { status: r.ok ? 200 : 502, headers: { "Content-Type": "text/plain" } });
  }
};
