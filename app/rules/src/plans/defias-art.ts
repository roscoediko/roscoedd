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

/** A planned campaign's art: battle maps (and which fight uses which), handout pictures, villain looks, read-aloud text. */
export interface PlanArt {
  maps: PlanMap[];
  /** Fight id → map id. */
  encounterMaps: Record<string, string>;
  /** Handout id → what its picture shows. */
  handouts: Record<string, string>;
  /** Named villain (slug of its name) → its look, for its token. */
  villains: Record<string, string>;
  /** Chapter id or fight id → text to read aloud. */
  readAloud: Record<string, string>;
}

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

/** Boxed text to read aloud: as each chapter opens, and as each fight begins. Second person, present tense, short. */
export const DEFIAS_READ_ALOUD: Record<string, string> = {
  // Chapters
  northshire: "Bells ring across Northshire Valley as the morning mist lifts from the vineyards. Novices hurry between the abbey's grey walls, and somewhere past the treeline a wolf howls in broad daylight. Brother Aldous meets you at the gate with a worried smile: \"You're the ones the Marshal sent? Good. We've had visitors in the vines, and they weren't here for the grapes.\"",
  goldshire: "The road south brings you to Goldshire: a crossroads, a smithy, and the Lion's Pride Inn, loud with farmers and off-duty guards. Everyone has a story about the kobolds in Fargodeep, the gnolls in the hills, or the red-masked men seen on the Westfall road. Marshal Dughan looks like he hasn't slept in a week.",
  stormwind: "Stormwind rises white and gold over the canals, rebuilt stone by stone after the war. The guards wear new tabards; the stonemasons who built the walls wear old coats. In the Trade District, a tavern song about unpaid wages stops when the City Watch walks past.",
  westfall: "West of Elwynn the green gives way to gold: dry fields, empty farmhouses, and windmills turning over nothing. Harvest golems stride through the furrows with no one left to command them. At Sentinel Hill, the People's Militia flies a patched flag, and Gryan Stoutmantle sizes you up before he says a word.",
  deadmines: "Moonbrook is a ghost town by daylight. Beneath the old smithy, a shaft drops into the Deadmines, and from somewhere far below comes the ring of hammers, the hiss of a furnace, and the creak of timbers that sound, impossibly, like a ship.",
  // Fights
  "ns-wolves": "The birdsong stops. Between the pines, grey shapes pace in and out of the shadows, lean and hungry, their eyes fixed on you. The biggest one lowers its head and growls.",
  "ns-vermin": "Candlelight bobs between the vine rows, a dozen tiny flames at knee height. \"You no take candle!\" squeaks a voice, and the vines rustle as the kobolds rush you.",
  "ns-watchers": "Dusk turns the vineyard grey. Three figures in red bandanas crouch by the press-house, one folding a scrap of paper into his coat. They see you. Knives come out.",
  "gs-fargodeep": "The mine mouth breathes cold air and the smell of tallow. Picks scrape on stone inside, then stop. Small shapes pour out of the dark with their candles flaring.",
  "gs-goldtooth": "At the bottom of the mine, a cavern glitters with copper ore and stolen coins. Atop the heap squats a kobold with a gold tooth and a fistful of hot candle wax, shrieking orders at his diggers.",
  "gs-riverpaw": "Smoke rolls across the fields. A farmhouse burns, and hyena-headed gnolls loot the barn while their archers watch from the treeline. One of them points at you and barks a laugh.",
  "gs-ragemaw": "The gnoll camp stinks of smoke and rot. Bones hang from the tent poles. From the largest tent steps Ragemaw, scarred and grinning, his guards fanning out around him.",
  "gs-azora": "Moonlight silvers the tower's stones. A window glows violet on the library floor, and below it two robed figures murmur over a stolen book while their thug keeps watch by the gate.",
  "gs-motherfang": "Webs choke the lower shaft, thick as sailcloth, heavy with wrapped shapes. Something large shifts in the dark above you, and a rain of dust falls from the ceiling.",
  "wf-golems": "The burned field is quiet except for a heavy, rhythmic crunch. Harvest golems stride through the furrows, scythe-arms swinging, their old orders long forgotten. They turn toward you as one.",
  "wf-footpads": "The road bends past a rocky outcrop. The grass moves against the wind. Red masks rise out of the ditch on both sides, and a voice calls, \"Purses on the ground, and you walk away.\"",
  "wf-murkeye": "The tide is out, and the shore is a maze of pools and reefs. Murlocs gurgle among the driftwood huts, and from the largest one shuffles an ancient, one-eyed murloc leaning on a coral staff.",
  "wf-ironjaw": "Stone dust hangs in the quarry air. Ironjaw stands on a cut block above his enforcers, tapping a ledger against his iron-plated jaw. \"You must be the ones who don't pay,\" he says.",
  "wf-overseers": "Moonbrook's square is full of crates and red bandanas. Overseers bark orders at laborers loading carts. One of them clutches a strip of parchment closer as you step out of the alley.",
  "wf-hall": "Lamplight leaks through the town hall's shutters. Inside, guards play dice by the cells, and footsteps pace upstairs. Somewhere a prisoner coughs.",
  "dm-tunnels": "The tunnel narrows to a cart track lit by swinging lanterns. Laborers in red bandanas look up from their picks, then reach for them in a different way.",
  "dm-krogg": "The gallery opens into a great cavern, and at a table set for a giant sits Krogg the ogre, mid-bite. He wipes his mouth on his apron, picks up a club the size of a tree, and stands.",
  "dm-foundry": "Heat slams into you. Channels of molten metal glow across the floor, and in the middle of it all, a goblin in goggles cackles from the cockpit of a clanking shredder, its saws whining to full speed.",
  "dm-cove": "The tunnel ends in a cavern so large it has its own weather. In the dark water floats a warship, fully rigged, cannon ports open. Pirates on the deck shout the alarm.",
  "dm-vancleef": "On the quarterdeck stands a masked figure in a long coat, a cutlass in each hand. \"So you're the ones who've been tearing up my Brotherhood,\" says Edwin VanCleef. \"Stormwind's lords sent you, I suppose. They always send someone else.\"",
};

/** The Defias Brotherhood's pictures and boxed text, in the shape every plan's art takes. */
export const DEFIAS_ART: PlanArt = { maps: DEFIAS_MAPS, encounterMaps: DEFIAS_ENCOUNTER_MAPS, handouts: DEFIAS_HANDOUT_ART, villains: DEFIAS_VILLAINS, readAloud: DEFIAS_READ_ALOUD };
