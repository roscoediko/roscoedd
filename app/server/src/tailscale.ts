// Tailscale (optional): a real https address for the table, so phones can install the app and use it offline.
// `tailscale serve` puts https://<laptop>.<tailnet>.ts.net in front of the server; nothing else changes.

import { execFileSync } from "node:child_process";

const run = (args: string[]) => execFileSync("tailscale", args, { encoding: "utf8", timeout: 4000, stdio: ["ignore", "pipe", "pipe"] });

/** This laptop's name on the tailnet ("laptop.tail1234.ts.net"), or null without Tailscale. */
export function tailnetName(): string | null {
  try {
    const s = JSON.parse(run(["status", "--json"]));
    const name = String(s?.Self?.DNSName ?? "").replace(/\.$/, "");
    return s?.BackendState === "Running" && name ? name : null;
  } catch { return null; }
}

/** Is `tailscale serve` already passing https traffic to this port? */
export function servingPort(port: number): boolean {
  try { return run(["serve", "status"]).includes(`:${port}`); } catch { return false; }
}

/** Turn it on (only when the DM starts the server with --tailscale): https on 443 → this port, in the background. */
export function serveHttps(port: number): { ok: boolean; error?: string } {
  try { run(["serve", "--bg", String(port)]); return { ok: true }; }
  catch (e) {
    const msg = String((e as { stderr?: string }).stderr ?? (e as Error).message).trim().split("\n")[0];
    return { ok: false, error: msg };
  }
}
