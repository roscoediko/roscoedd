// The second party for the session playtest (campaigns 4-6): the five classes the Horde party doesn't cover.
// Standard array plus the race's +2/+1; `want` worked out by hand from Chapters 3, 4 and 6
// (hit points take the average each level).
export const PARTY2 = [
  {
    player: "Lena", pin: "2001", name: "Thalanir Moonsong", manaAb: ["spi", 3], staMod: 2, race: "Night Elf", cls: "Druid", classId: "druid",
    scores: { Spirit: 15, Stamina: 14, Agility: 13, Intellect: 12, Strength: 10, Presence: 8 },
    background: "barrow-den-warden", skills: ["Perception", "Survival"],
    // Night Elf +2 Agi +1 Spi (Agi 15, Spi 16). Druid 8 + Sta 2; +5 + 2 a level. Leather 11 + 2, Quickness +1.
    // Mana 10 / 14 + Spi 3.
    want: { hp: 10, ac: 14, res: "13 / 13 Mana", hp3: 24, res3: "/ 17 Mana" },
    trees: ["Balance", "Feral Combat", "Restoration"], role: "healer", weapon: "Quarterstaff", spiMod: 3,
    heal: "Healing Touch", spells1: ["Wrath"], spells3: ["Moonfire", "Wrath"],
    // Reinforced leather: 12 + Agi 2 + Quickness 1 = 15.
    buy: { item: "Reinforced leather", price: 4500, armor: { base: 12, cap: 99, extra: 1 } },
  },
  {
    player: "Theo", pin: "2002", name: "Pip Sparkwhistle", manaAb: ["int", 3], staMod: 2, race: "Gnome", cls: "Mage", classId: "mage",
    scores: { Intellect: 15, Stamina: 14, Agility: 13, Spirit: 12, Presence: 10, Strength: 8 },
    background: "tinkers-guild-inventor", skills: ["History", "Insight"],
    // Gnome +2 Int +1 Agi (Int 17, Agi 14). Mage 6 + Sta 2; +4 + 2 a level. Robe 10 + 2.
    // Mana 10 / 14 + 2 + Int 3, Expansive Mind + proficiency 2.
    want: { hp: 8, ac: 12, res: "17 / 17 Mana", hp3: 20, res3: "/ 21 Mana" },
    trees: ["Arcane", "Fire", "Frost"], role: "caster", weapon: "Apprentice's wand", spiMod: 1,
    // Frost Armor: AC 13 + Agi 2 = 15.
    preBuff: "Frost Armor", preBuffAc: 15,
    spells1: ["Fireball"], spells3: ["Frostbolt", "Fireball"],
    buy: { item: "Lesser magic wand", price: 5000, attack: "1d8" },
  },
  {
    player: "Sam", pin: "2003", name: "Aldric Brightwater", manaAb: ["spi", 1], staMod: 2, race: "Human", cls: "Paladin", classId: "paladin",
    scores: { Strength: 15, Stamina: 14, Spirit: 13, Presence: 12, Agility: 10, Intellect: 8 },
    background: "westfall-militia", skills: ["Religion", "Persuasion", "Perception"],
    // Human +2 Str +1 Sta (Str 17, Sta 15). Paladin 10 + Sta 2; +6 + 2 a level. Chain mail 16 + shield 2.
    // Mana 7 / 9 − 6 (minimum 3) + Spi 1.
    want: { hp: 12, ac: 18, res: "4 / 4 Mana", hp3: 28, res3: "/ 4 Mana" },
    trees: ["Holy", "Protection", "Retribution"], role: "melee", weapon: "Longsword", spiMod: 1,
    heal: "Holy Light", spells1: [], spells3: [],
    // Banded mail 17 + shield 2.
    buy: { item: "Banded mail", price: 20000, armor: { base: 17, cap: 0, extra: 0 } },
  },
  {
    player: "Ivy", pin: "2004", name: "Brenna Coppervein", manaAb: ["spi", 2], staMod: 3, race: "Dwarf", cls: "Priest", classId: "priest",
    scores: { Spirit: 15, Stamina: 14, Strength: 13, Intellect: 12, Agility: 10, Presence: 8 },
    background: "great-forge-hand", skills: ["Medicine", "Religion"], phone: true,
    // Dwarf +2 Sta +1 Str (Sta 16, Str 14). Priest 6 + Sta 3; +4 + 3 a level. Robe 10 + 0.
    // Mana 10 / 14 + Spi 2.
    want: { hp: 9, ac: 10, res: "12 / 12 Mana", hp3: 23, res3: "/ 16 Mana" },
    trees: ["Discipline", "Holy", "Shadow"], role: "healer", weapon: "Apprentice's wand", spiMod: 2,
    // Inner Fire: AC 13 + Agi 0.
    preBuff: "Inner Fire", preBuffAc: 13,
    heal: "Lesser Heal", spells1: ["Smite"], spells3: ["Smite"],
    buy: { item: "Lesser magic wand", price: 5000, attack: "1d8" },
  },
  {
    player: "Noor", pin: "2005", name: "Sylvara Nightbloom", staMod: 2, race: "Night Elf", cls: "Rogue", classId: "rogue",
    scores: { Agility: 15, Stamina: 14, Intellect: 13, Presence: 12, Spirit: 10, Strength: 8 },
    background: "sentinel-recruit", skills: ["Acrobatics", "Deception", "Insight", "Sleight of Hand"], expertise: ["Stealth", "Perception"],
    // Night Elf +2 Agi +1 Spi (Agi 17). Rogue 8 + Sta 2; +5 + 2 a level. Leather 11 + 3, Quickness +1. Energy 10.
    want: { hp: 10, ac: 15, res: "10 / 10 Energy", hp3: 24, res3: "/ 10 Energy" },
    trees: ["Assassination", "Combat", "Subtlety"], role: "melee", weapon: "Shortsword",
    spells1: ["Sinister Strike"], spells3: ["Sinister Strike"],
    // Reinforced leather: 12 + Agi 3 + Quickness 1 = 16.
    buy: { item: "Reinforced leather", price: 4500, armor: { base: 12, cap: 99, extra: 1 } },
  },
];
