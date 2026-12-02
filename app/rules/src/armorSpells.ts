// Armor spells (Chapter 4): while you wear no armor (cloth is fine), your base AC becomes a fixed number
// plus your Agility modifier. Only one armor spell can be active at a time. Each is tracked as a condition.

export const ARMOR_SPELLS: Record<string, { name: string; base: (level: number) => number; classId: string }> = {
  "inner-fire": { name: "Inner Fire", base: (l) => (l >= 15 ? 16 : l >= 9 ? 15 : 13), classId: "priest" },
  "frost-armor": { name: "Frost Armor", base: () => 13, classId: "mage" },
  "ice-armor": { name: "Ice Armor", base: () => 14, classId: "mage" },
  "mage-armor": { name: "Mage Armor", base: () => 13, classId: "mage" },
  "demon-skin": { name: "Demon Skin", base: () => 12, classId: "warlock" },
  "demon-armor": { name: "Demon Armor", base: () => 14, classId: "warlock" },
};

export const isArmorSpell = (id: string) => id in ARMOR_SPELLS;
