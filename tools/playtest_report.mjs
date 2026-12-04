// Builds the per-campaign part of reports/playtest/REPORT.md from each campaign's results.json
// (written by app/e2e/session.e2e.mjs). The summary at the top of the report is written by hand and kept:
// everything from the "<!-- campaigns -->" marker down is regenerated.
// Run: node tools/playtest_report.mjs

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "reports", "playtest");
const reportFile = join(root, "REPORT.md");
const MARK = "<!-- campaigns -->";

const out = [MARK, ""];
const totals = { checks: 0, failed: 0 };
for (let n = 1; n <= 6; n++) {
  const f = join(root, `campaign-${n}`, "results.json");
  if (!existsSync(f)) continue;
  const r = JSON.parse(readFileSync(f, "utf8"));
  const failed = r.results.filter((x) => !x.ok);
  totals.checks += r.results.length;
  totals.failed += failed.length;
  out.push(`## Campaign ${n}: ${r.party.map((p) => `${p.spec} ${p.cls}`).join(", ")}`, "");
  out.push("| Player | Character | Race and class | Spec |", "|---|---|---|---|");
  for (const p of r.party) out.push(`| ${p.player} | ${p.name} | ${p.race} ${p.cls} | ${p.spec} |`);
  out.push("", `**${r.results.length - failed.length} of ${r.results.length} checks passed.**${failed.length ? "" : " Nothing failed."}`, "");
  if (failed.length) {
    out.push("Failed checks:", "");
    for (const x of failed) out.push(`- ${x.section} › ${x.name}${x.detail ? ` (${x.detail})` : ""}`);
    out.push("");
  }
  // Checks by part of the session.
  const parts = [...new Set(r.results.map((x) => x.section))];
  out.push("| Part of the session | Checks | Passed |", "|---|---|---|");
  for (const s of parts) { const xs = r.results.filter((x) => x.section === s); out.push(`| ${s} | ${xs.length} | ${xs.filter((x) => x.ok).length} |`); }
  out.push("");
  // The play-by-play: what happened at the table.
  out.push("<details><summary>What happened at the table</summary>", "");
  let last = "";
  for (const l of r.log) {
    if (!l.t) continue;
    if (l.section !== last) { out.push("", `**${l.section}**`, ""); last = l.section; }
    out.push(`- ${l.t.replace(/\s+/g, " ")}`);
  }
  out.push("", "</details>", "");
  const pics = r.shots.filter((s) => /sheet|encounter|round1|end|bags|shop|talents|downtime|handout|npc|people|equip/.test(s.file) && !/crash/.test(s.file)).slice(0, 12);
  if (pics.length) {
    out.push("<details><summary>Screenshots</summary>", "");
    for (const s of pics) out.push(`![${s.file}](campaign-${n}/img/${encodeURIComponent(s.file)})`);
    out.push("", "</details>", "");
  }
}
out.push(`*Generated from the campaigns' results files: ${totals.checks} checks in all, ${totals.failed} failed.*`, "");

const head = existsSync(reportFile) ? readFileSync(reportFile, "utf8").split(MARK)[0] : "# Playtest report\n\n";
writeFileSync(reportFile, head + out.join("\n"));
console.log(`wrote ${reportFile}: ${totals.checks} checks, ${totals.failed} failed`);
