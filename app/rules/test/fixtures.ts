import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { emptyState, freshState, loadGameData, type Character, type GameData, type Scores } from "../src";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../../data");
const json = (p: string) => JSON.parse(readFileSync(join(dir, p), "utf8"));

export const data: GameData = loadGameData({
  rules: json("rules.json"),
  races: json("races.json"),
  backgrounds: json("backgrounds.json"),
  items: json("items.json"),
  bestiary: json("bestiary.json"),
  classIndex: json("classes/index.json"),
  classes: ["warrior", "rogue", "priest", "mage", "warlock", "hunter", "druid", "paladin", "shaman"].map((id) => json(`classes/${id}.json`)),
});

const scores = (s: Partial<Scores>): Scores => ({ str: 10, agi: 10, sta: 10, int: 10, spi: 10, pre: 10, ...s });

export function make(classId: string, level: number, s: Partial<Scores>, extra: Partial<Character> = {}): Character {
  const c: Character = {
    id: "t", owner: "p", name: "Tester", race: "human", classId, level, background: "soldier",
    baseScores: scores(s), racialIncreases: {}, asi: [], skills: [], expertise: [], talents: {},
    equipment: {}, money: 0, inventory: [], notes: "", state: emptyState(), ...extra,
  };
  c.state = freshState(c, data);
  return c;
}
