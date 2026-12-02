// Some chapter entries hold two spells in one ("Demon Skin / Demon Armor", "Conjure Food / Conjure Water").
// The combat page asks which one; each variant can have its own level and cost.

export interface Variant { id: string; name: string; level?: number; cost?: number }

export const VARIANTS: Record<string, Variant[]> = {
  "demon-skin-demon-armor": [{ id: "demon-skin", name: "Demon Skin", level: 1, cost: 2 }, { id: "demon-armor", name: "Demon Armor", level: 7, cost: 4 }],
  "conjure-food-conjure-water": [{ id: "food", name: "Conjure Food" }, { id: "water", name: "Conjure Water" }],
  "fire-ward-frost-ward": [{ id: "fire", name: "Fire Ward" }, { id: "frost", name: "Frost Ward" }],
  "amplify-magic-dampen-magic": [{ id: "amplify", name: "Amplify Magic" }, { id: "dampen", name: "Dampen Magic" }],
};

export const variantsFor = (abilityId: string, level: number) => (VARIANTS[abilityId] ?? []).filter((v) => (v.level ?? 1) <= level);
