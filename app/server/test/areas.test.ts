// Area spells on the map, end to end through the server: cast, place, roll, apply.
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
  classIndex: read("classes/index.json"), classes: ["warrior", "rogue", "priest", "mage", "shaman"].map((c) => read(`classes/${c}.json`)),
});

let server: Server;
let base = "";
const dir = mkdtempSync(join(tmpdir(), "azeroth-areas-"));

beforeAll(async () => {
  const app = createApp(new Store(dir), data, join(dir, "no-web"));
  server = createServer(app.handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
  await call("/register", undefined, "POST", { name: "Dm", pin: "1234" });
  await call("/register", undefined, "POST", { name: "Ana", pin: "5678" });
  await call("/register", undefined, "POST", { name: "Bo", pin: "0000" });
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

/** Turn the initiative tracker until a new round starts. */
async function nextRound(dm: string) {
  const round = async () => (await call("/encounter", dm)).json.encounter.round;
  const r = await round();
  for (let i = 0; i < 50 && (await round()) === r; i++) await call("/encounter", dm, "POST", { op: "next" });
}

describe("area spells on the map", () => {
  it("a mage drops Blizzard: every creature inside takes the same roll, nobody outside does, and Mana is spent", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const bo = (await call("/login", undefined, "POST", { name: "Bo", pin: "0000" })).json.token;
    await call("/encounter", dm, "POST", { op: "end" });
    const mage = (await call("/characters", ana, "POST", { ...hero, name: "Frosty", race: "human", classId: "mage", level: 9, weapon: undefined, equipment: {},
      baseScores: { str: 8, agi: 13, sta: 14, int: 15, spi: 12, pre: 10 }, racialIncreases: { int: 2, sta: 1 } })).json;
    expect(mage.error).toBeUndefined();
    const mageId = mage.character.id; mage.id = mageId;
    const scene = (await call("/vtt", dm, "POST", { op: "createScene", name: "Frozen field", cols: 40, rows: 40 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
    await call("/vtt", dm, "POST", { op: "addToken", sceneId: scene, characterId: mage.id, x: 2, y: 2 });
    const mt = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).tokens.find((t: any) => t.characterId === mage.id);
    await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: mt.id, x: 2, y: 2 }); mt.x = 2; mt.y = 2;
    const def = { name: "Ghoul", level: 5, grade: "normal", type: "Undead", hp: 200, ac: 12, attacks: [], saves: 0, dc: 13, initBonus: 0, features: [
      { name: "Dynamite (Slow Cast)", text: "Slow Cast, 60 ft, 10-ft radius: each creature in it makes a DC 13 Agility save, taking 20 (3d8 + 7) fire damage on a failure, or half as much on a success. Interruptible." }] };
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 3, hidden: false });
    const toks = () => call("/vtt", dm).then((r) => r.json.vtt.scenes.find((s: any) => s.id === scene).tokens);
    const ghouls = (await toks()).filter((t: any) => t.kind === "monster");
    expect(ghouls).toHaveLength(3);
    // Two in the middle of the storm, one far away.
    for (const [g, at] of [[ghouls[0], [10, 10]], [ghouls[1], [11, 11]], [ghouls[2], [30, 30]]] as const)
      expect((await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: g.id, x: at[0], y: at[1] })).status).toBe(200);
    // Bo's warrior is in the storm too: no friendly fire.
    const war = (await call("/characters", bo, "POST", { ...hero, name: "Durgha" })).json.character;
    await call("/vtt", dm, "POST", { op: "addToken", sceneId: scene, characterId: war.id });
    const wt = (await toks()).find((t: any) => t.characterId === war.id);
    await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: wt.id, x: 12, y: 10 });
    const warHp = (await call(`/characters/${war.id}`, bo)).json.character.state.hp;
    const manaBefore = (await call(`/characters/${mage.id}`, ana)).json.character.state.resource;

    expect((await call("/vtt", bo, "POST", { op: "castArea", sceneId: scene, source: { kind: "ability", characterId: mage.id, id: "blizzard" }, x: 11, y: 11 })).status).toBe(403); // not Bo's mage
    const far = await call("/vtt", ana, "POST", { op: "castArea", sceneId: scene, source: { kind: "ability", characterId: mage.id, id: "blizzard" }, x: 39, y: 39 });
    expect(far.status).toBe(400);
    expect(far.json.error).toMatch(/120 ft/);
    expect((await call("/vtt", ana, "POST", { op: "castArea", sceneId: scene, source: { kind: "ability", characterId: mage.id, id: "fireball" }, x: 11, y: 11 })).status).toBe(400); // one target

    const r = await call("/vtt", ana, "POST", { op: "castArea", sceneId: scene, source: { kind: "ability", characterId: mage.id, id: "blizzard" }, x: 11, y: 11 });
    expect(r.status).toBe(200);
    expect(r.json.template).toMatchObject({ kind: "circle", size: 20, color: "#5ab4ff", label: "Blizzard", area: { lasting: true, side: "party" } });
    const hp = async () => Object.fromEntries((await call("/encounter", dm)).json.encounter.entries.map((e: any) => [e.key, e.monster.hpCurrent]));
    const after = await hp();
    const hurt = [after[ghouls[0].entryKey], after[ghouls[1].entryKey]];
    expect(hurt[0]).toBeLessThan(200);
    expect(hurt[0]).toBe(hurt[1]); // one roll for everyone (no save)
    expect(after[ghouls[2].entryKey]).toBe(200); // outside
    expect(r.json.template.result).toHaveLength(2);
    expect(r.json.template.result.join(" ")).not.toMatch(/Durgha/);
    expect((await call(`/characters/${war.id}`, bo)).json.character.state.hp).toBe(warHp);
    const manaAfterCast = (await call(`/characters/${mage.id}`, ana)).json.character.state.resource;
    expect(manaAfterCast).toBeLessThan(manaBefore);
    // Not again this round.
    const again = await call("/vtt", ana, "POST", { op: "pulseArea", sceneId: scene, templateId: r.json.template.id });
    expect(again.status).toBe(409);
    expect(again.json.error).toMatch(/this round/);
    // Channel it again next round: it rolls again on whoever is still in it, and costs its Mana again.
    await nextRound(dm);
    const manaCast = (await call(`/characters/${mage.id}`, ana)).json.character.state.resource;
    const p = await call("/vtt", ana, "POST", { op: "pulseArea", sceneId: scene, templateId: r.json.template.id });
    expect(p.status).toBe(200);
    expect((await hp())[ghouls[0].entryKey]).toBeLessThan(hurt[0]);
    expect((await call(`/characters/${mage.id}`, ana)).json.character.state.resource).toBe(manaCast - (manaBefore - manaAfterCast));
    expect((await call("/log", ana)).json.log?.some?.((l: any) => /Blizzard/.test(l.text)) ?? true).toBe(true);

    // Frost Nova goes around the caster: only what's next to her.
    await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: ghouls[2].id, x: 3, y: 2 });
    const nova = await call("/vtt", ana, "POST", { op: "castArea", sceneId: scene, source: { kind: "ability", characterId: mage.id, id: "frost-nova" }, x: 30, y: 30 });
    expect(nova.status).toBe(200);
    expect(nova.json.template).toMatchObject({ x: mt.x + 0.5, y: mt.y + 0.5, size: 12.5 }); // 10 ft out from the edge of her square
    expect(nova.json.template.result.join(" ")).toMatch(/Ghoul/);
    expect(nova.json.template.result).toHaveLength(1);

    // The DM throws a goblin's Dynamite at the mage: she makes her Agility save.
    const g = ghouls[2];
    const before = (await call(`/characters/${mage.id}`, ana)).json.character.state.hp;
    // Another ghoul stands beside her, in the blast: monsters don't hurt each other either.
    await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: ghouls[0].id, x: 1, y: 3 });
    const pal = (await hp())[ghouls[0].entryKey];
    expect((await call("/vtt", ana, "POST", { op: "castArea", sceneId: scene, source: { kind: "monster", entryKey: g.entryKey, feature: "Dynamite (Slow Cast)" }, x: 2.5, y: 2.5 })).status).toBe(403);
    const boom = await call("/vtt", dm, "POST", { op: "castArea", sceneId: scene, source: { kind: "monster", entryKey: g.entryKey, feature: "Dynamite (Slow Cast)" }, x: 2.5, y: 2.5 });
    expect(boom.status).toBe(200);
    expect(boom.json.template).toMatchObject({ label: "Dynamite", color: "#ff7a2a", size: 10, area: { side: "monsters" } });
    expect(boom.json.template.result.join(" ")).toMatch(/Frosty \(save \d+: (made it|failed)\): \d+ damage/);
    expect((await call(`/characters/${mage.id}`, ana)).json.character.state.hp).toBeLessThan(before);
    // Blasts don't linger: Frost Nova's template went when the Dynamite landed; Blizzard (lasting) stays.
    const labels = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === scene).templates.map((x: any) => x.label);
    expect(labels).toEqual(["Blizzard", "Dynamite"]);
    // The thrower itself isn't caught in its own blast.
    expect(boom.json.template.result.join(" ")).not.toMatch(/Ghoul/);
    expect((await hp())[ghouls[0].entryKey]).toBe(pal);
  });

  it("a group heal heals its caster; a blast can't be set off again; totems go off once a round, only while they stand, and only from the map you're on", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const bo = (await call("/login", undefined, "POST", { name: "Bo", pin: "0000" })).json.token;
    const ad = (await call("/me", ana)).json;
    await call("/encounter", dm, "POST", { op: "end" });
    const scene = (await call("/vtt", dm, "POST", { op: "createScene", name: "Chapel", cols: 30, rows: 30 })).json.scene.id;
    const other = (await call("/vtt", dm, "POST", { op: "createScene", name: "Crypt", cols: 30, rows: 30 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
    const toks = () => call("/vtt", dm).then((r) => r.json.vtt.scenes.find((s: any) => s.id === scene).tokens);
    const place = async (characterId: string, x: number, y: number) => {
      await call("/vtt", dm, "POST", { op: "addToken", sceneId: scene, characterId, x, y });
      const t = (await toks()).find((k: any) => k.characterId === characterId);
      await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: t.id, x, y });
    };
    const hpOf = async (id: string, tok: string) => (await call(`/characters/${id}`, tok)).json.character.state.hp;

    // Prayer of Healing: "You and each ally within 30 feet" - the priest is healed too.
    const priest = (await call("/characters", ana, "POST", { ...hero, name: "Mender", race: "human", classId: "priest", level: 12, weapon: undefined, equipment: {},
      baseScores: { str: 8, agi: 13, sta: 14, int: 10, spi: 15, pre: 12 }, racialIncreases: { spi: 2, sta: 1 } })).json.character;
    const war = (await call("/characters", bo, "POST", { ...hero, name: "Brakk" })).json.character;
    await place(priest.id, 4, 4); await place(war.id, 5, 4);
    await call(`/characters/${priest.id}/action`, ana, "POST", { type: "damage", amount: 30 });
    await call(`/characters/${war.id}/action`, bo, "POST", { type: "damage", amount: 30 });
    const [pHp, wHp] = [await hpOf(priest.id, ana), await hpOf(war.id, bo)];
    const prayer = await call("/vtt", ana, "POST", { op: "castArea", sceneId: scene, source: { kind: "ability", characterId: priest.id, id: "prayer-of-healing" } });
    expect(prayer.status).toBe(200);
    expect(prayer.json.template.result.join(" ")).toMatch(/Mender: heals \d+/);
    expect(await hpOf(priest.id, ana)).toBeGreaterThan(pHp);
    expect(await hpOf(war.id, bo)).toBeGreaterThan(wHp);

    // Psychic Scream is over once it lands: no free re-rolls.
    const nova = await call("/vtt", ana, "POST", { op: "castArea", sceneId: scene, source: { kind: "ability", characterId: priest.id, id: "psychic-scream" } });
    expect(nova.json.error ?? nova.status).toBe(200);
    const again = await call("/vtt", ana, "POST", { op: "pulseArea", sceneId: scene, templateId: nova.json.template.id });
    expect(again.status).toBe(409);

    // A shaman and an Ogre to burn.
    const sham = (await call("/characters", ana, "POST", { ...hero, name: "Rakka", race: "orc", classId: "shaman", level: 20, weapon: undefined, equipment: {},
      baseScores: { str: 12, agi: 10, sta: 14, int: 10, spi: 15, pre: 10 }, racialIncreases: { spi: 2, sta: 1 } })).json.character;
    await place(sham.id, 10, 10);
    const def = { name: "Ogre", level: 5, grade: "normal", type: "Giant", hp: 500, ac: 10, attacks: [], saves: -10, dc: 13, initBonus: 0, features: [] };
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 1, hidden: false });
    const ogre = (await toks()).find((t: any) => t.kind === "monster");
    await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: ogre.id, x: 11, y: 11 });
    const totem = (id: string) => call("/vtt", ana, "POST", { op: "castArea", sceneId: scene, source: { kind: "totem", characterId: sham.id, id }, x: 11, y: 10 });
    const pulse = (t: any, tok = ana) => call("/vtt", tok, "POST", { op: "pulseArea", sceneId: scene, templateId: t.id });
    const labels = async () => (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === scene).templates.map((x: any) => x.label);

    // Fire Nova replaces Magma (one Fire totem): Magma's area leaves the map.
    const magma = (await totem("magma")).json.template;
    expect(magma.label).toBe("Magma Totem");
    const fn = (await totem("fire-nova")).json.template;
    expect(await labels()).not.toContain("Magma Totem");
    expect((await pulse(magma)).status).toBe(404);
    // It goes off at the start of the shaman's next turn, not the round it was placed; then it's destroyed.
    expect((await pulse(fn)).status).toBe(409);
    await nextRound(dm);
    expect((await pulse(fn)).status).toBe(200);
    expect(await labels()).not.toContain("Fire Nova Totem");
    expect((await call(`/characters/${sham.id}`, ana)).json.character.state.totems?.Fire).toBeUndefined();

    // A totem replaced from the sheet is gone from the map's point of view too.
    const m2 = (await totem("magma")).json.template;
    await call(`/characters/${sham.id}/action`, ana, "POST", { type: "totem", id: "searing" });
    await nextRound(dm);
    const stale = await pulse(m2);
    expect(stale.status).toBe(409);
    expect(stale.json.error).toMatch(/isn't standing/);

    // Only from the map you're on.
    const m3 = (await totem("magma")).json.template;
    await nextRound(dm);
    await call("/vtt", dm, "POST", { op: "sendPlayer", accountId: ad.account.id, sceneId: other });
    expect((await pulse(m3)).status).toBe(403);
    await call("/vtt", dm, "POST", { op: "sendPlayer", accountId: ad.account.id, sceneId: null });
    expect((await pulse(m3)).status).toBe(200);
    expect((await pulse(m3)).status).toBe(409); // once a round
  });
});
