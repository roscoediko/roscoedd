import { describe, expect, it } from "vitest";
import {
  addComboPoints, changeStance, derive, endCombat, endTurn, longRest, shortRest, startCombat,
  takeDamage, useAbility, useTracker, setTempHp, rankAt, useItem, addBuff, clearBuffs, weaponAttack,
  heal, startTurn, professionBonus,
} from "../src";
import { data, make } from "./fixtures";

describe("derived stats", () => {
  it("Warrior HP: d10 + Sta at 1st, then 6 + Sta per level", () => {
    expect(derive(make("warrior", 1, { sta: 14 }), data).hpMax).toBe(12);
    expect(derive(make("warrior", 5, { sta: 14 }), data).hpMax).toBe(12 + 4 * 8);
  });
  it("Priest HP uses a d6", () => {
    expect(derive(make("priest", 3, { sta: 12 }), data).hpMax).toBe(7 + 2 * 5);
  });
  it("AC: chain mail + shield + Defensive Stance", () => {
    const c = make("warrior", 4, { agi: 14 }, { equipment: { armor: "chain-mail", shield: true } });
    expect(derive(c, data).ac).toBe(18);
    c.state.stance = "defensive";
    expect(derive(c, data).ac).toBe(19);
  });
  it("AC: medium armor caps Agility at +2; leather adds it all", () => {
    expect(derive(make("rogue", 1, { agi: 18 }, { equipment: { armor: "chain-shirt" } }), data).ac).toBe(15);
    expect(derive(make("rogue", 1, { agi: 18 }, { equipment: { armor: "leather-armor" } }), data).ac).toBe(15);
  });
  it("Inner Fire: 13/15/16 + Agi without armor", () => {
    for (const [lvl, base] of [[1, 13], [9, 15], [15, 16]]) {
      const c = make("priest", lvl, { agi: 14 });
      c.state.conditions.push("inner-fire");
      expect(derive(c, data).ac).toBe(base + 2);
    }
  });
  it("resource maximums follow the class tables", () => {
    expect(derive(make("warrior", 1, {}), data).resource.max).toBe(6);
    expect(derive(make("warrior", 20, {}), data).resource.max).toBe(12);
    expect(derive(make("rogue", 19, {}), data).resource.max).toBe(10);
    expect(derive(make("rogue", 20, {}), data).resource.max).toBe(12);
    expect(derive(make("priest", 1, { spi: 16 }), data).resource.max).toBe(13);
    expect(derive(make("priest", 20, { spi: 20 }), data).resource.max).toBe(48 + 5 + 20);
  });
  it("Warlord adds 4 Strength and Stamina at 20th, max 24", () => {
    const s = derive(make("warrior", 20, { str: 20, sta: 16 }), data).scores;
    expect([s.str, s.sta]).toEqual([24, 20]);
  });
  it("ranks: spells at 5th/11th, techniques at 9th/15th", () => {
    expect([4, 5, 11].map((l) => rankAt("priest", l))).toEqual([1, 2, 3]);
    expect([8, 9, 15].map((l) => rankAt("rogue", l))).toEqual([1, 2, 3]);
  });
  it("abilities by level with rank cost and dice", () => {
    const s = derive(make("rogue", 9, {}), data);
    const ss = s.abilities.find((k) => k.ability.id === "sinister-strike")!;
    expect(ss.dice).toBe("2d6");
    expect(s.abilities.some((k) => k.ability.id === "ambush")).toBe(true);
    const p = derive(make("priest", 1, {}), data);
    expect(p.abilities.some((k) => k.ability.id === "heal")).toBe(false);
    const lh = derive(make("priest", 11, {}), data).abilities.find((k) => k.ability.id === "lesser-heal")!;
    expect(lh.dice).toBe("3d8");
  });

  it("off-hand attacks don't add a positive modifier to damage", () => {
    const s = derive(make("rogue", 1, { agi: 16 }, { equipment: { mainHand: "shortsword", offHand: "dagger" } }), data);
    expect(s.attacks.map((a) => a.damage)).toEqual(["1d6 + 3 piercing", "1d4 piercing"]);
    expect(s.attacks[1].bonus).toBe(5);
  });
  it("Finesse uses the better of Strength and Agility, on ranged weapons too (a strong warrior's throwing knife)", () => {
    const s = derive(make("warrior", 1, { str: 17, agi: 13 }, { equipment: { mainHand: "longsword", ranged: "throwing-knife" } }), data);
    const knife = s.attacks.find((a) => a.name === "Throwing knife")!;
    expect([knife.bonus, knife.damage]).toEqual([5, "1d4 + 3 piercing"]);
    // Not Finesse and ranged: Agility only (a shortbow).
    const bow = derive(make("warrior", 1, { str: 17, agi: 13 }, { equipment: { ranged: "shortbow" } }), data).attacks[0];
    expect(bow.bonus).toBe(3);
  });
});

describe("dice with modifiers", () => {
  it("heals add the Spirit modifier; Revenge shows its number", () => {
    const p = derive(make("priest", 1, { spi: 16 }), data).abilities.find((k) => k.ability.id === "lesser-heal")!;
    expect(p.dice).toBe("3d8 + 3");
    const r = derive(make("warrior", 5, { str: 16 }), data).abilities.find((k) => k.ability.id === "revenge")!;
    expect(r.dice).toBe("4 + 3");
    expect(derive(make("warrior", 5, {}), data).abilities.some((k) => k.ability.id === "defensive-stance")).toBe(false);
  });
});

describe("combat", () => {
  it("Warrior gains 1 Rage at initiative and loses it after combat", () => {
    let c = startCombat(make("warrior", 1, {}), data).character;
    expect(c.state.resource).toBe(1);
    expect(c.state.stance).toBe("battle");
    c = endCombat(c, data).character;
    expect(c.state.resource).toBe(0);
  });
  it("changing stance in combat keeps at most 2 Rage, once per turn", () => {
    let c = make("warrior", 4, {});
    c = startCombat(c, data).character;
    c.state.resource = 5;
    c = changeStance(c, data, "defensive").character;
    expect(c.state.resource).toBe(2);
    expect(changeStance(c, data, "battle").error).toBeTruthy();
    c = endTurn(c, data).character;
    expect(changeStance(c, data, "battle").error).toBeUndefined();
  });
  it("Rogue Energy: full at initiative, +6 per turn, max 10", () => {
    let c = startCombat(make("rogue", 1, {}), data).character;
    expect(c.state.resource).toBe(10);
    c = useAbility(c, data, "sinister-strike").character;
    c = useAbility(c, data, "sinister-strike").character;
    expect(c.state.resource).toBe(2);
    expect(useAbility(c, data, "sinister-strike").error).toMatch(/Not enough/);
    c = endTurn(c, data).character;
    expect(c.state.resource).toBe(8);
    c = endTurn(c, data).character;
    expect(c.state.resource).toBe(10);
  });
  it("Combo Points live on one target, max 5; finishers spend all", () => {
    let c = startCombat(make("rogue", 1, {}), data).character;
    c = addComboPoints(c, 3, "kobold").character;
    c = addComboPoints(c, 4, "kobold").character;
    expect(c.state.comboPoints).toBe(5);
    c = addComboPoints(c, 1, "gnoll").character;
    expect(c.state.comboPoints).toBe(1);
    // A missed finisher is just a missed attack: Energy spent, Combo Points kept.
    const energy = c.state.resource;
    c = useAbility(c, data, "eviscerate", { hit: false }).character;
    expect(c.state.comboPoints).toBe(1);
    expect(c.state.resource).toBe(energy - 3);
    c = useAbility(c, data, "eviscerate").character;
    expect(c.state.comboPoints).toBe(0);
    expect(useAbility(c, data, "eviscerate").error).toMatch(/Combo Point/);
  });
  it("Priest Mana: Spirit regen when no Mana spent, half with Spiritual Flow", () => {
    let c = startCombat(make("priest", 1, { spi: 16 }), data).character; // +3
    expect(c.state.resource).toBe(13);
    c = useAbility(c, data, "lesser-heal").character;
    expect(c.state.resource).toBe(10);
    c = endTurn(c, data).character;
    expect(c.state.resource).toBe(11); // floor(3/2)
    c = endTurn(c, data).character;
    expect(c.state.resource).toBe(13); // capped
  });
  it("cooldown: usable again after the end of your next turn", () => {
    let c = startCombat(make("priest", 8, { spi: 16 }), data).character;
    c = useAbility(c, data, "mind-blast").character;
    expect(useAbility(c, data, "mind-blast").error).toMatch(/cooldown/);
    c = endTurn(c, data).character;
    expect(useAbility(c, data, "mind-blast").error).toMatch(/cooldown/);
    c = endTurn(c, data).character;
    expect(useAbility(c, data, "mind-blast").error).toBeUndefined();
  });
  it("Desperate Measures share one use per long rest", () => {
    let c = startCombat(make("warrior", 17, {}), data).character;
    c.state.resource = 12;
    c = useAbility(c, data, "retaliation").character;
    expect(useAbility(c, data, "shield-wall").error).toMatch(/Desperate/);
    c = shortRest(c, data).character;
    expect(useAbility(startCombat(c, data).character, data, "shield-wall").error).toMatch(/Desperate/);
    c = longRest(c, data).character;
    c = startCombat(c, data).character;
    c.state.resource = 12;
    expect(useAbility(c, data, "shield-wall").error).toBeUndefined();
  });
  it("Grit: once per short rest, twice from 11th", () => {
    let c = make("warrior", 11, {});
    c.state.hp = 1;
    c = useTracker(c, data, "grit").character;
    expect(c.state.hp).toBeGreaterThanOrEqual(1 + 2 + 11);
    c = useTracker(c, data, "grit").character;
    expect(useTracker(c, data, "grit").error).toBeTruthy();
    c = shortRest(c, data).character;
    expect(useTracker(c, data, "grit").error).toBeUndefined();
  });
  it("damage goes to temp HP first", () => {
    let c = make("warrior", 1, { sta: 14 });
    c = setTempHp(c, 5).character;
    c = takeDamage(c, data, 8).character;
    expect([c.state.tempHp, c.state.hp]).toEqual([0, 9]);
  });
});

describe("rests", () => {
  it("short rest: drink restores all Mana, no drink half", () => {
    let c = make("priest", 5, { spi: 16 });
    const max = derive(c, data).resource.max;
    c.state.resource = 0;
    expect(shortRest(c, data, { drank: true }).character.state.resource).toBe(max);
    expect(shortRest(c, data, { drank: false }).character.state.resource).toBe(Math.floor(max / 2));
  });
  it("short rest spends Hit Dice; long rest restores half of them", () => {
    let c = make("warrior", 6, { sta: 10 });
    c.state.hp = 1;
    c = shortRest(c, data, { hitDice: 4, rng: () => 0.99 }).character;
    expect(c.state.hp).toBe(40); // 1 + 4 × 10, capped at the 40 max
    expect(c.state.hitDiceSpent).toBe(4);
    c = longRest(c, data).character;
    expect(c.state.hitDiceSpent).toBe(1);
    expect(c.state.hp).toBe(derive(c, data).hpMax);
  });
});

describe("starting gear", () => {
  it("Kit A equips the class gear; Kit B gives coins", async () => {
    const { startingGear, formatMoney } = await import("../src");
    const a = startingGear(data.classes.warrior, "a", "battleaxe");
    expect(a.equipment).toMatchObject({ armor: "chain-mail", shield: true, mainHand: "battleaxe" });
    expect(a.money).toBe(40);
    expect(a.inventory.map((i) => i.name)).not.toContain("Battleaxe"); // equipped, not in the bags
    const b = startingGear(data.classes.warrior, "b");
    expect(formatMoney(b.money)).toBe("1g 50s");
    expect(b.equipment).toEqual({});
  });
});

describe("hits, misses and Combo Points", () => {
  it("Sinister Strike: a hit gives 1 Combo Point, a miss gives none", async () => {
    let c = startCombat(make("rogue", 1, {}), data).character;
    c = useAbility(c, data, "sinister-strike", { hit: true, target: "kobold" }).character;
    expect([c.state.comboPoints, c.state.comboTarget]).toEqual([1, "kobold"]);
    c = useAbility(c, data, "sinister-strike", { hit: false }).character;
    expect(c.state.comboPoints).toBe(1);
  });
  it("a missed Gouge gives no Combo Point; a hit does", () => {
    let c = startCombat(make("rogue", 2, {}), data).character;
    c = useAbility(c, data, "gouge", { hit: false }).character;
    expect(c.state.comboPoints).toBe(0);
    c = endTurn(c, data).character;
    c = useAbility(c, data, "gouge", { hit: true }).character;
    expect(c.state.comboPoints).toBe(1);
  });
  it("Warriors gain 1 Rage on a weapon hit and when damaged in combat", () => {
    let c = startCombat(make("warrior", 10, { str: 16 }, { equipment: { mainHand: "longsword" } }), data).character; // 1 Rage
    c = weaponAttack(c, data, "Longsword", true).character;
    expect(c.state.resource).toBe(2);
    c = weaponAttack(c, data, "Longsword", false).character;
    expect(c.state.resource).toBe(2);
    c.state.resource = 5;
    const strike = derive(c, data).abilities.find((k) => k.attack && (k.cost ?? 0) <= 5 && !k.ability.perRest && !k.ability.sharedLimit)!;
    c = useAbility(c, data, strike.ability.id, { hit: true }).character;
    expect(c.state.resource).toBe(5 - (strike.cost ?? 0) + 1);
    const r = c.state.resource;
    c = takeDamage(c, data, 4).character;
    expect(c.state.resource).toBe(r + 1);
    expect(takeDamage(endCombat(c, data).character, data, 4).character.state.resource).toBe(0);
  });
});

describe("food, drink, potions and buffs", () => {
  const give = (c: any, ref: string, qty = 1) => ({ ...c, inventory: [...c.inventory, { uid: ref, name: ref, qty, ref }] });
  it("a drink of your tier restores all Mana; a lower tier only half", () => {
    let c = make("priest", 10, { spi: 16 });
    const max = derive(c, data).resource.max;
    c.state.resource = 0;
    const low = give(c, "drink:refreshing-spring-water");
    expect(shortRest(low, data, { drink: "drink:refreshing-spring-water" }).character.state.resource).toBe(Math.floor(max / 2));
    const ok = give(c, "drink:melon-juice", 2);
    const r = shortRest(ok, data, { drink: "drink:melon-juice" }).character;
    expect(r.state.resource).toBe(max);
    expect(r.inventory.find((i) => i.ref === "drink:melon-juice")!.qty).toBe(1);
  });
  it("food adds HP on a short rest; cooked food gives Well Fed with its effect", () => {
    let c = give(make("warrior", 3, {}), "cooked:spiced-wolf-meat");
    c.state.hp = 1;
    c = shortRest(c, data, { food: "cooked:spiced-wolf-meat", rng: () => 0.99 }).character;
    expect(c.state.hp).toBe(13); // 1 + 2d6 (12)
    expect(c.state.buffs[0].effects?.tempHpOnInit).toBe(2);
    expect(c.inventory).toHaveLength(0);
    c = startCombat(c, data).character;
    expect(c.state.tempHp).toBe(2);
    c = longRest(c, data).character;
    expect(c.state.buffs).toHaveLength(0);
  });
  it("Well Fed +1 Strength and +PB HP apply to the sheet", () => {
    let c = give(make("warrior", 5, { str: 15 }), "cooked:smoked-desert-dumplings");
    c = useItem(c, data, "cooked:smoked-desert-dumplings").character;
    expect(derive(c, data).scores.str).toBe(16);
    const base = derive(c, data).hpMax;
    c = give(c, "cooked:dirge-s-kickin-chimaerok-chops");
    c = useItem(c, data, "cooked:dirge-s-kickin-chimaerok-chops").character;
    expect(c.state.buffs).toHaveLength(1); // only one Well Fed
    expect(derive(c, data).hpMax).toBe(base + 3);
  });
  it("one potion per combat", () => {
    let c = startCombat(give(make("warrior", 3, {}), "potion-heal:minor", 2), data).character;
    c.state.hp = 1;
    c = useItem(c, data, "potion-heal:minor").character;
    expect(c.state.hp).toBeGreaterThanOrEqual(5);
    expect(useItem(c, data, "potion-heal:minor").error).toMatch(/already/);
    c = endCombat(c, data).character;
    expect(useItem(c, data, "potion-heal:minor").error).toBeUndefined();
  });
  it("DM buffs and clearing food buffs", () => {
    let c = give(make("priest", 3, {}), "cooked:herb-baked-egg");
    c = useItem(c, data, "cooked:herb-baked-egg").character;
    c = addBuff(c, "Power Word: Fortitude", "+HP").character;
    c = clearBuffs(c, "food").character;
    expect(c.state.buffs.map((b: { name: string }) => b.name)).toEqual(["Power Word: Fortitude"]);
  });
});

describe("racial traits on the sheet (Chapter 3)", () => {
  it("night elf Quickness, gnome Expansive Mind, tauren Endurance and Cultivation, dwarf guns", () => {
    const ne = { ...make("priest", 1, { agi: 14 }), race: "night-elf" };
    const hu = { ...make("priest", 1, { agi: 14 }), race: "human" };
    expect(derive(ne, data).ac - derive(hu, data).ac).toBe(1);
    const gn = { ...make("mage", 1, {}), race: "gnome" };
    const hm = { ...make("mage", 1, {}), race: "human" };
    expect(derive(gn, data).resource.max - derive(hm, data).resource.max).toBe(2);
    const ta = { ...make("warrior", 5, {}), race: "tauren" };
    const ta2 = { ...make("warrior", 5, {}), race: "human" };
    expect(derive(ta, data).hpMax - derive(ta2, data).hpMax).toBe(5);
    expect(derive(ta, data).skills.find((k) => k.name === "Nature")!.proficient).toBe(true);
    const dw = { ...make("hunter", 3, {}), race: "dwarf", equipment: { ranged: "rifle" } };
    const hr = { ...make("hunter", 3, {}), race: "human", equipment: { ranged: "rifle" } };
    expect(derive(dw, data).attacks.find((a) => a.name === "Rifle")!.bonus - derive(hr, data).attacks.find((a) => a.name === "Rifle")!.bonus).toBe(1);
  });
});

describe("every racial trait the app acts on (Chapter 3)", () => {
  const as = (race: string, cls = "warrior", lvl = 1, extra: object = {}) => ({ ...make(cls, lvl, { sta: 14 }, extra as never), race });
  const tracker = (c: ReturnType<typeof as>, id: string) => derive(c, data).trackers.find((t) => t.id === `racial-${id}`);

  it("limited racial traits appear with the right uses and rests", () => {
    expect(tracker(as("human"), "heroic-inspiration")).toMatchObject({ max: 1, reset: "long" });
    expect(tracker(as("human"), "perception")).toMatchObject({ max: 1, reset: "long" });
    expect(tracker(as("dwarf"), "stoneform")).toMatchObject({ max: 1, reset: "short" });
    expect(tracker(as("dwarf"), "treasure-finding")).toMatchObject({ max: 1, reset: "long" });
    expect(tracker(as("night-elf", "priest", 5), "shadowmeld")).toMatchObject({ max: 3, reset: "long" });
    expect(tracker(as("gnome", "mage", 9), "escape-artist")).toMatchObject({ max: 4, reset: "long" });
    expect(tracker(as("orc"), "blood-fury")).toMatchObject({ max: 1, reset: "short" });
    expect(tracker(as("undead"), "will-of-the-forsaken")).toMatchObject({ reset: "short" });
    expect(tracker(as("undead"), "cannibalize")).toMatchObject({ reset: "short" });
    expect(tracker(as("tauren"), "war-stomp")).toMatchObject({ reset: "short" });
    expect(tracker(as("troll"), "berserking")).toMatchObject({ reset: "short" });
    expect(derive(as("human"), data).trackers.filter((t) => t.id.startsWith("racial-")).every((t) => t.raceTrait)).toBe(true);
  });

  it("Stoneform gives +1 AC and ends Poisoned; it comes back on a short rest", () => {
    const c = as("dwarf", "warrior", 1, { equipment: { armor: "chain-mail" } });
    c.state.conditions.push("poisoned");
    const ac = derive(c, data).ac;
    const r = useTracker(c, data, "racial-stoneform");
    expect(derive(r.character, data).ac).toBe(ac + 1);
    expect(r.character.state.conditions).not.toContain("poisoned");
    expect(useTracker(r.character, data, "racial-stoneform").error).toBeTruthy();
    expect(shortRest(r.character, data).character.state.used["racial-stoneform"]).toBeUndefined();
  });

  it("Shadowmeld makes you Invisible; Escape Artist and Will of the Forsaken end conditions", () => {
    expect(useTracker(as("night-elf"), data, "racial-shadowmeld").character.state.conditions).toContain("invisible");
    const g = as("gnome"); g.state.conditions.push("grappled", "restrained");
    expect(useTracker(g, data, "racial-escape-artist").character.state.conditions).toEqual([]);
    const u = as("undead"); u.state.conditions.push("frightened");
    expect(useTracker(u, data, "racial-will-of-the-forsaken").character.state.conditions).toEqual([]);
  });

  it("Blood Fury halves healing received; War Stomp names its DC", () => {
    const o = as("orc", "warrior", 5);
    o.state.hp = 10;
    const r = useTracker(o, data, "racial-blood-fury");
    expect(heal(r.character, data, 9).character.state.hp).toBe(14);
    expect(useTracker(as("tauren", "warrior", 5), data, "racial-war-stomp").message).toMatch(/DC 13/); // 8 + Sta 2 + PB 3
  });

  it("troll Regeneration: +1 HP at the start of the turn only while Bloodied", () => {
    const t = as("troll", "warrior", 3);
    const max = derive(t, data).hpMax;
    t.state.hp = Math.floor(max / 2);
    expect(startTurn(t, data).character.state.hp).toBe(Math.floor(max / 2) + 1);
    t.state.hp = Math.floor(max / 2) + 1;
    expect(startTurn(t, data).character.state.hp).toBe(Math.floor(max / 2) + 1);
    t.state.hp = 0;
    expect(startTurn(t, data).character.state.hp).toBe(0);
  });

  it("weapon proficiency: class lists, plus racial specializations", () => {
    const bonus = (race: string, cls: string, w: string) => derive(as(race, cls, 1, { equipment: { mainHand: w } }), data).attacks[0].bonus;
    // A priest can't use a longsword properly, unless human (Sword and Mace Specialization).
    expect(bonus("human", "priest", "longsword") - bonus("dwarf", "priest", "longsword")).toBe(2);
    expect(derive(as("dwarf", "priest", 1, { equipment: { mainHand: "longsword" } }), data).attacks[0].properties).toContain("Not proficient");
    // Orcs with axes, trolls with thrown weapons.
    expect(bonus("orc", "mage", "battleaxe") - bonus("human", "mage", "battleaxe")).toBe(2);
    expect(bonus("troll", "priest", "javelin") - bonus("human", "priest", "javelin")).toBe(2);
    expect(derive(as("orc", "warrior", 1, { equipment: { mainHand: "greataxe" } }), data).attacks[0].properties).toContain("Reroll 1s on damage");
    // Classes keep their own weapons.
    expect(bonus("dwarf", "priest", "mace") - bonus("dwarf", "priest", "longsword")).toBe(2);
  });

  it("orc Command: +1 damage for a pet or demon", () => {
    const base = make("warlock", 3, {});
    base.state.companion = { id: "imp", hp: 10 };
    const orc = { ...base, race: "orc" };
    const hum = { ...base, race: "human" };
    expect(derive(orc, data).companion!.attack!.damage).not.toBe(derive(hum, data).companion!.attack!.damage);
    expect(derive(orc, data).companion!.attack!.damage).toMatch(/\+ \d/);
  });

  it("gnome Engineering doubles proficiency; senses, resistances and reminders show on the sheet", () => {
    const g = as("gnome", "mage", 5);
    const h = as("human", "mage", 5);
    expect(professionBonus(g, data, "engineering") - professionBonus(h, data, "engineering")).toBe(3);
    expect(professionBonus(g, data, "alchemy")).toBe(professionBonus(h, data, "alchemy"));
    expect(derive(g, data).racial.senses).toContain("Darkvision 60 ft");
    expect(derive(g, data).racial.resistances).toEqual(["Arcane (minor)"]);
    expect(derive(h, data).racial.senses).toEqual([]);
    for (const race of ["human", "dwarf", "night-elf", "gnome", "orc", "undead", "tauren", "troll"])
      expect(derive(as(race), data).racial.notes.length).toBeGreaterThan(0);
  });
});

describe("racial backgrounds (Chapter 5)", () => {
  it("every race has four, each with two skills, a feature and gear", () => {
    for (const r of data.races) {
      const bgs = data.backgrounds.filter((b) => b.race === r.id);
      expect(bgs, r.id).toHaveLength(4);
      for (const b of bgs) {
        expect(b.skills).toHaveLength(2);
        expect(b.feature?.name).toBeTruthy();
        expect(b.gear).toMatch(/\dc\.?$/);
      }
    }
  });
});
