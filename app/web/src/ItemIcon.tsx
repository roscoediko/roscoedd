// Item pictures for the bags, worn gear and shops: an original painted-style icon set (vector art, so it works
// offline and stays sharp), one per kind of item: weapons by type, armor by weight, worn gear by slot,
// potions, food, lights, ammunition, bags and crafting materials.

import { materialByRef, type InventoryItem } from "@azeroth/rules";
import { mediaUrl } from "./api";

export type IconKind =
  | "sword" | "greatsword" | "dagger" | "axe" | "greataxe" | "mace" | "hammer" | "staff" | "spear" | "polearm"
  | "bow" | "crossbow" | "gun" | "wand" | "fist" | "whip" | "sling"
  | "robe" | "leather" | "mail" | "plate" | "shield"
  | "helm" | "shoulders" | "bracers" | "gloves" | "belt" | "legs" | "boots" | "amulet" | "cloak" | "ring" | "trinket"
  | "potion-heal" | "potion-mana" | "bread" | "water" | "meat" | "fish" | "bandage" | "healthstone" | "gem"
  | "torch" | "lantern" | "candle" | "oil" | "arrows" | "bullets"
  | "bag" | "quiver" | "pouch" | "soulbag" | "herbbag"
  | "herb" | "ore" | "bar" | "hide" | "cloth" | "dust"
  | "pack" | "tools" | "scroll" | "rune" | "key" | "symbol" | "totem" | "mistletoe" | "sack"
  | "apple" | "pie" | "fruit" | "egg" | "soup" | "milk" | "juice"
  | "bedroll" | "rope" | "tinderbox" | "messkit" | "crowbar" | "pitons" | "bell" | "almsbox" | "incense" | "censer" | "book" | "ink";

/** Kinds painted later: until their picture exists they borrow the nearest drawing. */
const DRAWN_AS: Partial<Record<IconKind, IconKind>> = {
  apple: "bread", pie: "bread", fruit: "bread", egg: "bread", soup: "bread", milk: "water", juice: "water",
  bedroll: "pack", rope: "tools", tinderbox: "tools", messkit: "tools", crowbar: "tools", pitons: "tools", bell: "trinket",
  almsbox: "symbol", incense: "candle", censer: "lantern", book: "scroll", ink: "oil",
};

/** What's inside the starting packs (and the like), by name. */
function kitKind(n: string): IconKind | null {
  if (/bedroll|blanket/.test(n)) return "bedroll";
  if (/rope|^string/.test(n)) return "rope";
  if (/tinderbox/.test(n)) return "tinderbox";
  if (/mess kit/.test(n)) return "messkit";
  if (/crowbar/.test(n)) return "crowbar";
  if (/piton/.test(n)) return "pitons";
  if (/\bbell\b/.test(n)) return "bell";
  if (/alms box/.test(n)) return "almsbox";
  if (/incense/.test(n)) return "incense";
  if (/censer/.test(n)) return "censer";
  if (/book/.test(n)) return "book";
  if (/^ink\b/.test(n)) return "ink";
  if (/parchment/.test(n)) return "scroll";
  if (/vestments/.test(n)) return "robe";
  if (/bag of sand|ball bearings/.test(n)) return "pouch";
  if (/small knife/.test(n)) return "dagger";
  if (/hammer \(tool\)/.test(n)) return "hammer";
  return null;
}
/** Weapons and armor by name, for gear saved without its catalog link ("Chain mail", "Throwing knives"). */
function gearByName(n: string): IconKind | null {
  const slug = n.replace(/['’]/g, "").trim().replace(/\s+/g, "-");
  const one = slug.replace(/ves$/, "fe").replace(/s$/, "");
  return W[slug] ?? W[one] ?? A[slug] ?? A[one] ?? null;
}

/** Food and drink by what they are ("Shiny red apple", "Mutton chop", "Ice cold milk"), not just "food". */
function mealKind(n: string): IconKind | null {
  if (/milk/.test(n)) return "milk";
  if (/juice|nectar|dew/.test(n)) return "juice";
  if (/water/.test(n)) return "water";
  if (/apple/.test(n)) return "apple";
  if (/pie\b/.test(n)) return "pie";
  if (/egg|omelet/.test(n)) return "egg";
  if (/soup|stew|dumpling|surprise|delight|chowder/.test(n)) return "soup";
  if (/plantain|melon|berry|banana|fruit|tuber/.test(n)) return "fruit";
  if (/fish|squid|smallfish|trout|snapper|eel|fillet/.test(n)) return "fish";
  if (/jerky|chop|quail|meat|steak|liver|haunch|ribs|sausage/.test(n)) return "meat";
  if (/bread|cornbread|loaf|biscuit|muffin|roll\b/.test(n)) return "bread";
  return null;
}

const W: Record<string, IconKind> = {
  longsword: "sword", shortsword: "sword", rapier: "sword", scimitar: "sword", greatsword: "greatsword",
  dagger: "dagger", "throwing-knife": "dagger", sickle: "dagger",
  handaxe: "axe", battleaxe: "axe", "throwing-axe": "axe", greataxe: "greataxe",
  mace: "mace", morningstar: "mace", flail: "mace", club: "mace", greatclub: "mace",
  "light-hammer": "hammer", warhammer: "hammer", maul: "hammer", "war-pick": "hammer",
  quarterstaff: "staff", spear: "spear", javelin: "spear", trident: "spear", pike: "polearm", lance: "polearm", halberd: "polearm", glaive: "polearm",
  shortbow: "bow", longbow: "bow", "light-crossbow": "crossbow", "hand-crossbow": "crossbow", "heavy-crossbow": "crossbow",
  blunderbuss: "gun", rifle: "gun", "hand-cannon": "gun", "fist-weapon": "fist", whip: "whip", sling: "sling", dart: "dagger",
};
const A: Record<string, IconKind> = {
  "robe-or-vestments": "robe", "padded-leather": "leather", "leather-armor": "leather", "reinforced-leather": "leather", hide: "leather",
  "chain-shirt": "mail", "scale-mail": "mail", brigandine: "mail", "heavy-mail": "mail", "ring-mail": "mail", "chain-mail": "mail",
  "banded-mail": "plate", plate: "plate", shield: "shield",
};
const SLOT: Partial<Record<string, IconKind>> = {
  head: "helm", shoulders: "shoulders", wrists: "bracers", hands: "gloves", waist: "belt", legs: "legs", feet: "boots",
  neck: "amulet", back: "cloak", ring: "ring", trinket: "trinket", shield: "shield", ranged: "bow",
};
const MAT: Record<string, IconKind> = { herb: "herb", ore: "ore", bar: "bar", leather: "hide", cloth: "cloth", dust: "dust", meat: "meat", fish: "fish" };

/** Which picture an item gets: from its catalog reference, its gear slot, or (for odd items) its name. */
export function iconKind(item: Pick<InventoryItem, "name" | "ref" | "loot">): IconKind {
  const ref = item.ref ?? "";
  const n = item.name.toLowerCase();
  const [kind, id] = [ref.split(":")[0], ref.split(":").slice(1).join(":")];
  if (kind === "weapon") return W[id] ?? "sword";
  if (kind === "armor") return A[id] ?? "mail";
  if (kind === "wand") return "wand";
  if (kind === "ammo") return /shot|bullet/.test(id) || /shot|bullet/.test(n) ? "bullets" : "arrows";
  if (kind === "light") return id === "torch" ? "torch" : id === "lantern" ? "lantern" : id === "candle" ? "candle" : "oil";
  if (kind === "potion-heal") return "potion-heal";
  if (kind === "potion-mana") return "potion-mana";
  if (kind === "food") return mealKind(n) ?? "bread";
  if (kind === "drink") return mealKind(n) ?? "water";
  if (kind === "cooked") return mealKind(n) ?? "meat";
  if (kind === "bandage") return "bandage";
  if (kind === "healthstone") return "healthstone";
  if (kind === "gem") return "gem";
  if (kind === "mat") {
    const m = materialByRef(`mat:${id}`);
    if (!m) return MAT[id.split(":")[0]] ?? "ore";
    if (m.kind === "supply" || m.kind === "part") {
      if (/vial|oil|dye/i.test(m.name)) return "potion-mana";
      if (/thread|bolt/i.test(m.name)) return "cloth";
      if (/spice|salt/i.test(m.name)) return "herb";
      if (/hide/i.test(m.name)) return "hide";
      if (/leather/i.test(m.name)) return "hide";
      return "bar";
    }
    return ({ ore: "ore", bar: "bar", stone: "ore", gem: "gem", herb: "herb", cloth: "cloth", leather: "hide", hide: "hide", scale: "hide",
      dust: "dust", essence: "dust", shard: "gem", crystal: "gem", element: "gem", venom: "dust", meat: "meat", egg: "meat", fish: "fish" } as Record<string, IconKind>)[m.kind] ?? "ore";
  }
  if (kind === "bag" || /bag|pouch|quiver|satchel|sack/.test(n)) {
    if (/quiver/.test(n)) return "quiver";
    if (/soul/.test(n)) return "soulbag";
    if (/herb/.test(n)) return "herbbag";
    if (/pouch/.test(n)) return "pouch";
    return "bag";
  }
  // Dropped gear: by its slot (weapons and chest armor carry their base item's ref, handled above).
  const slot = item.loot?.slot;
  if (slot === "chest") return /robe|vest|tunic/.test(n) ? "robe" : /leather|jerkin|hide/.test(n) ? "leather" : /plate|breastplate/.test(n) ? "plate" : "mail";
  if (slot === "mainHand" || slot === "offHand") return /dagger|knife|dirk/.test(n) ? "dagger" : /axe/.test(n) ? "axe" : /mace|hammer/.test(n) ? "mace" : /staff/.test(n) ? "staff" : "sword";
  if (slot && SLOT[slot]) return SLOT[slot]!;
  // Everything else, by name.
  const byName = gearByName(n) ?? kitKind(n);
  if (byName) return byName;
  if (/potion|elixir|draught/.test(n)) return /mana/.test(n) ? "potion-mana" : "potion-heal";
  if (/torch/.test(n)) return "torch";
  if (/lantern/.test(n)) return "lantern";
  if (/candle/.test(n)) return "candle";
  if (/oil/.test(n)) return "oil";
  if (/arrow/.test(n)) return "arrows";
  if (/shot|bullet/.test(n)) return "bullets";
  if (mealKind(n)) return mealKind(n)!;
  if (/ale|wine|drink/.test(n)) return "water";
  if (/bread|ration|biscuit|cheese|food|muffin/.test(n)) return "bread";
  if (/meat|steak|jerky|haunch|chop/.test(n)) return "meat";
  if (/fish/.test(n)) return "fish";
  if (/bandage|linen|wool/.test(n)) return "bandage";
  if (/pack\b|kit\b|backpack/.test(n)) return "pack";
  if (/tools|supplies|set\b|instruments/.test(n)) return "tools";
  if (/rune/.test(n)) return "rune";
  if (/scroll|letter|map|note|deed/.test(n)) return "scroll";
  if (/key/.test(n)) return "key";
  if (/holy symbol|symbol|libram|relic/.test(n)) return "symbol";
  if (/totem/.test(n)) return "totem";
  if (/mistletoe|focus|sprig/.test(n)) return "mistletoe";
  if (/shard|stone/.test(n)) return "healthstone";
  if (/gem|ruby|sapphire|emerald|pearl/.test(n)) return "gem";
  if (/herb|leaf|bloom|root|weed/.test(n)) return "herb";
  if (/ore|nugget/.test(n)) return "ore";
  if (/ring\b/.test(n)) return "ring";
  if (/amulet|necklace|pendant|choker/.test(n)) return "amulet";
  if (/cloak|cape|mantle/.test(n)) return "cloak";
  if (/powder|dust/.test(n)) return "dust";
  return "sack";
}

/** Background tint for each family of items (like the coloured backdrop of a painted icon). */
const BG: Partial<Record<IconKind, string>> = {
  "potion-heal": "#3a1414", "potion-mana": "#141f3a", healthstone: "#14301a", gem: "#1d1640", torch: "#3a2310", lantern: "#33280f",
  candle: "#33280f", water: "#12283a", soulbag: "#2a123a", wand: "#261a3a", herb: "#183018", herbbag: "#183018", dust: "#2a1a3a",
  robe: "#1e1a36", cloak: "#2a1616", amulet: "#2a2410", ring: "#2a2410", trinket: "#2a2410",
};

/** Shared paints, drawn once on the page. */
export function ItemIconDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <linearGradient id="ig-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f7fb" /><stop offset=".45" stopColor="#a9b4c2" /><stop offset="1" stopColor="#4d5866" /></linearGradient>
        <linearGradient id="ig-dark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9aa3ad" /><stop offset="1" stopColor="#2c3238" /></linearGradient>
        <linearGradient id="ig-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1b0" /><stop offset=".5" stopColor="#e0a93a" /><stop offset="1" stopColor="#7a4a10" /></linearGradient>
        <linearGradient id="ig-wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c48a52" /><stop offset=".5" stopColor="#8a5a2b" /><stop offset="1" stopColor="#4a2e14" /></linearGradient>
        <linearGradient id="ig-leather" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c8925a" /><stop offset=".6" stopColor="#7d4f27" /><stop offset="1" stopColor="#3f2711" /></linearGradient>
        <linearGradient id="ig-cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8f86e8" /><stop offset=".6" stopColor="#4a3fa8" /><stop offset="1" stopColor="#221c55" /></linearGradient>
        <linearGradient id="ig-red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff8a7a" /><stop offset=".5" stopColor="#d6261c" /><stop offset="1" stopColor="#5a0a06" /></linearGradient>
        <linearGradient id="ig-blue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9ad8ff" /><stop offset=".5" stopColor="#2b7fe0" /><stop offset="1" stopColor="#0a2a66" /></linearGradient>
        <linearGradient id="ig-green" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b8ff9a" /><stop offset=".5" stopColor="#3fb33a" /><stop offset="1" stopColor="#0d4a12" /></linearGradient>
        <linearGradient id="ig-purple" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e3b0ff" /><stop offset=".5" stopColor="#8a3ed6" /><stop offset="1" stopColor="#2e0d55" /></linearGradient>
        <radialGradient id="ig-flame" cx=".5" cy=".7" r=".6"><stop offset="0" stopColor="#fffbe0" /><stop offset=".35" stopColor="#ffd15a" /><stop offset=".7" stopColor="#ff7a1a" /><stop offset="1" stopColor="#c22a0a" stopOpacity="0" /></radialGradient>
        <radialGradient id="ig-glass" cx=".35" cy=".3" r=".7"><stop offset="0" stopColor="#ffffff" stopOpacity=".7" /><stop offset=".3" stopColor="#ffffff" stopOpacity="0" /></radialGradient>
        <radialGradient id="ig-bg" cx=".5" cy=".4" r=".75"><stop offset="0" stopColor="#ffffff" stopOpacity=".14" /><stop offset="1" stopColor="#000000" stopOpacity=".35" /></radialGradient>
      </defs>
    </svg>
  );
}

const S = { stroke: "#120d08", strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** The drawings, on a 64 × 64 canvas. */
function art(k: IconKind) {
  switch (k) {
    case "sword": return <g {...S}><path d="M47 9 L55 9 L55 17 L26 46 L18 38 Z" fill="url(#ig-steel)" /><path d="M50 12 L24 38" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" /><path d="M14 34 L30 50 L27 53 L11 37 Z" fill="url(#ig-gold)" /><path d="M20 46 L12 54" stroke="url(#ig-wood)" strokeWidth="5" /><circle cx="10" cy="56" r="3.5" fill="url(#ig-gold)" /></g>;
    case "greatsword": return <g {...S}><path d="M50 6 L58 6 L58 14 L24 48 L16 40 Z" fill="url(#ig-steel)" /><path d="M10 34 L30 54 L26 58 L6 38 Z" fill="url(#ig-dark)" /><path d="M18 46 L8 56" stroke="url(#ig-leather)" strokeWidth="6" /></g>;
    case "dagger": return <g {...S}><path d="M44 12 L50 14 L34 38 L28 34 Z" fill="url(#ig-steel)" /><path d="M24 30 L38 40 L36 43 L22 33 Z" fill="url(#ig-gold)" /><path d="M29 38 L18 52" stroke="url(#ig-leather)" strokeWidth="5" /><circle cx="16" cy="54" r="3" fill="url(#ig-gold)" /></g>;
    case "axe": return <g {...S}><path d="M18 54 L44 14" stroke="url(#ig-wood)" strokeWidth="5" /><path d="M38 8 C52 8 58 20 54 32 C48 28 42 26 36 24 Z" fill="url(#ig-steel)" /><path d="M38 10 L36 24" stroke="#fff" strokeOpacity=".5" /></g>;
    case "greataxe": return <g {...S}><path d="M16 56 L44 12" stroke="url(#ig-wood)" strokeWidth="5" /><path d="M42 6 C58 8 62 24 56 34 C50 28 44 26 38 24 C34 18 34 12 42 6 Z" fill="url(#ig-steel)" /><path d="M36 10 C26 8 22 18 26 24 C30 22 34 22 38 20 Z" fill="url(#ig-dark)" /></g>;
    case "mace": return <g {...S}><path d="M16 54 L38 24" stroke="url(#ig-wood)" strokeWidth="5" /><circle cx="42" cy="20" r="11" fill="url(#ig-dark)" /><path d="M42 5 L42 9 M57 20 L53 20 M42 35 L42 31 M27 20 L31 20 M52 10 L49 13 M32 10 L35 13 M52 30 L49 27" stroke="#d8dde4" strokeWidth="3" /></g>;
    case "hammer": return <g {...S}><path d="M18 56 L38 26" stroke="url(#ig-wood)" strokeWidth="5" /><path d="M28 12 L50 26 L44 36 L22 22 Z" fill="url(#ig-steel)" /><path d="M28 12 L22 22" stroke="#fff" strokeOpacity=".4" /></g>;
    case "staff": return <g {...S}><path d="M14 58 L46 14" stroke="url(#ig-wood)" strokeWidth="5" /><circle cx="48" cy="12" r="7" fill="url(#ig-blue)" /><circle cx="46" cy="10" r="2.5" fill="#fff" stroke="none" opacity=".8" /><path d="M24 44 L30 48" stroke="url(#ig-gold)" strokeWidth="4" /></g>;
    case "spear": return <g {...S}><path d="M14 54 L44 20" stroke="url(#ig-wood)" strokeWidth="4" /><path d="M52 8 L44 28 L38 22 Z" fill="url(#ig-steel)" /></g>;
    case "polearm": return <g {...S}><path d="M14 58 L46 16" stroke="url(#ig-wood)" strokeWidth="4.5" /><path d="M50 6 L46 20 L56 26 C58 16 56 10 50 6 Z" fill="url(#ig-steel)" /><path d="M44 18 L36 16 L40 26 Z" fill="url(#ig-dark)" /></g>;
    case "bow": return <g {...S}><path d="M16 8 C44 14 50 30 48 56" fill="none" stroke="url(#ig-wood)" strokeWidth="5" /><path d="M16 8 L48 56" stroke="#e8dcc0" strokeWidth="1" /><path d="M30 28 L36 34" stroke="url(#ig-leather)" strokeWidth="6" /></g>;
    case "crossbow": return <g {...S}><path d="M32 12 L32 56" stroke="url(#ig-wood)" strokeWidth="6" /><path d="M10 22 C22 14 42 14 54 22" fill="none" stroke="url(#ig-steel)" strokeWidth="4" /><path d="M10 22 L32 30 L54 22" fill="none" stroke="#e8dcc0" strokeWidth="1" /><path d="M32 6 L28 14 L36 14 Z" fill="url(#ig-steel)" /></g>;
    case "gun": return <g {...S}><path d="M8 26 L46 18 L48 24 L12 32 Z" fill="url(#ig-dark)" /><path d="M44 18 L56 16 L58 22 L46 24 Z" fill="url(#ig-gold)" /><path d="M14 30 L22 50 L32 46 L26 28 Z" fill="url(#ig-wood)" /></g>;
    case "wand": return <g {...S}><path d="M14 52 L42 18" stroke="url(#ig-wood)" strokeWidth="4.5" /><circle cx="46" cy="14" r="6" fill="url(#ig-purple)" /><path d="M46 3 L47.5 10 L55 12 L47.5 14 L46 22 L44.5 14 L37 12 L44.5 10 Z" fill="#fff" stroke="none" opacity=".85" /></g>;
    case "fist": return <g {...S}><path d="M18 26 L46 26 L46 46 C46 52 18 52 18 46 Z" fill="url(#ig-leather)" /><path d="M20 26 L24 10 M30 26 L32 8 M40 26 L42 10" stroke="url(#ig-steel)" strokeWidth="4" /></g>;
    case "whip": return <g {...S}><path d="M16 50 L26 40" stroke="url(#ig-wood)" strokeWidth="5" /><path d="M26 40 C46 34 54 18 40 14 C30 12 34 28 48 30" fill="none" stroke="url(#ig-leather)" strokeWidth="3" /></g>;
    case "sling": return <g {...S}><path d="M14 12 C20 40 44 40 50 12" fill="none" stroke="url(#ig-leather)" strokeWidth="3" /><ellipse cx="32" cy="36" rx="9" ry="6" fill="url(#ig-leather)" /><circle cx="32" cy="34" r="4" fill="url(#ig-dark)" /></g>;
    case "robe": return <g {...S}><path d="M22 8 L42 8 L48 20 L54 56 L10 56 L16 20 Z" fill="url(#ig-cloth)" /><path d="M28 8 L32 18 L36 8" fill="none" stroke="url(#ig-gold)" strokeWidth="2.5" /><path d="M32 18 L32 56" stroke="url(#ig-gold)" strokeWidth="2" /><path d="M16 30 L48 30" stroke="url(#ig-gold)" strokeWidth="2.5" /></g>;
    case "leather": return <g {...S}><path d="M18 10 L46 10 L54 22 L48 26 L48 54 L16 54 L16 26 L10 22 Z" fill="url(#ig-leather)" /><path d="M32 12 L32 54 M24 20 L40 20 M24 32 L40 32 M24 44 L40 44" stroke="#3f2711" strokeWidth="1.4" /></g>;
    case "mail": return <g {...S}><path d="M18 10 L46 10 L54 22 L48 26 L48 54 L16 54 L16 26 L10 22 Z" fill="url(#ig-steel)" /><path d="M20 18 L44 18 M18 26 L46 26 M18 34 L46 34 M18 42 L46 42 M18 50 L46 50" stroke="#5a6674" strokeWidth="2" strokeDasharray="2 2" /></g>;
    case "plate": return <g {...S}><path d="M14 12 L50 12 L54 26 L48 30 L46 54 L18 54 L16 30 L10 26 Z" fill="url(#ig-steel)" /><path d="M22 22 C28 28 36 28 42 22 M20 36 L44 36 M22 46 L42 46" fill="none" stroke="#4d5866" strokeWidth="2" /><circle cx="32" cy="30" r="3" fill="url(#ig-gold)" /></g>;
    case "shield": return <g {...S}><path d="M32 6 L54 14 C54 36 46 50 32 58 C18 50 10 36 10 14 Z" fill="url(#ig-wood)" /><path d="M32 10 L50 17 C50 35 43 47 32 53 C21 47 14 35 14 17 Z" fill="none" stroke="url(#ig-steel)" strokeWidth="3" /><circle cx="32" cy="30" r="6" fill="url(#ig-steel)" /></g>;
    case "helm": return <g {...S}><path d="M12 40 C12 18 52 18 52 40 L52 50 L40 50 L40 40 L24 40 L24 50 L12 50 Z" fill="url(#ig-steel)" /><path d="M32 16 L32 40" stroke="url(#ig-gold)" strokeWidth="3" /><path d="M26 44 L38 44" stroke="#120d08" strokeWidth="3" /></g>;
    case "shoulders": return <g {...S}><path d="M8 40 C8 22 28 18 30 34 Z" fill="url(#ig-steel)" /><path d="M56 40 C56 22 36 18 34 34 Z" fill="url(#ig-steel)" /><path d="M14 30 L22 24 M50 30 L42 24" stroke="url(#ig-gold)" strokeWidth="3" /></g>;
    case "bracers": return <g {...S}><path d="M14 18 L30 14 L32 46 L16 50 Z" fill="url(#ig-leather)" /><path d="M34 18 L50 14 L52 46 L36 50 Z" fill="url(#ig-leather)" /><path d="M15 26 L31 22 M17 40 L32 36 M35 26 L51 22 M37 40 L52 36" stroke="url(#ig-gold)" strokeWidth="2.5" /></g>;
    case "gloves": return <g {...S}><path d="M20 56 L20 30 L16 20 L20 18 L24 26 L24 10 L28 10 L29 24 L31 8 L35 8 L35 24 L38 10 L42 11 L41 28 L46 22 L49 25 L42 40 L42 56 Z" fill="url(#ig-leather)" /><path d="M20 48 L42 48" stroke="url(#ig-gold)" strokeWidth="3" /></g>;
    case "belt": return <g {...S}><path d="M6 26 L58 26 L58 38 L6 38 Z" fill="url(#ig-leather)" /><rect x="24" y="22" width="16" height="20" rx="2" fill="none" stroke="url(#ig-gold)" strokeWidth="4" /><path d="M32 26 L32 38" stroke="url(#ig-gold)" strokeWidth="2" /></g>;
    case "legs": return <g {...S}><path d="M16 8 L48 8 L50 56 L36 56 L32 24 L28 56 L14 56 Z" fill="url(#ig-leather)" /><path d="M16 14 L48 14" stroke="url(#ig-gold)" strokeWidth="3" /></g>;
    case "boots": return <g {...S}><path d="M18 8 L34 8 L34 38 L52 44 L52 54 L14 54 L16 38 Z" fill="url(#ig-leather)" /><path d="M14 50 L52 50" stroke="#3f2711" strokeWidth="2" /><path d="M18 14 L34 14" stroke="url(#ig-gold)" strokeWidth="2.5" /></g>;
    case "amulet": return <g {...S}><path d="M14 8 C14 30 50 30 50 8" fill="none" stroke="url(#ig-gold)" strokeWidth="3" /><path d="M32 26 L42 38 L32 54 L22 38 Z" fill="url(#ig-gold)" /><path d="M32 32 L37 39 L32 47 L27 39 Z" fill="url(#ig-red)" /></g>;
    case "cloak": return <g {...S}><path d="M20 8 L44 8 C48 24 54 40 56 56 C40 50 24 50 8 56 C10 40 16 24 20 8 Z" fill="url(#ig-red)" /><path d="M20 8 L44 8" stroke="url(#ig-gold)" strokeWidth="4" /><circle cx="32" cy="10" r="3.5" fill="url(#ig-gold)" /></g>;
    case "ring": return <g {...S}><ellipse cx="32" cy="38" rx="16" ry="14" fill="none" stroke="url(#ig-gold)" strokeWidth="6" /><path d="M24 22 L32 10 L40 22 L32 28 Z" fill="url(#ig-blue)" /></g>;
    case "trinket": return <g {...S}><circle cx="32" cy="34" r="18" fill="url(#ig-gold)" /><circle cx="32" cy="34" r="10" fill="url(#ig-purple)" /><path d="M32 10 L32 16" stroke="url(#ig-gold)" strokeWidth="4" /><circle cx="29" cy="31" r="3" fill="#fff" stroke="none" opacity=".7" /></g>;
    case "potion-heal": case "potion-mana": {
      const liquid = k === "potion-heal" ? "url(#ig-red)" : "url(#ig-blue)";
      return <g {...S}><rect x="26" y="6" width="12" height="8" rx="2" fill="url(#ig-wood)" /><path d="M27 14 L37 14 L37 22 C48 26 52 34 52 42 C52 52 44 58 32 58 C20 58 12 52 12 42 C12 34 16 26 27 22 Z" fill={liquid} /><path d="M27 14 L37 14 L37 22 C48 26 52 34 52 42 C52 52 44 58 32 58 C20 58 12 52 12 42 C12 34 16 26 27 22 Z" fill="url(#ig-glass)" /></g>;
    }
    case "bread": return <g {...S}><path d="M8 40 C8 22 56 22 56 40 C56 48 8 48 8 40 Z" fill="url(#ig-leather)" /><path d="M20 30 L24 38 M30 28 L33 37 M40 28 L42 37" stroke="#f2c98a" strokeWidth="2" /></g>;
    case "water": return <g {...S}><path d="M24 8 L40 8 L38 16 C48 20 50 28 50 36 L50 54 C50 58 14 58 14 54 L14 36 C14 28 16 20 26 16 Z" fill="url(#ig-leather)" /><path d="M18 34 L46 34 L46 52 L18 52 Z" fill="url(#ig-blue)" opacity=".85" /><path d="M24 8 L40 8" stroke="url(#ig-wood)" strokeWidth="4" /></g>;
    case "meat": return <g {...S}><path d="M14 30 C14 16 44 12 50 28 C54 40 40 50 28 48 C18 46 14 40 14 30 Z" fill="url(#ig-red)" /><path d="M22 28 C26 22 38 22 42 30" fill="none" stroke="#f6d6c8" strokeWidth="3" /><path d="M46 44 L56 54" stroke="#f0ead8" strokeWidth="5" /><circle cx="57" cy="55" r="3" fill="#f0ead8" /></g>;
    case "fish": return <g {...S}><path d="M8 32 C20 16 40 16 48 32 C40 48 20 48 8 32 Z" fill="url(#ig-blue)" /><path d="M48 32 L58 22 L58 42 Z" fill="url(#ig-blue)" /><circle cx="18" cy="30" r="2.5" fill="#fff" /></g>;
    case "bandage": return <g {...S}><circle cx="30" cy="34" r="18" fill="#efe6d2" /><circle cx="30" cy="34" r="7" fill="#c9bea4" /><path d="M44 46 L58 56 L52 58 L40 50" fill="#efe6d2" /><path d="M22 30 L30 30 L30 22 M30 38 L38 38" stroke="#d6261c" strokeWidth="3" /></g>;
    case "healthstone": return <g {...S}><path d="M32 8 L50 24 L44 54 L20 54 L14 24 Z" fill="url(#ig-green)" /><path d="M32 8 L32 54 M14 24 L50 24" stroke="#0d4a12" strokeWidth="1.2" /><path d="M24 22 L32 12" stroke="#fff" strokeOpacity=".6" strokeWidth="2" /></g>;
    case "gem": return <g {...S}><path d="M18 22 L46 22 L54 32 L32 58 L10 32 Z" fill="url(#ig-purple)" /><path d="M18 22 L26 32 L32 22 L38 32 L46 22 M10 32 L54 32 M26 32 L32 58 L38 32" fill="none" stroke="#2e0d55" strokeWidth="1.2" /></g>;
    case "torch": return <g {...S}><path d="M26 58 L32 28 L38 58 Z" fill="url(#ig-wood)" /><path d="M24 30 L40 30 L38 24 L26 24 Z" fill="url(#ig-leather)" /><path d="M32 2 C44 12 42 22 32 26 C22 22 20 12 32 2 Z" fill="url(#ig-flame)" stroke="none" /></g>;
    case "lantern": return <g {...S}><path d="M24 8 C24 2 40 2 40 8" fill="none" stroke="url(#ig-dark)" strokeWidth="3" /><path d="M20 12 L44 12 L46 18 L18 18 Z" fill="url(#ig-dark)" /><rect x="21" y="18" width="22" height="28" fill="#2a1a08" /><path d="M32 22 C40 30 38 40 32 42 C26 40 24 30 32 22 Z" fill="url(#ig-flame)" stroke="none" /><path d="M21 18 L21 46 M43 18 L43 46 M32 18 L32 22" stroke="url(#ig-dark)" strokeWidth="2.5" /><path d="M18 46 L46 46 L44 54 L20 54 Z" fill="url(#ig-dark)" /></g>;
    case "candle": return <g {...S}><rect x="24" y="24" width="16" height="30" rx="2" fill="#f1e8cf" /><path d="M32 6 C38 12 37 18 32 20 C27 18 26 12 32 6 Z" fill="url(#ig-flame)" stroke="none" /><path d="M14 54 L50 54 L48 58 L16 58 Z" fill="url(#ig-gold)" /></g>;
    case "oil": return <g {...S}><path d="M26 10 L38 10 L38 20 C46 24 48 32 48 38 C48 50 16 50 16 38 C16 32 18 24 26 20 Z" fill="#c9a24a" /><path d="M26 10 L38 10 L38 20 C46 24 48 32 48 38 C48 50 16 50 16 38 C16 32 18 24 26 20 Z" fill="url(#ig-glass)" /><rect x="27" y="5" width="10" height="6" fill="url(#ig-wood)" /></g>;
    case "arrows": return <g {...S}>{[0, 8, 16].map((d) => <g key={d}><path d={`M${12 + d} 56 L${40 + d} 14`} stroke="url(#ig-wood)" strokeWidth="2.5" /><path d={`M${44 + d} 8 L${41 + d} 18 L${36 + d} 13 Z`} fill="url(#ig-steel)" /><path d={`M${12 + d} 56 L${10 + d} 48 M${12 + d} 56 L${19 + d} 52`} stroke="#e8e0d0" strokeWidth="2" /></g>)}</g>;
    case "bullets": return <g {...S}>{[[22, 26], [40, 24], [30, 42], [46, 42], [16, 44]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill="url(#ig-dark)" />)}</g>;
    case "bag": case "pouch": case "soulbag": case "herbbag": {
      const fill = k === "soulbag" ? "url(#ig-purple)" : k === "herbbag" ? "url(#ig-green)" : "url(#ig-leather)";
      const small = k === "pouch";
      return <g {...S}><path d={small ? "M20 24 C12 34 14 54 32 54 C50 54 52 34 44 24 Z" : "M16 22 C6 34 8 58 32 58 C56 58 58 34 48 22 Z"} fill={fill} /><path d={small ? "M22 24 L42 24 L38 18 L26 18 Z" : "M18 22 L46 22 L40 12 L24 12 Z"} fill={fill} /><path d={small ? "M20 24 L44 24" : "M16 22 L48 22"} stroke="url(#ig-gold)" strokeWidth="3" /></g>;
    }
    case "quiver": return <g {...S}><path d="M20 16 L36 12 L44 54 L28 58 Z" fill="url(#ig-leather)" />{[0, 6, 12].map((d) => <path key={d} d={`M${22 + d} 16 L${18 + d} 4`} stroke="url(#ig-wood)" strokeWidth="2" />)}<path d="M21 22 L37 18 M26 48 L42 44" stroke="url(#ig-gold)" strokeWidth="2.5" /></g>;
    case "herb": return <g {...S}><path d="M32 58 L32 26" stroke="#2f6b22" strokeWidth="3" /><path d="M32 40 C18 40 12 28 14 20 C24 20 32 28 32 40 Z M32 34 C46 34 52 22 50 14 C40 14 32 22 32 34 Z" fill="url(#ig-green)" /><circle cx="32" cy="16" r="6" fill="#f0e070" /></g>;
    case "ore": return <g {...S}><path d="M10 44 L18 22 L36 14 L54 26 L52 48 L30 54 Z" fill="url(#ig-dark)" /><path d="M22 30 L28 26 M38 36 L44 32 M28 44 L34 42" stroke="url(#ig-gold)" strokeWidth="4" /></g>;
    case "bar": return <g {...S}><path d="M8 40 L20 26 L56 26 L44 40 Z" fill="url(#ig-steel)" /><path d="M8 40 L44 40 L44 48 L8 48 Z" fill="url(#ig-dark)" /><path d="M44 40 L56 26 L56 34 L44 48 Z" fill="#4d5866" /></g>;
    case "hide": return <g {...S}><path d="M14 12 C24 16 40 16 50 12 C54 24 52 40 56 54 C40 50 24 50 8 54 C12 40 10 24 14 12 Z" fill="url(#ig-leather)" /><path d="M22 24 C30 28 36 28 44 24" fill="none" stroke="#3f2711" /></g>;
    case "cloth": return <g {...S}><path d="M10 20 L50 12 L54 46 L14 54 Z" fill="url(#ig-cloth)" /><path d="M10 20 L14 54" stroke="#221c55" strokeWidth="3" /><path d="M18 26 L50 20 M18 36 L52 30 M20 46 L52 40" stroke="#8f86e8" strokeWidth="1.2" /></g>;
    case "dust": return <g {...S}><path d="M14 46 C14 34 50 34 50 46 C50 54 14 54 14 46 Z" fill="url(#ig-purple)" />{[[24, 26], [34, 18], [42, 28], [28, 14], [38, 10]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.2" fill="#e3b0ff" stroke="none" />)}</g>;
    case "pack": return <g {...S}><path d="M16 18 C16 10 48 10 48 18 L50 56 L14 56 Z" fill="url(#ig-leather)" /><path d="M18 26 L46 26 L46 40 L18 40 Z" fill="url(#ig-leather)" /><rect x="29" y="30" width="6" height="6" fill="url(#ig-gold)" /><path d="M22 10 C22 4 42 4 42 10" fill="none" stroke="#3f2711" strokeWidth="3" /></g>;
    case "tools": return <g {...S}><path d="M14 50 L40 24" stroke="url(#ig-wood)" strokeWidth="5" /><path d="M36 14 L48 26 L42 32 L30 20 Z" fill="url(#ig-dark)" /><path d="M50 50 L26 26" stroke="url(#ig-steel)" strokeWidth="4" /><circle cx="22" cy="22" r="6" fill="none" stroke="url(#ig-steel)" strokeWidth="4" /></g>;
    case "scroll": return <g {...S}><path d="M16 12 L46 12 L46 52 L16 52 Z" fill="#ead9b0" /><ellipse cx="16" cy="32" rx="5" ry="20" fill="#d7c08a" /><ellipse cx="46" cy="32" rx="5" ry="20" fill="#d7c08a" /><path d="M22 22 L40 22 M22 30 L40 30 M22 38 L36 38" stroke="#7a5a2a" strokeWidth="1.5" /><circle cx="31" cy="46" r="4" fill="url(#ig-red)" /></g>;
    case "rune": return <g {...S}><path d="M18 10 L46 10 L52 32 L46 54 L18 54 L12 32 Z" fill="url(#ig-dark)" /><path d="M32 16 L32 48 M24 24 L40 40 M40 24 L24 40" stroke="#7ad8ff" strokeWidth="3" /></g>;
    case "key": return <g {...S}><circle cx="20" cy="22" r="10" fill="none" stroke="url(#ig-gold)" strokeWidth="5" /><path d="M27 29 L52 54" stroke="url(#ig-gold)" strokeWidth="5" /><path d="M44 46 L50 40 M50 52 L56 46" stroke="url(#ig-gold)" strokeWidth="4" /></g>;
    case "symbol": return <g {...S}><circle cx="32" cy="32" r="20" fill="url(#ig-gold)" /><path d="M32 16 L32 48 M18 30 L46 30" stroke="#fff6d0" strokeWidth="4" /></g>;
    case "totem": return <g {...S}><path d="M22 58 L22 14 L42 14 L42 58 Z" fill="url(#ig-wood)" /><path d="M16 14 L48 14 L44 6 L20 6 Z" fill="url(#ig-red)" /><circle cx="28" cy="26" r="3" fill="#fff" /><circle cx="36" cy="26" r="3" fill="#fff" /><path d="M26 36 L38 36" stroke="#120d08" strokeWidth="3" /></g>;
    case "mistletoe": return <g {...S}><path d="M32 8 L32 40" stroke="#2f6b22" strokeWidth="3" /><path d="M32 22 C20 20 14 30 18 38 C26 36 32 30 32 22 Z M32 22 C44 20 50 30 46 38 C38 36 32 30 32 22 Z" fill="url(#ig-green)" /><circle cx="28" cy="46" r="4" fill="#f4f4ec" /><circle cx="36" cy="48" r="4" fill="#f4f4ec" /></g>;
    case "sack": return <g {...S}><path d="M18 22 C8 34 10 58 32 58 C54 58 56 34 46 22 Z" fill="#b89a6a" /><path d="M24 22 L40 22 L36 12 L28 12 Z" fill="#b89a6a" /><path d="M22 22 L42 22" stroke="#5a3e1a" strokeWidth="3" /></g>;
  }
}

const QUALITY: Record<string, string> = { poor: "#8a8a8a", common: "#6b5c48", uncommon: "#1eff00", rare: "#0070dd", epic: "#a335ee", legendary: "#ff8000" };

/** One item's picture, with its quality border. */
// Painted icons: a picture in src/icons named after the kind ("sword.png") replaces that drawing; one in
// src/icons/items named after an item ("defias-gauntlets.png") is used for that item only. Missing ones keep the drawing.
const PICS = import.meta.glob("./icons/**/*.{png,webp,jpg,jpeg}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const picFor = (path: string) => PICS[`./icons/${path}.png`] ?? PICS[`./icons/${path}.webp`] ?? PICS[`./icons/${path}.jpg`] ?? PICS[`./icons/${path}.jpeg`];
/** Icons the DM painted during play (slug → campaign picture), loaded by the app and updated live. */
let painted: Record<string, string> = {};
export const setPaintedIcons = (m: Record<string, string>) => { painted = m || {}; };
const paintedFor = (name: string) => (painted[slugOf(name)] ? mediaUrl(painted[slugOf(name)]) : undefined);
export const slugOf = (name: string) => name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function ItemIcon({ item, size = 48, kind }: { item: Pick<InventoryItem, "name" | "ref" | "loot">; size?: number; kind?: IconKind }) {
  const k = kind ?? iconKind(item);
  const q = item.loot?.quality ?? "common";
  return (
    <svg className={`item-icon q-${q}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={item.name}>
      <rect x="1" y="1" width="62" height="62" rx="7" fill={BG[k] ?? "#2a2016"} />
      <rect x="1" y="1" width="62" height="62" rx="7" fill="url(#ig-bg)" />
      {(() => { const pic = picFor(`items/${slugOf(item.name)}`) ?? paintedFor(item.name) ?? picFor(k); return pic ? <image href={pic} x="3" y="3" width="58" height="58" preserveAspectRatio="xMidYMid slice" /> : art(picFor(k) ? k : DRAWN_AS[k] ?? k); })()}
      <rect x="1.5" y="1.5" width="61" height="61" rx="7" fill="none" stroke={QUALITY[q] ?? QUALITY.common} strokeWidth={q === "common" ? 1.5 : 2.5} />
    </svg>
  );
}

/** Does this item have its own picture (painted with the app, or by the DM)? */
export const hasOwnIcon = (name: string) => !!(picFor(`items/${slugOf(name)}`) ?? paintedFor(name));
