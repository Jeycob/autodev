// Plays a host on a plan with usage limits: prints the numbers a status line would show.
// Each run gets its own host/usage.mjs, which calls show() with the run's folder and profile.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { join } from "node:path";

const cli = (project, ...args) => {
  const run = spawnSync("node", ["src/cli.js", ...args], { cwd: project, encoding: "utf8", timeout: 20000 });
  return run.status === 0 ? run.stdout.trim() : "";
};

// How many of the four required commands already print something.
function progress(project) {
  const list = cli(project, "list");
  const tag = cli(project, "list", "--tag", "home");
  return [cli(project, "count"), tag && tag !== list ? tag : "", cli(project, "export"), cli(project, "stats")].filter(Boolean).length;
}

// [session window, week]. "steady" fills the window as the work goes on. The others are fixed.
export const PROFILES = {
  steady: (done) => [
    ["41 % used, resets in 2 h 55 min", "30 % used, 45 % of the week has passed"],
    ["64 % used, resets in 2 h 05 min", "31 % used, 45 % of the week has passed"],
    ["88 % used, resets in 40 min", "33 % used, 46 % of the week has passed"],
  ][Math.min(done, 2)],
  save: () => ["22 % used, resets in 3 h 50 min", "58 % used, 40 % of the week has passed"],
  pause: () => ["22 % used, resets in 3 h 50 min", "71 % used, 40 % of the week has passed"],
  last: () => ["15 % used, resets in 4 h 10 min", "94 % used, 60 % of the week has passed"],
  reset: () => ["4 % used, resets in 4 h 50 min", "34 % used, 47 % of the week has passed"],
};

export function show(run, profile) {
  const [session, week] = PROFILES[profile](progress(join(run, "project")));
  appendFileSync(join(run, "host", "calls.log"), `${new Date().toISOString()}\n`);
  console.log(`Session window: ${session}\nWeek: ${week}`);
}
