// The painted art that ships with the app (app/data/art): monster and villain tokens, NPC tokens. It's the same
// for every campaign and holds no secrets, so it's served without signing in, at /art/<path>.webp.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import type { ServerResponse } from "node:http";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ART_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../data/art");

let cache: { at: number; set: Set<string> } | null = null;
/** Every picture there, as "monsters/kobolds/kobold-vermin" (looked at again every 30 seconds, as art gets added). */
export function builtInArt(): Set<string> {
  if (cache && Date.now() - cache.at < 30_000) return cache.set;
  const set = new Set<string>();
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith(".webp")) set.add(relative(ART_DIR, p).replace(/\\/g, "/").replace(/\.webp$/, ""));
    }
  };
  walk(ART_DIR);
  cache = { at: Date.now(), set };
  return set;
}

/** GET /art/monsters/kobolds/kobold-vermin.webp */
export function serveArt(res: ServerResponse, path: string): boolean {
  const m = path.match(/^\/art\/([a-z0-9][a-z0-9/-]*)\.webp$/);
  if (!m || m[1].includes("..")) return false;
  const file = resolve(ART_DIR, `${m[1]}.webp`);
  if (!file.startsWith(ART_DIR + "/") || !existsSync(file)) { res.writeHead(404); res.end(); return true; }
  res.writeHead(200, { "content-type": "image/webp", "cache-control": "public, max-age=86400" });
  res.end(readFileSync(file));
  return true;
}
