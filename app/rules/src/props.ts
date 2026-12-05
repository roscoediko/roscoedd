// The prop library: about 300 painted top-down pieces the DM drops onto any map (doors, traps, chests, weapon racks,
// tents, trees...). Each is a picture with a clear background that sits on the map at a size in squares, and can be
// resized and turned to any angle. A few do more than look the part:
//  - doors put a real door into the walls (it blocks sight and movement while closed, and swings open on the map);
//  - traps go on the GM-only layer until the DM reveals them;
//  - fires, torches and glowing things give off light.
// The pictures are painted by tools/art/jobs.mts + paint.py onto a flat key colour and cut out (tools/art/chroma.py).

export type PropCategory =
  | "Doors and gates" | "Traps" | "Chests and containers" | "Weapons and armor" | "Furniture" | "Lights and fire"
  | "Camp and travel" | "Trees and plants" | "Rocks and terrain" | "Dungeon and ruins" | "Town and market"
  | "Kitchen and tavern" | "Magic and arcane" | "Ships and docks" | "Barricades and fences" | "Battlefield"
  | "Alliance and Horde" | "Goblins, gnomes and others";

export interface PropLight { bright: number; dim: number; color: string; flicker?: boolean }

export interface Prop {
  id: string;
  name: string;
  category: PropCategory;
  /** Width and height in squares as first placed (the long side is always the width; turn it to stand it up). */
  w: number;
  h: number;
  /** What to paint. */
  desc: string;
  /** Searchable extra words. */
  tags?: string;
  /** Doors and gates put a door into the walls along their length. */
  door?: boolean;
  /** Traps start on the GM-only layer. */
  trap?: boolean;
  /** Light it gives off (feet). */
  light?: PropLight;
  /** The key colour it's painted on: magenta for green things (trees, fel fire), green for everything else. */
  key?: "green" | "magenta";
}

const FIRE = "#ffb060", FEL = "#7dff6a", ARCANE = "#8fb8ff", MOON = "#cfe3ff", HOLY = "#fff1b0";
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type Extra = Partial<Pick<Prop, "door" | "trap" | "light" | "key" | "tags">>;
const group = (category: PropCategory, list: [string, number, number, string, Extra?][]): Prop[] =>
  list.map(([name, w, h, desc, extra]) => ({ id: slug(name), name, category, w, h, desc, ...(extra ?? {}) }));
const fire = (bright: number, dim: number): PropLight => ({ bright, dim, color: FIRE, flicker: true });
const glow = (bright: number, dim: number, color: string): PropLight => ({ bright, dim, color });
const M: Extra = { key: "magenta" };

export const PROPS: Prop[] = [
  ...group("Doors and gates", [
    ["Wooden door", 1, 0.5, "closed wooden plank door with black iron hinges and a ring handle, lying flat as seen from above, a long narrow rectangle", { door: true }],
    ["Reinforced door", 1, 0.5, "heavy oak door banded with riveted iron straps, a long narrow rectangle seen from above", { door: true }],
    ["Iron door", 1, 0.5, "solid dark iron dungeon door with rivets and a small barred window, a long narrow rectangle seen from above", { door: true }],
    ["Stone door", 1, 0.5, "thick carved grey stone slab door with worn runes, a long narrow rectangle seen from above", { door: true }],
    ["Cell door", 1, 0.5, "rusty iron-barred prison cell door, a long narrow grid of bars seen from above", { door: true, tags: "jail prison bars" }],
    ["Double doors", 2, 0.5, "pair of tall arched wooden double doors with gilded iron fittings, closed, a long narrow rectangle seen from above", { door: true }],
    ["Temple doors", 2, 0.5, "pair of white stone and gold temple doors engraved with a holy sun, closed, a long narrow rectangle seen from above", { door: true }],
    ["Portcullis", 2, 0.5, "heavy iron portcullis grate with spiked bottom bars, a long narrow grid seen from above", { door: true, tags: "gate" }],
    ["Wooden gate", 2, 0.5, "rough wooden farm gate of crossed planks on posts, closed, seen from above", { door: true }],
    ["Palisade gate", 3, 0.5, "pair of sharpened log palisade gates bound with rope, closed, seen from above", { door: true }],
    ["Iron gate", 2, 0.5, "ornate wrought iron gate with curling scrollwork, closed, seen from above", { door: true, tags: "graveyard fence" }],
    ["Secret door", 1, 0.5, "stone wall section door with a faint hidden seam and a lever, seen from above", { door: true, tags: "hidden" }],
    ["Hide flap door", 1, 0.5, "door flap of stitched animal hides on a wooden pole, seen from above", { door: true, tags: "orc tent" }],
    ["Curtain", 1, 0.5, "heavy red velvet curtain hanging from a rod, closed, a long narrow strip seen from above", { door: true }],
    ["Trapdoor", 1, 1, "square wooden trapdoor set into the floor with an iron ring pull, closed", { tags: "hatch floor" }],
    ["Open trapdoor", 1, 1, "open square wooden trapdoor with its lid flipped back, a dark hole and a ladder going down", { tags: "hatch floor ladder" }],
  ]),
  ...group("Traps", [
    ["Bear trap", 1, 1, "open steel bear trap with jagged teeth and a chain staked to the ground", { trap: true }],
    ["Pressure plate", 1, 1, "square stone pressure plate slightly sunken into the floor, faint carved arrows", { trap: true }],
    ["Spike pit", 2, 2, "square pit in the ground with sharpened wooden stakes at the bottom, seen from above", { trap: true }],
    ["Covered pit", 2, 2, "square pit trap hidden under a thin layer of sticks and leaves", { trap: true }],
    ["Tripwire", 2, 0.5, "thin tripwire strung between two small stakes with a tiny bell", { trap: true }],
    ["Dart trap", 1, 1, "stone floor tile with small holes for poison darts and a few darts lying on it", { trap: true }],
    ["Swinging blade", 2, 1, "huge curved pendulum blade on a chain, seen from above in the middle of its swing", { trap: true }],
    ["Gas vent", 1, 1, "floor grate venting sickly yellow-green poison gas", { trap: true, tags: "poison" }],
    ["Rune trap", 1, 1, "glowing red arcane glyph trap carved into the floor", { trap: true, tags: "glyph magic", light: glow(0, 5, "#ff6a5a") }],
    ["Fel rune trap", 1, 1, "glowing fel green demonic rune circle trap carved into the floor", { trap: true, key: "magenta", light: glow(0, 5, FEL) }],
    ["Net trap", 2, 2, "rope net trap spread on the ground, weighted with stones at the corners", { trap: true }],
    ["Flame jet", 1, 1, "stone floor nozzle shooting a jet of orange flame", { trap: true, light: fire(5, 10) }],
    ["Caltrops", 1, 1, "scattered small iron caltrops spikes", { trap: true }],
    ["Snare", 1, 1, "rope snare loop on the ground tied to a bent sapling", { trap: true }],
    ["Goblin land mine", 1, 1, "round goblin-made land mine of riveted copper with a blinking red light and a pressure button", { trap: true, tags: "explosive bomb" }],
    ["Collapsing floor", 2, 2, "cracked and crumbling stone floor tiles about to give way over darkness", { trap: true }],
    ["Arrow slit trap", 1, 0.5, "stone wall section with arrow slits and a crossbow mechanism", { trap: true }],
    // Not painted yet (the OpenAI key reached its spend limit): ["Explosive barrels", 1, 1, "two small wooden powder kegs with a red warning stripe and a short fuse", { trap: true, tags: "powder bomb" }],
  ]),
  ...group("Chests and containers", [
    ["Wooden chest", 1, 1, "closed wooden treasure chest with iron bands and a brass lock"],
    ["Open chest with gold", 1, 1, "open wooden treasure chest overflowing with gold coins and a few gems", { tags: "treasure loot" }],
    ["Ornate chest", 1, 1, "ornate gilded treasure chest with red velvet trim and jewels, closed", { tags: "treasure loot" }],
    ["Empty open chest", 1, 1, "open empty wooden chest, its lid thrown back", { tags: "looted" }],
    ["Strongbox", 1, 1, "small black iron strongbox with a heavy padlock"],
    ["Footlocker", 1, 0.5, "soldier's wooden footlocker with leather straps"],
    ["Crate", 1, 1, "plain wooden shipping crate nailed shut"],
    ["Stacked crates", 2, 2, "stack of several wooden crates of different sizes"],
    ["Crate of apples", 1, 1, "open wooden crate full of red apples", { tags: "food" }],
    ["Crate of weapons", 1, 1, "open wooden crate packed with swords and axes in straw", { tags: "arms" }],
    ["Barrel", 1, 1, "closed wooden barrel with iron hoops, seen from directly above showing the round lid"],
    ["Barrel cluster", 2, 2, "cluster of five wooden barrels standing together, round lids seen from above"],
    ["Spilled barrel", 2, 1, "wooden barrel lying on its side with dark ale spilled across the floor"],
    ["Rain barrel", 1, 1, "open barrel full of water, seen from above"],
    ["Grain sacks", 1, 1, "two burlap sacks of grain tied with twine"],
    ["Pile of sacks", 2, 2, "big pile of burlap sacks of flour and grain"],
    ["Wicker basket", 1, 1, "woven wicker basket of bread loaves and vegetables", { tags: "food" }],
    ["Clay urns", 1, 1, "three clay urns with painted patterns"],
    ["Amphorae", 1, 1, "three tall clay amphorae leaning together"],
    ["Coffin", 1, 2, "closed dark wooden coffin", { tags: "undead crypt" }],
    ["Open coffin", 1, 2, "open wooden coffin with a skeleton lying inside", { tags: "undead crypt" }],
    ["Sarcophagus", 1, 2, "carved stone sarcophagus with the effigy of a knight on its lid", { tags: "crypt tomb" }],
    ["Treasure hoard", 2, 2, "glittering hoard of gold coins, goblets, gems and a crown heaped on the floor", { tags: "dragon loot" }],
    ["Coin purse", 0.5, 0.5, "small leather coin purse spilling a few gold coins", { tags: "loot" }],
  ]),
  ...group("Weapons and armor", [
    ["Sword rack", 2, 0.5, "wooden weapon rack holding five longswords", { tags: "armory" }],
    ["Spear rack", 2, 0.5, "wooden rack of spears and halberds", { tags: "armory polearm" }],
    ["Axe rack", 2, 0.5, "wooden rack holding battle axes", { tags: "armory" }],
    ["Bow rack", 2, 0.5, "wooden rack of longbows and quivers of arrows", { tags: "armory archery" }],
    ["Shield rack", 2, 0.5, "wooden rack of round and kite shields", { tags: "armory" }],
    ["Mixed weapon rack", 2, 1, "round wooden weapon rack holding swords, maces and spears", { tags: "armory" }],
    ["Plate armor stand", 1, 1, "suit of steel plate armor on a wooden stand"],
    ["Leather armor stand", 1, 1, "leather armor and a hooded cloak on a wooden stand"],
    ["Training dummy", 1, 1, "straw training dummy on a post with a battered wooden shield", { tags: "practice" }],
    ["Archery target", 1, 1, "round straw archery target with red rings and arrows stuck in it", { tags: "practice" }],
    ["Longsword", 1, 0.25, "single steel longsword with a leather-wrapped hilt", { tags: "dropped weapon" }],
    ["Greataxe", 1, 0.5, "two-handed double-bladed greataxe", { tags: "dropped weapon" }],
    ["Warhammer", 1, 0.5, "heavy two-handed warhammer", { tags: "dropped weapon" }],
    ["Bow and quiver", 1, 0.5, "longbow and a leather quiver of arrows", { tags: "dropped weapon" }],
    ["Staff", 1, 0.25, "gnarled wooden wizard's staff with a crystal tip", { tags: "dropped weapon" }],
    ["Daggers", 0.5, 0.5, "pair of crossed daggers", { tags: "dropped weapon" }],
    ["Broken shield", 1, 1, "cracked and splintered round wooden shield", { tags: "battle" }],
    ["Helmet", 0.5, 0.5, "dented steel helmet", { tags: "dropped armor" }],
    ["Pile of weapons", 2, 1, "heap of discarded swords, axes, spears and shields", { tags: "armory loot" }],
    ["Anvil", 1, 1, "black iron anvil on a tree stump with a hammer and tongs", { tags: "smith forge" }],
    ["Grindstone", 1, 1, "wooden grindstone wheel on a frame with a foot pedal", { tags: "smith" }],
    ["Ballista", 2, 2, "wooden siege ballista loaded with a giant bolt", { tags: "siege" }],
    ["Catapult", 3, 2, "wooden siege catapult with a loaded throwing arm", { tags: "siege" }],
    ["Cannon", 2, 1, "bronze cannon on a wooden carriage with a pile of cannonballs", { tags: "siege ship" }],
  ]),
  ...group("Furniture", [
    ["Round table", 1, 1, "round wooden table", { tags: "tavern" }],
    ["Long table", 3, 1, "long rectangular wooden table", { tags: "dining" }],
    ["Feast table", 4, 1, "long banquet table laid with roast meats, bread, fruit, goblets and candles", { tags: "dining food" }],
    ["Table with mugs", 1, 1, "round wooden tavern table with tankards of ale and a few coins", { tags: "tavern" }],
    ["Chair", 0.5, 0.5, "simple wooden chair seen from above"],
    ["Armchair", 1, 1, "plush red leather armchair seen from above"],
    ["Stool", 0.5, 0.5, "round three-legged wooden stool seen from above"],
    ["Bench", 2, 0.5, "long wooden bench"],
    ["Bed", 1, 2, "single wooden bed with a wool blanket and a pillow"],
    ["Double bed", 2, 2, "large carved double bed with a red quilt and pillows"],
    ["Bunk beds", 1, 2, "wooden bunk bed with rough blankets, seen from above"],
    ["Straw pallet", 1, 2, "straw sleeping pallet with a thin blanket on the floor", { tags: "bed prison" }],
    ["Throne", 1, 1, "gilded royal throne with red velvet cushions seen from above", { tags: "king" }],
    ["Bookshelf", 2, 0.5, "tall wooden bookshelf packed with books and scrolls, seen from above", { tags: "library" }],
    ["Desk", 1, 1, "wooden writing desk with papers, a quill, an inkwell and a candle", { tags: "study" }],
    ["Wardrobe", 1, 0.5, "tall wooden wardrobe seen from above"],
    ["Chest of drawers", 1, 0.5, "wooden chest of drawers with brass handles"],
    ["Round rug", 2, 2, "round woven rug with red and gold patterns", { tags: "carpet" }],
    ["Long rug", 3, 1, "long woven runner rug with blue and gold patterns", { tags: "carpet" }],
    ["Bearskin rug", 2, 2, "bearskin rug with the head attached", { tags: "carpet" }],
    ["Fireplace", 2, 1, "stone fireplace with a crackling fire", { light: fire(10, 10), tags: "hearth" }],
    ["Bar counter", 3, 1, "L-shaped wooden tavern bar counter with tankards and bottles", { tags: "tavern" }],
    ["Altar", 2, 1, "white stone altar with a cloth, candles and a golden chalice", { tags: "church temple" }],
    ["Lectern", 1, 1, "wooden lectern holding an open book", { tags: "church library" }],
    ["Map table", 2, 1, "war table with an unrolled map, figurines and daggers pinning the corners", { tags: "war room" }],
    ["Workbench", 2, 1, "carpenter's workbench with tools, planks and sawdust", { tags: "craft" }],
    ["Nightstand", 0.5, 0.5, "small bedside table with a lit candle", { light: fire(0, 5) }],
    ["Pews", 3, 1, "row of wooden church pews", { tags: "church" }],
    ["Bathtub", 1, 2, "wooden bathtub full of water", { tags: "bath" }],
    ["Folding screen", 2, 0.5, "painted wooden folding screen"],
    ["Wall shelves", 2, 0.5, "wooden shelves with jars, pots and folded cloth"],
    ["Loom", 2, 1, "wooden weaving loom with half-woven cloth", { tags: "craft" }],
  ]),
  ...group("Lights and fire", [
    ["Campfire", 1, 1, "campfire of logs ringed with stones, burning brightly", { light: fire(20, 20), tags: "camp" }],
    ["Bonfire", 2, 2, "big roaring bonfire of stacked logs", { light: fire(30, 30) }],
    ["Burnt-out campfire", 1, 1, "cold burnt-out campfire, black logs and grey ash ringed with stones", { tags: "camp ashes" }],
    ["Cooking fire", 2, 1, "campfire with a roasting spit and a cooking pot on a tripod", { light: fire(15, 15), tags: "camp" }],
    ["Brazier", 1, 1, "iron brazier bowl on legs full of burning coals", { light: fire(10, 10) }],
    ["Fel brazier", 1, 1, "black iron brazier burning with eerie green fel fire", { light: glow(10, 10, FEL), key: "magenta", tags: "demon" }],
    ["Wall torch", 0.5, 0.5, "burning torch in an iron wall sconce", { light: fire(20, 20) }],
    ["Standing torch", 0.5, 0.5, "burning torch on a tall iron stand", { light: fire(20, 20) }],
    ["Lantern", 0.5, 0.5, "lit brass lantern", { light: fire(15, 15) }],
    ["Candelabra", 0.5, 0.5, "silver candelabra with five lit candles", { light: fire(5, 5) }],
    ["Candles", 0.5, 0.5, "cluster of melted lit candles", { light: fire(0, 5) }],
    ["Chandelier", 2, 2, "round iron chandelier with many lit candles", { light: fire(20, 20) }],
    ["Lamp post", 1, 1, "iron street lamp post with a glowing lantern", { light: fire(15, 15), tags: "town street" }],
    ["Fire pit", 2, 2, "stone-lined fire pit with glowing embers", { light: fire(10, 15) }],
    ["Glowing crystal", 1, 1, "cluster of glowing blue crystals", { light: glow(10, 10, ARCANE), tags: "cave" }],
    ["Moonlight lantern", 0.5, 0.5, "elegant elven lantern glowing with soft silver moonlight", { light: glow(15, 15, MOON), tags: "night elf" }],
    ["Holy brazier", 1, 1, "golden brazier burning with radiant white-gold holy light", { light: glow(15, 15, HOLY), tags: "light church" }],
    ["Burning debris", 2, 2, "pile of burning wooden debris and broken beams", { light: fire(10, 10), tags: "fire" }],
  ]),
  ...group("Camp and travel", [
    ["Small tent", 2, 2, "small canvas A-frame tent with its flap open, seen from above"],
    ["Large tent", 3, 3, "large square canvas tent with guy ropes, seen from above"],
    ["Pavilion", 4, 3, "striped blue and gold knight's pavilion tent with pennants, seen from above", { tags: "alliance" }],
    ["Orc hide tent", 3, 3, "orcish tent of stitched brown hides on tusked poles, seen from above", { tags: "horde" }],
    ["Lean-to", 2, 1, "simple canvas lean-to shelter on two poles"],
    ["Bedroll", 1, 2, "rolled-out bedroll with a blanket and a pack for a pillow"],
    ["Packs and gear", 1, 1, "adventurer's backpacks, rope coil, waterskin and a bedroll in a pile"],
    ["Wagon", 2, 3, "open wooden wagon with large spoked wheels, seen from above"],
    ["Covered wagon", 2, 3, "covered canvas wagon with large spoked wheels, seen from above", { tags: "caravan" }],
    ["Hand cart", 1, 2, "small two-wheeled wooden hand cart"],
    ["Hay cart", 2, 3, "wooden cart heaped with hay"],
    ["Broken wagon", 2, 3, "broken and overturned wooden wagon with a smashed wheel and spilled crates", { tags: "ambush wreck" }],
    ["Horse", 1, 2, "saddled brown horse standing, seen from directly above", { tags: "mount" }],
    ["Saddle", 1, 1, "leather saddle with saddlebags on the ground"],
    ["Firewood pile", 1, 1, "neat pile of chopped firewood logs"],
    ["Cooking pot", 0.5, 0.5, "iron cooking pot of stew"],
    ["Hitching post", 2, 0.5, "wooden hitching post rail"],
    ["Lookout platform", 2, 2, "wooden lookout platform on stilts with a ladder, seen from above", { tags: "watchtower" }],
    ["Signpost", 1, 1, "wooden crossroads signpost with arrow-shaped boards", { tags: "road" }],
    ["Waystone", 1, 1, "weathered milestone with a carved road marker"],
  ]),
  ...group("Trees and plants", [
    ["Oak tree", 3, 3, "leafy oak tree canopy seen from directly above", M],
    ["Pine tree", 2, 2, "dark green pine tree seen from directly above, a star of needles", M],
    ["Birch tree", 2, 2, "pale birch tree canopy of light leaves seen from directly above", M],
    ["Autumn tree", 3, 3, "tree canopy of orange and red autumn leaves seen from directly above"],
    ["Dead tree", 2, 2, "leafless dead tree with twisted grey branches seen from above", { tags: "spooky" }],
    ["Palm tree", 2, 2, "palm tree fronds seen from directly above", M],
    ["Jungle tree", 3, 3, "huge dense jungle tree canopy with hanging vines seen from above", M],
    ["Snowy pine", 2, 2, "snow-covered pine tree seen from directly above", { tags: "winter" }],
    ["Bush", 1, 1, "round leafy green bush", M],
    ["Berry bush", 1, 1, "leafy bush with red berries", M],
    ["Flowering shrub", 1, 1, "shrub covered in pink and white blossoms", M],
    ["Thorn bramble", 2, 1, "tangle of thorny brambles", M],
    ["Tall grass", 1, 1, "patch of tall wild grass", M],
    ["Reeds", 1, 1, "clump of cattails and reeds", { ...M, tags: "swamp water" }],
    ["Ferns", 1, 1, "cluster of lush green ferns", M],
    ["Flower patch", 1, 1, "patch of colourful wildflowers", M],
    ["Lily pads", 1, 1, "lily pads with white flowers floating", { ...M, tags: "water pond" }],
    ["Vines", 2, 1, "tangle of green creeping vines", M],
    ["Mushroom ring", 2, 2, "fairy ring of small red-capped mushrooms", M],
    ["Giant mushroom", 2, 2, "giant glowing purple mushroom cap seen from above", { light: glow(0, 10, "#c79bff"), tags: "cave zangarmarsh" }],
    ["Cactus", 1, 1, "spiny desert cactus seen from above", M],
    ["Tree stump", 1, 1, "cut tree stump showing its rings, with an axe in it"],
    ["Fallen log", 3, 1, "fallen mossy log", M],
    ["Fallen tree", 4, 2, "fallen tree with roots and branches", M],
    ["Leaf pile", 1, 1, "pile of brown autumn leaves"],
    ["Hanging moss", 1, 1, "drape of grey-green swamp moss", M],
  ]),
  ...group("Rocks and terrain", [
    ["Boulder", 1, 1, "large grey boulder seen from above"],
    ["Big boulder", 2, 2, "huge mossy boulder seen from above"],
    ["Rock cluster", 2, 2, "cluster of jagged grey rocks"],
    ["Red rocks", 2, 2, "cluster of red sandstone rocks", { tags: "durotar desert" }],
    ["Stalagmites", 1, 1, "cluster of cave stalagmites seen from above", { tags: "cave" }],
    ["Rubble", 2, 2, "pile of broken stone rubble and dust", { tags: "ruins" }],
    ["Gravel scatter", 1, 1, "scatter of small stones and pebbles"],
    ["Mud puddle", 2, 1, "brown mud puddle"],
    ["Water puddle", 1, 1, "small clear water puddle reflecting light"],
    ["Pond", 3, 2, "small pond with rocks around its edge"],
    ["Ice chunks", 2, 2, "broken chunks of blue ice", { tags: "winter frozen" }],
    ["Snowdrift", 2, 1, "small snowdrift", { tags: "winter" }],
    ["Sand dune", 3, 2, "small sand dune with ripples", { tags: "desert" }],
    ["Animal bones", 2, 1, "bleached ribcage and skull of a large beast", { tags: "desert" }],
    ["Crystal formation", 2, 2, "jagged cluster of glowing purple crystals", { light: glow(0, 10, "#c79bff"), tags: "cave arcane" }],
    ["Lava pool", 2, 2, "bubbling pool of glowing orange lava", { light: glow(10, 10, "#ff7a2a"), tags: "fire" }],
    ["Slime puddle", 1, 1, "puddle of glowing green slime", { ...M, light: glow(0, 5, FEL), tags: "ooze" }],
    ["Tar pit", 2, 2, "pool of black bubbling tar"],
    ["Stepping stones", 3, 1, "line of flat stepping stones", { tags: "river" }],
    ["Cave entrance", 3, 2, "dark cave mouth in rock seen from above", { tags: "hole" }],
    ["Sinkhole", 2, 2, "deep round sinkhole into darkness", { tags: "hole pit" }],
    ["Bridge", 4, 2, "wooden plank footbridge with rope rails", { tags: "river" }],
    ["Stone bridge", 4, 2, "old arched stone bridge seen from above", { tags: "river" }],
    ["Rope bridge", 5, 1, "swaying rope and plank bridge", { tags: "chasm" }],
  ]),
  ...group("Dungeon and ruins", [
    ["Pillar", 1, 1, "round carved stone pillar seen from above"],
    ["Broken pillar", 1, 1, "broken stone pillar stump with fallen pieces"],
    ["Fallen column", 3, 1, "toppled stone column broken in pieces"],
    ["King statue", 1, 1, "stone statue of a crowned king holding a sword, seen from above", { tags: "statue" }],
    ["Broken statue", 2, 2, "toppled broken stone statue of a warrior lying in pieces", { tags: "statue ruins" }],
    ["Gargoyle", 1, 1, "crouching stone gargoyle statue with folded wings", { tags: "statue" }],
    ["Stairs down", 2, 2, "stone staircase going down into darkness", { tags: "steps" }],
    ["Stairs up", 2, 2, "stone staircase going up", { tags: "steps" }],
    ["Spiral stairs", 2, 2, "spiral stone staircase seen from above", { tags: "tower steps" }],
    ["Ladder", 1, 1, "wooden ladder leaning, seen from above"],
    ["Floor grate", 1, 1, "iron floor grate over darkness", { tags: "sewer" }],
    ["Wall shackles", 1, 0.5, "iron shackles and chains hanging on a wall", { tags: "prison torture" }],
    ["Hanging cage", 1, 1, "iron gibbet cage hanging on a chain", { tags: "prison" }],
    ["Torture rack", 1, 2, "wooden torture rack with ropes and a wheel", { tags: "prison" }],
    ["Bone pile", 1, 1, "heap of old bones and skulls", { tags: "undead" }],
    ["Skeleton", 1, 2, "old skeleton lying on the floor in rags", { tags: "undead dead" }],
    ["Skull pile", 1, 1, "pyramid of skulls", { tags: "undead" }],
    ["Cobwebs", 2, 2, "thick spider webs with wrapped cocoons", { tags: "spider" }],
    ["Spider egg sac", 1, 1, "white spider egg sacks in webbing", { tags: "spider" }],
    ["Well", 1, 1, "round stone well with a wooden roof and bucket seen from above", { tags: "town" }],
    ["Tombstones", 2, 1, "three weathered tombstones in a row", { tags: "graveyard grave" }],
    ["Open grave", 1, 2, "freshly dug open grave with a pile of dirt and a shovel", { tags: "graveyard" }],
    ["Mausoleum", 3, 3, "small stone mausoleum with a pointed roof seen from above", { tags: "graveyard crypt" }],
    ["Dwarven statue", 2, 2, "great stone statue of a dwarf king with a hammer, seen from above", { tags: "ironforge" }],
    ["Mine cart", 1, 1, "wooden mine cart full of ore on rails", { tags: "mine" }],
    ["Mine rails", 3, 1, "section of mine cart rails on wooden sleepers", { tags: "mine track" }],
    ["Ore vein", 1, 1, "rock with glittering copper and iron ore vein", { tags: "mine mining" }],
    ["Support beams", 2, 1, "wooden mine support beam frame", { tags: "mine" }],
  ]),
  ...group("Town and market", [
    ["Fruit stall", 2, 1, "market stall with a striped awning and crates of fruit", { tags: "market shop" }],
    ["Fish stall", 2, 1, "market stall with fish laid on ice", { tags: "market shop" }],
    ["Weapon stall", 2, 1, "market stall selling swords and shields", { tags: "market shop" }],
    ["Cloth stall", 2, 1, "market stall with bolts of coloured cloth", { tags: "market shop" }],
    ["Potion stall", 2, 1, "market stall with bottled potions in many colours", { tags: "market shop alchemy" }],
    ["Fountain", 3, 3, "round stone town fountain with a statue in the middle and clear water", { tags: "square" }],
    ["Notice board", 1, 0.5, "wooden notice board with pinned papers and wanted posters", { tags: "quest" }],
    ["Water trough", 2, 1, "wooden water trough"],
    ["Hay bales", 2, 1, "stack of rectangular hay bales", { tags: "farm" }],
    ["Haystack", 2, 2, "round haystack", { tags: "farm" }],
    ["Flower boxes", 2, 0.5, "wooden planter boxes of flowers"],
    ["Mailbox", 1, 1, "sturdy wooden post box with a rounded lid and a red flag", { tags: "post letters" }],
    ["Stocks", 1, 1, "wooden pillory stocks for punishment", { tags: "jail" }],
    ["Gallows", 3, 2, "wooden gallows platform with a noose", { tags: "execution" }],
    ["Laundry line", 3, 0.5, "washing line with hanging clothes on two posts"],
    ["Well crank", 1, 1, "stone well with a crank and rope, seen from above", { tags: "water" }],
    ["Chicken coop", 2, 1, "wooden chicken coop with chickens", { tags: "farm" }],
    ["Pig pen", 3, 2, "fenced pig pen with mud and pigs", { tags: "farm" }],
    ["Scarecrow", 1, 1, "straw scarecrow on a post with a hat", { tags: "farm" }],
    ["Pumpkin patch", 2, 2, "patch of orange pumpkins on vines", { tags: "farm" }],
    ["Woodpile", 2, 1, "long stacked woodpile against a wall"],
    ["Street sign", 1, 0.5, "hanging inn sign on an iron bracket showing a painted lion", { tags: "inn tavern" }],
    ["Statue of a hero", 2, 2, "bronze statue of a heroic knight on a stone plinth", { tags: "square" }],
  ]),
  ...group("Kitchen and tavern", [
    ["Cauldron", 1, 1, "big black iron cauldron of bubbling soup over a fire", { light: fire(0, 5) }],
    ["Stone oven", 2, 1, "stone bread oven with a fire inside", { light: fire(0, 10) }],
    ["Kegs", 2, 1, "row of ale kegs on a wooden rack with taps", { tags: "ale beer" }],
    ["Wine rack", 2, 0.5, "wooden wine rack full of bottles"],
    ["Roast boar", 1, 1, "roasted boar on a platter with an apple in its mouth", { tags: "food" }],
    ["Bread and cheese", 1, 1, "wooden board with bread loaves, cheese wheels and sausages", { tags: "food" }],
    ["Butcher block", 1, 1, "bloodied butcher block with a cleaver and cuts of meat"],
    ["Pantry shelves", 2, 0.5, "pantry shelves with jars, sacks and hanging herbs"],
    ["Drying fish rack", 2, 1, "wooden rack with fish hung to dry", { tags: "dock" }],
    ["Washtub", 1, 1, "wooden washtub with dirty dishes"],
    ["Dartboard", 1, 0.5, "dartboard on a wooden board with darts", { tags: "game" }],
    ["Card table", 1, 1, "round table with playing cards, dice and coins", { tags: "gambling game" }],
    ["Broken table", 2, 1, "smashed tavern table and broken chairs from a brawl", { tags: "brawl" }],
    ["Spilled tankards", 1, 1, "knocked-over tankards and spilled ale", { tags: "brawl" }],
  ]),
  ...group("Magic and arcane", [
    ["Arcane circle", 3, 3, "glowing blue arcane magic circle with runes etched in the floor", { light: glow(5, 10, ARCANE), tags: "ritual summoning" }],
    ["Summoning circle", 3, 3, "glowing fel green demonic summoning circle with candles", { light: glow(5, 10, FEL), key: "magenta", tags: "warlock demon ritual" }],
    ["Blood ritual circle", 3, 3, "dark red ritual circle drawn in blood with black candles", { tags: "cult" }],
    ["Arcane portal", 2, 2, "swirling blue magical portal seen from above", { light: glow(10, 10, ARCANE), tags: "mage teleport" }],
    ["Fel portal", 2, 2, "swirling green fel portal with jagged black stones around it", { light: glow(10, 10, FEL), key: "magenta", tags: "demon legion" }],
    ["Crystal ball", 1, 1, "crystal ball on a small table with a velvet cloth", { tags: "scrying fortune" }],
    ["Arcane orb pedestal", 1, 1, "stone pedestal holding a floating glowing blue orb", { light: glow(5, 10, ARCANE) }],
    ["Spellbook stand", 1, 1, "open glowing spellbook on an ornate stand", { light: glow(0, 5, ARCANE) }],
    ["Potion shelf", 2, 0.5, "shelf of glowing potions and alchemy jars", { tags: "alchemy" }],
    ["Alchemy table", 2, 1, "alchemy table with bubbling flasks, a mortar and pestle and herbs", { tags: "potion" }],
    ["Scroll pile", 1, 1, "pile of rolled parchment scrolls"],
    ["Runestone", 1, 1, "standing runestone with glowing blue runes", { light: glow(0, 10, ARCANE) }],
    ["Mana crystal", 1, 1, "floating violet mana crystal", { light: glow(5, 10, "#c79bff") }],
    ["Ritual candles", 2, 2, "circle of lit black candles", { light: fire(0, 10), tags: "cult" }],
    ["Enchanting table", 2, 1, "enchanting table with glowing runes and a rod", { light: glow(0, 5, ARCANE) }],
    ["Scrying pool", 2, 2, "shallow silver scrying pool of still glowing water", { light: glow(0, 10, MOON) }],
    ["Moonwell", 3, 3, "night elf moonwell, a round pool of glowing silver-blue water ringed with carved stone", { light: glow(15, 15, MOON), tags: "night elf darnassus" }],
    ["Demonic obelisk", 1, 1, "black jagged obelisk with green glowing runes", { light: glow(0, 10, FEL), key: "magenta", tags: "fel legion" }],
    ["Plague cauldron", 2, 2, "huge iron cauldron bubbling with sickly green plague", { light: glow(0, 10, FEL), key: "magenta", tags: "scourge undead" }],
    ["Soul cage", 1, 1, "iron cage holding a glowing blue spirit", { light: glow(0, 5, ARCANE), tags: "undead" }],
    ["Holy shrine", 1, 1, "small shrine of the Light with a golden sunburst and candles", { light: glow(5, 5, HOLY), tags: "church paladin" }],
    ["Meeting stone", 1, 1, "ancient carved summoning stone with a glowing crystal", { light: glow(0, 5, ARCANE), tags: "summon" }],
  ]),
  ...group("Ships and docks", [
    ["Rowboat", 1, 3, "wooden rowboat with two oars"],
    ["Anchor", 1, 1, "heavy iron ship's anchor with chain"],
    ["Ship's wheel", 1, 1, "wooden ship's wheel on a stand"],
    ["Rope coil", 1, 1, "big coil of thick ship's rope"],
    ["Fishing net", 2, 2, "spread fishing net with floats"],
    ["Lobster traps", 1, 1, "stacked wooden lobster traps"],
    ["Cargo net", 2, 2, "cargo net bundle of crates and sacks"],
    ["Gangplank", 1, 3, "wooden gangplank with cleats"],
    ["Dock pilings", 1, 1, "cluster of wooden dock pilings wrapped with rope"],
    ["Mast base", 1, 1, "base of a ship's mast with ropes tied around it"],
    ["Ship cannon", 1, 2, "black iron ship cannon on a wooden carriage", { tags: "pirate" }],
    ["Ship's bell", 1, 1, "brass ship's bell on a wooden frame"],
    ["Sail canvas", 2, 2, "folded heap of white sail canvas"],
    ["Buoy", 1, 1, "red and white floating buoy"],
    ["Barrels of fish", 1, 1, "open barrels full of silver fish"],
    ["Pier section", 4, 2, "section of wooden pier planks", { tags: "dock" }],
  ]),
  ...group("Barricades and fences", [
    ["Wooden barricade", 2, 1, "barricade of overturned tables and planks"],
    ["Spiked barricade", 2, 1, "barricade of sharpened wooden stakes", { tags: "cheval de frise" }],
    ["Sandbags", 2, 1, "low wall of stacked sandbags"],
    ["Wooden fence", 3, 0.5, "rustic wooden rail fence", { tags: "farm" }],
    ["Picket fence", 3, 0.5, "white wooden picket fence"],
    ["Stone wall", 3, 0.5, "low dry-stone wall", { tags: "farm" }],
    ["Hedge", 3, 1, "trimmed green hedge", M],
    ["Palisade wall", 3, 0.5, "wall of sharpened upright logs", { tags: "fort" }],
    ["Iron fence", 3, 0.5, "wrought iron spiked fence", { tags: "graveyard" }],
    ["Ruined wall", 3, 1, "crumbling section of old stone wall", { tags: "ruins" }],
    ["Brick wall", 3, 0.5, "section of red brick wall"],
    ["Wall corner", 2, 2, "L-shaped stone wall corner section"],
  ]),
  ...group("Battlefield", [
    ["Fallen soldier", 1, 2, "fallen human soldier in armour lying still on the ground", { tags: "body dead" }],
    ["Fallen orc", 1, 2, "fallen orc warrior lying still on the ground", { tags: "body dead" }],
    ["Bloodstain", 1, 1, "dark red bloodstain splatter on the ground", { tags: "blood" }],
    ["Blood pool", 2, 1, "pool of dark red blood", { tags: "blood" }],
    ["Scorch mark", 2, 2, "black scorch mark and ash on the ground from fire", { tags: "burn" }],
    ["Crater", 2, 2, "small blast crater in the ground with scorched earth", { tags: "explosion" }],
    ["Arrows in the ground", 1, 1, "cluster of arrows stuck in the ground"],
    ["Ice patch", 2, 2, "slick patch of frozen ice on the ground", { tags: "frost spell" }],
    ["Web patch", 2, 2, "sticky spider web stretched across the ground", { tags: "spell" }],
    ["Smoke cloud", 2, 2, "puff of thick grey smoke"],
    ["Dead boar", 1, 2, "dead wild boar lying on its side", { tags: "hunt" }],
    ["Wolf carcass", 1, 2, "dead grey wolf lying on its side", { tags: "hunt" }],
    ["Broken siege engine", 3, 2, "wrecked and burnt wooden catapult", { tags: "war" }],
    ["Abandoned camp", 2, 2, "scattered remains of a camp: torn bedroll, overturned pot, ashes", { tags: "ambush" }],
  ]),
  ...group("Alliance and Horde", [
    ["Alliance banner", 1, 1, "blue and gold banner with a golden lion head on a standing pole", { tags: "stormwind flag" }],
    ["Horde banner", 1, 1, "red and black banner with a black horde emblem on a spiked pole", { tags: "orgrimmar flag" }],
    ["Lion statue", 2, 2, "white stone lion statue, seen from above", { tags: "stormwind" }],
    ["Orc war drum", 1, 1, "huge orc war drum of stretched hide with bone drumsticks", { tags: "horde" }],
    ["Orc hut", 3, 3, "round orc hut with a spiked hide roof seen from above", { tags: "horde durotar" }],
    ["Tauren totem", 1, 1, "carved and painted tauren totem pole with feathers, seen from above", { tags: "horde mulgore" }],
    ["Troll tiki mask", 1, 1, "troll tiki totem with a carved mask and voodoo charms", { tags: "horde darkspear voodoo" }],
    ["Troll hut", 3, 3, "troll hut of bamboo and straw thatch seen from above", { tags: "horde" }],
    ["Kodo skull", 2, 2, "giant kodo skull with horns", { tags: "barrens bones" }],
    ["Night elf lantern post", 1, 1, "curving night elf lantern post glowing purple", { light: glow(15, 15, "#c79bff"), tags: "alliance ashenvale" }],
    ["Dwarven forge", 2, 2, "dwarven forge of stone and iron glowing with molten metal", { light: fire(10, 10), tags: "ironforge smith" }],
    ["Dwarven keg", 1, 1, "big dwarven ale keg with a carved face", { tags: "ironforge" }],
    ["Gnomish contraption", 1, 1, "strange gnome machine of cogs, pipes and a whistle", { tags: "gnome" }],
    ["Forsaken plague barrel", 1, 1, "barrel leaking green plague with a skull mark", { key: "magenta", tags: "undercity undead" }],
    ["Scourge banner", 1, 1, "tattered dark banner of the undead scourge with a skull emblem", { tags: "undead" }],
    ["Burning Blade altar", 2, 1, "dark altar with a burning blade emblem and green fire", { light: glow(0, 10, FEL), key: "magenta", tags: "cult" }],
    ["Defias crates", 2, 1, "crates stamped with a red skull and stolen goods", { tags: "bandit defias" }],
    ["Quilboar bramble", 2, 2, "thorny quilboar bramble wall with tusks", { tags: "razorfen" }],
    ["Murloc hut", 2, 2, "murloc hut of driftwood and seaweed", { tags: "murloc coast" }],
    ["Kobold candles", 1, 1, "kobold candle helmet and a pile of melted candles", { light: fire(0, 5), tags: "kobold mine" }],
    ["Flight master's roost", 2, 2, "flight master's perch with a feeding trough", { tags: "gryphon wyvern" }],
    ["Gryphon", 2, 2, "golden gryphon with spread wings seen from directly above", { tags: "flight mount alliance" }],
    ["Wyvern", 2, 2, "wyvern with leathery wings and a scorpion tail seen from directly above", { tags: "flight mount horde" }],
  ]),
  ...group("Goblins, gnomes and others", [
    ["Goblin shredder", 2, 2, "goblin shredder mech with saw blades seen from above", { tags: "machine" }],
    ["Goblin rocket", 1, 2, "goblin rocket with fins and a smoking fuse", { tags: "explosive" }],
    ["Gyrocopter", 2, 2, "gnome gyrocopter with a big rotor seen from above", { tags: "flying machine" }],
    ["Steam tank", 2, 3, "riveted steam tank with a cannon seen from above", { tags: "machine siege" }],
    ["Oil derrick", 2, 2, "goblin oil derrick with a pump and oil puddle seen from above", { tags: "venture" }],
    ["Goblin vending machine", 1, 1, "goblin vending machine with coins and a crank", { tags: "shop" }],
    ["Rusty pipes", 3, 1, "bundle of rusty pipes with a leaking valve", { tags: "machine" }],
    ["Cogs and scrap", 1, 1, "pile of brass cogs, springs and scrap metal", { tags: "gnome junk" }],
    ["Dragon egg", 1, 1, "large scaled dragon egg in a nest", { tags: "dragon" }],
    ["Dragon skeleton", 4, 3, "huge dragon skeleton lying in the dirt seen from above", { tags: "bones" }],
    ["Harpy nest", 2, 2, "big harpy nest of sticks with feathers and bones", { tags: "harpy" }],
    ["Spider queen web", 3, 3, "huge spider web with wrapped bodies", { tags: "spider" }],
    ["Ogre cauldron", 2, 2, "huge crude ogre cooking pot with bones", { tags: "ogre" }],
    ["Gnoll camp totem", 1, 1, "gnoll war totem of sticks, skulls and rags", { tags: "gnoll" }],
    ["Centaur drum", 1, 1, "centaur war drum painted with tribal patterns", { tags: "centaur desolace" }],
    // Not painted yet (the OpenAI key reached its spend limit): ["Naga coral", 2, 2, "glowing teal coral formation", { light: glow(0, 5, "#6af0e0"), tags: "naga sea" }],
  ]),
];

export const PROP_CATEGORIES: PropCategory[] = [...new Set(PROPS.map((p) => p.category))];
export const prop = (id: string): Prop | undefined => PROPS.find((p) => p.id === id);

/** The picture for a prop, as a token image ("art:" pictures ship with the app). */
export const propImage = (id: string) => `art:props/${id}`;

/** Props whose name, category or tags match every word of a search. */
export function searchProps(q: string): Prop[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return PROPS;
  return PROPS.filter((p) => {
    const hay = `${p.name} ${p.category} ${p.tags ?? ""} ${p.door ? "door" : ""} ${p.trap ? "trap" : ""} ${p.light ? "light" : ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** An angle in degrees, 0 to 360, snapped to 15° steps unless free. */
export function snapAngle(deg: number, free = false): number {
  const d = free ? Math.round(deg * 10) : Math.round(deg / 15) * 150; // tenths of a degree
  return (((d % 3600) + 3600) % 3600) / 10;
}

/**
 * The door a door prop puts in the walls: along its length through its middle, turned with it. A placed prop's x, y
 * is its top-left corner (unturned), w × h its size, and it turns about its centre.
 */
export function propDoorLine(t: { x: number; y: number; w?: number; h?: number; rotation?: number }): { a: { x: number; y: number }; b: { x: number; y: number } } {
  const w = t.w ?? 1, h = t.h ?? 1;
  const c = { x: t.x + w / 2, y: t.y + h / 2 };
  const r = ((t.rotation ?? 0) * Math.PI) / 180;
  const dx = (Math.cos(r) * w) / 2, dy = (Math.sin(r) * w) / 2;
  const q = (n: number) => Math.round(n * 100) / 100;
  return { a: { x: q(c.x - dx), y: q(c.y - dy) }, b: { x: q(c.x + dx), y: q(c.y + dy) } };
}
