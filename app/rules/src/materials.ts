// Crafting materials (Chapter 5, Materials): the real Classic goods, by name. Ore, bars, stone and gems from
// mining; herbs; cloth from humanoids; leather and hides from skinning; dust, essences and shards from
// disenchanting; meat, eggs and fish for cooking; vendor supplies (thread, vials, flux, spices); and the
// parts crafters make for each other (bolts of cloth, blasting powder, cured hides, tubes and casings).
// Each is an inventory item with ref "mat:<id>", stacking 20 to a bag slot.

export type MaterialKind =
  | "ore" | "bar" | "stone" | "gem" | "herb" | "cloth" | "leather" | "hide" | "scale"
  | "dust" | "essence" | "shard" | "crystal" | "element" | "venom" | "meat" | "egg" | "fish" | "supply" | "part";

export interface MaterialDef {
  id: string;
  name: string;
  kind: MaterialKind;
  /** Tier I–IV: the zone or rank it belongs to. */
  tier: number;
  /** Price in copper (merchants buy at a quarter). */
  price: number;
  /** Where it comes from, for the item card. */
  from: string;
  /** Rare (a rare find) or prized (the rarest goods): shown in the item's color. */
  rarity?: "rare" | "prized";
}

const M = (kind: MaterialKind, tier: number, name: string, price: number, from: string, rarity?: "rare" | "prized"): MaterialDef =>
  ({ id: name.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), name, kind, tier, price, from, ...(rarity ? { rarity } : {}) });

const MINED = "Mining", SMELT = "Smelting (Mining)", HERB = "Herbalism", SKIN = "Skinning", CLOTH = "Dropped by humanoids";
const DE = "Disenchanting (Enchanting)", VEND = "Trade supplies merchant", FISH = "Fishing", MEAT = "Beasts (Skinning, or loot)";

export const MATERIALS: MaterialDef[] = [
  // ---------------------------------------------------------------- ore
  M("ore", 1, "Copper Ore", 5, `${MINED}: copper veins`),
  M("ore", 1, "Tin Ore", 8, `${MINED}: tin veins`),
  M("ore", 1, "Silver Ore", 50, `${MINED}: silver veins (uncommon in Tier I zones)`),
  M("ore", 2, "Iron Ore", 40, `${MINED}: iron deposits`),
  M("ore", 2, "Gold Ore", 150, `${MINED}: gold veins`),
  M("ore", 3, "Mithril Ore", 120, `${MINED}: mithril deposits`),
  M("ore", 3, "Truesilver Ore", 500, `${MINED}: truesilver deposits`, "rare"),
  M("ore", 4, "Thorium Ore", 300, `${MINED}: thorium veins`),
  M("ore", 4, "Dark Iron Ore", 800, `${MINED}: only in Blackrock Mountain`, "rare"),
  // ---------------------------------------------------------------- bars
  M("bar", 1, "Copper Bar", 6, `${SMELT}: 1 Copper Ore`),
  M("bar", 1, "Tin Bar", 9, `${SMELT}: 1 Tin Ore`),
  M("bar", 1, "Bronze Bar", 10, `${SMELT}: 1 Copper Bar and 1 Tin Bar make 2`),
  M("bar", 1, "Silver Bar", 60, `${SMELT}: 1 Silver Ore`),
  M("bar", 2, "Iron Bar", 50, `${SMELT}: 1 Iron Ore`),
  M("bar", 2, "Steel Bar", 80, `${SMELT}: 1 Iron Bar and 1 Coal`),
  M("bar", 2, "Gold Bar", 180, `${SMELT}: 1 Gold Ore`),
  M("bar", 3, "Mithril Bar", 150, `${SMELT}: 1 Mithril Ore`),
  M("bar", 3, "Truesilver Bar", 600, `${SMELT}: 1 Truesilver Ore`, "rare"),
  M("bar", 4, "Thorium Bar", 350, `${SMELT}: 1 Thorium Ore`),
  M("bar", 4, "Dark Iron Bar", 1500, `${SMELT}: 8 Dark Iron Ore at the Black Forge`, "rare"),
  M("bar", 4, "Arcanite Bar", 8000, "Alchemy transmute: 1 Thorium Bar and 1 Arcane Crystal", "rare"),
  // ---------------------------------------------------------------- stone (from the same veins)
  M("stone", 1, "Rough Stone", 1, `${MINED}: copper veins`),
  M("stone", 1, "Coarse Stone", 2, `${MINED}: tin and silver veins`),
  M("stone", 2, "Heavy Stone", 12, `${MINED}: iron and gold veins`),
  M("stone", 3, "Solid Stone", 25, `${MINED}: mithril and truesilver veins`),
  M("stone", 4, "Dense Stone", 50, `${MINED}: thorium veins`),
  // ---------------------------------------------------------------- gems (rare finds)
  M("gem", 1, "Malachite", 60, `${MINED}: a rare find in copper veins`, "rare"),
  M("gem", 1, "Tigerseye", 80, `${MINED}: a rare find in copper and tin veins`, "rare"),
  M("gem", 2, "Shadowgem", 200, `${MINED}: a rare find in tin and iron veins`, "rare"),
  M("gem", 2, "Moss Agate", 250, `${MINED}: a rare find in iron veins`, "rare"),
  M("gem", 2, "Lesser Moonstone", 300, `${MINED}: a rare find in iron and silver veins`, "rare"),
  M("gem", 3, "Jade", 500, `${MINED}: a rare find in mithril veins`, "rare"),
  M("gem", 3, "Citrine", 600, `${MINED}: a rare find in mithril and truesilver veins`, "rare"),
  M("gem", 3, "Aquamarine", 700, `${MINED}: a rare find in mithril veins`, "rare"),
  M("gem", 4, "Star Ruby", 2000, `${MINED}: a rare find in thorium veins`, "rare"),
  M("gem", 4, "Blue Sapphire", 2500, `${MINED}: a rare find in thorium veins`, "rare"),
  M("gem", 4, "Large Opal", 2500, `${MINED}: a rare find in thorium veins`, "rare"),
  M("gem", 4, "Huge Emerald", 3000, `${MINED}: a rare find in rich thorium veins`, "rare"),
  M("crystal", 4, "Arcane Crystal", 30000, `${MINED}: a prized find, only for Artisan miners in Tier IV zones`, "prized"),
  // ---------------------------------------------------------------- herbs
  M("herb", 1, "Peacebloom", 4, `${HERB}: meadows and roadsides`),
  M("herb", 1, "Silverleaf", 4, `${HERB}: forest floors`),
  M("herb", 1, "Earthroot", 6, `${HERB}: hillsides and rocky ground`),
  M("herb", 1, "Mageroyal", 8, `${HERB}: shaded clearings`),
  M("herb", 1, "Briarthorn", 10, `${HERB}: thickets and ruins`),
  M("herb", 1, "Swiftthistle", 25, `${HERB}: grows among Mageroyal and Briarthorn`, "rare"),
  M("herb", 2, "Stranglekelp", 15, `${HERB}: lakes and coasts`),
  M("herb", 2, "Bruiseweed", 15, `${HERB}: hills and plains`),
  M("herb", 2, "Wild Steelbloom", 25, `${HERB}: mountains and mines`),
  M("herb", 2, "Grave Moss", 25, `${HERB}: graveyards and crypts`, "rare"),
  M("herb", 2, "Kingsblood", 30, `${HERB}: forests and riverbanks`),
  M("herb", 2, "Liferoot", 30, `${HERB}: near rivers and lakes`),
  M("herb", 3, "Fadeleaf", 60, `${HERB}: swamps and jungles`),
  M("herb", 3, "Goldthorn", 60, `${HERB}: hills and jungles`),
  M("herb", 3, "Khadgar's Whisker", 80, `${HERB}: jungles and swamps`),
  M("herb", 3, "Wintersbite", 80, `${HERB}: snowy peaks`),
  M("herb", 3, "Firebloom", 100, `${HERB}: deserts and badlands`),
  M("herb", 3, "Purple Lotus", 120, `${HERB}: ruins and riverbanks`),
  M("herb", 3, "Arthas' Tears", 150, `${HERB}: the Plaguelands`, "rare"),
  M("herb", 3, "Sungrass", 150, `${HERB}: open plains`),
  M("herb", 4, "Blindweed", 200, `${HERB}: swamps`),
  M("herb", 4, "Gromsblood", 250, `${HERB}: demon-haunted woods`),
  M("herb", 4, "Golden Sansam", 300, `${HERB}: jungles and craters`),
  M("herb", 4, "Dreamfoil", 300, `${HERB}: forests and craters`),
  M("herb", 4, "Mountain Silversage", 400, `${HERB}: mountains`),
  M("herb", 4, "Plaguebloom", 400, `${HERB}: the Plaguelands and Felwood`),
  M("herb", 4, "Icecap", 400, `${HERB}: Winterspring`),
  M("herb", 4, "Ghost Mushroom", 500, `${HERB}: caves and haunted ground`, "rare"),
  M("herb", 4, "Black Lotus", 20000, `${HERB}: a prized find, only for Artisan herbalists in Tier IV zones`, "prized"),
  // ---------------------------------------------------------------- cloth
  M("cloth", 1, "Linen Cloth", 2, `${CLOTH} (Tier I)`),
  M("cloth", 2, "Wool Cloth", 12, `${CLOTH} (Tier II)`),
  M("cloth", 3, "Silk Cloth", 40, `${CLOTH} (Tier III)`),
  M("cloth", 3, "Mageweave Cloth", 80, `${CLOTH} (Tier III, tougher foes)`),
  M("cloth", 4, "Runecloth", 150, `${CLOTH} (Tier IV)`),
  M("cloth", 4, "Felcloth", 1500, "Dropped by satyrs and demons in Felwood and Azshara", "rare"),
  M("cloth", 4, "Mooncloth", 10000, "Tailoring (Artisan): 2 Felcloth at a moonwell", "rare"),
  // ---------------------------------------------------------------- leather, hides, scales
  M("leather", 1, "Ruined Leather Scraps", 2, `${SKIN}: a poor skinning`),
  M("leather", 1, "Light Leather", 5, `${SKIN}: Tier I beasts`),
  M("hide", 1, "Light Hide", 10, `${SKIN}: Tier I beasts, on a good skinning`),
  M("leather", 2, "Medium Leather", 25, `${SKIN}: Tier II beasts`),
  M("hide", 2, "Medium Hide", 50, `${SKIN}: Tier II beasts, on a good skinning`),
  M("leather", 2, "Heavy Leather", 50, `${SKIN}: tougher Tier II beasts`),
  M("hide", 2, "Heavy Hide", 90, `${SKIN}: tougher Tier II beasts, on a good skinning`),
  M("scale", 2, "Thick Wolfhide", 200, `${SKIN}: a rare find on wolves`, "rare"),
  M("leather", 3, "Thick Leather", 100, `${SKIN}: Tier III beasts`),
  M("hide", 3, "Thick Hide", 180, `${SKIN}: Tier III beasts, on a good skinning`),
  M("scale", 3, "Scorpid Scale", 300, `${SKIN}: a rare find on scorpids`, "rare"),
  M("scale", 3, "Turtle Scale", 300, `${SKIN}: a rare find on turtles`, "rare"),
  M("leather", 4, "Rugged Leather", 250, `${SKIN}: Tier IV beasts`),
  M("hide", 4, "Rugged Hide", 400, `${SKIN}: Tier IV beasts, on a good skinning`),
  M("scale", 4, "Black Dragonscale", 1500, `${SKIN}: black dragonkin (Artisan)`, "rare"),
  M("scale", 4, "Green Dragonscale", 1500, `${SKIN}: green dragonkin (Artisan)`, "rare"),
  M("scale", 4, "Devilsaur Leather", 15000, `${SKIN}: a prized find, devilsaurs only`, "prized"),
  M("scale", 4, "Core Leather", 20000, `${SKIN}: a prized find, Molten Core only`, "prized"),
  // ---------------------------------------------------------------- enchanting
  M("dust", 1, "Strange Dust", 20, `${DE}: Tier I armor`),
  M("essence", 1, "Lesser Magic Essence", 40, `${DE}: Tier I weapons`),
  M("shard", 1, "Small Glimmering Shard", 150, `${DE}: Tier I Rare items`, "rare"),
  M("dust", 2, "Soul Dust", 60, `${DE}: Tier II armor`),
  M("essence", 2, "Lesser Astral Essence", 120, `${DE}: Tier II weapons`),
  M("shard", 2, "Large Glimmering Shard", 400, `${DE}: Tier II Rare items`, "rare"),
  M("dust", 3, "Vision Dust", 150, `${DE}: Tier III armor`),
  M("essence", 3, "Lesser Mystic Essence", 300, `${DE}: Tier III weapons`),
  M("shard", 3, "Large Radiant Shard", 1200, `${DE}: Tier III Rare items`, "rare"),
  M("dust", 4, "Illusion Dust", 400, `${DE}: Tier IV armor`),
  M("essence", 4, "Lesser Eternal Essence", 800, `${DE}: Tier IV weapons`),
  M("shard", 4, "Large Brilliant Shard", 4000, `${DE}: Tier IV Rare items`, "rare"),
  M("crystal", 4, "Nexus Crystal", 30000, `${DE}: Epic items`, "prized"),
  // ---------------------------------------------------------------- elementals
  M("element", 3, "Elemental Fire", 800, "Fire elementals and the Searing Gorge", "rare"),
  M("element", 3, "Elemental Earth", 600, "Earth elementals and golems", "rare"),
  M("element", 3, "Elemental Water", 600, "Water elementals and Azshara's shores", "rare"),
  M("element", 3, "Elemental Air", 800, "Air elementals of Silithus and Azshara", "rare"),
  M("venom", 1, "Small Venom Sac", 15, "Spiders and scorpids"),
  M("venom", 4, "Huge Venom Sac", 300, "Giant spiders and scorpids"),
  // ---------------------------------------------------------------- meat, eggs and fish
  M("meat", 1, "Chunk of Boar Meat", 3, MEAT),
  M("meat", 1, "Stringy Wolf Meat", 3, MEAT),
  M("egg", 1, "Small Egg", 2, "Birds and their nests"),
  M("meat", 2, "Crocolisk Meat", 12, MEAT),
  M("meat", 2, "Goretusk Liver", 12, MEAT),
  M("egg", 3, "Giant Egg", 40, "Rocs and great birds"),
  M("meat", 3, "Tender Wolf Meat", 40, MEAT),
  M("meat", 4, "Chimaerok Tenderloin", 100, MEAT),
  M("meat", 4, "Runn Tum Tuber", 300, "Dug up in Feralas", "rare"),
  M("fish", 1, "Brilliant Smallfish", 2, FISH),
  M("fish", 1, "Longjaw Mud Snapper", 4, FISH),
  M("fish", 2, "Bristle Whisker Catfish", 10, FISH),
  M("fish", 2, "Oily Blackmouth", 12, FISH),
  M("fish", 2, "Deviate Fish", 60, `${FISH}: the Wailing Caverns`, "rare"),
  M("fish", 3, "Raw Rockscale Cod", 30, FISH),
  M("fish", 3, "Stonescale Eel", 50, FISH),
  M("fish", 3, "Winter Squid", 50, FISH),
  M("fish", 3, "Raw Nightfin Snapper", 50, FISH),
  M("fish", 4, "Raw Spotted Yellowtail", 60, FISH),
  M("fish", 4, "Raw Whitescale Salmon", 80, FISH),
  // ---------------------------------------------------------------- vendor supplies
  M("supply", 1, "Empty Vial", 1, VEND),
  M("supply", 2, "Leaded Vial", 8, VEND),
  M("supply", 4, "Crystal Vial", 20, VEND),
  M("supply", 1, "Coarse Thread", 1, VEND),
  M("supply", 2, "Fine Thread", 4, VEND),
  M("supply", 3, "Silken Thread", 15, VEND),
  M("supply", 3, "Heavy Silken Thread", 40, VEND),
  M("supply", 4, "Rune Thread", 100, VEND),
  M("supply", 1, "Salt", 1, VEND),
  M("supply", 3, "Deeprock Salt", 500, "Salt Shakers (Engineering), or a trade supplies merchant in Blackrock"),
  M("supply", 1, "Mild Spices", 1, VEND),
  M("supply", 2, "Hot Spices", 8, VEND),
  M("supply", 3, "Soothing Spices", 20, VEND),
  M("supply", 1, "Weak Flux", 2, VEND),
  M("supply", 2, "Strong Flux", 20, VEND),
  M("supply", 2, "Coal", 5, VEND),
  M("supply", 1, "Simple Wood", 1, VEND),
  M("supply", 2, "Gray Dye", 25, VEND),
  // ---------------------------------------------------------------- parts crafters make for each other
  M("part", 1, "Bolt of Linen Cloth", 5, "Tailoring: 2 Linen Cloth"),
  M("part", 2, "Bolt of Woolen Cloth", 40, "Tailoring: 3 Wool Cloth"),
  M("part", 3, "Bolt of Silk Cloth", 160, "Tailoring: 4 Silk Cloth"),
  M("part", 3, "Bolt of Mageweave", 400, "Tailoring: 5 Mageweave Cloth"),
  M("part", 4, "Bolt of Runecloth", 800, "Tailoring: 5 Runecloth"),
  M("part", 1, "Rough Grinding Stone", 3, "Blacksmithing: 2 Rough Stone"),
  M("part", 1, "Coarse Grinding Stone", 5, "Blacksmithing: 2 Coarse Stone"),
  M("part", 2, "Heavy Grinding Stone", 30, "Blacksmithing: 3 Heavy Stone"),
  M("part", 3, "Solid Grinding Stone", 80, "Blacksmithing: 4 Solid Stone"),
  M("part", 4, "Dense Grinding Stone", 200, "Blacksmithing: 4 Dense Stone"),
  M("part", 1, "Rough Blasting Powder", 5, "Engineering: 1 Rough Stone"),
  M("part", 1, "Coarse Blasting Powder", 10, "Engineering: 1 Coarse Stone"),
  M("part", 2, "Heavy Blasting Powder", 25, "Engineering: 1 Heavy Stone"),
  M("part", 3, "Solid Blasting Powder", 50, "Engineering: 2 Solid Stone"),
  M("part", 4, "Dense Blasting Powder", 100, "Engineering: 2 Dense Stone"),
  M("part", 1, "Handful of Copper Bolts", 10, "Engineering: 1 Copper Bar"),
  M("part", 1, "Copper Tube", 30, "Engineering: 2 Copper Bar and 1 Weak Flux"),
  M("part", 2, "Bronze Tube", 60, "Engineering: 2 Bronze Bar and 1 Weak Flux"),
  M("part", 2, "Whirring Bronze Gizmo", 80, "Engineering: 2 Bronze Bar and 1 Wool Cloth"),
  M("part", 3, "Mithril Casing", 500, "Engineering: 3 Mithril Bar"),
  M("part", 4, "Thorium Widget", 1000, "Engineering: 3 Thorium Bar and 1 Runecloth"),
  M("part", 1, "Cured Light Hide", 15, "Leatherworking: 1 Light Hide and 1 Salt"),
  M("part", 2, "Cured Medium Hide", 70, "Leatherworking: 1 Medium Hide and 1 Salt"),
  M("part", 2, "Cured Heavy Hide", 120, "Leatherworking: 1 Heavy Hide and 3 Salt"),
  M("part", 3, "Cured Thick Hide", 250, "Leatherworking: 1 Thick Hide and 1 Deeprock Salt"),
  M("part", 4, "Cured Rugged Hide", 600, "Leatherworking: 1 Rugged Hide and 1 Deeprock Salt"),
  M("part", 2, "Black Dye", 50, "Alchemy: 1 Blackmouth Oil and 1 Leaded Vial"),
  M("part", 3, "Purple Dye", 100, "Alchemy: 1 Purple Lotus and 1 Leaded Vial"),
  M("part", 2, "Blackmouth Oil", 30, "Alchemy: 2 Oily Blackmouth and 1 Empty Vial"),
  M("part", 3, "Stonescale Oil", 100, "Alchemy: 1 Stonescale Eel and 1 Leaded Vial"),
  M("part", 4, "Enchanted Thorium Bar", 1500, "Enchanting: 1 Thorium Bar and 3 Illusion Dust"),
  M("part", 4, "Enchanted Leather", 1200, "Enchanting: 1 Rugged Leather and 1 Lesser Eternal Essence"),
];

const BY_ID = new Map(MATERIALS.map((m) => [m.id, m]));
const norm = (s: string) => s.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const BY_NAME = new Map<string, MaterialDef>();
for (const m of MATERIALS) {
  BY_NAME.set(norm(m.name), m);
  // Plurals in recipes: "4 Copper Bars", "2 Bolts of Linen Cloth", "3 Peaceblooms".
  BY_NAME.set(norm(m.name.replace(/^(Bolt|Handful)( of)/, "$1s$2").replace(/(Bar|Tube|Stone|Gizmo|Casing|Widget|Hide|Egg|Vial|Scale|Shard|Crystal|Essence|Dye|Powder|Sac)$/, "$1s")), m);
  if (/(Bar|Stone|Hide|Scale|Shard|Egg|Vial|Tube|Gizmo|Casing|Widget)$/.test(m.name)) BY_NAME.set(norm(`${m.name}s`), m);
  if (m.name.endsWith("Essence")) BY_NAME.set(norm(`${m.name}s`), m);
}

export const materialRef = (id: string) => `mat:${id}`;
export const materialById = (id: string): MaterialDef | undefined => BY_ID.get(id);
/** "Copper Bars", "copper bar" -> the material. */
export const materialByName = (name: string): MaterialDef | undefined => BY_NAME.get(norm(name)) ?? BY_NAME.get(norm(name.replace(/s$/, "")));
/** "mat:copper-bar" -> the material (old "mat:ore:1" refs come back as their tier's main material). */
export function materialByRef(ref: string | undefined): MaterialDef | undefined {
  if (!ref?.startsWith("mat:")) return undefined;
  const id = ref.slice(4);
  return BY_ID.get(id) ?? legacyMaterial(id);
}
/** An inventory item of a material. */
export const materialItem = (m: MaterialDef, qty: number) => ({ name: m.name, qty, ref: materialRef(m.id) });

/** Before named materials, materials were "Ore II" units ("mat:ore:2"): each becomes its tier's main material. */
const LEGACY: Record<string, string[]> = {
  herb: ["", "peacebloom", "bruiseweed", "goldthorn", "dreamfoil"],
  ore: ["", "copper-ore", "iron-ore", "mithril-ore", "thorium-ore"],
  bar: ["", "copper-bar", "iron-bar", "mithril-bar", "thorium-bar"],
  leather: ["", "light-leather", "medium-leather", "thick-leather", "rugged-leather"],
  cloth: ["", "linen-cloth", "wool-cloth", "silk-cloth", "runecloth"],
  dust: ["", "strange-dust", "soul-dust", "vision-dust", "illusion-dust"],
  meat: ["", "chunk-of-boar-meat", "crocolisk-meat", "tender-wolf-meat", "chimaerok-tenderloin"],
  fish: ["", "longjaw-mud-snapper", "bristle-whisker-catfish", "raw-rockscale-cod", "raw-spotted-yellowtail"],
};
/** How many of the named material one old material unit becomes (an MU was a small bundle). */
export const LEGACY_UNIT = 3;
export function legacyMaterial(id: string): MaterialDef | undefined {
  const m = id.match(/^(\w+):(\d)$/);
  return m ? BY_ID.get(LEGACY[m[1]]?.[Number(m[2])] ?? "") : undefined;
}

/** A one-line description for the item card. */
export function materialDetail(m: MaterialDef): string {
  const kind = ({ ore: "Ore", bar: "Metal bar", stone: "Stone", gem: "Gem", herb: "Herb", cloth: "Cloth", leather: "Leather", hide: "Hide", scale: "Scale",
    dust: "Enchanting dust", essence: "Enchanting essence", shard: "Enchanting shard", crystal: "Crystal", element: "Elemental", venom: "Venom", meat: "Meat", egg: "Egg",
    fish: "Fish", supply: "Vendor supply", part: "Crafted part" } as Record<MaterialKind, string>)[m.kind];
  const roman = ["", "I", "II", "III", "IV"][m.tier];
  return `Crafting material · ${kind}, Tier ${roman}${m.rarity === "prized" ? " · prized" : m.rarity === "rare" ? " · rare" : ""}. From: ${m.from}. Stacks to 20.`;
}

// ---------------------------------------------------------------- gathering: what each zone tier offers

export interface Node {
  /** "Copper Vein", "Peacebloom", "Beast". */
  name: string;
  /** The main material and how many a success gives on top of the check's base amount. */
  main: string;
  /** Extra materials from the same node on a success: [id, dice count of d4 (or a fixed number with fixed)]. */
  extra?: { id: string; d4?: number; fixed?: number }[];
  /** Rare finds this node can give (success by 5 or more). */
  rare: string[];
  /** Relative chance of this node when the GM rolls one. */
  weight: number;
}

/** Ore veins, herb patches and fishing waters by zone tier (Chapter 5, Gathering). */
export const NODES: Record<"mining" | "herbalism" | "fishing", Node[][]> = {
  mining: [[],
    [
      { name: "Copper Vein", main: "copper-ore", extra: [{ id: "rough-stone", d4: 1 }], rare: ["malachite", "tigerseye"], weight: 6 },
      { name: "Tin Vein", main: "tin-ore", extra: [{ id: "coarse-stone", d4: 1 }], rare: ["tigerseye", "shadowgem"], weight: 3 },
      { name: "Silver Vein", main: "silver-ore", extra: [{ id: "coarse-stone", d4: 1 }], rare: ["lesser-moonstone"], weight: 1 },
    ],
    [
      { name: "Iron Deposit", main: "iron-ore", extra: [{ id: "heavy-stone", d4: 1 }], rare: ["shadowgem", "moss-agate", "lesser-moonstone"], weight: 6 },
      { name: "Gold Vein", main: "gold-ore", extra: [{ id: "heavy-stone", d4: 1 }], rare: ["moss-agate", "jade"], weight: 2 },
      { name: "Tin Vein", main: "tin-ore", extra: [{ id: "coarse-stone", d4: 1 }], rare: ["shadowgem"], weight: 2 },
    ],
    [
      { name: "Mithril Deposit", main: "mithril-ore", extra: [{ id: "solid-stone", d4: 1 }], rare: ["jade", "citrine", "aquamarine"], weight: 7 },
      { name: "Truesilver Deposit", main: "truesilver-ore", extra: [{ id: "solid-stone", d4: 1 }], rare: ["citrine", "aquamarine"], weight: 2 },
      { name: "Gold Vein", main: "gold-ore", extra: [{ id: "heavy-stone", d4: 1 }], rare: ["jade"], weight: 1 },
    ],
    [
      { name: "Small Thorium Vein", main: "thorium-ore", extra: [{ id: "dense-stone", d4: 1 }], rare: ["star-ruby", "blue-sapphire", "large-opal"], weight: 7 },
      { name: "Rich Thorium Vein", main: "thorium-ore", extra: [{ id: "dense-stone", d4: 2 }], rare: ["huge-emerald", "star-ruby", "blue-sapphire"], weight: 2 },
      { name: "Truesilver Deposit", main: "truesilver-ore", extra: [{ id: "solid-stone", d4: 1 }], rare: ["citrine", "aquamarine"], weight: 1 },
    ],
  ],
  herbalism: [[],
    [
      { name: "Peacebloom", main: "peacebloom", extra: [{ id: "silverleaf", d4: 1 }], rare: ["swiftthistle"], weight: 3 },
      { name: "Silverleaf", main: "silverleaf", extra: [{ id: "peacebloom", d4: 1 }], rare: ["swiftthistle"], weight: 3 },
      { name: "Earthroot", main: "earthroot", extra: [{ id: "silverleaf", d4: 1 }], rare: ["swiftthistle"], weight: 2 },
      { name: "Mageroyal", main: "mageroyal", extra: [{ id: "swiftthistle", fixed: 1 }], rare: ["swiftthistle"], weight: 2 },
      { name: "Briarthorn", main: "briarthorn", extra: [{ id: "swiftthistle", fixed: 1 }], rare: ["swiftthistle"], weight: 2 },
    ],
    [
      { name: "Bruiseweed", main: "bruiseweed", extra: [{ id: "briarthorn", d4: 1 }], rare: ["grave-moss"], weight: 3 },
      { name: "Stranglekelp", main: "stranglekelp", rare: ["grave-moss"], weight: 2 },
      { name: "Wild Steelbloom", main: "wild-steelbloom", rare: ["grave-moss"], weight: 2 },
      { name: "Kingsblood", main: "kingsblood", extra: [{ id: "liferoot", d4: 1 }], rare: ["grave-moss"], weight: 2 },
      { name: "Liferoot", main: "liferoot", extra: [{ id: "kingsblood", d4: 1 }], rare: ["grave-moss"], weight: 2 },
    ],
    [
      { name: "Fadeleaf", main: "fadeleaf", extra: [{ id: "goldthorn", d4: 1 }], rare: ["arthas-tears"], weight: 2 },
      { name: "Goldthorn", main: "goldthorn", extra: [{ id: "khadgars-whisker", d4: 1 }], rare: ["arthas-tears"], weight: 2 },
      { name: "Khadgar's Whisker", main: "khadgars-whisker", extra: [{ id: "goldthorn", d4: 1 }], rare: ["arthas-tears"], weight: 2 },
      { name: "Wintersbite", main: "wintersbite", rare: ["arthas-tears"], weight: 1 },
      { name: "Firebloom", main: "firebloom", rare: ["arthas-tears"], weight: 1 },
      { name: "Purple Lotus", main: "purple-lotus", extra: [{ id: "sungrass", d4: 1 }], rare: ["arthas-tears"], weight: 1 },
      { name: "Sungrass", main: "sungrass", extra: [{ id: "purple-lotus", d4: 1 }], rare: ["arthas-tears"], weight: 2 },
    ],
    [
      { name: "Blindweed", main: "blindweed", extra: [{ id: "sungrass", d4: 1 }], rare: ["ghost-mushroom"], weight: 2 },
      { name: "Gromsblood", main: "gromsblood", rare: ["ghost-mushroom"], weight: 2 },
      { name: "Golden Sansam", main: "golden-sansam", extra: [{ id: "dreamfoil", d4: 1 }], rare: ["ghost-mushroom"], weight: 2 },
      { name: "Dreamfoil", main: "dreamfoil", extra: [{ id: "golden-sansam", d4: 1 }], rare: ["ghost-mushroom"], weight: 2 },
      { name: "Mountain Silversage", main: "mountain-silversage", rare: ["ghost-mushroom"], weight: 2 },
      { name: "Plaguebloom", main: "plaguebloom", rare: ["ghost-mushroom"], weight: 1 },
      { name: "Icecap", main: "icecap", rare: ["ghost-mushroom"], weight: 1 },
    ],
  ],
  fishing: [[],
    [{ name: "Shallow waters", main: "longjaw-mud-snapper", extra: [{ id: "brilliant-smallfish", d4: 1 }], rare: [], weight: 1 }],
    [{ name: "Rivers and lakes", main: "bristle-whisker-catfish", extra: [{ id: "oily-blackmouth", d4: 1 }], rare: ["deviate-fish"], weight: 1 }],
    [{ name: "Deep waters", main: "raw-rockscale-cod", extra: [{ id: "stonescale-eel", d4: 1 }, { id: "winter-squid", fixed: 1 }], rare: ["raw-nightfin-snapper"], weight: 1 }],
    [{ name: "Cold seas", main: "raw-spotted-yellowtail", extra: [{ id: "raw-whitescale-salmon", d4: 1 }], rare: ["raw-nightfin-snapper"], weight: 1 }],
  ],
};

/** Skinning by the creature's tier: leather, a hide on a good result, and meat (Apprentice perk). */
export const SKINS: { leather: string; hide: string; extraLeather?: string; meat: string; rare: string[] }[] = [
  { leather: "", hide: "", meat: "", rare: [] },
  { leather: "light-leather", hide: "light-hide", meat: "chunk-of-boar-meat", rare: ["ruined-leather-scraps"] },
  { leather: "medium-leather", hide: "medium-hide", extraLeather: "heavy-leather", meat: "crocolisk-meat", rare: ["thick-wolfhide", "heavy-hide"] },
  { leather: "thick-leather", hide: "thick-hide", meat: "tender-wolf-meat", rare: ["scorpid-scale", "turtle-scale"] },
  { leather: "rugged-leather", hide: "rugged-hide", meat: "chimaerok-tenderloin", rare: ["black-dragonscale", "green-dragonscale"] },
];
/** Cloth from humanoids, by tier: the common cloth, and the better one tougher foes carry. */
export const CLOTH_BY_TIER: { main: string; better?: string }[] = [
  { main: "" }, { main: "linen-cloth" }, { main: "wool-cloth" }, { main: "silk-cloth", better: "mageweave-cloth" }, { main: "runecloth", better: "felcloth" },
];
/** Disenchanting by the item's tier. */
export const DISENCHANT: { dust: string; essence: string; shard: string }[] = [
  { dust: "", essence: "", shard: "" },
  { dust: "strange-dust", essence: "lesser-magic-essence", shard: "small-glimmering-shard" },
  { dust: "soul-dust", essence: "lesser-astral-essence", shard: "large-glimmering-shard" },
  { dust: "vision-dust", essence: "lesser-mystic-essence", shard: "large-radiant-shard" },
  { dust: "illusion-dust", essence: "lesser-eternal-essence", shard: "large-brilliant-shard" },
];
export const PRIZED_FINDS: Record<string, string> = { herbalism: "black-lotus", mining: "arcane-crystal", skinning: "devilsaur-leather" };

// ---------------------------------------------------------------- smelting

export interface SmeltRecipe { id: string; bar: string; rank: number; ingredients: { id: string; qty: number }[]; makes: number; where?: string }
/** What a miner can smelt (Chapter 5, Smelting): ore into bars, and the alloys. */
export const SMELTING: SmeltRecipe[] = [
  { id: "copper-bar", bar: "copper-bar", rank: 1, ingredients: [{ id: "copper-ore", qty: 1 }], makes: 1 },
  { id: "tin-bar", bar: "tin-bar", rank: 1, ingredients: [{ id: "tin-ore", qty: 1 }], makes: 1 },
  { id: "bronze-bar", bar: "bronze-bar", rank: 1, ingredients: [{ id: "copper-bar", qty: 1 }, { id: "tin-bar", qty: 1 }], makes: 2 },
  { id: "silver-bar", bar: "silver-bar", rank: 1, ingredients: [{ id: "silver-ore", qty: 1 }], makes: 1 },
  { id: "iron-bar", bar: "iron-bar", rank: 2, ingredients: [{ id: "iron-ore", qty: 1 }], makes: 1 },
  { id: "steel-bar", bar: "steel-bar", rank: 2, ingredients: [{ id: "iron-bar", qty: 1 }, { id: "coal", qty: 1 }], makes: 1 },
  { id: "gold-bar", bar: "gold-bar", rank: 2, ingredients: [{ id: "gold-ore", qty: 1 }], makes: 1 },
  { id: "mithril-bar", bar: "mithril-bar", rank: 3, ingredients: [{ id: "mithril-ore", qty: 1 }], makes: 1 },
  { id: "truesilver-bar", bar: "truesilver-bar", rank: 3, ingredients: [{ id: "truesilver-ore", qty: 1 }], makes: 1 },
  { id: "thorium-bar", bar: "thorium-bar", rank: 4, ingredients: [{ id: "thorium-ore", qty: 1 }], makes: 1 },
  { id: "dark-iron-bar", bar: "dark-iron-bar", rank: 4, ingredients: [{ id: "dark-iron-ore", qty: 8 }], makes: 1, where: "the Black Forge in Blackrock Depths" },
];
/** Bars smelted in one batch (a short rest). */
export const SMELT_BATCH = 20;

/** Vendor supplies, for shops: a trade supplies merchant sells these. */
export const SUPPLIES = MATERIALS.filter((m) => m.kind === "supply" && m.id !== "deeprock-salt");
