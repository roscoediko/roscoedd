import { describe, expect, it } from "vitest";
import {
  recipeForItem, bagOf, isGearRecipe, sessionsLeft, grantDowntime,
  grantNode,
  abandonProject, addItem, advanceProfession, chooseProfession, craft, craftBases, derive, disenchant, equip, gather, knownRecipes, learnRecipe,
  longRest, material, parseMaterials, professionBonus, professionsOf, recipeOutputs, smelt, startProject, workProject, type Character,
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
  it("success gives 1d4 + PB of the tier and a mark once a day; failure 1 MU; by 5 a rare find", () => {
    let c = withProf(make("warrior", 2, {}), "mining");
    c = gather(c, data, "mining", { tier: 1, total: 12, natural: 10 }, seeded(4)).character;
    const ore = c.inventory.find((i) => i.ref === "mat:ore:1")!;
    expect(ore.qty).toBeGreaterThanOrEqual(3);
    expect(c.professions![0].marks).toBe(1);
    expect(gather(c, data, "mining", { tier: 1, total: 16 }).error).toMatch(/already gathered/); // once per long rest
    c = grantNode(c, data, "mining").character; // ...unless the DM places a node
    c = gather(c, data, "mining", { tier: 1, total: 16, natural: 14 }, seeded(4)).character;
    expect(c.professions![0].nodes ?? 0).toBe(0);
    expect(c.professions![0].marks).toBe(1); // one mark per day
    expect(c.inventory.some((i) => i.loot?.text?.startsWith("Rare find"))).toBe(true);
    c = longRest(c, data).character;
    const before = c.inventory.find((i) => i.ref === "mat:ore:1")!.qty;
    c = gather(c, data, "mining", { tier: 1, total: 5, natural: 3 }).character;
    expect(c.inventory.find((i) => i.ref === "mat:ore:1")!.qty).toBe(before + 1);
    expect(gather(c, data, "mining", { tier: 2, total: 20 }).error).toMatch(/Journeyman/);
    c = smelt(c, data, 1, 3).character;
    expect(c.inventory.find((i) => i.ref === "mat:bar:1")!.qty).toBe(3);
  });
  it("skinning uses the creature's level and gives meat", () => {
    const c = gather(withProf(make("rogue", 1, {}), "skinning"), data, "skinning", { creatureLevel: 3, total: 15, extra: 2 }, seeded(2)).character;
    expect(c.inventory.find((i) => i.ref === "mat:leather:1")!.qty).toBeGreaterThanOrEqual(5);
    expect(c.inventory.find((i) => i.ref === "mat:meat:1")!.qty).toBe(1);
    // skinning is once per fight, not once per long rest
    expect(gather(c, data, "skinning", { creatureLevel: 3, total: 15 }).error).toBeUndefined();
    expect(grantNode(c, data, "skinning").error).toMatch(/herbalism, mining and fishing/);
  });
});

describe("crafting", () => {
  it("parses materials", () => {
    expect(parseMaterials("2 Herb III + 2s", "alchemy")).toEqual({ mats: [{ type: "herb", tier: 3, qty: 2, alt: undefined }], coins: 200, named: [] });
    expect(parseMaterials("12 Ore III + 2 Truesilver bars + 1 Mithril Casing (Engineering)", "blacksmithing").named).toEqual([{ qty: 2, name: "Truesilver bars" }, { qty: 1, name: "Mithril Casing" }]);
    expect(parseMaterials("12 Ore III + 2 Truesilver bars", "blacksmithing").mats[0].type).toBe("bar");
  });
  it("brews potions into the app's real items; lower tiers always succeed", () => {
    let c = give(withProf(make("priest", 1, {}), "alchemy"), material("herb", 1, 3));
    c.money = 100;
    const r = knownRecipes(c, data, "alchemy").find((x) => /Minor Healing/.test(x.name))!;
    expect(recipeOutputs(data, r).map((o) => o.ref)).toEqual(["potion-heal:minor", "potion-mana:minor"]);
    expect(craft(c, data, "alchemy", r.id, {}).error).toMatch(/Roll/);
    c = craft(c, data, "alchemy", r.id, { take10: true, output: "Minor Mana Potion" }).character;
    expect(c.inventory.find((i) => i.ref === "potion-mana:minor")!.qty).toBe(2);
    expect(c.money).toBe(95);
    expect(c.professions![0].marks).toBe(1);
    // A failure by 5 or more ruins half the materials.
    const bad = craft(c, data, "alchemy", r.id, { total: 3, natural: 2 }).character;
    expect(bad.inventory.find((i) => i.ref === "mat:herb:1")!.qty).toBe(1);
  });
  it("bandages and cooking link to usable items", () => {
    const fa = data.professions.find((p) => p.id === "first-aid")!.recipes[0];
    expect(recipeOutputs(data, fa).map((o) => o.ref)).toEqual(["bandage:linen-bandage", "bandage:heavy-linen-bandage"]);
    const ck = data.professions.find((p) => p.id === "cooking")!.recipes[0];
    expect(recipeOutputs(data, ck).map((o) => o.ref)).toEqual(["cooked:spiced-wolf-meat", "cooked:roasted-boar-meat"]);
  });
  it("gear projects: commit materials, work sessions, finish with a working item", () => {
    let c = withProf(make("warrior", 6, { str: 16 }), "blacksmithing");
    c.professions![0].rank = 2;
    c.money = 10000;
    c = give(c, material("bar", 2, 10));
    const r = knownRecipes(c, data, "blacksmithing").find((x) => x.name.startsWith("Iron gear"))!;
    expect(craftBases(data, "blacksmithing", r).some((b) => b.key === "weapon:longsword")).toBe(true);
    c = startProject(c, data, "blacksmithing", r.id, { base: "weapon:longsword", plusWeapon: true }).character;
    const proj = c.projects![0];
    expect([proj.cost, proj.output.loot?.weapon, proj.output.loot?.quality]).toEqual([2, 1, "uncommon"]);
    expect(c.inventory.find((i) => i.ref === "mat:bar:2")!.qty).toBe(2);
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
    c = give(c, material("cloth", 1, 3));
    c.money = 100;
    const r = knownRecipes(c, data, "tailoring").find((x) => x.bySize)!;
    c = startProject(c, data, "tailoring", r.id, { base: "armor:robe-or-vestments" }).character;
    expect(c.inventory.some((i) => i.ref === "mat:cloth:1")).toBe(false);
    c = abandonProject(c, c.projects![0].id).character;
    expect(c.inventory.find((i) => i.ref === "mat:cloth:1")!.qty).toBe(1);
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
    expect(c.inventory.find((i) => i.ref === "mat:dust:2")!.qty).toBeGreaterThanOrEqual(1);
    c = give(c, material("dust", 2, 4));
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
    for (const [name, qty] of [["Mooncloth", 8], ["Purple Dye", 2]] as const) addItem(c, { name, qty });
    addItem(c, material("cloth", 4, 8));
    const p = startProject(c, data, "tailoring", mooncloth, { base: "armor:robe-or-vestments", name: "Mooncloth Robe" });
    expect(p.error).toBeUndefined();
    expect(p.character.projects![0]).toMatchObject({ cost: 5, star: true });
    expect(p.character.projects![0].output.loot).toMatchObject({ quality: "rare", scores: { spi: 1, int: 1 } });
    expect(p.character.projects![0].output.loot?.text).not.toMatch(/bag/);
    expect(craft(c, data, "tailoring", mooncloth, { total: 25, natural: 15 }).error).toMatch(/project/);
    const bag = craft(c, data, "tailoring", mooncloth, { total: 25, natural: 15, output: "Mooncloth Bag (16 slots)" });
    expect(bag.error).toBeUndefined();
    expect(bag.character.inventory.find((i) => i.name === "Mooncloth Bag (16 slots)")).toBeTruthy();
    expect(bag.character.inventory.find((i) => i.name === "Mooncloth")!.qty).toBe(4);
  });
  it("the Linen Bag uses its own listed materials", () => {
    const r = data.professions.find((p) => p.id === "tailoring")!.recipes.find((x) => x.rank === 1 && x.bySize)!;
    expect(bagOf(r)).toEqual({ name: "Linen Bag (6 slots)", materials: "1 Cloth I + 5c" });
    const c = give(tailor(1), material("cloth", 1, 2));
    const out = craft(c, data, "tailoring", r.id, { take10: true, output: "Linen Bag (6 slots)" }).character;
    expect(out.inventory.find((i) => i.ref === "mat:cloth:1")!.qty).toBe(1);
    expect(out.inventory.some((i) => i.name === "Linen Bag (6 slots)")).toBe(true);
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
    const c = give({ ...make("mage", 6, {}), money: 1000, professions: [{ id: "tailoring", rank: 2, marks: 0 }] } as Character, material("cloth", 2, 1));
    const r = data.professions.find((p) => p.id === "tailoring")!.recipes.find((x) => x.name.startsWith("Woolen Bag"))!;
    const out = craft(c, data, "tailoring", r.id, { take10: true });
    expect(out.error).toBeUndefined();
    expect(out.character.inventory.some((i) => i.name === "Woolen Bag")).toBe(true);
  });
});
