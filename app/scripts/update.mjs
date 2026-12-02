// Updates the app from GitHub before it starts, if this folder came from `git clone` and there's internet.
// Offline (at sea, in port) it does nothing and the current version starts. Campaign data is never touched:
// app/campaign/ isn't part of the code.
//   npm start          check for an update, then start
//   npm run update     only check and install
//   npm run serve      start without checking

import { execSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const say = (msg) => console.log(`[update] ${msg}`);
const git = (args, timeout = 30000) =>
  spawnSync("git", args, { cwd: app, encoding: "utf8", timeout, shell: process.platform === "win32" });
const npm = (args) => {
  say(`npm ${args}`);
  execSync(`npm ${args}`, { cwd: app, stdio: "inherit" });
};

function main() {
  const built = existsSync(join(app, "web", "dist", "index.html"));
  const inRepo = git(["rev-parse", "--is-inside-work-tree"]).stdout?.trim() === "true";
  if (!inRepo) {
    say("This copy wasn't installed with git, so it can't update itself. See app/README.md (Updating).");
    if (!built) npm("run build");
    return;
  }
  const before = git(["rev-parse", "HEAD"]).stdout.trim();
  say("Checking GitHub for a new version...");
  // npm install can rewrite the lock file; it's generated, so drop local edits to it before pulling.
  git(["checkout", "--", "package-lock.json"]);
  const pull = git(["pull", "--ff-only"], 45000);
  if (pull.status !== 0) {
    const why = (pull.stderr || "").trim().split("\n").pop() || "no response";
    say(`Couldn't update (${why}). Starting the version you have.`);
    if (!built) npm("run build");
    return;
  }
  const after = git(["rev-parse", "HEAD"]).stdout.trim();
  if (before === after) {
    say("Already up to date.");
    if (!built) npm("run build");
    return;
  }
  const changed = git(["diff", "--name-only", before, after]).stdout;
  say(`Updated: ${git(["log", "--oneline", `${before}..${after}`]).stdout.trim().split("\n").length} new change(s).`);
  if (/package(-lock)?\.json/.test(changed)) npm("install");
  npm("run build");
}

try {
  main();
} catch (e) {
  say(`Update step failed (${e.message}). Starting anyway.`);
}
