// The Tailscale helpers, against a stand-in `tailscale` command (the real one isn't on test machines).
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { serveHttps, servingPort, tailnetName } from "../src/tailscale";

let dir = "", oldPath = "";
function fake(script: string) {
  writeFileSync(join(dir, "tailscale"), `#!/bin/sh\n${script}\n`);
  chmodSync(join(dir, "tailscale"), 0o755);
}
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "ts-")); oldPath = process.env.PATH ?? ""; process.env.PATH = `${dir}:${oldPath}`; });
afterEach(() => { process.env.PATH = oldPath; });

describe("tailscale", () => {
  it("finds the laptop's tailnet name when Tailscale is running", () => {
    fake(`if [ "$1" = status ]; then echo '{"BackendState":"Running","Self":{"DNSName":"dm-laptop.tail1234.ts.net."}}'; fi`);
    expect(tailnetName()).toBe("dm-laptop.tail1234.ts.net");
  });
  it("is quiet when Tailscale is stopped or missing", () => {
    fake(`echo '{"BackendState":"Stopped","Self":{"DNSName":""}}'`);
    expect(tailnetName()).toBeNull();
    process.env.PATH = "/nonexistent";
    expect(tailnetName()).toBeNull();
  });
  it("knows whether https is already served to the port, and turns it on with serve --bg", () => {
    fake(`if [ "$1" = serve ] && [ "$2" = status ]; then echo 'https://dm-laptop.tail1234.ts.net (tailnet only)'; echo '|-- / proxy http://127.0.0.1:3000'; fi
if [ "$1" = serve ] && [ "$2" = --bg ]; then echo "$3" > "${dir}/served"; fi`);
    expect(servingPort(3000)).toBe(true);
    expect(servingPort(3001)).toBe(false);
    expect(serveHttps(3001)).toEqual({ ok: true });
    expect(readFileSync(join(dir, "served"), "utf8").trim()).toBe("3001");
  });
  it("reports why serving failed (HTTPS certificates off in the tailnet)", () => {
    fake(`echo "Serve is not enabled on your tailnet." >&2; exit 1`);
    expect(serveHttps(3000)).toEqual({ ok: false, error: "Serve is not enabled on your tailnet." });
  });
});
