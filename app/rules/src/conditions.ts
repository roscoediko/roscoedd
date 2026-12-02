// Short summaries of the conditions (SRD 5.2 plus the two new ones from Chapter 2), shown on the combat page.

export const CONDITIONS: { id: string; name: string; text: string; classes?: string[] }[] = [
  { id: "inner-fire", name: "Inner Fire", classes: ["priest"], text: "Your base AC is 13 + Agility while you wear no armor (15 at 9th level, 16 at 15th), and your melee weapon hits deal +1 damage. Lasts 8 hours." },
  { id: "frost-armor", name: "Frost Armor", classes: ["mage"], text: "Unarmored base AC 13 + Agility. Melee attackers that hit you lose 10 feet of speed until the end of their next turn. 8 hours." },
  { id: "ice-armor", name: "Ice Armor", classes: ["mage"], text: "Unarmored base AC 14 + Agility, minor resistance to Frost. Melee attackers that hit you lose 10 feet of speed. 8 hours." },
  { id: "mage-armor", name: "Mage Armor", classes: ["mage"], text: "Unarmored base AC 13 + Agility, minor resistance to Arcane, Fire, Frost, Nature and Shadow; Spirit Regeneration works at half after spending Mana. 8 hours." },
  { id: "demon-skin", name: "Demon Skin", classes: ["warlock"], text: "Unarmored base AC 12 + Agility. +1 hit point per Hit Die you spend. 8 hours." },
  { id: "demon-armor", name: "Demon Armor", classes: ["warlock"], text: "Unarmored base AC 14 + Agility, minor resistance to Shadow. +1 hit point per Hit Die you spend. 8 hours." },
  { id: "stealthed", name: "Stealthed", text: "You're hidden. Attacks against you have disadvantage if the attacker can't see you, and your attacks have advantage. Attacking or making noise can reveal you." },
  { id: "blinded", name: "Blinded", text: "You can't see and automatically fail checks that need sight. Attacks against you have advantage; your attacks have disadvantage." },
  { id: "charmed", name: "Charmed", text: "You can't attack the charmer or target it with harmful abilities, and it has advantage on social checks with you." },
  { id: "deafened", name: "Deafened", text: "You can't hear and automatically fail checks that need hearing." },
  { id: "frightened", name: "Frightened", text: "Disadvantage on checks and attacks while the source of your fear is in sight. You can't willingly move closer to it." },
  { id: "grappled", name: "Grappled", text: "Your speed is 0. You have disadvantage on attacks against anyone but the grappler. It ends if the grappler is Incapacitated or you're moved out of reach." },
  { id: "incapacitated", name: "Incapacitated", text: "You can't take actions, bonus actions or reactions, and you can't concentrate. You have disadvantage on initiative." },
  { id: "invisible", name: "Invisible", text: "You can't be seen. You have advantage on initiative and on attacks; attacks against you have disadvantage." },
  { id: "paralyzed", name: "Paralyzed", text: "Incapacitated, speed 0. You fail Strength and Agility saves. Attacks against you have advantage, and hits from within 5 feet are critical hits." },
  { id: "poisoned", name: "Poisoned", text: "Disadvantage on attack rolls and ability checks." },
  { id: "prone", name: "Prone", text: "You can only crawl, or spend half your movement to stand. Your attacks have disadvantage. Attacks against you have advantage within 5 feet, disadvantage from farther away." },
  { id: "restrained", name: "Restrained", text: "Speed 0. Your attacks have disadvantage and attacks against you have advantage. Disadvantage on Agility saves." },
  { id: "stunned", name: "Stunned", text: "Incapacitated. You fail Strength and Agility saves, and attacks against you have advantage." },
  { id: "unconscious", name: "Unconscious", text: "Incapacitated and Prone; you drop what you're holding. You fail Strength and Agility saves. Attacks against you have advantage, and hits from within 5 feet are critical hits." },
  { id: "taunted", name: "Taunted", text: "Disadvantage on attacks against anyone except the creature that Taunted you, and you must try to stay within its reach. A new Taunt replaces the old one." },
  { id: "locked-out", name: "Locked Out", text: "Your spell was interrupted: you can't cast spells of that school until the end of your next turn." },
  { id: "exhaustion", name: "Exhaustion", text: "Each level gives −2 to d20 tests and −5 feet of speed. A long rest removes one level. Six levels is death." },
];

export const conditionInfo = (id: string) => CONDITIONS.find((c) => c.id === id);
