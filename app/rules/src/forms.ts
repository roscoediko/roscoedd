// Druid forms (Chapter 4, Shapeshifting). Bear uses Rage, Cat uses Energy and Combo Points.

export interface FormDef {
  id: string;
  name: string;
  level: number;
  /** Form AC, or "normal + X if higher". */
  ac: (level: number, normal: number) => number;
  hpPerLevel: number;
  resource?: "rage" | "energy";
  text: string;
  /** Spells you can still cast in this form (Moonkin: Balance spells). */
  spells?: "none" | "all" | string[];
}

export const FORMS: FormDef[] = [
  { id: "cat", name: "Cat Form", level: 1, ac: (l, n) => Math.max(l >= 14 ? 18 : l >= 9 ? 17 : 16, n), hpPerLevel: 2, resource: "energy", spells: "none",
    text: "Energy (max 10, +6 per turn) and Combo Points. Speed +10 ft. Attack action: one extra claw attack (no modifier to its damage). Prowl." },
  { id: "bear", name: "Bear Form", level: 3, ac: (l, n) => Math.max(l >= 9 ? 20 : l >= 5 ? 19 : 18, n + 3), hpPerLevel: 3, resource: "rage", spells: "none",
    text: "Rage like a warrior (max 10). Claws have the Sap mastery." },
  { id: "aquatic", name: "Aquatic Form", level: 6, ac: (_l, n) => n, hpPerLevel: 0, spells: "none", text: "Swim speed 60 feet; you breathe underwater." },
  { id: "travel", name: "Travel Form", level: 10, ac: (_l, n) => n, hpPerLevel: 0, spells: "none", text: "Speed 60 feet. You can't attack." },
  { id: "dire-bear", name: "Dire Bear Form", level: 14, ac: (_l, n) => Math.max(20, n + 4), hpPerLevel: 3, resource: "rage", spells: "none",
    text: "Replaces Bear Form. Rage (max 10)." },
  { id: "moonkin", name: "Moonkin Form", level: 1, ac: (_l, n) => n + 3, hpPerLevel: 0,
    spells: ["wrath", "starfire", "moonfire", "insect-swarm", "hurricane", "entangling-roots", "faerie-fire"],
    text: "Talent. Balance spells only. You and allies within 30 feet crit with spells on 19–20." },
];

/** Forms a druid can use at this level (Dire Bear replaces Bear at 14th; Moonkin needs the talent). */
export function formsFor(level: number, talents: Record<string, number>): FormDef[] {
  return FORMS.filter((f) => f.level <= level)
    .filter((f) => !(f.id === "bear" && level >= 14))
    .filter((f) => f.id !== "moonkin" || (talents["moonkin-form"] ?? 0) > 0);
}

export const formById = (id?: string) => FORMS.find((f) => f.id === id);
