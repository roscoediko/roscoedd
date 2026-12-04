import { describe, expect, it } from "vitest";
import { areaOfAbility, areaOfBoon, areaOfMonsterFeature, continueChannel, derive, resolveArea, rosterMonster, useAbility, type AreaSpell } from "../src";
import { data, make } from "./fixtures";

/** Every area ability a class has at a level (with all its talents), by name. */
function areas(cls: string, level: number) {
  const talents: Record<string, number> = {};
  for (const tr of data.classes[cls].talentTrees) for (const tier of tr.tiers) for (const t of tier.talents) talents[t.id] = t.ranks ?? 1;
  const s = derive(make(cls, level, {}, { talents }), data);
  return Object.fromEntries(s.abilities.map((k) => [k.ability.name, areaOfAbility(k, s.dc)]).filter(([, a]) => a)) as Record<string, AreaSpell>;
}

describe("area spells read from the rules", () => {
  it("mage: Blizzard is a placed 20-ft circle that lasts; Frost Nova and Arcane Explosion surround the caster; Cone of Cold is a cone", () => {
    const m = areas("mage", 9);
    expect(m.Blizzard).toMatchObject({ shape: "circle", size: 20, origin: "point", range: 120, targets: "enemies", lasting: true, school: "Frost", color: "#5ab4ff" });
    expect(m["Frost Nova"]).toMatchObject({ shape: "circle", size: 10, origin: "self", targets: "enemies", save: { ability: "agi" } });
    expect(m["Arcane Explosion"]).toMatchObject({ size: 10, origin: "self", save: { ability: "agi", half: true } });
    expect(m["Cone of Cold"]).toMatchObject({ shape: "cone", size: 30, origin: "self", save: { ability: "sta" } });
    expect(m.Flamestrike).toMatchObject({ size: 10, origin: "point", save: { ability: "agi", half: true } });
    expect(m.Flamestrike.dice).not.toContain("/");
    expect(m.Fireball).toBeUndefined(); // one target
  });
  it("healing areas heal allies; Holy Nova does both; Holy Wrath only hurts Undead and Demons", () => {
    expect(areas("priest", 12)["Prayer of Healing"]).toMatchObject({ targets: "allies", size: 30 });
    expect(areas("priest", 12)["Holy Nova"]).toMatchObject({ targets: "enemies", dice: expect.any(String), heal: expect.any(String) });
    expect(areas("druid", 14).Tranquility).toMatchObject({ targets: "allies", lasting: true });
    expect(areas("paladin", 17)["Holy Wrath"].only).toEqual(["Undead", "Demon"]);
    expect(areas("paladin", 17)["Turn Undead"].only).toEqual(["Undead"]);
    // "You and each ally": the caster is healed too; Holy Nova's "each ally of your choice" isn't.
    expect(areas("priest", 12)["Prayer of Healing"].healsCaster).toBe(true);
    expect(areas("druid", 14).Tranquility.healsCaster).toBe(true);
    expect(areas("priest", 12)["Holy Nova"].healsCaster).toBeUndefined();
    expect(areas("paladin", 17).Consecration).toMatchObject({ origin: "self", size: 10, lasting: true, targets: "enemies" });
  });
  it("conditions: Psychic Scream frightens, Challenging Shout taunts, Inferno stuns", () => {
    expect(areas("priest", 5)["Psychic Scream"]).toMatchObject({ condition: "Frightened", save: { ability: "spi" } });
    expect(areas("warrior", 9)["Challenging Shout"]).toMatchObject({ condition: "Taunted", targets: "enemies" });
    expect(areas("warlock", 17).Inferno.condition).toBe("Stunned");
    expect(areas("warlock", 17)["Howl of Terror"]).toMatchObject({ condition: "Frightened", save: { ability: "spi" }, origin: "self", size: 15 });
  });
  it("saves: 'half damage only' halves; Frost Nova's damage isn't saved against; Inferno rolls both its dice", () => {
    expect(areas("warrior", 20)["Thunder Clap"].save).toMatchObject({ ability: "sta", half: true });
    expect(areas("mage", 20)["Cone of Cold"].save).toMatchObject({ ability: "sta", half: true });
    expect(areas("mage", 20)["Blast Wave"].save).toMatchObject({ half: true });
    expect(areas("mage", 20)["Frost Nova"].save).toMatchObject({ ability: "agi", damageStands: true });
    expect(areas("mage", 20)["Arcane Explosion"].save?.damageStands).toBeUndefined();
    expect(areas("priest", 20)["Holy Nova"].save).toMatchObject({ half: false }); // "succeed ... or take": no damage on a success
    expect(areas("priest", 20)["Holy Nova"].save?.damageStands).toBeUndefined();
    const inferno = areas("warlock", 20).Inferno;
    expect(inferno.save).toMatchObject({ ability: "sta", half: true });
    expect(inferno.dice).toBe("4d10 + 4d10"); // bludgeoning plus Fire
    // A successful save: Inferno halves, Frost Nova still deals all of it.
    const ok = resolveArea(inferno, "party", [{ id: "i", name: "Imp", side: "monsters", saveBonus: 0 }], () => 0.99);
    expect(ok.damage).toBe(80);
    expect(ok.outcomes[0]).toMatchObject({ save: { ok: true }, damage: 40 });
    const nova = resolveArea(areas("mage", 20)["Frost Nova"], "party", [{ id: "i", name: "Imp", side: "monsters", saveBonus: 0 }], () => 0.99);
    expect(nova.outcomes[0]).toMatchObject({ save: { ok: true }, damage: nova.damage });
    expect(nova.damage).toBeGreaterThan(0);
    // Holy Wrath reaches the Imp (Demon) as well as the Ghoul (Undead), not the Wolf.
    const wrath = resolveArea(areas("paladin", 20)["Holy Wrath"], "party", [
      { id: "i", name: "Imp", side: "monsters", type: "Demon", saveBonus: 0 }, { id: "g", name: "Ghoul", side: "monsters", type: "Undead", saveBonus: 0 },
      { id: "w", name: "Wolf", side: "monsters", type: "Beast", saveBonus: 0 }], () => 0.1);
    expect(wrath.outcomes.map((o) => o.name)).toEqual(["Imp", "Ghoul"]);
  });
  it("continuing a channel costs its Mana again and the action, but not its once-per-rest use", () => {
    const c = make("druid", 14, {});
    const cast = useAbility(c, data, "tranquility", {});
    expect(cast.error).toBeUndefined();
    expect(useAbility(cast.character, data, "tranquility", {}).error).toMatch(/spent/); // once per rest
    const go = continueChannel(cast.character, data, "tranquility");
    expect(go.error).toBeUndefined();
    const cost = c.state.resource - cast.character.state.resource;
    expect(cost).toBeGreaterThan(0);
    expect(go.character.state.resource).toBe(cast.character.state.resource - cost);
    const broke = continueChannel({ ...cast.character, state: { ...cast.character.state, resource: 1 } }, data, "tranquility");
    expect(broke.error).toMatch(/Not enough/);
    const busy = continueChannel({ ...cast.character, state: { ...cast.character.state, inCombat: true, economy: { action: true, bonus: false, reaction: false } } }, data, "tranquility");
    expect(busy.error).toMatch(/action/);
    expect(continueChannel(make("mage", 9, {}), data, "frost-nova").error).toMatch(/isn't channeled/);
  });
  it("single targets and attack sweeps aren't areas", () => {
    const w = areas("warrior", 20), r = areas("rogue", 20), h = areas("hunter", 20), p = areas("priest", 20);
    for (const n of ["Taunt", "Charge", "Shield Bash", "Whirlwind"]) expect(w[n]).toBeUndefined();
    for (const n of ["Blind", "Feint"]) expect(r[n]).toBeUndefined();
    expect(h["Multi-Shot"]).toBeUndefined();
    expect(p["Vampiric Embrace"]).toBeUndefined();
  });
  it("totems: Magma and Fire Nova hit each hostile creature within 10 ft; Searing (one target) isn't an area", () => {
    const boons = data.classes.shaman.boons!;
    const magma = areaOfBoon(boons.find((b) => b.name === "Magma Totem")!, 1, 13)!;
    expect(magma).toMatchObject({ shape: "circle", size: 10, origin: "point", targets: "enemies", dice: "2d4", lasting: true, school: "Fire" });
    expect(areaOfBoon(boons.find((b) => b.name === "Fire Nova Totem")!, 2, 13)).toMatchObject({ dice: "4d8", save: { ability: "agi", half: true } });
    expect(areaOfBoon(boons.find((b) => b.name === "Searing Totem")!, 1, 13)).toBeNull();
  });
  it("monsters: every blast and breath in the bestiary is an area with its save and damage", () => {
    const b = (data as any).bestiary;
    const found: Record<string, AreaSpell> = {};
    for (const f of b.families) for (const m of f.members) {
      const def = rosterMonster(b, f, m, { level: Math.max(m.levels[0], 5) });
      for (const ft of def.features) { const a = areaOfMonsterFeature(ft); if (a) found[`${def.name}: ${a.name}`] = a; }
    }
    expect(Object.keys(found).length).toBeGreaterThanOrEqual(11);
    for (const [k, a] of Object.entries(found)) if (/Dynamite|Fireball|Rock Shards|Rain of Fire|Elemental Burst|Bomb|Breath/.test(k)) {
      expect(a.dice, k).toBeTruthy();
      expect(a.save?.half, k).toBe(true);
    }
    expect(found["Abomination: Poison Cloud"]).toMatchObject({ origin: "self", lasting: true });
    expect(found["Mother Fang: Web"]).toMatchObject({ shape: "cone", condition: "Restrained" });
    expect(found["Black Whelp: Flame Breath"].dice).toMatch(/^\d+$/); // its stat block now shows the number
    // Roars and stomps around the monster: its foes make the save.
    expect(found["Elder Bear: Roar"]).toMatchObject({ shape: "circle", size: 30, origin: "self", targets: "enemies", condition: "Frightened", save: { ability: "spi" } });
    expect(found["Chieftain: Ground Pound"]).toMatchObject({ size: 10, condition: "Prone", save: { ability: "str" } });
    expect(found["Harpy Matriarch: Piercing Shriek"].condition).toBe("Deafened");
    expect(found["High Inquisitor Valdric: Purge the Unclean"]).toMatchObject({ size: 15, save: { ability: "spi", half: true } });
    expect(found["Greater Elemental: Surge"].dice).toBe(found["Greater Elemental: Surge"].text.match(/\((\d+)\)\.?$/)![1]); // half its turn damage
    expect(Object.keys(found).length).toBeGreaterThanOrEqual(20);
    // Not areas: bonuses for standing near allies, and splash around the one it hit.
    for (const k of Object.keys(found)) expect(k).not.toMatch(/Pack Tactics|Swarm|Magma Splash|: Big/);
  });
});

describe("resolving an area", () => {
  const seq = (xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };
  it("one damage roll for everyone; a save halves it; enemies only when the spell says so", () => {
    const a: AreaSpell = { name: "Arcane Explosion", school: "Arcane", color: "", shape: "circle", size: 10, origin: "self", targets: "enemies", save: { ability: "agi", dc: 13, half: true }, dice: "2d6", lasting: false, text: "" };
    // dice: 2d6 -> 0.5,0.5 => 4,4 = 8; saves: d20 rolls 0.95 (20) and 0.1 (3)
    const r = resolveArea(a, "party", [
      { id: "g1", name: "Ghoul 1", side: "monsters", saveBonus: 1 },
      { id: "g2", name: "Ghoul 2", side: "monsters", saveBonus: 1 },
      { id: "p", name: "Pip", side: "party", saveBonus: 3 },
    ], seq([0.5, 0.5, 0.95, 0.1]));
    expect(r.damage).toBe(8);
    expect(r.outcomes).toEqual([
      { id: "g1", name: "Ghoul 1", save: { d20: 20, total: 21, ok: true }, damage: 4 },
      { id: "g2", name: "Ghoul 2", save: { d20: 3, total: 4, ok: false }, damage: 8 },
    ]);
  });
  it("no friendly fire: Blizzard spares the party (and the caster's side); Holy Nova heals allies and hurts enemies; Holy Wrath skips the living", () => {
    const bl: AreaSpell = { name: "Blizzard", school: "Frost", color: "", shape: "circle", size: 20, origin: "point", targets: "enemies", dice: "2d4", lasting: true, text: "" };
    const r = resolveArea(bl, "party", [{ id: "g", name: "Ghoul", side: "monsters", saveBonus: 0 }, { id: "d", name: "Durgha", side: "party", saveBonus: 2 }], () => 0.99);
    expect(r.outcomes.map((o) => [o.name, o.damage])).toEqual([["Ghoul", 8]]);
    // A monster's bomb spares the other monsters in it.
    const bomb = resolveArea({ ...bl, name: "Bomb" }, "monsters", [{ id: "g", name: "Ghoul", side: "monsters", saveBonus: 0 }, { id: "d", name: "Durgha", side: "party", saveBonus: 2 }], () => 0.99);
    expect(bomb.outcomes.map((o) => o.name)).toEqual(["Durgha"]);
    const nova: AreaSpell = { ...bl, name: "Holy Nova", targets: "enemies", dice: "1d8", heal: "1d8", save: undefined };
    const n = resolveArea(nova, "party", [{ id: "g", name: "Ghoul", side: "monsters", saveBonus: 0 }, { id: "d", name: "Durgha", side: "party", saveBonus: 2 }], () => 0.5);
    expect(n.outcomes).toEqual([{ id: "g", name: "Ghoul", damage: 5 }, { id: "d", name: "Durgha", heal: 5 }]);
    const wrath: AreaSpell = { ...bl, targets: "enemies", only: ["Undead"] };
    expect(resolveArea(wrath, "party", [{ id: "w", name: "Wolf", side: "monsters", type: "Beast", saveBonus: 0 }, { id: "z", name: "Zombie", side: "monsters", type: "Undead", saveBonus: 0 }], () => 0.5).outcomes.map((o) => o.name)).toEqual(["Zombie"]);
  });
  it("a condition lands only on a failed save", () => {
    const scream: AreaSpell = { name: "Psychic Scream", school: "Shadow", color: "", shape: "circle", size: 10, origin: "self", targets: "enemies", save: { ability: "spi", dc: 13, half: false }, condition: "Frightened", lasting: false, text: "" };
    const r = resolveArea(scream, "party", [{ id: "a", name: "A", side: "monsters", saveBonus: 0 }, { id: "b", name: "B", side: "monsters", saveBonus: 0 }], seq([0.95, 0.1]));
    expect(r.outcomes.map((o) => o.condition ?? "-")).toEqual(["-", "Frightened"]);
  });
});
