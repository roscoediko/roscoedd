import { describe, expect, it } from "vitest";
import {
  recipeForItem, bagOf, isGearRecipe, sessionsLeft, grantDowntime,
  grantNode,
  abandonProject, addItem, advanceProfession, chooseProfession, craft, craftBases, derive, disenchant, equip, gather, knownRecipes, learnRecipe,
  longRest, material, parseMaterials, smeltOptions, GEAR_BY_SIZE, MATERIALS, repairInventory, legacyMaterial, professionBonus, professionsOf, recipeOutputs, smelt, startProject, workProject, type Character,
} from "../src";
import { data, make } from "./fixtures";

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const withProf = (c: Character, ...ids: string[]) => ids.reduce((x, id) => chooseProfession(x, data, id).character, c);
const give = (c: Character, ...items: ReturnType<typeof material>[]) => { for (const i of items) addItem(c, i); return c; };

describe("professions: choosing and ranks", () => {
  it("one primary at 1st level, two from 3rd; secondaries always", () => {
    const lvl1 = withProf(make("warrior", 1, {}), "mining");
    expect(chooseProfession(lvl1, data, "blacksmithing").error).toMatch(/3rd level/);
    const lvl3 = withProf(make("warrior", 3, {}), "mining", "blacksmithing");
    expect(professionsOf(lvl3, data).map((p) => p.id)).toEqual(["mining", "blacksmithing", "cooking", "first-aid", "fishing"]);
    expect(chooseProfession(lvl3, data, "cooking").error).toBeTruthy();
    expect(chooseProfession(lvl3, data, "alchemy", "mining").character.professions!.map((p) => p.id)).toEqual(["blacksmithing", "alchemy"]);
  });
  it("advancing needs 5 marks, the level and the fee", () => {
    let c = withProf(make("priest", 5, { spi: 16 }), "herbalism");
    c.money = 10000;
    expect(advanceProfession(c, data, "herbalism").error).toMatch(/5 practice marks/);
    c.professions![0].marks = 5;
    c = advanceProfession(c, data, "herbalism").character;
    expect([c.professions![0].rank, c.professions![0].marks, c.money]).toEqual([2, 0, 9500]);
    c.professions![0].marks = 5;
    expect(advanceProfession(c, data, "herbalism").error).toMatch(/level 9/);
  });
  it("check bonus is ability + proficiency", () => {
    const c = withProf(make("priest", 5, { spi: 16 }), "herbalism");
    expect(professionBonus(c, data, "herbalism")).toBe(3 + 3);
  });
});

describe("gathering and smelting", () => {
  const n = (c: Character, id: string) => c.inventory.filter((i) => i.ref === `mat:${id}`).reduce((t, i) => t + i.qty, 0);
  it("a vein gives its ore (2d4 + PB) and stone; failure gives 1; by 5 a gem; one mark a day", () => {
    let c = withProf(make("warrior", 2, {}), "mining");
    const r = gather(c, data, "mining", { tier: 1, total: 12, natural: 10, node: "Copper Vein" }, seeded(4));
    expect(r.message).toMatch(/Copper Vein/);
    c = r.character;
    expect(n(c, "copper-ore")).toBeGreaterThanOrEqual(2 + 2);
    expect(n(c, "copper-ore")).toBeLessThanOrEqual(8 + 2);
    expect(n(c, "rough-stone")).toBeGreaterThanOrEqual(1);
    expect(c.professions![0].marks).toBe(1);
    expect(gather(c, data, "mining", { tier: 1, total: 16 }).error).toMatch(/already gathered/); // once per long rest
    c = grantNode(c, data, "mining").character; // ...unless the DM places a node
    c = gather(c, data, "mining", { tier: 1, total: 16, natural: 14, node: "Tin Vein" }, seeded(4)).character;
    expect(c.professions![0].nodes ?? 0).toBe(0);
    expect(c.professions![0].marks).toBe(1); // one mark per day
    expect(n(c, "tin-ore")).toBeGreaterThan(0);
    expect(n(c, "tigerseye") + n(c, "shadowgem")).toBe(1); // success by 5: the vein's gem
    c = longRest(c, data).character;
    const before = n(c, "copper-ore");
    c = gather(c, data, "mining", { tier: 1, total: 5, natural: 3, node: "Copper Vein" }).character;
    expect(n(c, "copper-ore")).toBe(before + 1);
    expect(gather(c, data, "mining", { tier: 2, total: 20 }).error).toMatch(/Journeyman/);
  });
  it("smelts ore into bars, and copper and tin into bronze (two for one pair)", () => {
    let c = give(withProf(make("warrior", 2, {}), "mining"), material("copper-ore", 6), material("tin-ore", 2));
    expect(smeltOptions(c, data).find((o) => o.id === "copper-bar")!.canMake).toBe(6);
    c = smelt(c, data, "copper-bar", 4).character;
    c = smelt(c, data, "tin-bar", 2).character;
    expect([n(c, "copper-ore"), n(c, "copper-bar"), n(c, "tin-bar")]).toEqual([2, 4, 2]);
    const r = smelt(c, data, "bronze-bar", 4);
    expect(r.message).toMatch(/4 Bronze Bars from 2 Copper Bar and 2 Tin Bar/);
    c = r.character;
    expect([n(c, "copper-bar"), n(c, "tin-bar"), n(c, "bronze-bar")]).toEqual([2, 0, 4]);
    expect(smelt(c, data, "bronze-bar", 2).error).toMatch(/1 more Tin Bar/);
    expect(smelt(c, data, "iron-bar", 1).error).toMatch(/Journeyman/);
    expect(smelt(c, data, "copper-bar", 50).error).toMatch(/more Copper Ore/); // a batch is up to 20
  });
  it("herbs come with what grows beside them; a rolled patch is one of the zone's", () => {
    let c = withProf(make("priest", 1, {}), "herbalism");
    c = gather(c, data, "herbalism", { tier: 1, total: 13, natural: 11, node: "Peacebloom" }, seeded(9)).character;
    expect(n(c, "peacebloom")).toBeGreaterThanOrEqual(4);
    expect(n(c, "silverleaf")).toBeGreaterThanOrEqual(1);
    const rolled = gather(withProf(make("priest", 1, {}), "herbalism"), data, "herbalism", { tier: 1, total: 12 }, seeded(5));
    expect(rolled.character.inventory.every((i) => ["peacebloom", "silverleaf", "earthroot", "mageroyal", "briarthorn", "swiftthistle"].includes(i.ref!.slice(4)) || !i.ref?.startsWith("mat:"))).toBe(true);
  });
  it("skinning uses the creature's level: leather, +2 per other creature, a hide by 5, and meat", () => {
    const c = gather(withProf(make("rogue", 1, {}), "skinning"), data, "skinning", { creatureLevel: 3, total: 15, extra: 2 }, seeded(2)).character;
    expect(n(c, "light-leather")).toBeGreaterThanOrEqual(2 + 2 + 4);
    expect(n(c, "light-hide")).toBe(1);
    expect(n(c, "chunk-of-boar-meat")).toBeGreaterThanOrEqual(1);
    // skinning is once per fight, not once per long rest
    expect(gather(c, data, "skinning", { creatureLevel: 3, total: 15 }).error).toBeUndefined();
    expect(grantNode(c, data, "skinning").error).toMatch(/herbalism, mining and fishing/);
    const fail = gather(withProf(make("rogue", 1, {}), "skinning"), data, "skinning", { creatureLevel: 3, total: 4 }, seeded(2)).character;
    expect(n(fail, "ruined-leather-scraps")).toBeGreaterThanOrEqual(1);
    const heavy = gather({ ...withProf(make("rogue", 8, {}), "skinning"), professions: [{ id: "skinning", rank: 2, marks: 0 }] }, data, "skinning", { creatureLevel: 8, total: 20 }, seeded(2)).character;
    expect(n(heavy, "heavy-leather")).toBeGreaterThan(0);
  });
  it("fishing catches the water's fish", () => {
    const c = gather(make("rogue", 1, {}), data, "fishing", { tier: 1, total: 12 }, seeded(3)).character;
    expect(n(c, "longjaw-mud-snapper")).toBeGreaterThanOrEqual(2);
    expect(n(c, "brilliant-smallfish")).toBeGreaterThanOrEqual(1);
  });
});

describe("crafting", () => {
  it("parses named materials, plurals and components", () => {
    expect(parseMaterials("1 Peacebloom + 1 Silverleaf + 1 Empty Vial", "alchemy", data).items.map((x) => [x.qty, x.ref])).toEqual([[1, "mat:peacebloom"], [1, "mat:silverleaf"], [1, "mat:empty-vial"]]);
    expect(parseMaterials("20 Mithril Bars + 8 Truesilver Bars + 1 Mithril Casing (Engineering)", "blacksmithing", data).items.map((x) => x.ref)).toEqual(["mat:mithril-bar", "mat:truesilver-bar", "mat:mithril-casing"]);
    expect(parseMaterials("3 Bolts of Linen Cloth + 3 Coarse Thread", "tailoring", data).items.map((x) => [x.qty, x.name])).toEqual([[3, "Bolt of Linen Cloth"], [3, "Coarse Thread"]]);
    expect(parseMaterials("1 Minor Healing Potion + 1 Briarthorn", "alchemy", data).items[0].ref).toBe("potion-heal:minor");
    expect(parseMaterials("12 Copper Bars", "blacksmithing", data).items[0].alt).toEqual(["mat:bronze-bar"]); // bronze stands in
  });
  it("brews potions from their own herbs into the app's real items; lower tiers always succeed", () => {
    let c = give(withProf(make("priest", 1, {}), "alchemy"), material("peacebloom", 3), material("silverleaf", 3), material("empty-vial", 3));
    const r = knownRecipes(c, data, "alchemy").find((x) => x.name === "Minor Healing Potion")!;
    expect(recipeOutputs(data, r).map((o) => o.ref)).toEqual(["potion-heal:minor"]);
    expect(craft(c, data, "alchemy", r.id, {}).error).toMatch(/Roll/);
    const mana = knownRecipes(c, data, "alchemy").find((x) => x.name === "Minor Mana Potion")!;
    expect(craft(c, data, "alchemy", mana.id, { take10: true }).error).toMatch(/1 more Mageroyal/);
    c = craft(c, data, "alchemy", r.id, { take10: true }).character;
    expect(c.inventory.find((i) => i.ref === "potion-heal:minor")!.qty).toBe(1);
    expect([c.inventory.find((i) => i.ref === "mat:peacebloom")!.qty, c.inventory.find((i) => i.ref === "mat:empty-vial")!.qty]).toEqual([2, 2]);
    expect(c.professions![0].marks).toBe(1);
    // A failure by 5 or more ruins half the materials (rounded up): one of each.
    const bad = craft(c, data, "alchemy", r.id, { total: 3, natural: 2 }).character;
    expect(bad.inventory.find((i) => i.ref === "mat:peacebloom")!.qty).toBe(1);
    // Lesser Healing Potion is made from a Minor one.
    c.professions![0].rank = 2;
    addItem(c, material("briarthorn", 1));
    const lesser = knownRecipes(c, data, "alchemy").find((x) => x.name === "Lesser Healing Potion")!;
    c = craft(c, data, "alchemy", lesser.id, { total: 18, natural: 12 }).character;
    expect(c.inventory.find((i) => i.ref === "potion-heal:lesser")!.qty).toBeGreaterThanOrEqual(1); // 2 on the Journeyman perk's d6
    expect(c.inventory.some((i) => i.ref === "potion-heal:minor")).toBe(false);
  });
  it("crafters make parts for each other: bolts, blasting powder, cured hides", () => {
    const c = give({ ...make("mage", 3, {}), professions: [{ id: "tailoring", rank: 1, marks: 0 }] } as Character, material("linen-cloth", 4));
    const bolt = knownRecipes(c, data, "tailoring").find((x) => x.name === "Bolt of Linen Cloth")!;
    const out = craft(c, data, "tailoring", bolt.id, { take10: true }).character;
    expect(out.inventory.find((i) => i.ref === "mat:bolt-of-linen-cloth")!.qty).toBe(1);
    expect(out.inventory.find((i) => i.ref === "mat:linen-cloth")!.qty).toBe(2);
  });
  it("engineers make ammunition by the hundred", () => {
    const c = give({ ...make("hunter", 3, {}), professions: [{ id: "engineering", rank: 1, marks: 0 }] } as Character, material("copper-bar", 1), material("rough-blasting-powder", 1));
    const r = knownRecipes(c, data, "engineering").find((x) => x.name === "Light shot")!;
    expect(craft(c, data, "engineering", r.id, { take10: true }).character.inventory.find((i) => i.ref === "ammo:light-shot")!.qty).toBe(200);
  });
  it("bandages and cooking link to usable items", () => {
    const fa = data.professions.find((p) => p.id === "first-aid")!.recipes;
    expect(fa.slice(0, 2).map((r) => recipeOutputs(data, r)[0].ref)).toEqual(["bandage:linen-bandage", "bandage:heavy-linen-bandage"]);
    const ck = data.professions.find((p) => p.id === "cooking")!.recipes;
    expect(ck.slice(0, 2).map((r) => recipeOutputs(data, r)[0].ref)).toEqual(["cooked:spiced-wolf-meat", "cooked:roasted-boar-meat"]);
    expect(recipeOutputs(data, ck.find((r) => r.name === "Brilliant Smallfish")!)[0].ref).toBe("cooked:brilliant-smallfish"); // the dish, not the raw fish
  });
  it("gear projects: commit materials, work sessions, finish with a working item", () => {
    let c = withProf(make("warrior", 6, { str: 16 }), "blacksmithing");
    c.professions![0].rank = 2;
    c.money = 10000;
    c = give(c, material("iron-bar", 12), material("steel-bar", 1), material("heavy-grinding-stone", 2));
    const r = knownRecipes(c, data, "blacksmithing").find((x) => x.name.startsWith("Iron gear"))!;
    expect(craftBases(data, "blacksmithing", r).some((b) => b.key === "weapon:longsword")).toBe(true);
    c = startProject(c, data, "blacksmithing", r.id, { base: "weapon:longsword", plusWeapon: true }).character;
    const proj = c.projects![0];
    expect([proj.cost, proj.output.loot?.weapon, proj.output.loot?.quality]).toEqual([2, 1, "uncommon"]);
    expect(c.inventory.find((i) => i.ref === "mat:iron-bar")!.qty).toBe(2); // a medium piece: 10 Iron Bars + 1 Steel Bar + 2 Heavy Grinding Stones
    expect(c.inventory.some((i) => i.ref === "mat:steel-bar" || i.ref === "mat:heavy-grinding-stone")).toBe(false);
    c = workProject(c, data, proj.id, { total: 14, natural: 10 }).character;
    expect(c.projects![0].progress).toBe(1);
    expect(sessionsLeft(c)).toBe(0); // one session per long rest
    expect(workProject(c, data, proj.id, { total: 14 }).error).toMatch(/No work sessions left/);
    c = grantDowntime(c).character; // a downtime day: three
    expect(sessionsLeft(c)).toBe(3);
    expect(sessionsLeft(grantDowntime({ ...c, craftSessions: 1 }).character)).toBe(3); // exactly three, not 1 + 3
    c = workProject(c, data, proj.id, { total: 9, natural: 2 }).character; // fail by 4: +0
    expect(c.projects![0].progress).toBe(1);
    c = workProject(c, data, proj.id, { take10: true }).character; // 10 + 3 + 3 = 16 vs 13: +1
    expect(c.projects ?? []).toEqual([]);
    expect(sessionsLeft(c)).toBe(1);
    expect(sessionsLeft(longRest(c, data).character)).toBe(1); // leftovers carry over, never below 1
    expect(sessionsLeft(longRest({ ...c, craftSessions: 0 }, data).character)).toBe(1);
    const sword = c.inventory.find((i) => i.name === "Iron Longsword")!;
    expect(sword.loot!.weapon).toBe(1);
    c = equip(c, data, sword.uid).character;
    expect(derive(c, data).attacks[0].damage).toMatch(/\+ 4/);
  });
  it("abandoning gives half the materials back", () => {
    let c = withProf(make("mage", 3, {}), "tailoring");
    c = give(c, material("bolt-of-linen-cloth", 4), material("coarse-thread", 3));
    const r = knownRecipes(c, data, "tailoring").find((x) => x.bySize)!;
    c = startProject(c, data, "tailoring", r.id, { base: "armor:robe-or-vestments" }).character; // large: 4 bolts + 3 thread
    expect(c.inventory.some((i) => i.ref === "mat:bolt-of-linen-cloth")).toBe(false);
    c = abandonProject(c, c.projects![0].id).character;
    expect(c.inventory.find((i) => i.ref === "mat:bolt-of-linen-cloth")!.qty).toBe(2);
  });
  it("★ recipes must be learned", () => {
    let c = withProf(make("priest", 14, {}), "alchemy");
    c.professions![0].rank = 4;
    const star = data.professions.find((p) => p.id === "alchemy")!.recipes.find((r) => r.star)!;
    expect(knownRecipes(c, data, "alchemy").some((r) => r.id === star.id)).toBe(false);
    c = learnRecipe(c, data, star.id).character;
    expect(knownRecipes(c, data, "alchemy").some((r) => r.id === star.id)).toBe(true);
  });
});

describe("enchanting", () => {
  it("disenchants greens into dust; enchants worn gear that the sheet uses", () => {
    let c = withProf(make("mage", 9, {}), "enchanting");
    c.professions![0].rank = 3;
    addItem(c, { name: "Rough Belt of the Owl", qty: 1, loot: { quality: "uncommon", slot: "waist", value: 1, level: 7, scores: { int: 1 } } });
    c = disenchant(c, data, c.inventory.find((i) => i.name === "Rough Belt of the Owl")!.uid, seeded(3)).character;
    expect(c.inventory.find((i) => i.ref === "mat:soul-dust")!.qty).toBeGreaterThanOrEqual(1); // armor gives dust
    addItem(c, { name: "Sturdy Mace of Power", qty: 1, loot: { quality: "uncommon", slot: "mainHand", value: 1, level: 7, weapon: 1 } });
    c = disenchant(c, data, c.inventory.find((i) => i.name === "Sturdy Mace of Power")!.uid, seeded(3)).character;
    expect(c.inventory.find((i) => i.ref === "mat:lesser-astral-essence")!.qty).toBeGreaterThanOrEqual(1); // weapons give essences
    addItem(c, { name: "Blue Cloak", qty: 1, loot: { quality: "rare", slot: "back", value: 1, level: 10 } });
    c = disenchant(c, data, c.inventory.find((i) => i.name === "Blue Cloak")!.uid, seeded(3)).character;
    expect(c.inventory.find((i) => i.ref === "mat:large-radiant-shard")!.qty).toBe(1);
    c = give(c, material("soul-dust", 4));
    c.equipment = { armor: "robe-or-vestments" };
    const hp = derive(c, data).hpMax;
    const r = knownRecipes(c, data, "enchanting").find((x) => x.name === "Chest: Health")!;
    c = craft(c, data, "enchanting", r.id, { take10: true }).character;
    expect(derive(c, data).hpMax).toBe(hp + 6);
    expect(c.equipment.worn?.armor?.loot?.enchant?.name).toBe("Health");
  });
});

describe("craftBases", () => {
  it("keeps Apprentice smiths to maces, axes and mail", async () => {
    const { craftBases } = await import("../src/professions");
    const d = data;
    const bs = d.professions.find((p) => p.id === "blacksmithing")!;
    const r1 = bs.recipes.find((r) => r.bySize && r.rank === 1)!;
    const names = craftBases(d, "blacksmithing", r1).map((b) => b.name);
    expect(names).toContain("Mace");
    expect(names).not.toContain("Greatsword");
    expect(names).not.toContain("Plate");
    expect(names).not.toContain("Hide");
    const r2 = bs.recipes.find((r) => r.bySize && r.rank === 2)!;
    expect(craftBases(d, "blacksmithing", r2).map((b) => b.name)).toContain("Plate");
  });
});

describe("recipe items", () => {
  it("match ★ recipes by their classic names too", () => {
    const c = { ...make("mage", 15, {}), professions: [{ id: "enchanting", rank: 4, marks: 0 }, { id: "tailoring", rank: 4, marks: 0 }] };
    expect(recipeForItem(c, data, { name: "Formula: Enchant Weapon - Crusader" })?.recipe.id).toBe("weapon-crusader");
    expect(recipeForItem(c, data, { name: "Formula: Enchant Chest - Greater Stats" })?.recipe.id).toBe("chest-greater-stats");
    expect(recipeForItem(c, data, { name: "Pattern: Mooncloth Robe" })?.recipe.id).toBe("mooncloth-robe-mooncloth-bag-16");
    expect(recipeForItem(c, data, { name: "Recipe: Something Else" })).toBeNull();
  });
});

describe("gear recipes that also make a bag", () => {
  const tailor = (rank: number, star?: string) => ({ ...make("mage", 15, {}), money: 100000, professions: [{ id: "tailoring", rank, marks: 0 }], recipes: star ? [star] : [] }) as Character;
  const mooncloth = "mooncloth-robe-mooncloth-bag-16";
  it("the robe is a ★ project with its fixed gear points; the bag is crafted at once", () => {
    const r = data.professions.find((p) => p.id === "tailoring")!.recipes.find((x) => x.id === mooncloth)!;
    expect(isGearRecipe(r)).toBe(true);
    expect(bagOf(r)?.name).toBe("Mooncloth Bag (16 slots)");
    const c = tailor(4, mooncloth);
    give(c, material("mooncloth", 8), material("purple-dye", 2), material("bolt-of-runecloth", 8), material("rune-thread", 2));
    const p = startProject(c, data, "tailoring", mooncloth, { base: "armor:robe-or-vestments", name: "Mooncloth Robe" });
    expect(p.error).toBeUndefined();
    expect(p.character.projects![0]).toMatchObject({ cost: 5, star: true });
    expect(p.character.projects![0].output.loot).toMatchObject({ quality: "rare", scores: { spi: 1, int: 1 } });
    expect(p.character.projects![0].output.loot?.text).not.toMatch(/bag/);
    expect(craft(c, data, "tailoring", mooncloth, { total: 25, natural: 15 }).error).toMatch(/project/);
    const bag = craft(c, data, "tailoring", mooncloth, { total: 25, natural: 15, output: "Mooncloth Bag (16 slots)" });
    expect(bag.error).toBeUndefined();
    expect(bag.character.inventory.find((i) => i.name === "Mooncloth Bag (16 slots)")).toBeTruthy();
    expect(bag.character.inventory.find((i) => i.ref === "mat:mooncloth")!.qty).toBe(4);
  });
  it("the Linen Bag is its own recipe: bolts and thread", () => {
    const r = data.professions.find((p) => p.id === "tailoring")!.recipes.find((x) => x.name.startsWith("Linen Bag"))!;
    expect(isGearRecipe(r)).toBe(false);
    const c = give(tailor(1), material("bolt-of-linen-cloth", 3), material("coarse-thread", 3));
    const out = craft(c, data, "tailoring", r.id, { take10: true }).character;
    expect(out.inventory.some((i) => i.ref?.startsWith("mat:"))).toBe(false);
    expect(out.inventory.some((i) => i.name === "Linen Bag")).toBe(true);
  });
});

describe("every recipe", () => {
  it("makes something: no consumable recipe comes out empty", () => {
    for (const p of data.professions) for (const r of p.recipes) {
      if (isGearRecipe(r) || /^(Chest|Weapon|Cloak|Boots|Bracers or Gloves):/.test(r.name)) continue;
      const outs = recipeOutputs(data, r);
      expect(outs.length, `${p.name}: ${r.name}`).toBeGreaterThan(0);
      expect(outs.every((o) => o.name), `${p.name}: ${r.name}`).toBe(true);
    }
  });
  it("crafts a Woolen Bag", () => {
    const c = give({ ...make("mage", 6, {}), money: 1000, professions: [{ id: "tailoring", rank: 2, marks: 0 }] } as Character, material("bolt-of-woolen-cloth", 4), material("fine-thread", 1));
    const r = data.professions.find((p) => p.id === "tailoring")!.recipes.find((x) => x.name.startsWith("Woolen Bag"))!;
    const out = craft(c, data, "tailoring", r.id, { take10: true });
    expect(out.error).toBeUndefined();
    expect(out.character.inventory.some((i) => i.name === "Woolen Bag")).toBe(true);
  });
});

describe("named materials", () => {
  it("every recipe's materials are real materials or catalog items", () => {
    for (const p of data.professions) for (const r of p.recipes) {
      const lists = r.bySize ? GEAR_BY_SIZE[r.materials.match(/by size \(([^)]+)\)/)![1].toLowerCase()].mats : [r.materials];
      for (const text of lists) for (const it of parseMaterials(text, p.id, data).items)
        expect(it.ref || /raid materials/.test(it.name), `${p.name}: ${r.name}: ${it.name}`).toBeTruthy();
    }
  });
  it("Chapter 5's Materials by Size table is the app's", async () => {
    const { readFileSync } = await import("node:fs");
    const md = readFileSync(new URL("../../../chapters/05-backgrounds-professions.md", import.meta.url), "utf8");
    const rows = md.split("### Materials by Size")[1].split("**★ Rare and Epic gear**")[0].split("\n").filter((l) => l.startsWith("| **"));
    expect(rows.length).toBe(Object.keys(GEAR_BY_SIZE).length);
    for (const row of rows) {
      const c = row.split("|").map((x) => x.trim());
      const key = c[1].match(/\*\*(.+?)\*\*/)![1].toLowerCase();
      const fam = GEAR_BY_SIZE[key];
      expect(fam, key).toBeTruthy();
      if (key === "goggles") { expect(c[4]).toBe(fam.mats[1]); continue; }
      expect([c[3], c[4], c[5]], key).toEqual(fam.mats);
    }
  });
  it("material names are unique and prices sensible", () => {
    expect(new Set(MATERIALS.map((m) => m.id)).size).toBe(MATERIALS.length);
    for (const m of MATERIALS) expect(m.price, m.name).toBeGreaterThan(0);
  });
  it("old tiered materials become their tier's main material, three for each unit", () => {
    const c = { ...make("mage", 3, {}), inventory: [
      { uid: "a", name: "Ore II", qty: 2, ref: "mat:ore:2" },
      { uid: "b", name: "Cloth I", qty: 1, ref: "mat:cloth:1" },
      { uid: "c", name: "Linen Cloth", qty: 4, ref: "mat:linen-cloth" },
      { uid: "d", name: "Tigerseye", qty: 1, loot: { quality: "uncommon", value: 125, text: "Rare find" } },
    ] } as Character;
    expect(repairInventory(c, data)).toBe(true);
    expect(c.inventory.map((i) => [i.ref, i.name, i.qty])).toEqual([["mat:iron-ore", "Iron Ore", 6], ["mat:linen-cloth", "Linen Cloth", 7], ["mat:tigerseye", "Tigerseye", 1]]);
    expect(legacyMaterial("herb:1")?.name).toBe("Peacebloom");
  });
});
