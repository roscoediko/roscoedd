// Campaign storage: plain JSON files in a folder (default app/campaign). Backup = copy the folder.

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { KEEP_AUTO, makeBackup, readBackup, writeBackup } from "./backup";
import { emptyEncounter, emptyVtt, normalizeInventory, type Character, type Encounter, type PremadeEncounter, type VttState } from "@azeroth/rules";

export interface Account {
  id: string;
  name: string;
  role: "dm" | "player";
  /** The DM let this player read the DM's chapters of the rulebook (Bestiary, Monsters, campaign guides). */
  fullBook?: boolean;
  salt: string;
  pinHash: string;
  tokens: string[];
}

/** A map exactly as the DM prepared it: walls, lighting, fog, props, lights, monsters and where the party starts. */
export interface SceneSetup {
  id: string;
  name: string;
  savedAt: number;
  /** The scene without its tokens, explored memory or area templates. */
  scene: Omit<import("@azeroth/rules").Scene, "id" | "tokens" | "explored" | "templates">;
  /** Props, overlays and lights, as placed. */
  tokens: import("@azeroth/rules").Token[];
  /** Monsters: their stat block and where they stand (hidden ones on the GM layer). */
  monsters: { def: import("@azeroth/rules").MonsterDef; x: number; y: number; size: number; color: string; image?: string; hidden: boolean; light?: import("@azeroth/rules").Light }[];
  /** Where the party's tokens go when it starts (the middle of where they stood). */
  partyAt?: { x: number; y: number };
}

/** A handout the DM shows to everyone or to chosen players. */
export interface Handout {
  id: string;
  title: string;
  text: string;
  image?: string;
  /** "all", or the account ids who get it. */
  to: "all" | string[];
  /** When it was last shown (players only see shown handouts). */
  shownAt?: number;
  /** An NPC card (a person the party meets) rather than a document. */
  kind?: "handout" | "npc";
  /** An NPC's title or role ("Marshal of Goldshire"). */
  role?: string;
  /** The DM's own notes: never sent to players. */
  dmNotes?: string;
}

/** A player asks for a painted portrait; the DM approves it (it costs the DM's OpenAI key a cent or so). */
export interface PortraitRequest { id: string; characterId: string; characterName: string; by: string; byName: string; description: string; at: number }

/** One line of the table log. */
export interface LogEntry { at: number; from: string; text: string }
/** How many log lines a campaign keeps (older ones roll off). */
export const LOG_KEEP = 5000;
/** A session recap the DM wrote (from a draft the app makes out of the log): the campaign's journal. */
export interface Recap { id: string; title: string; text: string; at: number; from: number; to: number; handout?: string }

export type PublicAccount = Pick<Account, "id" | "name" | "role" | "fullBook">;
export const publicAccount = (a: Account): PublicAccount => ({ id: a.id, name: a.name, role: a.role, ...(a.fullBook ? { fullBook: true } : {}) });

function writeJson(path: string, value: unknown) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2));
  renameSync(tmp, path); // atomic: a crash never leaves half a file
}

/** Move an unreadable file aside (name.corrupt-1, -2, ...) so nothing overwrites it, and say so in the log. */
function quarantine(path: string, err: unknown): string {
  let n = 1;
  while (existsSync(`${path}.corrupt-${n}`)) n++;
  const to = `${path}.corrupt-${n}`;
  try { renameSync(path, to); } catch { /* leave it where it is; we still won't trust it */ }
  console.warn(`Warning: ${path} could not be read (${(err as Error)?.message ?? err}). It was moved to ${basename(to)}; fix it by hand to get that data back.`);
  return to;
}

/**
 * Read a JSON file. A missing file gives `missing`; a damaged one (a crash mid-write, a hand edit) is moved aside
 * and gives `corrupt`, so a damaged file never reads as "empty" and is then saved over.
 */
function readJson<T>(path: string, missing: T, corrupt: T = missing): T {
  if (!existsSync(path)) return missing;
  try { return JSON.parse(readFileSync(path, "utf8")); }
  catch (e) { quarantine(path, e); return corrupt; }
}

const stamp = (d: Date) => d.toISOString().slice(0, 19).replace(/[T:]/g, "-");
const hashPin = (pin: string, salt: string) => scryptSync(pin, salt, 32).toString("hex");
export const newId = () => randomBytes(8).toString("hex");

/** A sound the DM uploaded: music loops for everyone; an effect plays once. */
export interface Sound { id: string; name: string; file: string; kind: "music" | "effect"; volume: number }

type Registry = { active: string; mainName?: string; list: { id: string; name: string; createdAt: number; plan?: string }[] };

export class Store {
  private accounts: Account[] = [];
  private characters = new Map<string, Character>();
  private charDir: string;
  private accountsFile: string;

  /** The active campaign's folder: the main campaign is the root folder itself; others live in campaigns/<id>. */
  private dir: string;

  constructor(private root: string) {
    this.accountsFile = join(root, "accounts.json");
    mkdirSync(root, { recursive: true });
    this.dir = this.charDir = root;
    this.load();
  }
  /** Read everything from the folder (at start, and after a backup is put back). */
  private load() {
    const root = this.root;
    this.accounts = readJson<Account[]>(this.accountsFile, []);
    const active = this.registry().active;
    this.dir = active && active !== "main" && existsSync(join(root, "campaigns", active)) ? join(root, "campaigns", active) : root;
    this.charDir = join(this.dir, "characters");
    this.characters = this.readCharacters(this.charDir);
    this.vttCache = undefined;
    this.logCount = undefined; // a restore may have brought a different log
    this.playing = null;
    this.talking = null;
  }

  // ----- backups: the whole table in one zip; automatic copies in backups/ (one a day, the last week kept)
  private backupDir() { const d = join(this.root, "backups"); mkdirSync(d, { recursive: true }); return d; }
  /** A backup of the whole table, as a zip file. */
  backup(): Buffer {
    const c = this.campaigns();
    return makeBackup(this.root, { campaigns: c.list.map((x) => x.name), accounts: this.accounts.length });
  }
  /**
   * Put a backup back. The table as it was is saved first (backups/before-restore-…zip), so a restore can be undone.
   * `keep`: the DM doing it stays signed in, if the backup has an account with their name.
   */
  restore(buf: Buffer, keep?: { name: string; token: string }): { manifest: Record<string, unknown>; signedIn: boolean; undo: string } {
    const { manifest, files } = readBackup(buf); // throws before anything is touched if it isn't a good backup
    const undo = `before-restore-${stamp(new Date())}.zip`;
    writeFileSync(join(this.backupDir(), undo), this.backup());
    writeBackup(this.root, files);
    this.load();
    let signedIn = false;
    if (keep) {
      const a = this.accounts.find((x) => x.name.toLowerCase() === keep.name.toLowerCase());
      if (a) { a.tokens = [...a.tokens.slice(-9), keep.token]; this.saveAccounts(); signedIn = true; }
    }
    return { manifest, signedIn, undo };
  }
  /** Today's automatic copy, if there isn't one yet; only the last week's are kept. Returns its name when it made one. */
  autoBackup(now = new Date()): string | null {
    if (!existsSync(this.accountsFile)) return null; // nothing to keep yet
    const name = `auto-${now.toISOString().slice(0, 10)}.zip`;
    const d = this.backupDir();
    if (existsSync(join(d, name))) return null;
    writeFileSync(join(d, name), this.backup());
    for (const old of readdirSync(d).filter((f) => /^auto-\d{4}-\d{2}-\d{2}\.zip$/.test(f)).sort().reverse().slice(KEEP_AUTO)) rmSync(join(d, old), { force: true });
    return name;
  }
  /** The backups kept on this laptop, newest first. */
  listBackups(): { name: string; size: number; at: number }[] {
    const d = this.backupDir();
    return readdirSync(d).filter((f) => /^[a-z0-9-]+\.zip$/.test(f))
      .map((f) => { const st = statSync(join(d, f)); return { name: f, size: st.size, at: st.mtimeMs }; })
      .sort((a, b) => b.at - a.at);
  }
  backupFile(name: string): string | undefined {
    if (!/^[a-z0-9-]+\.zip$/.test(name)) return undefined;
    const f = join(this.backupDir(), name);
    return existsSync(f) ? f : undefined;
  }

  // ----- separate campaigns (campaigns.json): logins are shared; everything else belongs to one campaign
  private registryFile() { return join(this.root, "campaigns.json"); }
  private registry(): Registry {
    const r = readJson<Partial<Registry> | null>(this.registryFile(), {}, null);
    return r ? { active: "main", list: [], ...r } : this.rebuildRegistry();
  }
  /** The list of campaigns was damaged: rebuild it from the campaigns/<id> folders rather than lose them. */
  private rebuildRegistry(): Registry {
    const base = join(this.root, "campaigns");
    const ids = existsSync(base) ? readdirSync(base).filter((id) => /^[a-z0-9]+$/.test(id) && statSync(join(base, id)).isDirectory()) : [];
    const list = ids.map((id) => {
      const plan = readJson<{ plan?: string } | null>(join(base, id, "plan.json"), null);
      return { id, name: `Recovered campaign ${id.slice(0, 6)}`, createdAt: statSync(join(base, id)).mtimeMs, ...(plan?.plan ? { plan: plan.plan } : {}) };
    }).sort((a, b) => a.createdAt - b.createdAt);
    const r: Registry = { active: "main", list };
    writeJson(this.registryFile(), r);
    console.warn(`Rebuilt campaigns.json from ${list.length} campaign folder(s); the table is on the Main campaign. Rename them on the Campaign page.`);
    return r;
  }
  campaigns() {
    const r = this.registry();
    return { active: r.active, list: [{ id: "main", name: r.mainName ?? "Main campaign", createdAt: 0 }, ...r.list] };
  }
  /** A new, empty campaign (its own characters, maps, quests and NPCs). */
  createCampaign(name: string, plan?: string): string {
    const r = this.registry();
    const id = newId();
    mkdirSync(join(this.root, "campaigns", id, "characters"), { recursive: true });
    r.list.push({ id, name: name.trim().slice(0, 60) || "New campaign", createdAt: Date.now(), ...(plan ? { plan } : {}) });
    writeJson(this.registryFile(), r);
    return id;
  }
  renameCampaign(id: string, name: string) {
    const r = this.registry();
    if (id === "main") r.mainName = name.trim().slice(0, 60) || undefined;
    else { const c = r.list.find((x) => x.id === id); if (c) c.name = name.trim().slice(0, 60) || c.name; }
    writeJson(this.registryFile(), r);
  }
  /** Switch the whole table to another campaign. */
  switchTo(id: string) {
    const r = this.registry();
    if (id !== "main" && !r.list.some((x) => x.id === id)) throw new Error("No such campaign.");
    // Load the new campaign before committing to it: if that fails, the table stays where it was.
    const dir = id === "main" ? this.root : join(this.root, "campaigns", id);
    const characters = this.readCharacters(join(dir, "characters"));
    r.active = id;
    writeJson(this.registryFile(), r);
    this.dir = dir;
    this.charDir = join(dir, "characters");
    this.characters = characters;
    this.vttCache = undefined;
    // Music and the NPC being talked to belong to the old campaign (their files live in its assets).
    this.playing = null;
    this.talking = null;
  }
  activeCampaign() { const c = this.campaigns(); return c.list.find((x) => x.id === c.active) ?? c.list[0]; }

  /** The planned campaign this one was made from, and which chapters have started. */
  getPlanState(): { plan: string; started: string[]; ids: Record<string, { quests: string[]; handouts: string[]; shops: string[]; premades: string[]; setups?: string[] }> } | null {
    const f = join(this.dir, "plan.json");
    return readJson(f, null);
  }
  savePlanState(s: NonNullable<ReturnType<Store["getPlanState"]>>) { writeJson(join(this.dir, "plan.json"), s); }

  private readCharacters(charDir: string): Map<string, Character> {
    const out = new Map<string, Character>();
    mkdirSync(charDir, { recursive: true });
    for (const f of readdirSync(charDir).filter((f) => f.endsWith(".json"))) {
      const path = join(charDir, f);
      // One damaged sheet is set aside; it doesn't stop the server or the rest of the table.
      const c = readJson<Character | null>(path, null);
      if (!c) continue;
      if (typeof c.id !== "string" || !c.state || typeof c.state !== "object") { quarantine(path, new Error("not a character sheet")); continue; }
      c.money ??= 0; // characters saved before coins, items and buffs existed
      c.inventory = normalizeInventory(c.inventory, undefined, Infinity); // never cut what's already saved
      c.state.buffs ??= [];
      c.state.potionUsed ??= false;
      out.set(c.id, c);
    }
    return out;
  }

  private saveAccounts() {
    writeJson(this.accountsFile, this.accounts);
  }

  /** The first account created on a campaign becomes the DM. */
  register(name: string, pin: string): { account: Account; token: string } {
    name = name.trim();
    if (!name || name.length > 40) throw new Error("Pick a name up to 40 characters.");
    if (!/^\d{4,8}$/.test(pin)) throw new Error("The PIN must be 4 to 8 digits.");
    if (this.accounts.some((a) => a.name.toLowerCase() === name.toLowerCase())) throw new Error("That name is taken.");
    const salt = randomBytes(16).toString("hex");
    const account: Account = {
      id: newId(), name, role: this.accounts.length === 0 ? "dm" : "player",
      salt, pinHash: hashPin(pin, salt), tokens: [],
    };
    const token = randomBytes(24).toString("hex");
    account.tokens.push(token);
    this.accounts.push(account);
    this.saveAccounts();
    return { account, token };
  }

  login(name: string, pin: string): { account: Account; token: string } {
    const a = this.accounts.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
    if (!a || !timingSafeEqual(Buffer.from(hashPin(pin, a.salt), "hex"), Buffer.from(a.pinHash, "hex")))
      throw new Error("Wrong name or PIN.");
    const token = randomBytes(24).toString("hex");
    a.tokens = [...a.tokens.slice(-9), token]; // keep the last 10 devices signed in
    this.saveAccounts();
    return { account: a, token };
  }

  logout(token: string) {
    for (const a of this.accounts) a.tokens = a.tokens.filter((t) => t !== token);
    this.saveAccounts();
  }

  byToken(token: string | undefined): Account | undefined {
    return token ? this.accounts.find((a) => a.tokens.includes(token)) : undefined;
  }

  accountName(id: string) {
    return this.accounts.find((a) => a.id === id)?.name ?? "?";
  }

  /** The DM sets a new PIN for a player who forgot theirs; their other devices are signed out. */
  resetPin(id: string, pin: string): PublicAccount {
    const a = this.accounts.find((x) => x.id === id);
    if (!a) throw new Error("No such account.");
    if (!/^\d{4,8}$/.test(pin)) throw new Error("The PIN must be 4 to 8 digits.");
    a.salt = randomBytes(16).toString("hex");
    a.pinHash = hashPin(pin, a.salt);
    a.tokens = [];
    this.saveAccounts();
    return publicAccount(a);
  }

  /** Let a player read the DM's chapters of the rulebook, or take that back. */
  setFullBook(id: string, on: boolean): PublicAccount {
    const a = this.accounts.find((x) => x.id === id);
    if (!a) throw new Error("No such account.");
    if (on) a.fullBook = true; else delete a.fullBook;
    this.saveAccounts();
    return publicAccount(a);
  }

  listAccounts(): PublicAccount[] {
    return this.accounts.map(publicAccount);
  }

  characterList(): Character[] {
    return [...this.characters.values()];
  }

  private settingsFile() { return join(this.dir, "settings.json"); }

  /** Campaign settings the DM controls (the shop is open unless the DM closes it). */
  getSettings(): { shopOpen: boolean; party?: string[]; durability?: boolean; /** Where the party is: a flight point id (Chapters 6 and 8). */ location?: string; lastBackupAt?: number; /** Session zero items the DM has ticked. */ sessionZero?: string[] } {
    return { shopOpen: true, ...readJson(this.settingsFile(), {}) };
  }

  saveSettings(s: ReturnType<Store["getSettings"]>) {
    writeJson(this.settingsFile(), s);
  }

  private premadeFile() { return join(this.dir, "premade-encounters.json"); }

  getPremades(): PremadeEncounter[] {
    return readJson(this.premadeFile(), []);
  }

  savePremades(list: PremadeEncounter[]) {
    writeJson(this.premadeFile(), list);
  }

  private encounterFile() { return join(this.dir, "encounter.json"); }

  getEncounter(): Encounter {
    return readJson<Encounter | null>(this.encounterFile(), null) ?? emptyEncounter();
  }

  saveEncounter(e: Encounter) {
    writeJson(this.encounterFile(), e);
  }

  // ----- shops (shops.json): named merchants the DM opens; null until the campaign has any
  getShops(): import("@azeroth/rules").Shop[] | null {
    const f = join(this.dir, "shops.json");
    // A damaged file becomes "no shops" (saved at once), never "missing": missing means an old campaign that gets a Trading post.
    const list = readJson<import("@azeroth/rules").Shop[] | null | false>(f, null, false);
    if (list === false) { this.saveShops([]); return []; }
    return list;
  }
  saveShops(list: import("@azeroth/rules").Shop[]) { writeJson(join(this.dir, "shops.json"), list); }

  // ----- saved scene setups (setups.json): a prepared map to start again in one click
  getSetups(): SceneSetup[] {
    const f = join(this.dir, "setups.json");
    return readJson(f, []);
  }
  saveSetups(list: SceneSetup[]) { writeJson(join(this.dir, "setups.json"), list); }

  // ----- quests the DM writes (quests.json); each character's progress lives on the character
  getQuests(): import("@azeroth/rules").Quest[] {
    const f = join(this.dir, "quests.json");
    return readJson(f, []);
  }
  saveQuests(list: import("@azeroth/rules").Quest[]) { writeJson(join(this.dir, "quests.json"), list); }

  // ----- handouts (letters, wanted posters, riddles) in handouts.json
  getHandouts(): Handout[] {
    const f = join(this.dir, "handouts.json");
    return readJson(f, []);
  }
  saveHandouts(list: Handout[]) { writeJson(join(this.dir, "handouts.json"), list); }

  /** Players' private notes on handouts and NPCs: account id → handout id → text. */
  getNotes(): Record<string, Record<string, string>> {
    const f = join(this.dir, "handout-notes.json");
    return readJson(f, {});
  }
  saveNotes(n: Record<string, Record<string, string>>) { writeJson(join(this.dir, "handout-notes.json"), n); }

  // ----- sounds (sounds.json): the DM's music and sound effects, uploaded from their own files
  getSounds(): Sound[] {
    const f = join(this.dir, "sounds.json");
    return readJson(f, []);
  }
  saveSounds(list: Sound[]) { writeJson(join(this.dir, "sounds.json"), list); }
  /** The music playing now, for everyone (kept while the server runs). */
  playing: { id: string; name: string; file: string; volume: number; startedAt: number } | null = null;

  /** The NPC the party is talking to right now (shown in a corner of every screen it's for). */
  talking: string | null = null;

  // ----- the tabletop: scenes and tokens in vtt.json, pictures in assets/
  private vttFile() { return join(this.dir, "vtt.json"); }
  private vttCache?: VttState;

  getVtt(): VttState {
    if (!this.vttCache) {
      this.vttCache = readJson<VttState | null>(this.vttFile(), null) ?? emptyVtt();
    }
    return structuredClone(this.vttCache!);
  }

  saveVtt(v: VttState) {
    this.vttCache = structuredClone(v);
    writeJson(this.vttFile(), v);
  }

  assetDir() {
    const d = join(this.dir, "assets");
    mkdirSync(d, { recursive: true });
    return d;
  }

  // ----- the table log (log.jsonl, one line per entry; the last LOG_KEEP kept) and the session recaps (recaps.json)
  private logFile() { return join(this.dir, "log.jsonl"); }
  private logCount?: { dir: string; n: number };
  appendLog(line: LogEntry) {
    appendFileSync(this.logFile(), JSON.stringify(line) + "\n");
    if (this.logCount?.dir !== this.dir) this.logCount = { dir: this.dir, n: this.readLog().length };
    else this.logCount.n++;
    if (this.logCount.n > LOG_KEEP * 1.2) { // trim now and then, not on every line
      const keep = this.readLog().slice(-LOG_KEEP);
      writeFileSync(this.logFile() + ".tmp", keep.map((l) => JSON.stringify(l)).join("\n") + "\n");
      renameSync(this.logFile() + ".tmp", this.logFile());
      this.logCount.n = keep.length;
    }
  }
  /** The log, oldest first (a damaged line is skipped, not fatal). */
  readLog(since = 0): LogEntry[] {
    if (!existsSync(this.logFile())) return [];
    const out: LogEntry[] = [];
    for (const raw of readFileSync(this.logFile(), "utf8").split("\n")) {
      if (!raw.trim()) continue;
      try { const l = JSON.parse(raw); if (typeof l?.text === "string" && typeof l.at === "number" && l.at >= since) out.push(l); } catch { /* skip */ }
    }
    return out;
  }
  getRecaps(): Recap[] { return readJson(join(this.dir, "recaps.json"), []); }
  saveRecaps(l: Recap[]) { writeJson(join(this.dir, "recaps.json"), l); }

  // ----- painting on demand: the DM's OpenAI key (this laptop only, for every campaign), painted item icons, portrait requests
  getOpenAiKey(): string | undefined { return readJson<{ openai?: string }>(join(this.root, "secrets.json"), {}).openai || undefined; }
  setOpenAiKey(key: string | null) {
    const s = readJson<{ openai?: string }>(join(this.root, "secrets.json"), {});
    if (key) s.openai = key; else delete s.openai;
    writeJson(join(this.root, "secrets.json"), s);
  }
  /** Icons painted for items by name (slug → asset), for this campaign. */
  getItemArt(): Record<string, string> { return readJson(join(this.dir, "item-art.json"), {}); }
  saveItemArt(m: Record<string, string>) { writeJson(join(this.dir, "item-art.json"), m); }
  getPortraitRequests(): PortraitRequest[] { return readJson(join(this.dir, "portrait-requests.json"), []); }
  savePortraitRequests(l: PortraitRequest[]) { writeJson(join(this.dir, "portrait-requests.json"), l); }

  /** Save an uploaded picture; returns its file name. */
  saveAsset(bytes: Buffer, ext: string): string {
    const name = `${newId()}.${ext}`;
    writeFileSync(join(this.assetDir(), name), bytes);
    return name;
  }

  assetPath(name: string): string | undefined {
    if (!/^[a-f0-9]+\.(png|jpe?g|webp|gif|mp3|ogg|oga|wav|m4a|opus|weba)$/.test(name)) return undefined;
    const f = join(this.assetDir(), name);
    return existsSync(f) ? f : undefined;
  }

  getCharacter(id: string) {
    return this.characters.get(id);
  }

  /** Runs on every save (the app uses it to pin each item's bag slot). */
  beforeSave?: (c: Character) => void;

  saveCharacter(c: Character) {
    if (!/^[a-f0-9]+$/.test(c.id)) throw new Error("Bad character id");
    this.beforeSave?.(c);
    this.characters.set(c.id, c);
    writeJson(join(this.charDir, `${c.id}.json`), c);
  }

  deleteCharacter(id: string) {
    if (!/^[a-f0-9]+$/.test(id)) return;
    this.characters.delete(id);
    rmSync(join(this.charDir, `${id}.json`), { force: true });
  }
}
