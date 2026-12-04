// Campaign storage: plain JSON files in a folder (default app/campaign). Backup = copy the folder.

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { emptyEncounter, emptyVtt, normalizeInventory, type Character, type Encounter, type PremadeEncounter, type VttState } from "@azeroth/rules";

export interface Account {
  id: string;
  name: string;
  role: "dm" | "player";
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

export type PublicAccount = Pick<Account, "id" | "name" | "role">;
export const publicAccount = (a: Account): PublicAccount => ({ id: a.id, name: a.name, role: a.role });

function writeJson(path: string, value: unknown) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2));
  renameSync(tmp, path); // atomic: a crash never leaves half a file
}

const hashPin = (pin: string, salt: string) => scryptSync(pin, salt, 32).toString("hex");
export const newId = () => randomBytes(8).toString("hex");

/** A sound the DM uploaded: music loops for everyone; an effect plays once. */
export interface Sound { id: string; name: string; file: string; kind: "music" | "effect"; volume: number }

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
    if (existsSync(this.accountsFile)) this.accounts = JSON.parse(readFileSync(this.accountsFile, "utf8"));
    const active = this.registry().active;
    this.dir = active && active !== "main" && existsSync(join(root, "campaigns", active)) ? join(root, "campaigns", active) : root;
    this.charDir = join(this.dir, "characters");
    this.loadCharacters();
  }

  // ----- separate campaigns (campaigns.json): logins are shared; everything else belongs to one campaign
  private registryFile() { return join(this.root, "campaigns.json"); }
  private registry(): { active: string; mainName?: string; list: { id: string; name: string; createdAt: number; plan?: string }[] } {
    try { return { active: "main", list: [], ...(existsSync(this.registryFile()) ? JSON.parse(readFileSync(this.registryFile(), "utf8")) : {}) }; }
    catch { return { active: "main", list: [] }; }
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
    r.active = id;
    writeJson(this.registryFile(), r);
    this.dir = id === "main" ? this.root : join(this.root, "campaigns", id);
    this.charDir = join(this.dir, "characters");
    this.vttCache = undefined;
    this.loadCharacters();
  }
  activeCampaign() { const c = this.campaigns(); return c.list.find((x) => x.id === c.active) ?? c.list[0]; }

  /** The planned campaign this one was made from, and which chapters have started. */
  getPlanState(): { plan: string; started: string[]; ids: Record<string, { quests: string[]; handouts: string[]; shops: string[]; premades: string[] }> } | null {
    const f = join(this.dir, "plan.json");
    try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null; } catch { return null; }
  }
  savePlanState(s: NonNullable<ReturnType<Store["getPlanState"]>>) { writeJson(join(this.dir, "plan.json"), s); }

  private loadCharacters() {
    this.characters.clear();
    mkdirSync(this.charDir, { recursive: true });
    for (const f of readdirSync(this.charDir).filter((f) => f.endsWith(".json"))) {
      const c = JSON.parse(readFileSync(join(this.charDir, f), "utf8")) as Character;
      c.money ??= 0; // characters saved before coins, items and buffs existed
      c.inventory = normalizeInventory(c.inventory);
      c.state.buffs ??= [];
      c.state.potionUsed ??= false;
      this.characters.set(c.id, c);
    }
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

  listAccounts(): PublicAccount[] {
    return this.accounts.map(publicAccount);
  }

  characterList(): Character[] {
    return [...this.characters.values()];
  }

  private settingsFile() { return join(this.dir, "settings.json"); }

  /** Campaign settings the DM controls (the shop is open unless the DM closes it). */
  getSettings(): { shopOpen: boolean; party?: string[] } {
    try { return { shopOpen: true, ...(existsSync(this.settingsFile()) ? JSON.parse(readFileSync(this.settingsFile(), "utf8")) : {}) }; }
    catch { return { shopOpen: true }; }
  }

  saveSettings(s: { shopOpen: boolean; party?: string[] }) {
    writeJson(this.settingsFile(), s);
  }

  private premadeFile() { return join(this.dir, "premade-encounters.json"); }

  getPremades(): PremadeEncounter[] {
    try { return existsSync(this.premadeFile()) ? JSON.parse(readFileSync(this.premadeFile(), "utf8")) : []; }
    catch { return []; }
  }

  savePremades(list: PremadeEncounter[]) {
    writeJson(this.premadeFile(), list);
  }

  private encounterFile() { return join(this.dir, "encounter.json"); }

  getEncounter(): Encounter {
    try { return existsSync(this.encounterFile()) ? JSON.parse(readFileSync(this.encounterFile(), "utf8")) : emptyEncounter(); }
    catch { return emptyEncounter(); }
  }

  saveEncounter(e: Encounter) {
    writeJson(this.encounterFile(), e);
  }

  // ----- shops (shops.json): named merchants the DM opens; null until the campaign has any
  getShops(): import("@azeroth/rules").Shop[] | null {
    const f = join(this.dir, "shops.json");
    try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null; } catch { return null; }
  }
  saveShops(list: import("@azeroth/rules").Shop[]) { writeJson(join(this.dir, "shops.json"), list); }

  // ----- saved scene setups (setups.json): a prepared map to start again in one click
  getSetups(): SceneSetup[] {
    const f = join(this.dir, "setups.json");
    try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : []; } catch { return []; }
  }
  saveSetups(list: SceneSetup[]) { writeJson(join(this.dir, "setups.json"), list); }

  // ----- quests the DM writes (quests.json); each character's progress lives on the character
  getQuests(): import("@azeroth/rules").Quest[] {
    const f = join(this.dir, "quests.json");
    try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : []; } catch { return []; }
  }
  saveQuests(list: import("@azeroth/rules").Quest[]) { writeJson(join(this.dir, "quests.json"), list); }

  // ----- handouts (letters, wanted posters, riddles) in handouts.json
  getHandouts(): Handout[] {
    const f = join(this.dir, "handouts.json");
    try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : []; } catch { return []; }
  }
  saveHandouts(list: Handout[]) { writeJson(join(this.dir, "handouts.json"), list); }

  /** Players' private notes on handouts and NPCs: account id → handout id → text. */
  getNotes(): Record<string, Record<string, string>> {
    const f = join(this.dir, "handout-notes.json");
    try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {}; } catch { return {}; }
  }
  saveNotes(n: Record<string, Record<string, string>>) { writeJson(join(this.dir, "handout-notes.json"), n); }

  // ----- sounds (sounds.json): the DM's music and sound effects, uploaded from their own files
  getSounds(): Sound[] {
    const f = join(this.dir, "sounds.json");
    try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : []; } catch { return []; }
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
      try { this.vttCache = existsSync(this.vttFile()) ? JSON.parse(readFileSync(this.vttFile(), "utf8")) : emptyVtt(); }
      catch { this.vttCache = emptyVtt(); }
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
