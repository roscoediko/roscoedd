// The Defias Brotherhood's pictures: a battle map for each fight, a picture for each handout. The prompts are
// written here, next to the plan, so the art and the adventure stay in step; tools/art/jobs.mts turns them
// into jobs and app/data/campaigns/defias-brotherhood/ holds the results.

export interface PlanMap {
  id: string;
  title: string;
  /** What's on the map, for the painter (top down, no creatures). */
  scene: string;
  /** Where the heroes come in and where the foes wait, in squares on a 24 × 16 grid. */
  party: { x: number; y: number };
  foes: { x: number; y: number };
}

export const MAP_COLS = 24, MAP_ROWS = 16;

export const DEFIAS_MAPS: PlanMap[] = [
  { id: "northshire-treeline", title: "The Northshire treeline", party: { x: 4, y: 12 }, foes: { x: 18, y: 4 },
    scene: "a sunlit forest edge in a green northern valley: a dirt path curving from the lower left, a meadow of tall grass and wildflowers, a line of tall pines and oaks across the top with deep shade beneath, a fallen log, a few boulders, a wolf den hollow under roots in the upper right with gnawed bones" },
  { id: "northshire-vineyard", title: "The Northshire vineyards", party: { x: 3, y: 8 }, foes: { x: 19, y: 8 },
    scene: "an abbey vineyard on a gentle slope: long straight rows of grapevines on wooden trellises running left to right with narrow grass lanes between them, a small stone press-house with a slate roof in one corner, stacked wine barrels and baskets of grapes, a low drystone wall along the bottom edge, a cart track" },
  { id: "fargodeep-mouth", title: "Fargodeep Mine entrance", party: { x: 3, y: 13 }, foes: { x: 17, y: 5 },
    scene: "the mouth of a small copper mine in a grassy hillside: timber-framed entrance on the right leading into a rocky tunnel two squares wide, spoil heaps, a broken ore cart on rails, a wooden shed with picks and shovels, kobold candle stubs stuck on rocks, scrubby grass and stones outside on the left" },
  { id: "fargodeep-hoard", title: "Goldtooth's hoard", party: { x: 3, y: 8 }, foes: { x: 19, y: 8 },
    scene: "a low natural cavern at the bottom of a mine: rough rock walls, timber supports, a narrow tunnel entering on the left, dozens of melted candles on ledges giving warm pools of light, a heap of copper ore and a small pile of gold coins and trinkets on the right, puddles, rubble, a collapsed rail line" },
  { id: "riverpaw-farm", title: "The burning farm", party: { x: 3, y: 13 }, foes: { x: 16, y: 6 },
    scene: "a small farmstead in rolling green country: a thatched farmhouse with its roof on fire and smoke, a wooden barn, a fenced pumpkin patch, a well, a haystack, scattered tools and an overturned cart, a dark treeline along the top edge where archers could hide" },
  { id: "ragemaw-camp", title: "Ragemaw's camp", party: { x: 3, y: 12 }, foes: { x: 18, y: 5 },
    scene: "a gnoll war camp in a forest clearing: a large crude hide tent with bones on its poles in the upper right, smaller lean-tos, a central fire pit with a spit, a palisade of sharpened stakes with a gap for a gate on the left, crates and stolen sacks, a strongbox inside the big tent" },
  { id: "azora-tower", title: "The Tower of Azora at night", party: { x: 3, y: 12 }, foes: { x: 16, y: 6 },
    scene: "the grounds of a slender mage tower at night: the round stone base of the tower in the upper right with a lit arched library window, a garden of hedges and stone benches, a gravel path, a low wall with an iron gate on the left, moonlight and soft violet arcane glow, lantern light from the window" },
  { id: "jasperlode-nest", title: "Mother Fang's nest", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "the lower shaft of an abandoned mine choked with thick white spider webs: rock walls, a tunnel entering on the left, sagging timber supports, cocooned shapes hanging, egg sacs, broken mine carts, webs stretched across much of the floor, a vertical shaft opening in the ceiling area shown as a dark hole" },
  { id: "westfall-furrows", title: "The burned field", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a wide dry farm field in late autumn: long ploughed furrows of dusty golden soil, a burned patch of black stubble, a lone scarecrow, a broken wagon wheel, a windmill base at the edge, scattered haybales, a dirt track along the bottom edge" },
  { id: "sentinel-road", title: "The Sentinel Hill road", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a dusty dirt road winding across golden grassland from left to right, a rocky outcrop and a dead tree on one side, tall dry grass and scrub where ambushers could hide, a wooden milestone, a ditch, a small abandoned shack" },
  { id: "longshore-tide", title: "Longshore at low tide", party: { x: 3, y: 6 }, foes: { x: 18, y: 10 },
    scene: "a sandy coastline at low tide: pale sand in the upper left, wet dark sand, tide pools and kelp, rocky reefs, a cluster of murloc huts made of driftwood and reeds on the right, shallow sea water along the bottom right edge" },
  { id: "gold-coast-quarry", title: "The Gold Coast Quarry", party: { x: 3, y: 13 }, foes: { x: 17, y: 5 },
    scene: "an open stone quarry: stepped grey rock terraces, cut stone blocks, a wooden crane with a rope and pulley, a foreman's wooden shack, piles of rubble, a dirt ramp down from the lower left, scaffolding against the quarry wall" },
  { id: "moonbrook-square", title: "Moonbrook square", party: { x: 3, y: 12 }, foes: { x: 17, y: 6 },
    scene: "the square of a ruined, half-abandoned village: cobblestones with weeds, a dry stone fountain in the middle, broken market stalls, crumbling stone houses with fallen roofs around the edges, red bandanas on a line, crates and barrels, a dark alley" },
  { id: "moonbrook-hall", title: "The old town hall", party: { x: 3, y: 13 }, foes: { x: 17, y: 5 },
    scene: "the inside of an old stone town hall seen from above with the roof removed: a main hall with long tables and benches, a hearth, a holding cell with iron bars in one corner, a staircase going up, doors, scattered papers and maps, candlelight" },
  { id: "deadmines-tunnels", title: "The mine tunnels", party: { x: 2, y: 8 }, foes: { x: 19, y: 8 },
    scene: "a long mine tunnel two to three squares wide running left to right with a side branch: rough rock walls, timber supports, mine-cart rails along the floor with ore carts, lanterns on hooks, a pile of pickaxes, a small side chamber" },
  { id: "deadmines-gallery", title: "The main gallery", party: { x: 3, y: 12 }, foes: { x: 16, y: 5 },
    scene: "a huge underground gallery in a mine: a wide cavern floor, timber platforms and ladders, a big wooden table set with an ogre-sized feast of meat and bread, ore piles, lanterns, a rope lift, tunnels leading off" },
  { id: "deadmines-foundry", title: "The goblin foundry", party: { x: 3, y: 12 }, foes: { x: 16, y: 5 },
    scene: "a smoky goblin foundry in a cavern: glowing orange channels of molten metal running across the stone floor, a big smelting furnace, crucibles on chains, anvils, gears and machine parts, iron walkways bridging the channels, a parked mechanical shredder bay" },
  { id: "ironclad-cove", title: "Ironclad Cove", party: { x: 3, y: 8 }, foes: { x: 17, y: 8 },
    scene: "a vast sea cave with a hidden harbour: a rocky stone quay on the left, a long wooden gangplank, and a large three-masted pirate ship moored in dark green water on the right, its wooden deck seen from above with masts, ropes, hatches and cannons along the rails, crates on the quay" },
  { id: "ship-deck", title: "The deck of the Defias ship", party: { x: 3, y: 8 }, foes: { x: 17, y: 8 },
    scene: "the main deck of a large wooden warship seen from directly above, filling the map from left to right: planked deck, three mast bases, coiled ropes, cannons along both rails, open hatches to the decks below, a raised quarterdeck with the ship's wheel on the right, lanterns" },
];

/** Which map each fight is played on. */
export const DEFIAS_ENCOUNTER_MAPS: Record<string, string> = {
  "ns-wolves": "northshire-treeline", "ns-vermin": "northshire-vineyard", "ns-watchers": "northshire-vineyard",
  "gs-fargodeep": "fargodeep-mouth", "gs-goldtooth": "fargodeep-hoard", "gs-riverpaw": "riverpaw-farm", "gs-ragemaw": "ragemaw-camp",
  "gs-azora": "azora-tower", "gs-motherfang": "jasperlode-nest",
  "wf-golems": "westfall-furrows", "wf-footpads": "sentinel-road", "wf-murkeye": "longshore-tide", "wf-ironjaw": "gold-coast-quarry",
  "wf-overseers": "moonbrook-square", "wf-hall": "moonbrook-hall",
  "dm-tunnels": "deadmines-tunnels", "dm-krogg": "deadmines-gallery", "dm-foundry": "deadmines-foundry", "dm-cove": "ironclad-cove", "dm-vancleef": "ship-deck",
};

/** A picture for each handout (no writing in the picture: the handout's text carries the words). */
export const DEFIAS_HANDOUT_ART: Record<string, string> = {
  "vineyard-map": "a hand-drawn map on rough, greasy, folded paper lying on a wooden table: a road winding from an abbey to a village, a stream with a ford, an old mill, and three ink crosses marked along the road, drawn with simple pictures and no writing",
  silver: "a small heavy iron strongbox with its lid open on a table, full of bright new silver coins, a folded scrap of parchment tucked inside, and a compass-and-square mason's mark scratched into the lid",
  "sewer-map": "an old brittle vellum survey of the drains, canals and cellars beneath a great stone city, drawn as an architect's plan with fine lines and arrows, one passage circled in fresh ink, no writing",
  song: "a smoky village tavern at night seen from inside: tired stonemasons in work clothes raising tankards and singing together around a long table by the hearth, a lute player, warm candlelight",
  cipher: "a narrow strip of parchment covered in rows of small hand-written numbers in groups of three, lying on dark wood beside a candle, with a single letter V as a wax-sealed initial, the numbers too small to read",
  decoded: "a parchment of orders lying unfolded beside a cipher key and a quill, on a rough table in a ruined farmhouse, dim lamplight, the writing too small to read",
  "wanted-ironjaw": "a weathered wanted poster nailed to a wooden post, showing a sketched portrait of a scarred, brutish bandit with an iron jaw guard, torn edges, no readable words",
  "vancleef-letter": "a letter of heavy cream paper folded twice with a plain red wax seal broken open, lying on a dark ship's chart table beside a cutlass and a red bandana, lamplight",
};

/** The look of the villains who aren't in the Bestiary, for their tokens. */
export const DEFIAS_VILLAINS: Record<string, string> = {
  krogg: "Krogg, a huge one-headed ogre mine foreman with grey-green skin, a leather apron, a giant iron-bound club and a ring of keys on his belt",
  "fizzwicks-shredder": "a goblin-built two-legged lumber shredder mech of riveted iron with saw blades for arms and a smoking exhaust stack, a small green goblin pilot in goggles in the open cockpit",
  "captain-greyhook": "Captain Greyhook, a grizzled human pirate captain with a grey beard, a long coat, a tricorn hat, an iron hook for a left hand and a cutlass",
  "edwin-vancleef": "Edwin VanCleef, the masked human leader of the Defias Brotherhood: a red cloth mask over the lower face, a dark hooded leather coat with red trim, and a cutlass in each hand",
};
