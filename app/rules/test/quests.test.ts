import { describe, expect, it } from "vitest";
import { abandonQuest, acceptQuest, cannotAccept, cleanQuest, completeQuest, creditKill, publicQuest, questColor, questComplete, questCounts, renownOf, requestTurnIn, setObjective, type Quest } from "../src";
import { data, make } from "./fixtures";

const quest = (over: Partial<Quest> = {}): Quest => cleanQuest({
  title: "Kobold Camp Cleanup", giver: "Marshal McBride", zone: "Elwynn Forest", level: 2, status: "posted",
  text: "Kobolds infest the mine.", summary: "Kill 4 Kobold Vermin and bring 3 Candles.",
  objectives: [
    { id: "k", text: "Kobold Vermin slain", kind: "kill", target: "Kobold Vermin", need: 4 },
    { id: "c", text: "Candle", kind: "collect", target: "Candle", need: 3 },
  ],
  rewards: {
    money: 250, items: [{ name: "Linen bag", qty: 1 }, { name: "Minor Healing Potion", qty: 2 }],
    choice: [{ name: "Longsword", ref: "weapon:longsword", qty: 1 }, { name: "Bracers of the Footman", qty: 1, loot: { quality: "uncommon", value: 300, slot: "wrists", scores: { sta: 1 } } }],
    renown: [{ faction: "stormwind", marks: 1 }],
  },
  ...over,
}, over.id ?? "q1");

describe("quests", () => {
  it("a player takes a posted quest once; drafts, low levels and unfinished chains can't be taken", () => {
    const c = make("warrior", 2, {});
    expect(cannotAccept(c, quest({ status: "draft" }))).toMatch(/isn't on the board/);
    expect(cannotAccept(c, quest({ minLevel: 5 }))).toMatch(/level 5/);
    expect(cannotAccept(c, quest({ requires: "q0" }))).toMatch(/Finish the quest before/);
    const a = acceptQuest(c, quest());
    expect(a.character.quests?.q1.status).toBe("active");
    expect(acceptQuest(a.character, quest()).error).toMatch(/already on/);
  });
  it("kills count from fights, by name; items count from the bags", () => {
    let c = acceptQuest(make("warrior", 2, {}), quest()).character;
    for (const m of ["Kobold Vermin 1", "Kobold Vermin 2", "Defias Thug", "kobold vermin"]) c = creditKill(c, [quest()], m)?.character ?? c;
    expect(questCounts(c, quest())).toEqual({ k: 3, c: 0 });
    c = { ...c, inventory: [...c.inventory, { uid: "x", name: "Candle", qty: 5, ref: "light:candle" }] };
    expect(questCounts(c, quest()).c).toBe(3); // capped at what's needed
    expect(questComplete(c, quest())).toBe(false);
    c = setObjective(c, quest(), "k", 4).character;
    expect(questComplete(c, quest())).toBe(true);
    expect(creditKill(c, [quest()], "Kobold Vermin")).toBeNull(); // already done
  });
  it("turning in hands over the candles and pays: items in the bags, coins, the chosen reward, reputation", () => {
    let c = acceptQuest(make("warrior", 2, {}), quest()).character;
    c = setObjective(c, quest(), "k", 4).character;
    c = { ...c, inventory: [...c.inventory, { uid: "x", name: "Candle", qty: 5, ref: "light:candle" }] };
    expect(completeQuest(c, data, quest()).error).toMatch(/Choose your reward/);
    const money = c.money, rep = renownOf(c, data).stormwind ?? 0;
    const r = completeQuest(c, data, quest(), { choice: 1 });
    expect(r.error).toBeUndefined();
    const d = r.character;
    expect(d.inventory.find((i) => i.name === "Candle")?.qty).toBe(2);
    expect(d.inventory.find((i) => /linen bag/i.test(i.name))?.ref).toBe("bag:linen-bag");
    expect(d.inventory.find((i) => i.name === "Minor Healing Potion")?.qty).toBe(2);
    expect(d.inventory.find((i) => i.name === "Bracers of the Footman")?.loot?.quality).toBe("uncommon");
    expect(d.inventory.some((i) => i.name === "Longsword")).toBe(false); // not chosen
    expect(d.money).toBe(money + 250);
    expect(renownOf(d, data).stormwind).toBe(rep + 1);
    expect(d.quests?.q1).toMatchObject({ status: "done", times: 1 });
    expect(r.message).toMatch(/completes Kobold Camp Cleanup.*Bracers of the Footman.*2s 50c.*\+1 Stormwind/);
    expect(acceptQuest(d, quest()).error).toMatch(/already done/);
    expect(acceptQuest(d, quest({ repeatable: true })).error).toBeUndefined();
    expect(cannotAccept(d, quest({ id: "q2", requires: "q1" }))).toBeNull(); // the chain opens
  });
  it("unfinished quests can't be turned in (the DM can force it); a milestone grants a level", () => {
    const q = quest({ rewards: { money: 0, items: [], choice: [], renown: [], level: true } });
    const c = acceptQuest(make("warrior", 2, {}), q).character;
    expect(completeQuest(c, data, q).error).toMatch(/aren't done/);
    expect(completeQuest(c, data, q, { force: true }).character.pendingLevels).toBe(1);
  });
  it("DM sign-off: the player asks with a choice, the DM's completion uses it", () => {
    const q = quest({ turnIn: "dm", objectives: [] });
    const c = requestTurnIn(acceptQuest(make("warrior", 2, {}), q).character, q, 0).character;
    expect(c.quests?.q1.requested?.choice).toBe(0);
    expect(completeQuest(c, data, q).character.inventory.some((i) => i.name === "Longsword")).toBe(true);
  });
  it("abandoning drops it; level colours; players never see DM notes; bad input is cleaned", () => {
    const c = acceptQuest(make("warrior", 2, {}), quest()).character;
    expect(abandonQuest(c, quest()).character.quests?.q1).toBeUndefined();
    expect([questColor(8, 2), questColor(3, 2), questColor(2, 2), questColor(0, 3), questColor(1, 9)]).toEqual(["red", "orange", "yellow", "green", "grey"]);
    expect(publicQuest(quest({ dmNotes: "secret" })).dmNotes).toBeUndefined();
    const q = cleanQuest({ title: "", level: 99, rewards: { renown: [{ faction: "nope", marks: 1 }], money: -5 }, objectives: [{ kind: "explode", need: -3 }] }, "x");
    expect(q).toMatchObject({ title: "Untitled quest", level: 20, status: "draft", rewards: { money: 0, renown: [] }, objectives: [{ kind: "other", need: 1 }] });
  });
  it("collect objectives want that exact item: not a higher tier or a better bandage, and turn-in leaves those alone", () => {
    const q = quest({ objectives: [
      { id: "h", text: "Herbs I", kind: "collect", target: "Herbs I", need: 6 },
      { id: "b", text: "Linen bandage", kind: "collect", target: "Linen bandage", need: 4 },
    ], rewards: { money: 10, items: [], choice: [], renown: [] } });
    let c = acceptQuest(make("warrior", 2, {}), q).character;
    const inv = (...xs: [string, number, string?][]) => xs.map(([name, qty, ref], i) => ({ uid: `u${i}`, name, qty, ...(ref ? { ref } : {}) }));
    c = { ...c, inventory: inv(["Herbs II", 6, "mat:herb:2"], ["Heavy Linen bandage", 4]) };
    expect(questCounts(c, q)).toEqual({ h: 0, b: 0 });
    c = { ...c, inventory: inv(["Herbs III", 6, "mat:herb:3"], ["Heavy Linen bandage", 4], ["Herbs I", 6, "mat:herb:1"], ["Linen bandages", 4]) };
    expect(questComplete(c, q)).toBe(true);
    const r = completeQuest(c, data, q);
    expect(r.error).toBeUndefined();
    expect(r.character.inventory.map((i) => `${i.qty} ${i.name}`)).toEqual(["6 Herbs III", "4 Heavy Linen bandage"]);
  });
});
