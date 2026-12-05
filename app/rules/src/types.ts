// Types for the data exported from the chapters (tools/export_app_data.py) and for saved characters.

export type AbilityId = "str" | "agi" | "sta" | "int" | "spi" | "pre";
export const ABILITY_IDS: AbilityId[] = ["str", "agi", "sta", "int", "spi", "pre"];
export type Scores = Record<AbilityId, number>;

// ----------------------------------------------------------------- data (generated from chapters/)

export interface RulesData {
  abilities: { id: AbilityId; name: string; dnd: string; measures: string; skills: string[] }[];
  standardArray: number[];
  pointBuy: { budget: number; min: number; max: number; cost: Record<string, number> };
  proficiencyBonus: Record<string, number>;
}

export interface Race {
  id: string;
  name: string;
  faction: string;
  meta: string;
  intro: string;
  abilityScores: { text: string; default: Partial<Scores>; flexible: boolean };
  size?: string;
  speed?: string;
  languages?: string;
  traits: { name: string; text: string }[];
}

export interface Background {
  id: string;
  name: string;
  description: string;
  skills: string[];
  toolOrLanguage: string;
  faction: string;
  feature: { name: string; text: string } | null;
  gear: string;
  /** Racial backgrounds (Chapter 5): the race they're written for. */
  race?: string;
}

export interface Cost {
  resource: "mana" | "rage" | "energy";
  byRank: (number | null)[];
  perRound?: boolean;
  more?: boolean; // "2+ Rage": may spend more
}

export interface Ability {
  id: string;
  name: string;
  kind: "spell" | "technique";
  meta: string[];
  text: string;
  action: string | null;
  type?: string; // technique type: Rider, Strike, Builder, Finisher...
  school?: string;
  range?: string | null;
  cost?: Cost;
  cooldown: boolean;
  perRest: "short" | "long" | null;
  sharedLimit?: string;
  ranks?: (string | null)[];
  level: number | null;
  races?: string[];
}

export interface Feature {
  id: string;
  name: string;
  levels: number[];
  text: string;
}

export interface Talent {
  id: string;
  name: string;
  ranks: number;
  text: string;
}

export interface TalentTree {
  id: string;
  name: string;
  blurb: string;
  tiers: { tier: number; points: number; talents: Talent[] }[];
}

export interface ClassData {
  id: string;
  name: string;
  intro: string;
  traits: Record<string, string>;
  primaryAbility: AbilityId;
  hitDie: number;
  hitPointsText: string;
  saves: AbilityId[];
  skillChoices: { count: number; from: string[] } | null;
  levels: { level: number; proficiencyBonus: number; features: string[]; columns: Record<string, string> }[];
  features: Feature[];
  abilities: Ability[];
  talentTrees: TalentTree[];
  builds: { name: string; split: string; picks: string; howItPlays: string }[];
  companions?: CompanionDef[];
  /** Paladin Seals, Auras, Blessings; Shaman Totems and Weapon Imbues. */
  boons?: Boon[];
  startingKit: { a: { text: string; items: string[]; money: number }; b: { text: string; money: number } } | null;
  tips: string[];
}

export interface Boon {
  id: string;
  kind: "seal" | "aura" | "blessing" | "totem" | "imbue";
  name: string;
  level: number;
  mana: number[];
  effect: string;
  dice: string[] | null;
  element?: string;
  judgement?: string;
  judgementDice?: string[] | null;
}

/** A demon or pet. Stats are formulas in L (owner level) and PB, as written in the chapter. */
export interface CompanionDef {
  id: string;
  name: string;
  level: number;
  description: string;
  ac: string;
  hp: string;
  speed: string;
  attack: { name: string; spell: boolean; ranks: string[]; plus: string; type: string } | null;
  features: { name: string; text: string }[];
  summon: boolean;
}

export interface Armor {
  id: string;
  name: string;
  type: string;
  group?: string;
  baseAc?: number;
  addAgi?: boolean;
  agiMax?: number | null;
  acBonus?: number;
  strength?: number | null;
  stealthDisadvantage?: boolean;
  price: string;
}

export interface Weapon {
  id: string;
  name: string;
  category: string;
  damage: string;
  properties: string[];
  mastery: string;
  price: string;
  source: string;
}

export interface ItemsData {
  weapons: Weapon[];
  armor: Armor[];
  wands: { id: string; name: string; quality: string; damage: string; range: string; price: string }[];
  potions: { id: string; name: string; level: number; healing: string; mana: string; price: string }[];
  quality: { name: string; color: string; level: string; effect: string }[];
  food: { id: string; name: string; tier: number; extraHp: string; price: string }[];
  drink: { id: string; name: string; tier: number; price: string }[];
  cooked: { id: string; name: string; tier: number; wellFed: string }[];
  bandages: { id: string; name: string; heals: string }[];
  ammo: { id: string; name: string; kind: "arrow" | "bullet"; tier: number; bonus: number; level: number; pricePer20: string }[];
  /** Bags (Chapter 6): general bags, and special ones that hold one kind of thing. */
  bags?: BagDef[];
  /** Light sources (Chapter 6): bright and dim radius in feet. */
  lights?: { id: string; name: string; bright: number; dim: number; burns: string; price: string }[];
}

export interface GameData {
  rules: RulesData;
  bestiary: import("./monsters").BestiaryData;
  races: Race[];
  /** Classic race/class combinations: race id -> allowed class ids. */
  classicRestrictions: Record<string, string[]>;
  backgrounds: Background[];
  classes: Record<string, ClassData>;
  items: ItemsData;
  /** Chapter 5, Part 2. */
  professions: ProfessionDef[];
}

export interface RecipeDef {
  id: string;
  name: string;
  /** 1 Apprentice ... 4 Artisan: also the recipe's tier. */
  rank: number;
  /** ★ Rare recipe: learned from a drop, a vendor or a quest. */
  star: boolean;
  /** ⚙ Engineering device. */
  device: boolean;
  /** Specialization (Armorsmith, Axesmith, Gnomish...). */
  spec: string | null;
  materials: string;
  yield: number;
  effect: string;
  /** Gear made "by size" (Materials by Size). */
  bySize: boolean;
}

export interface ProfessionDef {
  id: string;
  name: string;
  ability: AbilityId;
  uses: string;
  kind: "gathering" | "crafting" | "secondary";
  tool: string;
  text: string;
  perks: { rank: number; text: string }[];
  recipes: RecipeDef[];
}

/** A profession on a character sheet. */
export interface ProfessionState {
  id: string;
  rank: number;
  /** Practice marks at this rank (5 to advance). */
  marks: number;
  /** A mark already earned for this profession today (resets at a long rest). */
  marked?: boolean;
  /** Herbalism, mining, fishing: the once-per-long-rest gather is used. */
  gathered?: boolean;
  /** Extra nodes the DM has placed (a vein, a herb patch, a fishing pool): each allows one more gather. */
  nodes?: number;
}

/** A gear project being built up over work sessions (Chapter 5, Crafting Gear). */
export interface CraftProject {
  id: string;
  profession: string;
  recipeId: string;
  name: string;
  tier: number;
  star: boolean;
  cost: number;
  progress: number;
  /** What it makes. */
  output: Omit<InventoryItem, "uid">;
  /** Committed materials, given half back if abandoned. */
  committed: { ref: string; name: string; qty: number }[];
  sessions: number;
}

// ----------------------------------------------------------------- characters (saved choices + live state)

/** One stack in a character's bags. `ref` links it to the rules ("food:tough-jerky", "potion-heal:minor"). */
export interface InventoryItem {
  /** Durability pips left (Chapter 6), when it's been worn down: 0 is broken. Missing = full. */
  dur?: number;
  uid: string;
  name: string;
  qty: number;
  ref?: string;
  /** Conjured food and water vanish at the next long rest. */
  conjured?: boolean;
  /** Dropped gear and goods (Chapter 6 quality, suffixes and gear points). */
  loot?: LootProps;
}

export type Quality = "poor" | "common" | "uncommon" | "rare" | "epic" | "legendary";
/** Where gear goes (Chapter 6, Equipment Slots). */
export type GearSlot = "head" | "shoulders" | "chest" | "wrists" | "hands" | "waist" | "legs" | "feet" | "neck" | "back" | "ring" | "trinket"
  | "mainHand" | "offHand" | "ranged" | "shield";
/** Classic slots folded into the ten (Chapter 6): old pieces in them count as the slot they map to. */
export const RETIRED_SLOTS: Record<string, GearSlot> = { shoulders: "head", wrists: "hands", waist: "legs", neck: "trinket" };
/** A worn position: rings and trinkets have two each. */
export type WornSlot = Exclude<GearSlot, "ring" | "trinket" | "chest"> | "armor" | "ring1" | "ring2" | "trinket1" | "trinket2";

export interface LootProps {
  quality: Quality;
  /** Gear: the slot it goes in. Weapons and chest armor also have a ref to their base item. */
  slot?: GearSlot;
  /** Listed price in copper (merchants pay a quarter). */
  value: number;
  /** +attack and damage (a magic weapon). */
  weapon?: number;
  /** +AC (Rare chest or shield, "of Defense"). */
  ac?: number;
  /** Ability score bonuses from the suffix. */
  scores?: Partial<Scores>;
  /** "of Sorcery": + spell damage rolls. "of Healing": + healing rolls. */
  spell?: number;
  heal?: number;
  /** Rules text or flavor (on-hit, use, notes from the DM). */
  text?: string;
  /** The level it dropped at or was made for (sets its tier for disenchanting). */
  level?: number;
  /** One enchantment (Enchanting). */
  enchant?: { name: string; text: string; hpMax?: number; damage?: number; scores?: Partial<Scores> };
}

/** Mechanical parts of a buff that the sheet applies automatically. */
export interface BuffEffects {
  tempHpOnInit?: number;
  spiritRegen?: number;
  attack?: number;
  str?: number;
  hpMaxPB?: boolean;
  /** Power Word: Fortitude: maximum (and current) hit points. */
  hpMax?: number;
  /** +AC (Devotion Aura). */
  ac?: number;
  /** Spirit Regeneration bonus that also works after spending Mana (Blessing of Wisdom). */
  regenAlways?: number;
  /** Heal over time (Renew): dice rolled at the start of each of the target's turns. */
  tick?: string;
  ticksLeft?: number;
}

export interface Buff {
  id: string;
  name: string;
  text: string;
  source: "food" | "dm" | "spell" | "other";
  /** Who cast it, for the log. */
  from?: string;
  effects?: BuffEffects;
}

export type BagHolds = "soul" | "herb" | "enchanting" | "arrow" | "bullet";
export interface BagDef {
  id: string;
  name: string;
  /** Slots, or for a soul bag, how many Soul Shards it holds. */
  slots: number;
  /** Shop price, or null when it only drops or is crafted. */
  price: string | null;
  holds?: BagHolds;
  source: string;
}

export interface Equipment {
  armor?: string; // armor id
  shield?: boolean;
  mainHand?: string; // weapon id
  offHand?: string;
  ranged?: string; // weapon or wand id
  quality?: { chest?: number; weapon?: number }; // magic bonuses (Rare +1 chest, +2 weapon...)
  /** Dropped gear being worn: accessories, and the magic weapon or armor in a weapon or armor slot. */
  worn?: Partial<Record<WornSlot, InventoryItem>>;
  /** The four bag slots (Chapter 6): bags being carried, which add inventory slots. */
  bags?: (InventoryItem | null)[];
  /** Durability (Chapter 6): pips left on each equipped item that wears ("armor", "mainHand", "head"...). Missing = full (5). */
  dur?: Partial<Record<string, number>>;
}

export interface CombatState {
  /** The mount being ridden (a mount id), if any. */
  mounted?: string;
  hp: number;
  tempHp: number;
  resource: number; // current Mana, Rage or Energy
  comboPoints: number;
  comboTarget: string;
  inCombat: boolean;
  manaSpentThisTurn: boolean;
  cooldowns: Record<string, number>; // ability id -> turns left
  used: Record<string, number>; // tracker id -> uses spent since its reset
  hitDiceSpent: number;
  deathSaves: { successes: number; failures: number };
  conditions: string[];
  buffs: Buff[];
  /** Action economy this turn (markers on the combat page). */
  economy?: { action: boolean; bonus: boolean; reaction: boolean };
  /** Abilities limited to once per combat (Charge). */
  combatUses?: Record<string, number>;
  /** Last initiative rolled. */
  initiative?: number;
  /** Warlock: Soul Shards carried. */
  soulShards?: number;
  /** The active demon or pet and its current hit points. */
  companion?: { id: string; hp: number; name?: string };
  /** Druid: current form and its Rage or Energy. */
  form?: string;
  formResource?: number;
  /** Hunter: active Aspects; arrows fired this fight (half come back). */
  aspects?: string[];
  ammoFired?: number;
  ammoRef?: string;
  /** Paladin: active Seal and Aura. Shaman: totems by element and weapon imbue. */
  seal?: string;
  aura?: string;
  totems?: Record<string, string>;
  imbue?: string;
  potionUsed: boolean; // one potion per combat
  stance?: string;
  stanceChanged?: boolean; // Warrior: once per turn in combat
  turn: number;
  log: { at: number; text: string }[];
}

export interface Character {
  id: string;
  owner: string;
  name: string;
  /** A picture for the sheet (asset file name), uploaded by the player. */
  /** How many portraits have been painted for this hero with the DM's key (players are capped). */
  portraitPaints?: number;
  portrait?: string;
  /** A picture for the map token; the portrait is used when there isn't one. */
  tokenImage?: string;
  race: string;
  classId: string;
  level: number;
  background: string;
  baseScores: Scores; // before racial increases
  racialIncreases: Partial<Scores>; // +2 / +1 (default from the race, or flexible)
  asi: { level: number; increases: Partial<Scores> }[];
  skills: string[]; // chosen skill proficiencies (class + background + race)
  expertise: string[];
  talents: Record<string, number>; // talent id -> ranks
  respecs?: number; // talent resets bought, for the trainer's fee
  /** Hit die rolled at each level from 2nd ("5": 7). Levels without a roll take the average. */
  hpRolls?: Record<string, number>;
  /** Levels the DM has granted that the player hasn't taken yet (the Level up button). */
  pendingLevels?: number;
  equipment: Equipment;
  /** Coins, in copper (100c = 1s, 100s = 1g). */
  money: number;
  inventory: InventoryItem[];
  /** Chosen primary professions; Cooking, First Aid and Fishing are added automatically. */
  professions?: ProfessionState[];
  /** ★ recipes learned. */
  recipes?: string[];
  projects?: CraftProject[];
  /** Where each item sits in the bags: one entry per slot (backpack first, then each bag), holding an item uid. */
  bagCells?: (string | null)[];
  /** Quests taken from the DM's quest board, by quest id (Chapter 8, Quests). */
  quests?: Record<string, import("./quests").QuestProgress>;
  /** Renown Scores by faction id (Chapter 8); factions not listed use the starting renown. */
  renown?: Record<string, number>;
  /** Downtime (Chapter 5): days to spend, what was done, reputation, pet tricks, studies. */
  downtime?: import("./downtime").DowntimeState;
  /** Crafting work sessions available (Chapter 5): 1 from a long rest, 3 more per downtime day. Unset means 1. */
  craftSessions?: number;
  /** Getting around (Chapters 6 and 8): riding, mounts, flight paths found, the Hearthstone. */
  travel?: import("./travel").TravelState;
  /** The side a free people's hero (goblin, Skyborne) chose when made. Other races take their race's faction. */
  faction?: "Alliance" | "Horde";
  notes: string;
  state: CombatState;
}
