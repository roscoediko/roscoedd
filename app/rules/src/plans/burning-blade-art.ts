// The Burning Blade's pictures: a battle map for each fight, a picture for each handout, the villains' looks and the
// boxed text to read aloud. The prompts are written here, next to the plan, so the art and the adventure stay in step;
// tools/art/jobs.mts turns them into jobs and app/data/campaigns/burning-blade/ holds the results.

import { MAP_COLS, MAP_ROWS, type PlanArt, type PlanMap } from "./defias-art";

export const BURNING_BLADE_MAPS: PlanMap[] = [
  { id: "valley-den", title: "The Den's grounds", party: { x: 4, y: 12 }, foes: { x: 18, y: 5 },
    scene: "a dry red-earth valley floor in a desert canyon: the edge of a large orcish hut of hide and timber with curved spikes in the lower left, a dusty training ground with a straw target dummy, scattered red boulders, scrubby thorn bushes and cactus, a boar wallow of cracked mud in the upper right, a few bleached bones" },
  { id: "valley-ridge", title: "The imps' ridge", party: { x: 3, y: 13 }, foes: { x: 17, y: 4 },
    scene: "a rocky red ridge above a desert valley: a winding goat path from the lower left, jagged sandstone outcrops, scorch marks and small patches of green flame on the rocks, a dark cave mouth in the upper right framed by spiky rock, a dropped basket of cactus apples spilled on the path" },
  { id: "coven-cave", title: "The coven cave", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "the inside of a small red sandstone cave: a narrow entrance passage on the left opening into a round chamber, a ring of melted green candles on the floor around a shallow pool lit with eerie green light, a crude altar stone with a curved knife, bedrolls and crates against the walls, a ritual circle scratched into the floor" },
  { id: "scorpid-flats", title: "The scorpid flats", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a cracked red desert flat crossed by a dusty road from left to right: a broken-down wooden handcart with a spilled load of firewood in the middle of the road, low termite-like rock mounds, thorn scrub, sun-bleached animal skulls, a shallow dry gully along the top edge" },
  { id: "skull-rock", title: "Skull Rock", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a rocky hollow in front of a huge red rock formation shaped vaguely like a skull with two dark cave openings for eyes in the upper right: sandstone boulders, a cult campfire with green flames, hide tents, crates and barrels, iron cages, tattered red banners with a flaming blade emblem on poles, a path entering from the lower left" },
  { id: "tiragarde-boathouse", title: "The Tiragarde boathouse", party: { x: 3, y: 4 }, foes: { x: 17, y: 11 },
    scene: "a rocky beach at night below a stone fortress wall: pale sand and rocks in the upper left, an old wooden boathouse with a sagging roof in the middle right, a short wooden jetty running into dark sea water along the bottom edge with a rowboat tied to it, lanterns, stacked crates and coils of rope, a stone stair climbing toward the keep along the top right" },
  { id: "dustwind-cave", title: "Dustwind Cave", party: { x: 2, y: 8 }, foes: { x: 19, y: 8 },
    scene: "a dusty desert cave with a long winding passage from the left widening into a back chamber on the right: wind-carved red rock walls, drifts of red sand, green candles on ledges, a warlock's study with a rough desk piled with papers and scrolls, a small summoning circle drawn in chalk, imp-sized nests of rags, a bookcase of bones" },
  { id: "razormane-grounds", title: "The Razormane grounds", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a quilboar war camp in red badlands: huge curving thorny bramble walls forming a rough enclosure, crude huts made of hide and tusks, a big bonfire with a faint green tinge in the middle, a raised mound of earth and bones with a warlord's throne of tusks in the upper right, spears stuck in the ground, piles of stolen grain sacks" },
  { id: "crossroads-gate", title: "The Crossroads gate", party: { x: 16, y: 5 }, foes: { x: 4, y: 12 },
    scene: "the outside of a wooden orcish palisade fort in yellow savanna grass: a spiked log wall with a gate and a watchtower along the top and upper right, animal pens of rough fencing below the wall, a hay pile, a crossroads of dirt tracks meeting in the middle, tall yellow grass and a thorny acacia tree in the lower left" },
  { id: "gold-road", title: "The Southern Gold Road", party: { x: 3, y: 4 }, foes: { x: 15, y: 10 },
    scene: "a wide dirt road crossing yellow savanna grassland at night from the upper left to the lower right: a large covered goblin wagon with iron-banded wheels and stacked wooden casks stopped in the road, two dead campfires, termite mounds, a dry riverbed with smooth stones along one side, thorny acacia trees, moonlight" },
  { id: "kolkar-camp", title: "The Kolkar camp", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a centaur war camp on open savanna: large conical hide tents painted with crude symbols, a huge central tent in the upper right with horse-skull totems, a ring of standing stones, trampled grass and hoof prints, racks of spears and bows, a smoking firepit with a faint green glow, scattered bones and saddlebags" },
  { id: "ratchet-wreck", title: "Quickfuse's wreck", party: { x: 3, y: 8 }, foes: { x: 17, y: 8 },
    scene: "a wrecked wooden ship beached on its side on a sandy cove at low tide: the broken hull and tilted deck seen from above filling the right half, a gangplank of loose boards, crates and barrels of contraband, goblin machinery and coils of fuse wire on the deck, wet sand and tide pools on the left, shallow sea along the bottom edge" },
  { id: "cleft-tunnels", title: "Tunnels under the Cleft", party: { x: 2, y: 8 }, foes: { x: 19, y: 8 },
    scene: "narrow underground tunnels cut into dark red rock beneath a city: a passage two squares wide running left to right with a side branch and a small round chamber, rough stone steps, iron sconces with green flames, old wooden doors, cult graffiti of a flaming blade painted on the walls, discarded crates" },
  { id: "storehouse-cellar", title: "The storehouse cellar", party: { x: 3, y: 13 }, foes: { x: 17, y: 5 },
    scene: "a large stone cellar beneath a storehouse: rows of wooden crates and barrels in long stacks, sacks of grain, a wooden stair coming down in the lower left, a hidden doorway into a dark rough tunnel in the upper right, several casks leaking a green gritty powder, lanterns on hooks, a quartermaster's desk with ledgers" },
  { id: "ragefire-warrens", title: "The trogg warrens", party: { x: 2, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a low volcanic cave system: dark basalt walls glowing with cracks of orange, low tunnels opening into a lumpy cavern, heaps of gnawed bones and rubble, crude trogg nests of rags and stones, a narrow channel of glowing lava running along the top edge, a raised rocky ledge in the right side" },
  { id: "searing-camp", title: "The Searing Blade camp", party: { x: 3, y: 12 }, foes: { x: 16, y: 5 },
    scene: "a cult camp on a black rock shore beside a lake of molten lava filling the top edge: dark red tents, a stone grinding mill and forge, stacked barrels and crates, sacks of green powder, iron cages, a ritual banner pole with a flaming blade emblem, a narrow path winding in from the lower left" },
  { id: "hungering-gate", title: "The Hungering Gate", party: { x: 3, y: 8 }, foes: { x: 17, y: 8 },
    scene: "a vast volcanic cavern: a large circular pool of swirling green fire on the right side, a ring of nine iron braziers burning with green flame around it, heavy iron chains anchored into the rock and running into the pool, cracked black stone floor with glowing orange fissures, a broad ledge entering on the left" },
  { id: "ragefire-sanctum", title: "Zharvok's sanctum", party: { x: 3, y: 12 }, foes: { x: 17, y: 4 },
    scene: "a cult sanctum carved into black volcanic rock: a wide stair rising from the lower left to a raised dais in the upper right with a stone throne and a lectern holding a large black book, pillars carved as flaming blades, channels of lava along the walls, red and black banners, a summoning circle inlaid in the floor before the dais" },
];

// Every spot must be on the 24 × 16 grid.
for (const m of BURNING_BLADE_MAPS) for (const p of [m.party, m.foes]) if (p.x < 0 || p.y < 0 || p.x >= MAP_COLS || p.y >= MAP_ROWS) throw new Error(`${m.id}: a spot is off the map`);

/** Which map each fight is played on. */
export const BURNING_BLADE_ENCOUNTER_MAPS: Record<string, string> = {
  "vt-boars": "valley-den", "vt-familiars": "valley-ridge", "vt-coven": "coven-cave",
  "dur-scorpids": "scorpid-flats", "dur-skullrock": "skull-rock", "dur-tiragarde": "tiragarde-boathouse", "dur-gazzuz": "dustwind-cave", "dur-razormane": "razormane-grounds",
  "bar-crossroads": "crossroads-gate", "bar-caravan": "gold-road", "bar-kolkar": "kolkar-camp", "bar-kolkanis": "kolkar-camp", "bar-ratchet": "ratchet-wreck",
  "org-cleft": "cleft-tunnels", "org-traitor": "storehouse-cellar",
  "rfc-troggs": "ragefire-warrens", "rfc-chieftain": "ragefire-warrens", "rfc-camp": "searing-camp", "rfc-gate": "hungering-gate", "rfc-zharvok": "ragefire-sanctum",
};

/** A picture for each handout (no writing in the picture: the handout's text carries the words). */
export const BURNING_BLADE_HANDOUT_ART: Record<string, string> = {
  "iron-sigil": "a flat black iron token shaped like a curved blade wreathed in flame, lying on red sand beside a burned-out green candle stub, faint heat shimmer above it, a leather cord threaded through a hole at its base",
  "demonic-letter": "a sheet of thin dark-red vellum covered in jagged, glowing, unreadable runic marks, lying on a cave floor among melted green candles, a faint green haze rising from the page",
  "gazzuz-letters": "a bundle of folded letters tied with red cord on a rough cave desk, some sealed with black wax stamped with a ring of small marks around an eye, an inkpot, a quill and a small sleeping imp curled beside them, the writing too small to read",
  "red-city-map": "a large sheet of oiled paper unrolled on a ship's table under a lantern, showing a hand-drawn bird's-eye plan of a canyon city with gates, towers and winding valleys, small ink marks beside each gate, one building circled, a brass spyglass weighing down a corner, no readable writing",
  "ratchet-ledger": "a goblin account book bound in oilskin lying open on a crate in a ship's hold, pages crowded with tiny unreadable numbers, a stamped red wax seal of a door crossed by two axes on the last page, a cigar smouldering in a tin beside it",
  "storehouse-orders": "a folded sheet of good paper with a broken black wax seal lying on a quartermaster's desk among ledgers and a lantern in a stone cellar, a small drawn emblem of a ring around an eye in the corner, the writing too small to read",
  "zharvok-grimoire": "a heavy grimoire bound in black hide lying open on a stone lectern, its pages edged with a faint green glow and covered in unreadable demonic script, a folded letter tucked inside the cover, lava light in the background",
};

/** The look of the villains who aren't in the Bestiary, for their tokens. */
export const BURNING_BLADE_VILLAINS: Record<string, string> = {
  "vharka-ashtongue": "Vharka Ashtongue, a female orc acolyte-mistress of the Burning Blade with green skin, a shaved head tattooed with flame patterns, red hooded robes, a curved bronze ritual knife and a green candle in one hand",
  "lieutenant-garrick-pell": "Lieutenant Garrick Pell, a clean-shaven human Kul Tiran naval officer in a navy-blue coat with brass buttons and a tricorn hat, holding a rapier and a rolled map",
  "grubtusk-the-kindled": "Grubtusk the Kindled, a huge quilboar warlord: a boar-headed humanoid with bristling quills on his back, great curved tusks, crude spiked hide armor, a glowing green fel brand burned into his shoulder, and a bone-spiked war club",
  "nixxa-quickfuse": "Nixxa Quickfuse, a tiny female goblin smuggler with green skin and huge ears, a battered leather pilot's jacket, goggles, a cigar in her teeth, a hand cannon in one hand and a detonator in the other",
  "dravek-ironhide": "Dravek Ironhide, a huge grey-haired orc veteran with green skin, a missing ear and many scars, a heavy fur mantle over spiked iron armor, a two-handed axe and a spiked iron shield",
  "kazzrath-the-hungerer": "Kazzrath the Hungerer, a towering demon of the Burning Legion with dark red hide, curling black horns, a wide fanged maw dripping green fire, long clawed arms and heavy broken goblin chains around its wrists",
  "zharvok-emberhand": "Zharvok Emberhand, a tall gaunt orc high warlock with grey-green skin and long white hair, black and ember-red robes with spiked shoulders, his right hand wreathed in green-orange flame, holding a black iron staff",
};

/** Boxed text to read aloud: as each chapter opens, and as each fight begins. Second person, present tense, short. */
export const BURNING_BLADE_READ_ALOUD: Record<string, string> = {
  // Chapters
  valley: "War drums roll across the Valley of Trials as the sun clears the red cliffs. Boars grunt in the scrub, scorpids click among the rocks, and a line of new recruits stands straight under Gornek's eye. He looks at each of you in turn and says only, \"We'll see.\" Somewhere on the northern ridge, a thread of green smoke rises from a cave.",
  durotar: "The road east brings you out of the valley into the open red land of Durotar. Razor Hill's spiked palisade stands on its rise, the smell of boar fat and smoke drifting from the barracks. To the south the sea glitters past Sen'jin's stilt huts; to the north, the canyon walls of Orgrimmar. Every grunt at the gate has a story about the Razormane, and none of them are good.",
  barrens: "West of Durotar the land opens into an ocean of yellow grass under an enormous sky. Thorny trees stand alone for miles, zebras scatter, and dust devils walk the horizon. At the heart of it the Crossroads fort sits behind its spiked walls, every tower manned, every gate shut by dusk. Quartermistress Grenka Dustmane meets you with a ledger and a frown.",
  orgrimmar: "Orgrimmar's great gate swings open on a city carved into a red canyon: the Valley of Strength, the clamour of the Drag, the forges of the Valley of Honor. Grunts salute you now. Somewhere in this city, one of them salutes the Burning Blade too, and you carry his name in your pack.",
  ragefire: "Beneath the Cleft of Shadow a crack in the stone breathes heat like a forge. Steps cut by no orc hand lead down into red light. The air tastes of sulfur and hot iron, and far below, so faint you might imagine it, nine voices are chanting.",
  // Fights
  "vt-boars": "The scrub by the Den shakes, and a snout pushes out of it, then another. Young boars, bristling and furious, paw at the red earth. Behind them, a scorpid scuttles out from under a rock, claws raised.",
  "vt-familiars": "Halfway up the ridge, the rocks are scorched black. A giggle echoes off the stone, then another. Small red shapes with leathery wings hop out from behind the boulders, juggling sparks of green fire.",
  "vt-coven": "Green candlelight fills the back of the cave. Hooded figures kneel around a pool that glows like a sick moon, and their chanting stops all at once. A tall orc woman with flame tattoos on her scalp rises from the altar, a curved knife in her hand. \"More young ones,\" she says, smiling. \"Good. The fire is always hungry.\"",
  "dur-scorpids": "The road dips into a cracked red flat, and Durz's cart lurches to a stop. The ground around the wheels is moving. Scorpids, big ones and dozens of small ones, pour out of the rock mounds with their tails curled high.",
  "dur-skullrock": "Skull Rock looms over its hollow, its two dark caves staring like empty eyes. Around a green-flamed campfire, hooded cultists turn from their work. Each wears a small iron blade on a cord. One of them draws a curved knife and smiles.",
  "dur-tiragarde": "Lantern light leaks through the boathouse planks. Inside, a man in a navy-blue coat counts coins into a hooded orc's palm while two quilboar keep watch at the door. The officer looks up, sighs, and draws his rapier. \"You people,\" he says, \"are always early.\"",
  "dur-gazzuz": "The passage opens into a chamber lit by green candles. Imps squabble among piles of letters. A thin orc in red robes turns from his desk, a burning skull on his staff, and his face twists. \"Thrall's puppies, in my cave? Little ones, dinner is served.\"",
  "dur-razormane": "The bramble walls of the Razormane camp close around you. On a throne of tusks sits a quilboar bigger than any you've seen, a brand on his shoulder glowing green like a coal. He rises, snorts, and lowers his tusks. \"Fire-orcs promised me your hill,\" he grunts. \"I take it now.\"",
  "bar-crossroads": "Dusk falls over the Barrens, and the pens below the Crossroads wall erupt in squeals. Quilboar pour out of the tall grass with torches, and arrows hiss from somewhere you can't see. A horn sounds from the watchtower above you: raiders at the gate.",
  "bar-caravan": "The wagon comes along the Gold Road without a single lantern, its wheels muffled with rags. Hooded figures walk beside it. When you step into the road, the driver dives for cover and the hoods come down: orcs, with green fire in their hands.",
  "bar-kolkar": "Hoofbeats drum across the savanna. Centaurs crest the rise ahead, bows drawn, their flanks marked with brands that glow green in the sun. They wheel around you in a widening circle, whooping.",
  "bar-kolkanis": "At the heart of the Kolkar camp, a centaur larger than the rest rears in front of his tent, horse-skull totems rattling. The brand on his chest burns so brightly it lights his face. Two hooded orcs at his side lift their hands, and the fire flares higher.",
  "bar-ratchet": "The wreck lies on its side in the shallows, its deck a tangle of crates and fuse wire. A tiny goblin on the tilted rail takes the cigar out of her mouth. \"Nothing personal,\" says Nixxa Quickfuse, and her thumb hovers over a detonator. \"Boys, show these folks out.\"",
  "org-cleft": "The stair beneath the Cleft of Shadow ends in tunnels painted with flaming blades. Green fire burns in iron sconces. Ahead, hooded cultists turn from a crate of papers, and behind them steps a big orc in black iron with a glowing axe.",
  "org-traitor": "At the bottom of the storehouse cellar, among casks leaking green dust, stands a huge grey-haired orc you've seen saluted in Grommash Hold. Dravek Ironhide looks at you, and then at the ledger in your hand. \"Should've stayed in the valley, recruits,\" he says, and lifts his axe.",
  "rfc-troggs": "The tunnel opens into a low, hot cavern littered with bones. Shapes rise from the rubble: troggs, hunched and stone-skinned, their eyes glowing a sick green. They howl and charge.",
  "rfc-chieftain": "On a ledge above a glowing lava channel, a huge trogg in a crown of bones beats his chest. Beside him a trogg shaman lifts his hands, and the rock under your feet begins to shake.",
  "rfc-camp": "The cult's camp spreads along the shore of a lava lake: red tents, a forge, a mill grinding green powder into barrels. Warlocks in black and red look up from their work. Behind them, a row of barrels is stamped with the mark of the Orgrimmar barracks.",
  "rfc-gate": "Nine braziers of green fire ring a pool that burns like an open wound. Something huge is pulling itself out of it, claws first, heavy goblin chains straining at its wrists. Its eyes find you, and a voice like a furnace fills the cavern: \"Little brothers. Come. Drink.\"",
  "rfc-zharvok": "At the top of the stair, a tall orc in black and ember-red robes closes a black book and turns. His right hand burns without burning. \"Children of the camps,\" says Zharvok Emberhand, almost gently. \"You've come so far to keep the Horde weak. Sit. Let me show you what we were.\"",
};

/** The Burning Blade's pictures and boxed text, in the shape every plan's art takes. */
export const BURNING_BLADE_ART: PlanArt = { maps: BURNING_BLADE_MAPS, encounterMaps: BURNING_BLADE_ENCOUNTER_MAPS, handouts: BURNING_BLADE_HANDOUT_ART, villains: BURNING_BLADE_VILLAINS, readAloud: BURNING_BLADE_READ_ALOUD };
