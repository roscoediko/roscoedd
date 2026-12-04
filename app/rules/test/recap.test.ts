import { describe, expect, it } from "vitest";
import { buildRecap, recapFacts } from "../src/recap";

const L = (...texts: string[]) => texts.map((text, i) => ({ at: i, from: "x", text }));
const session = L(
  "Round 2: Garra the Bold's turn.",
  "Zuni the Bold: Aimed Shot: 17 to hit (d20 12+5).",
  "Chapter 2: Durotar begins.",
  "Everyone moves to Razor Hill.",
  "The party is talking to Orgnil Soulscar, Captain of Razor Hill.",
  "A new quest is on the board: Lieutenant's Orders (from Orgnil Soulscar).",
  "A new quest is on the board: Skull Rock.",
  "Dungeon Master shows a handout to everyone: The Iron Sigil.",
  'Dungeon Master starts "The boathouse exchange".',
  "Garra the Bold drops to 0 HP.",
  "Garra the Bold rolls 14 on a death save.",
  "The party defeats Lieutenant Garrick Pell, 2 × Razormane Hunter.",
  "Loot: Zuni the Bold gets Tiragarde Officer's Spyglass, 2s 50c.",
  "Need/Greed for Bracers of the Ox: Garra the Bold (Need) 55, Zuni the Bold (Greed) 99. Garra the Bold wins it!",
  "Zuni the Bold completes Lieutenant's Orders! Reward: Hunter's Boots.",
  "Zuni the Bold reached level 4! (+7 HP)",
  "Dungeon Master: the party takes a long rest.",
  "Everyone moves to Razor Hill.",
);

describe("session recap", () => {
  it("picks the story out of the log and leaves out the dice", () => {
    const f = recapFacts(session);
    expect(f.chapters).toEqual(["Chapter 2: Durotar"]);
    expect(f.fights).toEqual([{ name: "The boathouse exchange", foes: "Lieutenant Garrick Pell, 2 × Razormane Hunter" }]);
    expect(f.newQuests).toEqual(["Lieutenant's Orders", "Skull Rock"]);
    expect(f.fell.get("Garra the Bold")).toBe(1);
  });
  it("writes a readable first draft", () => {
    const text = buildRecap(session, { campaign: "The Burning Blade" });
    expect(text).toBe([
      "Previously on The Burning Blade…",
      "Chapter 2: Durotar began. The party travelled to Razor Hill. They spoke with Orgnil Soulscar, Captain of Razor Hill. They found “The Iron Sigil”.",
      "Battles: The boathouse exchange (Lieutenant Garrick Pell, 2 × Razormane Hunter).",
      "Quests: Zuni the Bold completed Lieutenant's Orders. New on the board: Skull Rock.",
      "Treasure: Zuni the Bold got Tiragarde Officer's Spyglass, 2s 50c; Garra the Bold won Bracers of the Ox on a roll.",
      "Zuni the Bold reached level 4. Garra the Bold fell to 0 HP once and lived to tell of it. The party made camp once.",
    ].join("\n\n"));
    expect(text).not.toMatch(/to hit|Round 2/);
  });
  it("a fight that ends with nothing defeated doesn't lend its name to the next one", () => {
    const f = recapFacts(L('Dm starts "The Kraal".', "Dm ends the fight.", "Dm ends the fight.", "The party defeats 2 × Gnoll."));
    expect(f.fights).toEqual([{ name: undefined, foes: "2 × Gnoll" }]);
  });
  it("several quests posted at once are all listed", () => {
    expect(recapFacts(L("3 new quests are on the board: Skull Rock, Lazy Peons, Sarkoth.")).newQuests).toEqual(["Skull Rock", "Lazy Peons", "Sarkoth"]);
  });
  it("a pet dropping to 0 HP isn't a hero's close call", () => {
    const f = recapFacts(L("Wolf drops to 0 HP.", "Imp drops to 0 HP and returns to the Twisting Nether.", "Zuni drops to 0 HP."), ["Zuni"]);
    expect([...f.fell.keys()]).toEqual(["Zuni"]);
  });
  it("a death is told as a death", () => {
    expect(buildRecap(L("Vex drops to 0 HP.", "Vex rolls 3 on a death save and dies."))).toMatch(/Vex died\./);
  });
  it("a quiet session says so", () => {
    expect(buildRecap(L("Zuni: 1d20: 14."))).toMatch(/quiet session/);
  });
});
