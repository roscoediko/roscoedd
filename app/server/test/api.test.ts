import { mkdtempSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadGameData } from "@azeroth/rules";
import { createApp } from "../src/api";
import { Store } from "../src/store";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../../data");
const read = (p: string) => JSON.parse(readFileSync(join(dataDir, p), "utf8"));
const data = loadGameData({
  rules: read("rules.json"), races: read("races.json"), backgrounds: read("backgrounds.json"), items: read("items.json"), bestiary: read("bestiary.json"),
  classIndex: read("classes/index.json"), classes: ["warrior", "rogue", "priest"].map((c) => read(`classes/${c}.json`)),
});

let server: Server;
let base = "";
const dir = mkdtempSync(join(tmpdir(), "azeroth-"));

beforeAll(async () => {
  const app = createApp(new Store(dir), data, join(dir, "no-web"));
  server = createServer(app.handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
});
afterAll(() => server.close());

async function call(path: string, token?: string, method = "GET", body?: unknown) {
  const res = await fetch(base + "/api" + path, {
    method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

const hero = {
  name: "Garr", race: "orc", classId: "warrior", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 },
  equipment: { armor: "plate" }, money: 999999, kit: "a", weapon: "battleaxe", state: { hp: 999 },
};

describe("server", () => {
  let dm = "", p1 = "", p2 = "", id = "";
  it("first account is the DM", async () => {
    const a = await call("/register", undefined, "POST", { name: "Dm", pin: "1234" });
    const b = await call("/register", undefined, "POST", { name: "Ana", pin: "5678" });
    const c = await call("/register", undefined, "POST", { name: "Bo", pin: "0000" });
    [dm, p1, p2] = [a.json.token, b.json.token, c.json.token];
    expect([a.json.account.role, b.json.account.role]).toEqual(["dm", "player"]);
    expect((await call("/register", undefined, "POST", { name: "ana", pin: "1111" })).status).toBe(400);
    expect((await call("/login", undefined, "POST", { name: "Ana", pin: "0000" })).status).toBe(401);
    expect((await call("/login", undefined, "POST", { name: "ana", pin: "5678" })).status).toBe(200);
  });
  it("creating a character ignores client-sent state", async () => {
    const r = await call("/characters", p1, "POST", hero);
    id = r.json.character.id;
    expect(r.json.character.state.hp).toBe(12 + 2 * 8);
    expect(r.json.character.equipment).toMatchObject({ armor: "chain-mail", mainHand: "battleaxe" });
    expect(r.json.character.money).toBe(40);
  });
  it("only the DM changes gear and coins after creation", async () => {
    const mine = (await call(`/characters/${id}`, p1)).json.character;
    await call(`/characters/${id}`, p1, "PUT", { ...mine, money: 999999 });
    expect((await call(`/characters/${id}`, p1)).json.character.money).toBe(40);
    await call(`/characters/${id}`, dm, "PUT", { ...mine, money: 10000 });
    expect((await call(`/characters/${id}`, p1)).json.character.money).toBe(10000);
  });
  it("players see only their own characters; the DM sees all", async () => {
    expect((await call("/characters", p2)).json.characters).toHaveLength(0);
    expect((await call("/characters", dm)).json.characters).toHaveLength(1);
    expect((await call(`/characters/${id}/action`, p2, "POST", { type: "damage", amount: 5 })).status).toBe(404);
    const r = await call(`/characters/${id}/action`, dm, "POST", { type: "damage", amount: 5 });
    expect(r.json.character.state.hp).toBe(23);
  });
  it("rejects bad input and unknown actions", async () => {
    expect((await call("/characters", p1, "POST", { ...hero, classId: "mage" })).status).toBe(400);
    expect((await call("/characters", p1, "POST", { ...hero, level: 25 })).status).toBe(400);
    expect((await call(`/characters/${id}/action`, p1, "POST", { type: "explode" })).status).toBe(400);
    expect((await call("/characters")).status).toBe(401);
  });
  it("initiative tracker follows the players' sheets", async () => {
    await call(`/characters/${id}/action`, p1, "POST", { type: "startCombat", initiative: 14 });
    await call("/encounter", dm, "POST", { op: "addMonster", name: "Gnoll", init: 18 });
    let e = (await call("/encounter", p2)).json.encounter;
    expect(e.entries.map((x: any) => x.name)).toEqual(["Gnoll", "Garr"]);
    expect(e.turn).toBe(0);
    expect((await call("/encounter", p1, "POST", { op: "next" })).status).toBe(403);
    await call("/encounter", dm, "POST", { op: "next" });
    await call(`/characters/${id}/action`, p1, "POST", { type: "endTurn" });
    e = (await call("/encounter", p1)).json.encounter;
    expect([e.round, e.entries[e.turn].name]).toEqual([2, "Gnoll"]);
    await call("/encounter", dm, "POST", { op: "end" });
    expect((await call(`/characters/${id}`, p1)).json.character.state.inCombat).toBe(false);
  });
  it("a player heals another player's character", async () => {
    const healer = (await call("/characters", p2, "POST", { ...hero, name: "Mira", classId: "priest", kit: "b" })).json.character;
    expect((await call("/party", p2)).json.party.map((x: any) => x.name).sort()).toEqual(["Garr", "Mira"]);
    await call(`/characters/${id}/action`, dm, "POST", { type: "damage", amount: 10 });
    const before = (await call(`/characters/${id}`, p1)).json.character.state.hp;
    // A heal lands only after it's cast (and paid for), once per cast.
    expect((await call(`/characters/${healer.id}/support`, p2, "POST", { targets: [id], kind: "heal", buffId: "lesser-heal", amount: 6 })).status).toBe(409);
    expect((await call(`/characters/${healer.id}/action`, p2, "POST", { type: "useAbility", abilityId: "lesser-heal" })).status).toBe(200);
    await call(`/characters/${healer.id}/support`, p2, "POST", { targets: [id], kind: "heal", name: "Lesser Heal", buffId: "lesser-heal", amount: 6 });
    expect((await call(`/characters/${id}`, p1)).json.character.state.hp).toBe(before + 6);
    expect((await call(`/characters/${healer.id}/support`, p2, "POST", { targets: [id], kind: "heal", buffId: "lesser-heal", amount: 6 })).status).toBe(409);
    // You can only cast from your own character.
    expect((await call(`/characters/${healer.id}/support`, p1, "POST", { targets: [id], kind: "heal", amount: 99 })).status).toBe(404);
  });
  it("support spells can't be used to hand out made-up buffs, huge temp HP or heals the caster doesn't know", async () => {
    const healer = (await call("/characters", p2)).json.characters.find((x: any) => x.name === "Mira");
    const garr = () => call(`/characters/${id}`, p1).then((r) => r.json.character);
    const hpMax = () => call("/party", p2).then((r) => r.json.party.find((x: any) => x.id === id).hpMax);
    const maxBefore = await hpMax();
    // Not an ability the priest knows: no fake "Totally a spell" buffs and no free temp HP.
    for (const fake of [{ kind: "buff", name: "Totally a spell", effects: { hpMax: 50, attack: 5 } }, { kind: "temp", name: "x", amount: 1e12 }])
      expect((await call(`/characters/${healer.id}/support`, p2, "POST", { ...fake, targets: [id, healer.id] })).status).toBe(400);
    // Power Word: Shield at rank 1 is 3d6: the most it can give is 18 (and the client's numbers and effects are ignored).
    await call(`/characters/${healer.id}/action`, dm, "POST", { type: "longRest" });
    expect((await call(`/characters/${healer.id}/action`, p2, "POST", { type: "useAbility", abilityId: "power-word-shield" })).status).toBe(200);
    await call(`/characters/${healer.id}/support`, p2, "POST", { targets: [id, healer.id], kind: "temp", buffId: "power-word-shield", amount: 1e12, effects: { hpMax: 50 } });
    expect((await garr()).state.tempHp).toBe(18);
    expect((await call(`/characters/${healer.id}`, p2)).json.character.state.tempHp).toBe(0); // one target
    // A buff's effects come from the spell (Fortitude rank 1: +3), and casting it twice replaces it, not stacks.
    for (let i = 0; i < 2; i++) {
      await call(`/characters/${healer.id}/action`, dm, "POST", { type: "longRest" });
      expect((await call(`/characters/${healer.id}/action`, p2, "POST", { type: "useAbility", abilityId: "power-word-fortitude" })).status).toBe(200);
      await call(`/characters/${healer.id}/support`, p2, "POST", { targets: [id], kind: "buff", name: "Fort", buffId: "power-word-fortitude", effects: { hpMax: 50, attack: 5, str: 4 } });
    }
    expect(await hpMax()).toBe(maxBefore + 3);
    expect((await garr()).state.buffs.filter((x: any) => x.from === "Mira").map((x: any) => x.effects)).toEqual([{ hpMax: 3 }]);
    await call(`/characters/${id}/action`, dm, "POST", { type: "removeBuff", buffId: "power-word-fortitude" });
  });
  it("monsters: the DM sees stats, players only names and status; hidden ones stay hidden", async () => {
    const def = { name: "Gnoll", level: 3, grade: "normal", hp: 34, ac: 12, saves: 2, dc: 12, initBonus: 2, attacks: [{ name: "Spear", bonus: 4, damage: "1d8 + 2 piercing", count: 1 }], features: [] };
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 2 });
    await call("/encounter", dm, "POST", { op: "addMonsters", def: { ...def, name: "Ambusher" }, count: 1, hidden: true });
    const dmView = (await call("/encounter", dm)).json.encounter;
    expect(dmView.entries.filter((x: any) => x.monster)).toHaveLength(3);
    const key = dmView.entries.find((x: any) => x.name === "Gnoll 1").key;
    await call("/encounter", dm, "POST", { op: "monster", key, damage: 20 });
    const pv = (await call("/encounter", p1)).json.encounter;
    expect(pv.entries.some((x: any) => x.name === "Ambusher")).toBe(false);
    expect(pv.entries.every((x: any) => !x.monster)).toBe(true);
    expect(pv.entries.find((x: any) => x.name === "Gnoll 1").status).toBe("bloodied");
    expect((await call("/encounter", p1, "POST", { op: "monster", key, damage: 99 })).status).toBe(403);
    await call("/encounter", dm, "POST", { op: "end" });
  });
  it("premade encounters save and load", async () => {
    const def = { name: "Riverpaw Gnoll", level: 3, grade: "normal", hp: 34, ac: 12, saves: 2, dc: 12, initBonus: 2, attacks: [], features: [] };
    const saved = (await call("/premades", dm, "POST", { name: "Hogger's camp", groups: [{ def, count: 4 }] })).json.premade;
    expect((await call("/premades", p1)).status).toBe(403);
    await call("/encounter", dm, "POST", { op: "loadPremade", id: saved.id });
    expect((await call("/encounter", dm)).json.encounter.entries).toHaveLength(4);
    await call(`/premades/${saved.id}`, dm, "DELETE");
    expect((await call("/premades", dm)).json.premades).toHaveLength(0);
    await call("/encounter", dm, "POST", { op: "end" });
  });
  it("levels: the DM grants one, the player takes it with a roll and an ASI", async () => {
    const before = (await call(`/characters/${id}`, p1)).json.character;
    expect((await call(`/characters/${id}/levelup`, p1, "POST", { hpRoll: 7 })).status).toBe(403);
    expect((await call(`/characters/${id}`, p1, "PUT", { ...before, level: 9 })).json.character.level).toBe(before.level);
    await call("/party/levelup", dm, "POST", {});
    expect((await call("/party/levelup", p1, "POST", {})).status).toBe(403);
    expect((await call(`/characters/${id}/levelup`, p1, "POST", { hpRoll: 7 })).json.error).toMatch(/Ability Score/);
    const r = await call(`/characters/${id}/levelup`, p1, "POST", { hpRoll: 7, asi: { str: 1, sta: 1 } });
    expect([r.json.character.level, r.json.character.pendingLevels, r.json.character.hpRolls]).toEqual([before.level + 1, 0, { [String(before.level + 1)]: 7 }]);
    expect((await call(`/characters/${id}/levelup`, p1, "POST", {})).status).toBe(403);
  });
  it("loot: the DM hands out items and coins; players can't", async () => {
    const before = (await call(`/characters/${id}`, dm)).json.character;
    const item = { name: "Rough Belt of the Monkey", qty: 1, loot: { quality: "uncommon", slot: "waist", value: 200, scores: { agi: 9 } } };
    expect((await call("/loot/give", p1, "POST", { items: [{ characterId: id, item }] })).status).toBe(403);
    await call("/loot/give", dm, "POST", { items: [{ characterId: id, item }], coins: [{ characterId: id, amount: 150 }] });
    const after = (await call(`/characters/${id}`, dm)).json.character;
    expect(after.money).toBe(before.money + 150);
    const belt = after.inventory.find((i: any) => i.name === item.name);
    expect(belt.loot.scores).toEqual({ agi: 3 }); // cleaned to sane values
    const worn = await call(`/characters/${id}/action`, p1, "POST", { type: "equip", uid: belt.uid });
    expect(worn.json.character.equipment.worn.legs.name).toBe(item.name);
  });
  it("professions: choose, gather with a rolled total, recipes from items only", async () => {
    const act = (a: unknown, tok = p1) => call(`/characters/${id}/action`, tok, "POST", a);
    expect((await act({ type: "chooseProfession", profession: "herbalism" })).status).toBe(200);
    const g = await act({ type: "gather", profession: "herbalism", tier: 1, total: 15, natural: 12 });
    expect(g.json.character.inventory.some((i: any) => i.ref?.startsWith("mat:") && ["peacebloom", "silverleaf", "earthroot", "mageroyal", "briarthorn"].includes(i.ref.slice(4)))).toBe(true);
    expect((await act({ type: "gather", profession: "herbalism", tier: 1, total: 15 })).status).toBe(409); // once per long rest
    expect((await act({ type: "grantNode", profession: "herbalism" })).status).toBe(403);
    expect((await act({ type: "grantNode", profession: "herbalism" }, dm)).status).toBe(200);
    expect((await act({ type: "gather", profession: "herbalism", tier: 1, total: 15 })).status).toBe(200);
    expect((await call("/party/downtime", p1, "POST", {})).status).toBe(403);
    expect((await call("/party/downtime", dm, "POST", { ids: [id], days: 2 })).json.granted).toBe(1);
    // Downtime days now (Chapter 5): spend one on crafting for three work sessions.
    expect((await call(`/characters/${id}`, dm)).json.character.downtime.days).toBe(2);
    const crafted = (await act({ type: "downtime", activity: "craft" })).json.character;
    expect([crafted.downtime.days, crafted.craftSessions]).toEqual([1, (crafted.craftSessions)]);
    expect(crafted.downtime.log.at(-1).activity).toBe("Craft");
    // A check is rolled on the player's screen and sent with the activity.
    expect((await act({ type: "downtime", activity: "work" })).status).toBe(409);
    const worked = (await act({ type: "downtime", activity: "work", total: 13, nat: 11 })).json.character;
    expect(worked.downtime.days).toBe(0);
    expect((await act({ type: "downtime", activity: "work", total: 13, nat: 11 })).status).toBe(409); // no days left
    // Renown: the DM awards marks; players can't.
    expect((await act({ type: "renown", faction: "argent-dawn", marks: 2 })).status).toBe(403);
    const rep = (await act({ type: "renown", faction: "argent-dawn", marks: 3 }, dm)).json.character;
    expect(rep.renown["argent-dawn"]).toBe(3);
    expect((await act({ type: "learnRecipe", recipeId: "flask-of-the-titans" })).status).toBe(400);
    expect((await act({ type: "teachRecipe", recipeId: "flask-of-the-titans" })).status).toBe(403);
  });
  it("bags: buy one into a bag slot, move items, take it off", async () => {
    const act = (a: unknown, tok = p1) => call(`/characters/${id}/action`, tok, "POST", a);
    await call("/loot/give", dm, "POST", { coins: [{ characterId: id, amount: 1000 }] });
    // A new campaign has no shops: the DM sets up a Trading post (everything) and opens it.
    expect((await call("/shops", dm)).json.shops).toEqual([]);
    const tp = (await call("/shops", dm, "POST", { kind: "trading-post", name: "Trading post" })).json.shop;
    await call(`/shops/${tp.id}/open`, dm, "POST", { to: "all" });
    const b = await act({ type: "buyBag", ref: "bag:woolen-bag" });
    expect(b.status).toBe(200);
    const bagged = b.json.character;
    // A new warrior already wears the emptied Explorer's pack (6 slots); the Woolen bag (8) goes in the next slot.
    expect(bagged.equipment.bags.filter(Boolean).map((x: any) => x.name)).toEqual(["Explorer's pack (empty)", "Woolen bag"]);
    const cells: (string | null)[] = bagged.bagCells;
    expect(cells.length).toBe(30);
    const from = cells.findIndex(Boolean);
    const moved = await act({ type: "moveCell", from, to: 20 });
    expect(moved.json.character.bagCells[20]).toBe(cells[from]);
    expect(moved.json.message).toBeUndefined();
    // the DM's edit form keeps the bag
    const put = await call(`/characters/${id}`, dm, "PUT", moved.json.character);
    expect(put.json.character.equipment.bags.filter(Boolean).length).toBe(2);
    const off = await act({ type: "unequipBag", slot: bagged.equipment.bags.findIndex((x: any) => x?.name === "Woolen bag") });
    expect(off.status).toBe(200); // the backpack has room, so its contents just move back
    expect(off.json.character.inventory.some((i: any) => i.ref === "bag:woolen-bag")).toBe(true);
    expect(off.json.character.bagCells.length).toBe(22); // backpack 16 + the emptied pack 6
  });
  it("loot lands in a bag slot at once and stays put", async () => {
    const give = (item: unknown) => call("/loot/give", dm, "POST", { items: [{ characterId: id, item }] });
    await give({ name: "Moonstone Idol", qty: 1 });
    let ch = (await call(`/characters/${id}`, dm)).json.character;
    const idol = ch.inventory.find((i: any) => i.name === "Moonstone Idol").uid;
    const at = ch.bagCells.indexOf(idol);
    expect(at).toBeGreaterThanOrEqual(0); // saved, not just shown
    // free an earlier slot: the idol doesn't jump into it
    const earlier = ch.bagCells.findIndex((u: string | null, i: number) => u && u !== idol && i < at);
    if (earlier >= 0) {
      const victim = ch.inventory.find((i: any) => i.uid === ch.bagCells[earlier]);
      await call(`/characters/${id}/action`, p1, "POST", { type: "discard", uid: victim.uid, qty: victim.qty });
      ch = (await call(`/characters/${id}`, dm)).json.character;
      expect(ch.bagCells.indexOf(idol)).toBe(at);
    }
    // the same goods stack with what's already there
    const before = ch.inventory.length;
    await give({ name: "Moonstone Idol", qty: 1 });
    expect((await call(`/characters/${id}`, dm)).json.character.inventory.length).toBe(before);
  });
  it("saves to disk and reloads", () => {
    const again = new Store(dir);
    expect(again.getCharacter(id)?.state.hp).toBeGreaterThan(0);
  });
});

describe("shops", () => {
  it("players buy only in shops open to them, at that shop's prices and stock; picky shops refuse goods", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const bo = (await call("/login", undefined, "POST", { name: "Bo", pin: "0000" })).json.token;
    const anaId = (await call("/me", ana)).json.account.id;
    // The old one-stop shop is now the Trading post; close it so only the smithy is open.
    for (const sh of (await call("/shops", dm)).json.shops) await call(`/shops/${sh.id}/open`, dm, "POST", { to: null });
    const mine = (await call("/characters", ana, "POST", { ...hero, name: "Shopper", kit: "b" })).json.character;
    expect((await call("/shops", ana, "POST", { kind: "blacksmith" })).status).toBe(403);
    const smithy = (await call("/shops", dm, "POST", { kind: "blacksmith", name: "Smithy" })).json.shop;
    const sword = smithy.wares.find((w: any) => w.name === "Longsword");
    expect((await call("/shops", ana)).json.shops).toEqual([]); // closed
    expect((await call(`/characters/${mine.id}/action`, ana, "POST", { type: "buy", ref: sword.ref, shopId: smithy.id })).status).toBe(409);
    await call("/shops", dm, "POST", { id: smithy.id, markup: 200, items: smithy.wares.map((w: any) => ({ ref: w.ref, ...(w.ref === sword.ref ? { stock: 1 } : {}) })) });
    await call(`/shops/${smithy.id}/open`, dm, "POST", { to: [anaId] });
    expect((await call("/shops", bo)).json.shops).toEqual([]); // open for Ana only
    const before = (await call(`/characters/${mine.id}`, ana)).json.character.money;
    const r = await call(`/characters/${mine.id}/action`, ana, "POST", { type: "buy", ref: sword.ref, shopId: smithy.id });
    expect(r.status).toBe(200);
    expect(before - r.json.character.money).toBe(sword.listPrice * 2);
    expect((await call("/shops", ana)).json.shops[0].wares.find((w: any) => w.ref === sword.ref).stock).toBe(0);
    expect((await call(`/characters/${mine.id}/action`, ana, "POST", { type: "buy", ref: sword.ref, shopId: smithy.id })).json.error).toMatch(/sold out/);
    // A smithy that only buys what it sells won't take a torch.
    await call("/shops", dm, "POST", { id: smithy.id, buysAll: false });
    const c = (await call(`/characters/${mine.id}`, dm)).json.character;
    await call("/loot/give", dm, "POST", { items: [{ characterId: mine.id, item: { name: "Torch", qty: 1, ref: "light:torch" } }] });
    const torch = (await call(`/characters/${mine.id}`, ana)).json.character.inventory.find((i: any) => i.ref === "light:torch");
    expect((await call(`/characters/${mine.id}/action`, ana, "POST", { type: "sell", uid: torch.uid, shopId: smithy.id })).json.error).toMatch(/doesn't buy/);
    void c;
    await call(`/shops/${smithy.id}/open`, dm, "POST", { to: null });
    expect((await call(`/characters/${mine.id}/action`, ana, "POST", { type: "sell", uid: torch.uid })).status).toBe(409); // no shop open
    // Reopen the Trading post for the rest of the tests.
    for (const sh of (await call("/shops", dm)).json.shops) if (sh.name === "Trading post") await call(`/shops/${sh.id}/open`, dm, "POST", { to: "all" });
  });
});

describe("the tabletop", () => {
  let dm = "", ana = "", bo = "", anaChar = "", boChar = "", scene = "";
  it("the DM makes a map; players see only the active one", async () => {
    dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    bo = (await call("/login", undefined, "POST", { name: "Bo", pin: "0000" })).json.token;
    anaChar = (await call("/characters", ana, "POST", { ...hero, name: "Ana's hero" })).json.character.id;
    boChar = (await call("/characters", bo, "POST", { ...hero, name: "Bo's hero" })).json.character.id;
    expect((await call("/vtt", ana, "POST", { op: "createScene", name: "Nope" })).status).toBe(403);
    const r = await call("/vtt", dm, "POST", { op: "createScene", name: "Cellar", cols: 20, rows: 10 });
    scene = r.json.scene.id;
    expect(r.json.scene).toMatchObject({ width: 1400, height: 700 });
    await call("/vtt", dm, "POST", { op: "createScene", name: "Secret prep" });
    expect((await call("/vtt", ana)).json.vtt.scenes.map((s: any) => s.name)).toEqual(["Cellar"]);
    expect((await call("/vtt", dm)).json.vtt.scenes).toHaveLength(2);
  });
  it("tokens show live bars; players move only their own", async () => {
    await call("/vtt", dm, "POST", { op: "addParty", sceneId: scene });
    const toks = (await call("/vtt", ana)).json.vtt.scenes[0].tokens;
    const mine = toks.find((t: any) => t.characterId === anaChar);
    const his = toks.find((t: any) => t.characterId === boChar);
    expect(mine).toMatchObject({ hp: 28, hpMax: 28, resource: { kind: "rage", max: 6 } });
    expect((await call("/vtt", ana, "POST", { op: "move", sceneId: scene, tokenId: mine.id, x: 5.4, y: 99 })).status).toBe(200);
    expect((await call("/vtt", ana, "POST", { op: "move", sceneId: scene, tokenId: his.id, x: 1, y: 1 })).status).toBe(403);
    const moved = (await call("/vtt", bo)).json.vtt.scenes[0].tokens.find((t: any) => t.id === mine.id);
    expect(moved).toMatchObject({ x: 5, y: 9 }); // snapped, kept on the map
    await call(`/characters/${anaChar}/action`, ana, "POST", { type: "damage", amount: 5 });
    expect((await call("/vtt", bo)).json.vtt.scenes[0].tokens.find((t: any) => t.id === mine.id).hp).toBe(23);
  });
  it("the fight goes on the map; hidden monsters and GM tokens stay secret, and players never see monster HP", async () => {
    const def = { name: "Golem", level: 1, grade: "normal", type: "Mechanical", hp: 20, ac: 11, attacks: [], saves: 1, dc: 12, initBonus: 1, features: [] };
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 2, hidden: false });
    await call("/encounter", dm, "POST", { op: "addMonsters", def: { ...def, name: "Lurker" }, count: 1, hidden: true });
    await call("/vtt", dm, "POST", { op: "addToken", sceneId: scene, name: "Trap", layer: "gm" });
    const dmToks = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens;
    expect(dmToks.filter((t: any) => t.kind === "monster")).toHaveLength(3);
    expect(dmToks.find((t: any) => t.name.startsWith("Lurker")).layer).toBe("gm");
    expect(dmToks.find((t: any) => t.name.startsWith("Golem")).hp).toBe(20);
    const pToks = (await call("/vtt", ana)).json.vtt.scenes[0].tokens;
    expect(pToks.map((t: any) => t.name)).not.toContain("Trap");
    expect(pToks.some((t: any) => t.name.startsWith("Lurker"))).toBe(false);
    const golem = pToks.find((t: any) => t.name.startsWith("Golem"));
    expect(golem.hp).toBeUndefined();
    await call("/encounter", dm, "POST", { op: "monster", key: golem.entryKey, damage: 12 });
    expect((await call("/vtt", ana)).json.vtt.scenes[0].tokens.find((t: any) => t.id === golem.id).status).toBe("bloodied");
    // Reveal the lurker: its token moves to the Tokens layer.
    const lurker = dmToks.find((t: any) => t.name.startsWith("Lurker"));
    await call("/encounter", dm, "POST", { op: "monster", key: lurker.entryKey, hidden: false });
    expect((await call("/vtt", ana)).json.vtt.scenes[0].tokens.find((t: any) => t.id === lurker.id).layer).toBe("objects");
  });
  it("overlays: any size, see-through, turned, locked, stacked; they don't block tokens", async () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
    const file = (await (await fetch(base + "/api/vtt/asset", { method: "POST", headers: { authorization: `Bearer ${dm}`, "content-type": "image/png" }, body: png })).json()).file;
    const r = await call("/vtt", dm, "POST", { op: "addToken", sceneId: scene, kind: "overlay", name: "Rug", image: file, imageWidth: 420, imageHeight: 210, layer: "map" });
    const id = r.json.token.id;
    expect(r.json.token).toMatchObject({ kind: "overlay", w: 6, h: 3, layer: "map", opacity: 1 });
    await call("/vtt", dm, "POST", { op: "updateToken", sceneId: scene, tokenId: id, patch: { w: 4.1, opacity: 0.42, rotation: 450, locked: true, order: "back" } });
    const t = (await call("/vtt", ana)).json.vtt.scenes[0].tokens.find((x: any) => x.id === id);
    expect(t).toMatchObject({ w: 4, opacity: 0.4, rotation: 90, locked: true });
    expect(t.z).toBeLessThan(0);
    expect((await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: id, x: 1, y: 1 })).status).toBe(409);
    expect((await call("/vtt", ana, "POST", { op: "move", sceneId: scene, tokenId: id, x: 1, y: 1 })).status).toBe(403);
  });
  it("group moves, height, free placement and undo", async () => {
    const toks = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens;
    const a = toks.find((t: any) => t.characterId === anaChar), b = toks.find((t: any) => t.characterId === boChar);
    expect((await call("/vtt", ana, "POST", { op: "moveMany", sceneId: scene, moves: [{ tokenId: a.id, x: 1, y: 1 }] })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "moveMany", sceneId: scene, moves: [{ tokenId: a.id, x: 3, y: 3 }, { tokenId: b.id, x: 4, y: 3 }] });
    let now = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens;
    expect(now.find((t: any) => t.id === a.id)).toMatchObject({ x: 3, y: 3 });
    expect(now.find((t: any) => t.id === b.id)).toMatchObject({ x: 4, y: 3 });
    // Players set their own height, not anyone else's.
    expect((await call("/vtt", ana, "POST", { op: "elevate", sceneId: scene, tokenId: a.id, elevation: 30 })).status).toBe(200);
    expect((await call("/vtt", ana, "POST", { op: "elevate", sceneId: scene, tokenId: b.id, elevation: 30 })).status).toBe(403);
    expect((await call("/vtt", bo)).json.vtt.scenes[0].tokens.find((t: any) => t.id === a.id).elevation).toBe(30);
    // Free placement: the DM turns it on, then a move keeps the fraction.
    const prop = (await call("/vtt", dm, "POST", { op: "addToken", sceneId: scene, name: "Barrel" })).json.token.id;
    await call("/vtt", dm, "POST", { op: "updateToken", sceneId: scene, tokenId: prop, patch: { free: true } });
    await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: prop, x: 2.37, y: 1.5 });
    expect((await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens.find((t: any) => t.id === prop)).toMatchObject({ x: 2.35, y: 1.5 });
    // Undo takes back the DM's last change (the move), then the free toggle; players can't undo.
    expect((await call("/vtt/undo", dm)).json.next).toBeTruthy();
    expect((await call("/vtt", ana, "POST", { op: "undo", sceneId: scene })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "undo", sceneId: scene });
    const back = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens.find((t: any) => t.id === prop);
    expect(back.x === 2.35).toBe(false);
    await call("/vtt", dm, "POST", { op: "removeToken", sceneId: scene, tokenId: prop });
    await call("/vtt", dm, "POST", { op: "undo", sceneId: scene });
    expect((await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens.some((t: any) => t.id === prop)).toBe(true);
    await call("/vtt", ana, "POST", { op: "elevate", sceneId: scene, tokenId: a.id, elevation: 0 });
    // Undoing a move of the party puts them back, unless a player has moved since.
    await call("/vtt", dm, "POST", { op: "moveMany", sceneId: scene, moves: [{ tokenId: a.id, x: 8, y: 8 }, { tokenId: b.id, x: 9, y: 8 }] });
    await call("/vtt", ana, "POST", { op: "move", sceneId: scene, tokenId: a.id, x: 1, y: 8 });
    await call("/vtt", dm, "POST", { op: "undo", sceneId: scene });
    now = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens;
    expect(now.find((t: any) => t.id === b.id)).toMatchObject({ x: 4, y: 3 });
    expect(now.find((t: any) => t.id === a.id)).toMatchObject({ x: 1, y: 8 });
  });
  it("auras, family pictures and the turn clock", async () => {
    const toks = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens;
    const a = toks.find((t: any) => t.characterId === anaChar), b = toks.find((t: any) => t.characterId === boChar);
    // Players set their own aura only; everyone sees it.
    expect((await call("/vtt", ana, "POST", { op: "aura", sceneId: scene, tokenId: a.id, aura: { radius: 10, color: "#f1c40f", label: "Devotion Aura" } })).status).toBe(200);
    expect((await call("/vtt", ana, "POST", { op: "aura", sceneId: scene, tokenId: b.id, aura: { radius: 10 } })).status).toBe(403);
    expect((await call("/vtt", bo)).json.vtt.scenes[0].tokens.find((t: any) => t.id === a.id).aura).toEqual({ radius: 10, color: "#f1c40f", label: "Devotion Aura" });
    await call("/vtt", ana, "POST", { op: "aura", sceneId: scene, tokenId: a.id, aura: null });
    expect((await call("/vtt", bo)).json.vtt.scenes[0].tokens.find((t: any) => t.id === a.id).aura).toBeUndefined();
    // A picture for every Golem (the DM only).
    const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
    const file = (await (await fetch(base + "/api/vtt/asset", { method: "POST", headers: { authorization: `Bearer ${dm}`, "content-type": "image/png" }, body: png })).json()).file;
    expect((await call("/vtt", ana, "POST", { op: "monsterImage", name: "Golem 1", image: file })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "monsterImage", name: "Golem 1", image: file });
    const golems = (await call("/vtt", ana)).json.vtt.scenes[0].tokens.filter((t: any) => t.name.startsWith("Golem"));
    expect(golems.length).toBeGreaterThan(0);
    expect(golems.every((t: any) => t.image === file)).toBe(true);
    expect((await call("/vtt", dm)).json.vtt.monsterImages).toEqual({ golem: file });
    // The turn clock: a limit the DM sets; each turn starts it again; everyone gets the laptop's time.
    expect((await call("/encounter", ana, "POST", { op: "timer", seconds: 60 })).status).toBe(403);
    await call("/encounter", dm, "POST", { op: "timer", seconds: 60 });
    const e1 = (await call("/encounter", ana)).json.encounter;
    expect(e1).toMatchObject({ timer: 60 });
    expect(e1.now).toBeGreaterThan(0);
    await call("/encounter", dm, "POST", { op: "next" });
    expect((await call("/encounter", ana)).json.encounter.turnAt).toBeGreaterThanOrEqual(e1.turnAt ?? 0);
    await call("/encounter", dm, "POST", { op: "timer", seconds: 0 });
    expect((await call("/encounter", ana)).json.encounter.timer).toBeUndefined();
  });
  it("weather, and torches that burn down and get used up", async () => {
    expect((await call("/vtt", ana, "POST", { op: "weather", sceneId: scene, weather: { kind: "rain" } })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "weather", sceneId: scene, weather: { kind: "snow", intensity: 3 } });
    expect((await call("/vtt", ana)).json.vtt.scenes[0].weather).toEqual({ kind: "snow", intensity: 3 });
    await call("/vtt", dm, "POST", { op: "weather", sceneId: scene, weather: null });
    expect((await call("/vtt", ana)).json.vtt.scenes[0].weather).toBeUndefined();
    // Bo gets a torch, a lantern and one flask of oil.
    const torches = (r: any) => r.inventory.filter((i: any) => i.ref === "light:torch").reduce((n: number, i: any) => n + i.qty, 0);
    const oil = (r: any) => r.inventory.filter((i: any) => i.ref === "light:flask-of-oil").reduce((n: number, i: any) => n + i.qty, 0);
    await call("/loot/give", dm, "POST", { items: [
      { characterId: boChar, item: { ref: "light:torch", name: "Torch", qty: 1 } },
      { characterId: boChar, item: { ref: "light:lantern", name: "Lantern", qty: 1 } },
      { characterId: boChar, item: { ref: "light:flask-of-oil", name: "Flask of oil", qty: 1 } },
    ] });
    const before = torches((await call(`/characters/${boChar}`, bo)).json.character);
    const tok = async () => (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens.find((t: any) => t.characterId === boChar);
    const id = (await tok()).id;
    await call("/vtt", bo, "POST", { op: "setLight", sceneId: scene, tokenId: id, preset: "torch" });
    expect((await tok()).light.burnLeft).toBe(60);
    expect((await call("/vtt", bo, "POST", { op: "time", minutes: 30 })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "time", minutes: 20 });
    expect((await tok()).light.burnLeft).toBe(40);
    // Put out part-burnt, it keeps what's left; lit again, it carries on.
    await call("/vtt", bo, "POST", { op: "setLight", sceneId: scene, tokenId: id, preset: "none" });
    expect((await tok()).fuel).toEqual({ torch: 40 });
    await call("/vtt", bo, "POST", { op: "setLight", sceneId: scene, tokenId: id, preset: "torch" });
    expect((await tok()).light.burnLeft).toBe(40);
    // A short rest (an hour) burns it out: one torch fewer, and the light is gone.
    await call("/party/rest", dm, "POST", { kind: "short" });
    expect((await tok()).light).toBeUndefined();
    expect(torches((await call(`/characters/${boChar}`, bo)).json.character)).toBe(before - 1);
    // A lantern burns six hours on its oil, then takes the spare flask, then goes dark.
    await call("/vtt", bo, "POST", { op: "setLight", sceneId: scene, tokenId: id, preset: "lantern" });
    expect((await tok()).light.burnLeft).toBe(360);
    await call("/vtt", dm, "POST", { op: "time", minutes: 480 });
    expect((await tok()).light.burnLeft).toBe(240);
    expect(oil((await call(`/characters/${boChar}`, bo)).json.character)).toBe(0);
    await call("/vtt", dm, "POST", { op: "time", minutes: 240 });
    expect((await tok()).light).toBeUndefined();
  });
  it("sounds: the DM's music plays for everyone, effects play once", async () => {
    const wav = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(40)]);
    const up = (tok: string, kind: string) => fetch(base + `/api/sounds/upload?kind=${kind}&name=Tavern.mp3`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "audio/wav" }, body: wav });
    expect((await up(ana, "music")).status).toBe(403);
    const music = (await (await up(dm, "music")).json()).sound;
    const door = (await (await up(dm, "effect")).json()).sound;
    expect(music).toMatchObject({ name: "Tavern", kind: "music" });
    expect((await call("/sounds", ana)).json).toEqual({ sounds: [], playing: null });
    expect((await call("/sounds/play", ana, "POST", { id: music.id })).status).toBe(403);
    await call("/sounds/play", dm, "POST", { id: music.id });
    expect((await call("/sounds", ana)).json.playing).toMatchObject({ id: music.id, file: music.file });
    // Players can fetch it, in parts too (for looping and skipping).
    const r = await fetch(base + `/media/${music.file}?t=${ana}`, { headers: { range: "bytes=4-7" } });
    expect([r.status, r.headers.get("content-range"), r.headers.get("content-type")]).toEqual([206, "bytes 4-7/44", "audio/wav"]);
    expect((await call("/sounds/play", dm, "POST", { id: door.id })).status).toBe(200); // an effect doesn't stop the music
    expect((await call("/sounds", ana)).json.playing.id).toBe(music.id);
    await call(`/sounds/${music.id}`, dm, "POST", { volume: 0.2, name: "Lion's Pride Inn" });
    expect((await call("/sounds", ana)).json.playing.volume).toBe(0.2);
    await call(`/sounds/${music.id}`, dm, "DELETE");
    expect((await call("/sounds", ana)).json.playing).toBeNull();
    expect((await call("/sounds", dm)).json.sounds.map((x: any) => x.name)).toEqual(["Tavern"]);
  });
  it("several maps: move everyone, or send one player to another map", async () => {
    const other = (await call("/vtt", dm, "POST", { op: "createScene", name: "Upstairs", cols: 10, rows: 10 })).json.scene.id;
    const anaId = (await call("/me", ana)).json.account.id;
    expect((await call("/vtt", ana, "POST", { op: "sendPlayer", accountId: anaId, sceneId: other })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "sendPlayer", accountId: anaId, sceneId: other });
    const anaView = (await call("/vtt", ana)).json.vtt;
    expect(anaView.scenes.map((s: any) => s.name)).toEqual(["Upstairs"]);
    expect(anaView.activeScene).toBe(other);
    expect(anaView.scenes[0].tokens.map((t: any) => t.characterId)).toContain(anaChar); // her characters came with her
    expect(anaView.scenes[0].tokens.some((t: any) => t.characterId === boChar)).toBe(false);
    expect((await call("/vtt", bo)).json.vtt.scenes.map((s: any) => s.name)).toEqual(["Cellar"]);
    expect((await call("/vtt", dm)).json.vtt.playerScenes).toEqual({ [anaId]: other });
    // She can move on her map, not on the party's.
    const up = anaView.scenes[0].tokens.find((t: any) => t.characterId === anaChar);
    expect((await call("/vtt", ana, "POST", { op: "move", sceneId: other, tokenId: up.id, x: 2, y: 2 })).status).toBe(200);
    const cellarTok = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens.find((t: any) => t.characterId === anaChar);
    expect((await call("/vtt", ana, "POST", { op: "move", sceneId: scene, tokenId: cellarTok.id, x: 2, y: 2 })).status).toBe(403);
    // Move everyone back to the Cellar.
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
    expect((await call("/vtt", ana)).json.vtt.scenes.map((s: any) => s.name)).toEqual(["Cellar"]);
    expect((await call("/vtt", dm)).json.vtt.playerScenes).toEqual({});
  });
  it("deleting a character removes it, its tokens and its turn-order place; only the owner or DM can", async () => {
    const id = (await call("/characters", bo, "POST", { ...hero, name: "Doomed" })).json.character.id;
    await call("/vtt", dm, "POST", { op: "addParty", sceneId: scene });
    await call(`/characters/${id}/action`, bo, "POST", { type: "startCombat", initiative: 12 });
    expect((await call(`/characters/${id}`, ana, "DELETE")).status).toBe(404);
    expect((await call(`/characters/${id}`, bo, "DELETE")).status).toBe(200);
    expect((await call(`/characters/${id}`, dm)).status).toBe(404);
    const toks = (await call("/vtt", dm)).json.vtt.scenes.flatMap((s: any) => s.tokens);
    expect(toks.some((t: any) => t.characterId === id)).toBe(false);
    expect((await call("/encounter", dm)).json.encounter.entries.some((x: any) => x.characterId === id)).toBe(false);
  });
  it("fog of war: players aren't sent what's under it; only the DM changes it", async () => {
    const fogScene = (await call("/vtt", dm, "POST", { op: "createScene", name: "Dark", cols: 10, rows: 10 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "activate", sceneId: fogScene });
    const def = { name: "Shade", level: 1, grade: "normal", type: "Undead", hp: 10, ac: 11, attacks: [], saves: 1, dc: 12, initBonus: 1, features: [] };
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 1 });
    const shade = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === fogScene).tokens.find((t: any) => t.name.startsWith("Shade"));
    expect((await call("/vtt", ana, "POST", { op: "fog", sceneId: fogScene, action: "hideAll" })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "fog", sceneId: fogScene, action: "hideAll" });
    let seen = (await call("/vtt", ana)).json.vtt.scenes[0].tokens;
    expect(seen.some((t: any) => t.id === shade.id)).toBe(false);
    expect(seen.some((t: any) => t.characterId === anaChar)).toBe(true); // your own token is always there
    await call("/vtt", dm, "POST", { op: "fog", sceneId: fogScene, action: "area", area: { x: shade.x, y: shade.y, w: 1, h: 1, reveal: true } });
    seen = (await call("/vtt", ana)).json.vtt.scenes[0].tokens;
    expect(seen.some((t: any) => t.id === shade.id)).toBe(true);
    expect((await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === fogScene).tokens.some((t: any) => t.id === shade.id)).toBe(true);
    await call("/vtt", dm, "POST", { op: "fog", sceneId: fogScene, action: "revealAll" });
    expect((await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === fogScene).fog.areas).toHaveLength(1);
    await call("/encounter", dm, "POST", { op: "end" });
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
  });
  it("area templates: anyone on the map places them; only they or the DM remove them", async () => {
    const t = (await call("/vtt", bo, "POST", { op: "addTemplate", sceneId: scene, kind: "cone", x: 3.5, y: 2.2, size: 15, angle: 90 })).json.template;
    expect(t).toMatchObject({ kind: "cone", x: 3.5, y: 2, size: 15, byName: "Bo" });
    expect((await call("/vtt", ana)).json.vtt.scenes[0].templates).toHaveLength(1);
    expect((await call("/vtt", ana, "POST", { op: "removeTemplate", sceneId: scene, templateId: t.id })).status).toBe(403);
    expect((await call("/vtt", bo, "POST", { op: "removeTemplate", sceneId: scene, templateId: t.id })).status).toBe(200);
    expect((await call("/vtt", bo, "POST", { op: "addTemplate", sceneId: scene, kind: "hexagon" })).status).toBe(400);
  });
  it("whoever's turn it is remembers where they started", async () => {
    await call(`/characters/${boChar}/action`, bo, "POST", { type: "startCombat", initiative: 30 });
    const toks = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === scene).tokens;
    const bot = toks.find((t: any) => t.characterId === boChar);
    expect(bot.turnStart).toMatchObject({ x: bot.x, y: bot.y });
    expect(bot.speed).toBe(30);
    // Diagonals alternate 5 and 10 ft, and the count carries on between moves in the same turn.
    const dx = bot.x < 15 ? 1 : -1, dy = bot.y < 5 ? 1 : -1;
    const mine = async () => (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === scene).tokens.find((t: any) => t.characterId === boChar);
    await call("/vtt", bo, "POST", { op: "move", sceneId: scene, tokenId: bot.id, x: bot.x + dx, y: bot.y + dy });
    expect((await mine()).turnStart).toMatchObject({ ft: 5, diag: 1 });
    await call("/vtt", bo, "POST", { op: "move", sceneId: scene, tokenId: bot.id, x: bot.x + 2 * dx, y: bot.y + 2 * dy });
    expect((await mine()).turnStart).toMatchObject({ ft: 15, diag: 2 });
    await call("/vtt", bo, "POST", { op: "move", sceneId: scene, tokenId: bot.id, x: bot.x + 2 * dx, y: bot.y + dy });
    expect((await mine()).turnStart).toMatchObject({ ft: 20, diag: 2 });
    // Up to their speed: 10 ft are left, so a 15-ft move is refused (and the token stays put).
    const before = await mine();
    const far = await call("/vtt", bo, "POST", { op: "move", sceneId: scene, tokenId: bot.id, x: before.x - 3 * dx, y: before.y });
    expect(far.status).toBe(409);
    expect(far.json.error).toMatch(/15 ft, and you have 10 ft of movement left.*Dash/);
    expect(await mine()).toMatchObject({ x: before.x, y: before.y });
    // The Dash action adds their speed again for the rest of the turn.
    expect((await call("/vtt", ana, "POST", { op: "dash", sceneId: scene, tokenId: bot.id })).status).toBe(403);
    expect((await call("/vtt", bo, "POST", { op: "dash", sceneId: scene, tokenId: bot.id })).status).toBe(200);
    expect((await mine()).turnStart.dash).toBe(1);
    expect((await call("/vtt", bo, "POST", { op: "move", sceneId: scene, tokenId: bot.id, x: before.x - 3 * dx, y: before.y })).status).toBe(200);
    expect((await mine()).turnStart.ft).toBe(35);
    // Someone else in the fight can't move before their turn comes; the DM can always move anyone.
    await call(`/characters/${anaChar}/action`, ana, "POST", { type: "startCombat", initiative: 2 });
    const ant = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === scene).tokens.find((t: any) => t.characterId === anaChar);
    const wait = await call("/vtt", ana, "POST", { op: "move", sceneId: scene, tokenId: ant.id, x: ant.x === 0 ? 1 : ant.x - 1, y: ant.y });
    expect(wait.status).toBe(409);
    expect(wait.json.error).toMatch(/isn't your turn/);
    expect((await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: ant.id, x: ant.x === 0 ? 1 : ant.x - 1, y: ant.y })).status).toBe(200);
    await call("/encounter", dm, "POST", { op: "end" }); // out of the fight, players move freely again
  });
  it("a player's portrait goes on the sheet and on their token; their own token picture wins", async () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
    const up = async () => (await (await fetch(base + "/api/vtt/asset", { method: "POST", headers: { authorization: `Bearer ${ana}`, "content-type": "image/png" }, body: png })).json()).file;
    const face = await up(), tokenPic = await up();
    expect((await call(`/characters/${anaChar}/pictures`, bo, "POST", { portrait: face })).status).toBe(404); // not Bo's
    expect((await call(`/characters/${anaChar}/pictures`, ana, "POST", { portrait: "nope.png" })).status).toBe(400);
    expect((await call(`/characters/${anaChar}/pictures`, ana, "POST", { portrait: face })).json.character.portrait).toBe(face);
    const tokenOf = async () => (await call("/vtt", bo)).json.vtt.scenes[0].tokens.find((t: any) => t.characterId === anaChar);
    expect((await tokenOf()).image).toBe(face);
    await call(`/characters/${anaChar}/pictures`, ana, "POST", { tokenImage: tokenPic });
    expect((await tokenOf()).image).toBe(tokenPic);
    await call(`/characters/${anaChar}/pictures`, ana, "POST", { tokenImage: null });
    expect((await tokenOf()).image).toBe(face);
    // Saving the sheet keeps the pictures.
    const c = (await call(`/characters/${anaChar}`, ana)).json.character;
    expect((await call(`/characters/${anaChar}`, ana, "PUT", { ...c, notes: "hi" })).json.character.portrait).toBe(face);
  });
  it("walls, doors and darkness: players only get what their characters can see, and can't walk through walls", async () => {
    const dark = (await call("/vtt", dm, "POST", { op: "createScene", name: "Vault", cols: 12, rows: 6 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "activate", sceneId: dark });
    const mine = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === dark).tokens.find((t: any) => t.characterId === anaChar);
    await call("/vtt", dm, "POST", { op: "move", sceneId: dark, tokenId: mine.id, x: 1, y: 2 });
    // Only her hero on this map: the other characters wait elsewhere.
    for (const t of (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === dark).tokens)
      if (t.kind === "character" && t.id !== mine.id) await call("/vtt", dm, "POST", { op: "removeToken", sceneId: dark, tokenId: t.id });
    const guard = (await call("/vtt", dm, "POST", { op: "addToken", sceneId: dark, name: "Statue", x: 9, y: 2 })).json.token;
    // A wall down the middle with a door in it.
    expect((await call("/vtt", ana, "POST", { op: "addWalls", sceneId: dark, walls: [] })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "addWalls", sceneId: dark, walls: [{ a: { x: 6, y: 0 }, b: { x: 6, y: 2 } }, { a: { x: 6, y: 2 }, b: { x: 6, y: 3 }, door: true }, { a: { x: 6, y: 3 }, b: { x: 6, y: 6 } }] });
    const door = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === dark).walls.find((w: any) => w.door);
    const sees = async () => (await call("/vtt", ana)).json.vtt.scenes[0].tokens.some((t: any) => t.id === guard.id);
    expect(await sees()).toBe(true); // vision off: everything
    expect((await call("/vtt", ana, "POST", { op: "vision", sceneId: dark, enabled: true })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "vision", sceneId: dark, enabled: true, lighting: "bright", shared: false }); // only her own characters count
    expect(await sees()).toBe(false); // the wall is in the way
    expect((await call("/vtt", ana, "POST", { op: "move", sceneId: dark, tokenId: mine.id, x: 8, y: 2 })).status).toBe(409);
    await call("/vtt", ana, "POST", { op: "door", sceneId: dark, wallId: door.id, open: true });
    expect(await sees()).toBe(true);
    expect((await call("/vtt", ana, "POST", { op: "move", sceneId: dark, tokenId: mine.id, x: 8, y: 2 })).status).toBe(200);
    // In the dark, a human needs a light.
    await call("/vtt", dm, "POST", { op: "vision", sceneId: dark, lighting: "dark" });
    expect(await sees()).toBe(false); // an orc has no darkvision: even next to it, pitch black
    await call("/vtt", ana, "POST", { op: "move", sceneId: dark, tokenId: mine.id, x: 1, y: 2 });
    expect(await sees()).toBe(false);
    expect((await call("/vtt", bo, "POST", { op: "setLight", sceneId: dark, tokenId: mine.id, preset: "lantern" })).status).toBe(403);
    expect((await call("/vtt", ana, "POST", { op: "setLight", sceneId: dark, tokenId: mine.id, preset: "lantern" })).status).toBe(409); // no lantern in her bags
    await call("/loot/give", dm, "POST", { items: [{ characterId: anaChar, item: { name: "Lantern", qty: 1, ref: "light:lantern" } }] });
    expect((await call("/vtt", ana, "POST", { op: "setLight", sceneId: dark, tokenId: mine.id, preset: "lantern" })).status).toBe(200); // 60 ft reach
    expect(await sees()).toBe(true);
    // Locked doors: only the DM.
    await call("/vtt", dm, "POST", { op: "door", sceneId: dark, wallId: door.id, locked: true });
    expect((await call("/vtt", ana, "POST", { op: "door", sceneId: dark, wallId: door.id, open: true })).status).toBe(409);
    expect((await call("/vtt", ana)).json.vtt.scenes[0].walls.find((w: any) => w.id === door.id).locked).toBeUndefined();
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
  });
  it("explored areas: players keep a dim memory of where they've been; monsters there aren't re-sent", async () => {
    const cave = (await call("/vtt", dm, "POST", { op: "createScene", name: "Crawl", cols: 20, rows: 5 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "activate", sceneId: cave });
    for (const t of (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === cave).tokens)
      if (t.characterId !== anaChar) await call("/vtt", dm, "POST", { op: "removeToken", sceneId: cave, tokenId: t.id });
    const me = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === cave).tokens.find((t: any) => t.characterId === anaChar);
    await call("/vtt", dm, "POST", { op: "move", sceneId: cave, tokenId: me.id, x: 1, y: 2 });
    const rat = (await call("/vtt", dm, "POST", { op: "addToken", sceneId: cave, name: "Rat", x: 2, y: 2 })).json.token;
    await call("/vtt", dm, "POST", { op: "vision", sceneId: cave, lighting: "dark" });
    await call("/vtt", ana, "POST", { op: "setLight", sceneId: cave, tokenId: me.id, preset: "lantern" });
    await new Promise((r) => setTimeout(r, 100));
    let view = (await call("/vtt", ana)).json.vtt.scenes[0];
    expect(view.explored?.party?.bits).toMatch(/[1-9a-f]/);
    expect(view.tokens.some((t: any) => t.id === rat.id)).toBe(true);
    await call("/vtt", ana, "POST", { op: "setLight", sceneId: cave, tokenId: me.id, preset: "none" });
    await call("/vtt", dm, "POST", { op: "move", sceneId: cave, tokenId: me.id, x: 18, y: 2 });
    await new Promise((r) => setTimeout(r, 100));
    view = (await call("/vtt", ana)).json.vtt.scenes[0];
    expect(view.explored.party.bits).toMatch(/[1-9a-f]/); // still remembered
    expect(view.tokens.some((t: any) => t.id === rat.id)).toBe(false); // but the rat isn't sent
    expect((await call("/vtt", ana, "POST", { op: "forgetExplored", sceneId: cave })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "forgetExplored", sceneId: cave });
    await new Promise((r) => setTimeout(r, 100));
    expect((await call("/vtt", ana)).json.vtt.scenes[0].explored?.party).toBeUndefined();
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
  });
  it("erasing a lighting zone by tapping removes the top one under the tap (the server decides, from its own list)", async () => {
    const z = (await call("/vtt", dm, "POST", { op: "createScene", name: "Zones", cols: 12, rows: 8 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "addZone", sceneId: z, zone: { shape: "rect", x: 2, y: 2, w: 4, h: 4, lighting: "dark" } });
    await call("/vtt", dm, "POST", { op: "addZone", sceneId: z, zone: { shape: "poly", points: [{ x: 3, y: 3 }, { x: 5, y: 3 }, { x: 5, y: 5 }, { x: 3, y: 5 }], lighting: "bright" } });
    const zones = async () => (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === z).lightZones;
    expect((await call("/vtt", ana, "POST", { op: "removeZoneAt", sceneId: z, x: 4, y: 4 })).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "removeZoneAt", sceneId: z, x: 4, y: 4 });
    expect((await zones()).map((x: any) => x.lighting)).toEqual(["dark"]); // the lasso on top went, the darkness stays
    await call("/vtt", dm, "POST", { op: "removeZoneAt", sceneId: z, x: 11, y: 7 }); // nothing there
    expect((await zones()).length).toBe(1);
    expect((await call("/vtt", dm, "POST", { op: "removeZoneAt", sceneId: z, x: "here", y: 1 })).status).toBe(400);
  });
  it("saved setups: a prepared map starts as a fresh copy, monsters in the turn order", async () => {
    const prep = (await call("/vtt", dm, "POST", { op: "createScene", name: "Deadmines gate", cols: 12, rows: 8 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "addWalls", sceneId: prep, walls: [{ a: { x: 6, y: 0 }, b: { x: 6, y: 3 } }, { a: { x: 6, y: 3 }, b: { x: 6, y: 4 }, door: true }] });
    await call("/vtt", dm, "POST", { op: "addLight", sceneId: prep, preset: "brazier", x: 8, y: 2 });
    await call("/vtt", dm, "POST", { op: "vision", sceneId: prep, enabled: true, lighting: "dark" });
    await call("/vtt", dm, "POST", { op: "addZone", sceneId: prep, zone: { shape: "rect", x: 0, y: 0, w: 3, h: 3, lighting: "bright" } });
    await call("/encounter", dm, "POST", { op: "end" });
    const def = { name: "Defias Guard", level: 2, grade: "normal", type: "Humanoid", hp: 22, ac: 13, attacks: [], saves: 1, dc: 12, initBonus: 1, features: [] };
    await call("/vtt", dm, "POST", { op: "activate", sceneId: prep });
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 2 });
    await call("/encounter", dm, "POST", { op: "addMonsters", def: { ...def, name: "Ambusher" }, count: 1, hidden: true });
    const placed = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === prep).tokens.filter((t: any) => t.kind === "monster");
    await call("/vtt", dm, "POST", { op: "move", sceneId: prep, tokenId: placed[0].id, x: 9, y: 5 });
    expect((await call("/vtt", ana, "POST", { op: "saveSetup", sceneId: prep, name: "Gate" })).status).toBe(403);
    const saved = (await call("/vtt", dm, "POST", { op: "saveSetup", sceneId: prep, name: "Gate" })).json.setup;
    const list = (await call("/vtt/setups", dm)).json.setups;
    expect(list.find((x: any) => x.id === saved.id)).toMatchObject({ name: "Gate", monsters: 3, lights: 1, walls: 2 });
    await call("/encounter", dm, "POST", { op: "end" });
    // Start it: a new map with everything, the monsters back in the turn order, everyone moved there.
    const started = (await call("/vtt", dm, "POST", { op: "startSetup", setupId: saved.id, activate: true })).json.scene;
    const s2 = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === started.id);
    expect(s2.id).not.toBe(prep);
    expect(s2.walls).toHaveLength(2);
    expect(s2.walls.find((w: any) => w.door).open).toBe(false);
    expect(s2.lightZones).toHaveLength(1);
    expect(s2.vision).toMatchObject({ enabled: true, lighting: "dark" });
    expect(s2.tokens.filter((t: any) => t.kind === "light")).toHaveLength(1);
    const ms = s2.tokens.filter((t: any) => t.kind === "monster");
    expect(ms).toHaveLength(3);
    expect(ms.some((t: any) => t.x === 9 && t.y === 5)).toBe(true);
    expect(ms.find((t: any) => t.name.startsWith("Ambusher")).layer).toBe("gm");
    const enc = (await call("/encounter", dm)).json.encounter;
    expect(enc.entries.filter((x: any) => x.monster).map((x: any) => x.monster.hpCurrent)).toEqual([22, 22, 22]);
    expect(s2.tokens.some((t: any) => t.characterId === anaChar)).toBe(true); // the party arrived
    expect((await call("/vtt", ana)).json.vtt.activeScene).toBe(started.id);
    // The original map is untouched, and starting again makes another copy.
    const again = (await call("/vtt", dm, "POST", { op: "startSetup", setupId: saved.id })).json.scene;
    expect(again.id).not.toBe(started.id);
    await call("/encounter", dm, "POST", { op: "end" });
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
  });
  it("handouts: written by the DM, seen only once shown, and only by who they're for", async () => {
    const boId = (await call("/me", bo)).json.account.id;
    expect((await call("/handouts", ana, "POST", { title: "Forged letter" })).status).toBe(403);
    const h = (await call("/handouts", dm, "POST", { title: "Wanted: Garrick Rusk", text: "50 copper, dead or alive", to: [boId] })).json.handout;
    expect((await call("/handouts", bo)).json.handouts).toEqual([]); // not shown yet
    expect((await call(`/handouts/${h.id}/show`, bo, "POST")).status).toBe(403);
    await call(`/handouts/${h.id}/show`, dm, "POST");
    expect((await call("/handouts", bo)).json.handouts.map((x: any) => x.title)).toEqual(["Wanted: Garrick Rusk"]);
    expect((await call("/handouts", ana)).json.handouts).toEqual([]);
    expect((await call("/handouts", dm, "POST", { title: "Nobody", to: [] })).status).toBe(400);
    await call(`/handouts/${h.id}`, dm, "DELETE");
    expect((await call("/handouts", bo)).json.handouts).toEqual([]);
  });
  it("NPC cards: the DM's notes stay private; talking now adds them to People; players keep their own notes", async () => {
    const npc = (await call("/handouts", dm, "POST", { kind: "npc", title: "Hollis Dunn", role: "Foreman", text: "Soft voice, new boots.", dmNotes: "Sells the harvest schedule to the Defias" })).json.handout;
    expect(npc).toMatchObject({ kind: "npc", role: "Foreman", dmNotes: "Sells the harvest schedule to the Defias" });
    expect((await call("/talking", ana, "POST", { id: npc.id })).status).toBe(403);
    await call("/talking", dm, "POST", { id: npc.id });
    const seen = (await call("/handouts", ana)).json.handouts.find((h: any) => h.id === npc.id);
    expect(seen).toMatchObject({ title: "Hollis Dunn", role: "Foreman" });
    expect(seen.dmNotes).toBeUndefined();
    expect((await call("/talking", bo)).json.npc).toMatchObject({ title: "Hollis Dunn" });
    expect((await call("/talking", bo)).json.npc.dmNotes).toBeUndefined();
    await call(`/handouts/${npc.id}/note`, ana, "POST", { text: "He's lying about the night watch." });
    expect((await call("/handouts", ana)).json.handouts.find((h: any) => h.id === npc.id).myNote).toBe("He's lying about the night watch.");
    expect((await call("/handouts", bo)).json.handouts.find((h: any) => h.id === npc.id).myNote).toBeUndefined();
    await call("/talking", dm, "POST", { id: null });
    expect((await call("/talking", ana)).json.npc).toBeNull();
    // Someone who wasn't shown it can't write notes on it.
    const secret = (await call("/handouts", dm, "POST", { title: "Secret" })).json.handout;
    expect((await call(`/handouts/${secret.id}/note`, ana, "POST", { text: "x" })).status).toBe(404);
  });
  it("drawings: players draw on the Tokens layer and rub out only their own; GM-layer drawings stay secret", async () => {
    const d = (await call("/vtt", bo, "POST", { op: "draw", sceneId: scene, points: [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 1 }], color: "#ff0000", width: 0.1, layer: "gm" })).json.drawing;
    expect(d.layer).toBe("objects");
    await call("/vtt", dm, "POST", { op: "draw", sceneId: scene, points: [{ x: 4, y: 4 }, { x: 5, y: 5 }], layer: "gm" });
    expect((await call("/vtt", ana)).json.vtt.scenes[0].drawings).toHaveLength(1);
    expect((await call("/vtt", ana, "POST", { op: "erase", sceneId: scene, drawingId: d.id })).status).toBe(403);
    expect((await call("/vtt", bo, "POST", { op: "erase", sceneId: scene, drawingId: d.id })).status).toBe(200);
  });
  it("fog can be hand-drawn: lasso and brush pieces", async () => {
    const r = await call("/vtt", dm, "POST", { op: "fog", sceneId: scene, action: "area", area: { shape: "brush", points: [{ x: 1, y: 1 }, { x: 4, y: 1 }], r: 1, reveal: true } });
    expect(r.status).toBe(200);
    expect((await call("/vtt", dm, "POST", { op: "fog", sceneId: scene, action: "area", area: { shape: "poly", points: [{ x: 1, y: 1 }], reveal: true } })).status).toBe(400);
    const fog = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === scene).fog;
    expect(fog.areas.at(-1)).toMatchObject({ shape: "brush", r: 1 });
    await call("/vtt", dm, "POST", { op: "fog", sceneId: scene, action: "disable" });
  });
  it("pictures: anyone signed in uploads, and they need a sign-in to load", async () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
    const up = (token: string) => fetch(base + "/api/vtt/asset", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "image/png" }, body: png });
    expect((await up(ana)).status).toBe(200); // players upload their own portraits and tokens
    const file = (await (await up(dm)).json()).file;
    expect(file).toMatch(/^[a-f0-9]+\.png$/);
    expect((await fetch(`${base}/media/${file}`)).status).toBe(401);
    const ok = await fetch(`${base}/media/${file}?t=${ana}`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/png");
    expect((await fetch(`${base}/media/../accounts.json?t=${ana}`)).status).not.toBe(200);
  });
});
