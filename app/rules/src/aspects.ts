// Hunter Aspects (Chapter 4): a bonus action and 1 Mana; one at a time (two from 14th level).

export const ASPECTS: { id: string; name: string; level: number; text: string }[] = [
  { id: "monkey", name: "Aspect of the Monkey", level: 2, text: "+1 to AC against melee attacks." },
  { id: "hawk", name: "Aspect of the Hawk", level: 4, text: "+1 damage with ranged weapon hits (+3 at 9th level, +5 at 15th)." },
  { id: "cheetah", name: "Aspect of the Cheetah", level: 7, text: "Speed +20 feet. If an attack hits you, the Aspect ends and your speed is halved until the end of your next turn." },
  { id: "beast", name: "Aspect of the Beast", level: 10, text: "Beasts have disadvantage to find or track you, and your pet's attacks deal +1 damage." },
  { id: "pack", name: "Aspect of the Pack", level: 14, text: "You and allies within 30 feet: speed +10 feet. A creature hit by an attack loses it until the start of your next turn." },
  { id: "wild", name: "Aspect of the Wild", level: 16, text: "You and allies within 30 feet have minor resistance to Nature damage." },
];

export const hawkBonus = (level: number) => (level >= 15 ? 5 : level >= 9 ? 3 : 1);
export const aspectLimit = (level: number) => (level >= 14 ? 2 : 1);
