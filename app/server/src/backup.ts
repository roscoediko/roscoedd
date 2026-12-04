// Backups: the whole table (every campaign, character, map, picture and sound) in one zip file the DM can keep
// anywhere, and put back on this laptop or another. The DM's OpenAI key is never in a backup.

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, sep } from "node:path";
import { inflateRawSync } from "node:zlib";
import { zip } from "./book";

export const MANIFEST = "azeroth-backup.json";
/** Automatic copies kept (one a day). */
export const KEEP_AUTO = 7;

/** What a backup leaves out: the OpenAI key, the backups themselves, and half-written files. (Damaged files the app
 *  set aside, name.corrupt-N, go in: the DM may still want to fix one by hand.) */
export function skipped(rel: string): boolean {
  return rel === "secrets.json" || rel === "backups" || rel.startsWith("backups/") || rel.startsWith(".restore-") || /\.tmp$/.test(rel);
}
/** The most a backup may unpack to (a zip can claim to expand enormously). */
const MAX_UNPACKED = 4 * 1024 ** 3;

function walk(root: string, rel = ""): string[] {
  const out: string[] = [];
  const dir = rel ? join(root, rel) : root;
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const r = rel ? `${rel}/${name}` : name;
    if (skipped(r)) continue;
    const st = statSync(join(root, r));
    if (st.isDirectory()) out.push(...walk(root, r));
    else if (st.isFile()) out.push(r);
  }
  return out;
}

/** Everything in the table's folder, zipped, with a small manifest saying what's in it. */
export function makeBackup(root: string, info: Record<string, unknown>): Buffer {
  const files = walk(root);
  // Pictures and sounds are already compressed: store them as they are (much faster).
  const entries = files.map((f) => ({ name: f, data: readFileSync(join(root, f)), store: /\.(webp|png|jpe?g|gif|mp3|ogg|oga|m4a|opus|weba)$/i.test(f) }));
  const manifest = { app: "heroes-of-azeroth", version: 1, at: Date.now(), files: files.length, ...info };
  return zip([{ name: MANIFEST, data: Buffer.from(JSON.stringify(manifest, null, 2)) }, ...entries]);
}

export class BackupError extends Error {}

/** Read a zip file (stored or deflated entries, as made above or by any ordinary zip tool). */
export function unzip(buf: Buffer): Map<string, Buffer> {
  try { return unzipRaw(buf); } catch (e) {
    if (e instanceof BackupError) throw e;
    throw new BackupError("The zip file is damaged or cut short.");
  }
}
function unzipRaw(buf: Buffer): Map<string, Buffer> {
  let unpacked = 0;
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new BackupError("That isn't a zip file.");
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const out = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new BackupError("The zip file is damaged.");
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28);
    const extra = buf.readUInt16LE(p + 30), comment = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extra + comment;
    if (name.endsWith("/")) continue; // a folder
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const body = buf.subarray(start, start + size);
    const room = MAX_UNPACKED - unpacked;
    if (room <= 0) throw new BackupError("That zip unpacks to more than a backup ever could.");
    const data = method === 0 ? Buffer.from(body) : method === 8 ? inflateRawSync(body, { maxOutputLength: room }) : null;
    if (data) { unpacked += data.length; out.set(name, data); }
    if (!data) throw new BackupError(`The zip uses a kind of compression this app can't read (${name}).`);
  }
  return out;
}

/** A path from inside a zip, made safe: no absolute paths, no "..", nothing we'd never write. */
function safe(name: string): string | null {
  const n = normalize(name.replace(/\\/g, "/")).split(sep).join("/").replace(/\/+$/, "");
  if (!n || n === "." || n.startsWith("/") || n.startsWith("..") || n.includes("/../") || /^[a-z]:/i.test(n)) return null;
  return skipped(n) || n === MANIFEST ? null : n;
}

/** Check a backup and list the files it would write (throws a plain-English error if it isn't one of ours). */
export function readBackup(buf: Buffer): { manifest: Record<string, unknown>; files: Map<string, Buffer> } {
  const all = unzip(buf);
  const m = all.get(MANIFEST);
  if (!m) throw new BackupError("That zip isn't a Heroes of Azeroth backup.");
  let manifest: Record<string, unknown>;
  try { manifest = JSON.parse(m.toString("utf8")); } catch { throw new BackupError("The backup's label is damaged."); }
  if (manifest.app !== "heroes-of-azeroth") throw new BackupError("That zip isn't a Heroes of Azeroth backup.");
  const files = new Map<string, Buffer>();
  for (const [name, data] of all) { const s = safe(name); if (s) files.set(s, data); }
  if (!files.has("accounts.json")) throw new BackupError("The backup has no accounts in it.");
  // A name can't be both a file and a folder ("characters" and "characters/x.json"): check before touching anything.
  for (const name of files.keys()) {
    const parts = name.split("/");
    for (let i = 1; i < parts.length; i++) if (files.has(parts.slice(0, i).join("/"))) throw new BackupError(`The backup is damaged: "${parts.slice(0, i).join("/")}" is both a file and a folder.`);
  }
  try { JSON.parse(files.get("accounts.json")!.toString("utf8")); } catch { throw new BackupError("The backup's accounts file is damaged."); }
  return { manifest, files };
}

/**
 * Replace the table's folder with a backup's files (keeping the OpenAI key and the backups folder). Everything is
 * written to a staging folder first; only when that worked is the old table moved out and the new one moved in.
 */
export function writeBackup(root: string, files: Map<string, Buffer>) {
  const stage = join(root, `.restore-${Date.now()}`);
  try {
    for (const [name, data] of files) {
      const f = join(stage, name);
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, data);
    }
  } catch (e) {
    rmSync(stage, { recursive: true, force: true });
    throw new BackupError(`Couldn't unpack the backup (${(e as Error).message}). Nothing was changed.`);
  }
  for (const name of readdirSync(root)) if (name !== "secrets.json" && name !== "backups" && join(root, name) !== stage) rmSync(join(root, name), { recursive: true, force: true });
  for (const name of readdirSync(stage)) renameSync(join(stage, name), join(root, name));
  rmSync(stage, { recursive: true, force: true });
}
