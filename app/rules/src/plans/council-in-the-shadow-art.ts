// The Council in the Shadow's pictures: a battle map for each fight, a picture for each handout, the villains' looks
// and the boxed text to read aloud. The prompts are written here, next to the plan, so the art and the adventure stay
// in step; tools/art/jobs.mts turns them into jobs and app/data/campaigns/council-in-the-shadow/ holds the results.

import { MAP_COLS, MAP_ROWS, type PlanArt, type PlanMap } from "./defias-art";

export const COUNCIL_IN_THE_SHADOW_MAPS: PlanMap[] = [
  { id: "lumber-camp", title: "The Warsong Lumber Camp", party: { x: 4, y: 12 }, foes: { x: 18, y: 4 },
    scene: "a logging camp in a giant blue-green forest at night: stacks of huge cut logs and a wooden sawmill in the lower left, a burning shed lighting the clearing, tree stumps everywhere, a crude palisade with spikes along the bottom edge, red Warsong banners, the dark wall of enormous ashenvale trees along the top and right" },
  { id: "forest-road", title: "The eastern road", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a dirt road winding from left to right through an ancient forest of giant trees with blue-green leaves and violet undergrowth: huge mossy roots crossing the road, a broken wagon on its side, ferns and glowing blue mushrooms, a fallen trunk making a bridge over a stream in the upper right, dusk light through the canopy" },
  { id: "satyrnaar", title: "Satyrnaar", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "the ruins of an elven village in a forest of corrupted purple trees: broken white stone arches and pillars overgrown with dark vines, crumbling walls, a cracked plaza with a dry fountain, satyr camp fires burning with violet flame, bones and stolen crates, a broken archway in the upper right" },
  { id: "windshear-crag", title: "Windshear Crag", party: { x: 3, y: 12 }, foes: { x: 17, y: 4 },
    scene: "a mountain logging site on a steep slope: hundreds of tree stumps on bare brown earth, a wooden goblin logging platform with cranes and a sawmill in the upper right, a log slipway running diagonally down the slope, piles of cut logs, oil barrels, a parked steam shredder machine, pine forest only along the left edge" },
  { id: "demon-fall", title: "Demon Fall Canyon", party: { x: 3, y: 13 }, foes: { x: 17, y: 5 },
    scene: "the floor of a deep dark canyon in a forest: black rock walls along the top and bottom, a spring of glowing green water in the upper right with a carved fel totem beside it, green mist pooling on the ground, dead trees, a warlock's camp with braziers of green fire, a narrow path entering from the lower left" },
  { id: "ghost-walker", title: "Ghost Walker Post", party: { x: 15, y: 7 }, foes: { x: 3, y: 12 },
    scene: "a tauren camp built inside the enormous ribcage skeleton of a dead giant beast on grey dusty ground: hide tents and totem poles between the white ribs, a spirit fire in the middle, kodo pens, the open grey desert of Desolace with dead white trees beyond in the lower left" },
  { id: "magram-camp", title: "The Magram war camp", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a centaur war camp under grey cliffs in a barren desert: large conical hide tents painted with red symbols, a khan's tent with horse-skull totems in the upper right, racks of spears glowing faintly green, trampled grey dust and hoof prints, a firepit, the cliff wall along the top edge" },
  { id: "sargeron", title: "The Sargeron gate", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "ancient shattered ruins of dark stone in a grey wasteland: broken walls and fallen pillars, a tall ring-shaped gate of green fire on the right side anchored by three tall standing stones carved with glowing runes, scorched ground, demonic claw marks on the stones" },
  { id: "thunder-axe-yard", title: "The yard of Thunder Axe", party: { x: 3, y: 13 }, foes: { x: 16, y: 5 },
    scene: "the outer yard of a ruined stone fortress patched with black iron: a broken gatehouse in the lower left, chained wolf pens, a wagon of crates and coin chests, an ogre cookfire with a huge cauldron, towers with green fire in their windows along the top, piles of rubble" },
  { id: "thunder-axe-hall", title: "The great hall of Thunder Axe", party: { x: 3, y: 12 }, foes: { x: 17, y: 4 },
    scene: "the great hall of a ruined fortress: a long stone floor with broken flagstones, tall braziers of green fire along both sides, a summoning circle inlaid in the floor in the middle, a raised dais with a broken iron throne in the upper right, tattered red banners with a burning blade emblem, war tables with maps" },
  { id: "needles-canyon", title: "The Needles road", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a canyon road between towering stone spires of red and tan rock: the dirt road running left to right, a halted kodo caravan with covered wagons in the middle, two high rock ledges with tauren war drums on them along the top and bottom, scrubby bushes, bones, long shadows" },
  { id: "darkcloud-pinnacle", title: "Darkcloud Pinnacle", party: { x: 3, y: 12 }, foes: { x: 17, y: 4 },
    scene: "the flat top of a tall rock spire under a storm: dark clouds and lightning, a Grimtotem camp of black hide tents and totem poles, three heavy chains of glowing green iron anchored into the rock and binding swirling stone and wind elementals, rope bridges leading off the edges, scorched rock" },
  { id: "tb-lodge", title: "The emissary's lodge", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "the inside of a large tauren hide lodge on a mesa at night, seen from above: hide walls on wooden poles, rugs and cushions, a low table with wine and maps, a locked iron chest in the upper right, braziers, an orc-style red banner, a doorway in the lower left opening onto a wooden walkway and rope bridge" },
  { id: "deadwood-village", title: "The Deadwood village", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a furbolg village in a corrupted forest of black twisted trees: huts of rotting timber and hides decorated with bones and black feathers, a slime-choked green stream crossing diagonally, a hollow under a huge dead oak in the upper right, totems, piles of meat glowing faintly green" },
  { id: "jadefire-glen", title: "Jadefire Glen", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a glen of black twisted trees lit by eerie green flames that burn on the ground and the branches without consuming them: open graves with scattered dirt, broken grave markers, satyr hoof prints, four patches of green fire on the ground, a stone circle in the middle" },
  { id: "jadefire-run", title: "Jadefire Run", party: { x: 3, y: 13 }, foes: { x: 17, y: 4 },
    scene: "a narrow ravine of burning black trees with green fire in their branches: rock walls along the top and bottom, a satyr prince's camp with a throne of antlers in the upper right, rows of glowing green glass jars on stone shelves, a slime stream, a path climbing in from the lower left" },
  { id: "jaedenar-halls", title: "The halls of Jaedenar", party: { x: 3, y: 12 }, foes: { x: 17, y: 4 },
    scene: "the upper halls of a ruined elven temple: cracked white and purple marble floors, toppled statues of robed elves, fountains filled with green fire, a broad stair rising in the upper right toward a great carved door, galleries along the top edge, a lectern with a nailed black scroll, corrupted vines" },
  { id: "shadow-hold-gate", title: "The gate of the Shadow Hold", party: { x: 4, y: 13 }, foes: { x: 16, y: 5 },
    scene: "an underground hall of black stone before huge doors carved with the scowling faces of orc warlocks: braziers of green fire, a small side door hidden in the lower left wall, rough tunnel roots overhead, demonic runes on the floor, carved stone mouths in the walls spilling green light" },
  { id: "council-chamber", title: "The council chamber", party: { x: 3, y: 8 }, foes: { x: 17, y: 8 },
    scene: "a round chamber carved from black stone: a great table in the middle carved in the shape of a closed eye, seven high-backed stone chairs around it, some burning with green fire, seven candles on iron stands, pillars around the edge, a doorway on the left and another on the right" },
  { id: "hall-of-chains", title: "The Hall of Chains", party: { x: 2, y: 8 }, foes: { x: 19, y: 8 },
    scene: "a long underground hall running left to right: walls lined with shelves of glowing green glass jars, heavy iron chains hanging from the ceiling and anchored in the floor, some broken and lying loose, iron cages, demonic runes glowing on pillars, a raised walkway along the middle" },
  { id: "summoning-well", title: "The Summoning Well", party: { x: 3, y: 12 }, foes: { x: 16, y: 6 },
    scene: "a vast cavern at the bottom of a hold: a huge round well in the upper right with a column of green fire rising from it into darkness, four great glowing runes carved in the floor around the well, black stone floor cracked with green light, broken pillars, ritual chains, a stair entering from the lower left" },
];

// Every spot must be on the 24 × 16 grid.
for (const m of COUNCIL_IN_THE_SHADOW_MAPS) for (const p of [m.party, m.foes]) if (p.x < 0 || p.y < 0 || p.x >= MAP_COLS || p.y >= MAP_ROWS) throw new Error(`${m.id}: a spot is off the map`);

/** Which map each fight is played on. */
export const COUNCIL_IN_THE_SHADOW_ENCOUNTER_MAPS: Record<string, string> = {
  "as-lumber": "lumber-camp", "as-sentinels": "forest-road", "as-satyrnaar": "satyrnaar", "st-windshear": "windshear-crag", "as-demonfall": "demon-fall",
  "de-ghostwalker": "ghost-walker", "de-magram": "magram-camp", "de-sargeron": "sargeron", "de-thunderaxe": "thunder-axe-yard", "de-doomcaller": "thunder-axe-hall",
  "tn-canyon": "needles-canyon", "tn-pinnacle": "darkcloud-pinnacle", "tb-traitor": "tb-lodge",
  "fw-deadwood": "deadwood-village", "fw-jadefire": "jadefire-glen", "fw-gnarlmaw": "deadwood-village", "fw-jaedenar": "jaedenar-halls", "fw-raze": "jadefire-run",
  "sh-gate": "shadow-hold-gate", "sh-morzul": "council-chamber", "sh-chains": "hall-of-chains", "sh-dreadlord": "summoning-well",
};

/** A picture for each handout (no writing in the picture: the handout's text carries the words). */
export const COUNCIL_IN_THE_SHADOW_HANDOUT_ART: Record<string, string> = {
  "timber-contract": "a goblin contract on stiff yellow paper with three wax seals, lying on a sawdust-covered workbench beside a pile of gold coins, a wrench and a stub of pencil, the writing too small to read",
  "council-writ": "a strip of black vellum with faint silver writing too small to read, lying on a rock beside a spring of glowing green water, with a small drawn emblem of seven candles in a ring around a closed eye",
  "magram-tally": "a centaur tally of knotted cords hanging from a curved horn, wrapped in a sheet of paper sealed with black wax, lying on a grey hide beside a spear with a faintly glowing green head",
  "gorvak-orders": "a bundle of letters on a war table in a ruined stone hall, sealed with black wax, beside a map of a canyon of stone spires and a burning green candle, the writing too small to read",
  "bloodmantle-letters": "an open iron chest full of letters sealed with black wax, on a rug in a hide lodge, a chain with a heavy black iron seal lying across the letters, lamplight, the writing too small to read",
  "yenna-note": "a scrap of red cloth torn from a robe, with lines of charcoal writing too small to read, held in a furry furbolg paw in a torchlit tunnel of roots",
  "roll-of-seven": "a long strip of black vellum nailed to a stone lectern in a ruined marble hall, seven small drawn candles down its side, three of them scratched out, green firelight, the writing too small to read",
  "veiled-pact": "a sheet of thin black glass lying on the carved stone lip of a well of green fire, faint glowing green script on it too small to read, a dark purple feather-like scrap of a bat wing beside it",
};

/** The look of the villains who aren't in the Bestiary, for their tokens. */
export const COUNCIL_IN_THE_SHADOW_VILLAINS: Record<string, string> = {
  "sentinel-captain-aelyria-moonwhisper": "Sentinel Captain Aelyria Moonwhisper, a tall female night elf sentinel with violet skin, long silver hair and glowing silver eyes, dark purple and silver armor with a crescent moon emblem, holding a three-bladed glaive",
  "vorgash-bleakhand": "Vorgash Bleakhand, a gaunt male orc warlock with grey-green skin, a shaved scalp tattooed with seven small candles, ash-grey hooded robes, his left hand withered black to the wrist and wreathed in green mist",
  "khan-hratuk": "Khan Hratuk, a huge centaur khan with a grey-skinned human torso and a dun horse body, a war-painted face, a mane of braided black hair with bone beads, a fur mantle, and a long blade glowing with green fire",
  "gorvak-doomcaller": "Gorvak Doomcaller, a massive orc warlord-warlock with dark green skin, black plate armor etched with glowing green runes, a horned helm and a greataxe dripping green fire",
  "stormbinder-grenn-darkcloud": "Stormbinder Grenn Darkcloud, a tall grey-furred Grimtotem tauren shaman with black war paint, horns wrapped in iron chains, a black hide coat, holding a totem crackling with green-tinged lightning",
  "emissary-varg-bloodmantle": "Emissary Varg Bloodmantle, a handsome orc diplomat with green skin and silver-capped tusks, a deep red mantle with gold embroidery, rings on every finger, a black iron seal on a chain, shadow curling from his hands",
  "chieftain-gnarlmaw": "Chieftain Gnarlmaw, a huge corrupted furbolg chieftain, a bear-like humanoid with patchy black fur, glowing green eyes, a headdress of black feathers and bones, green froth at his jaws and long claws",
  "high-councillor-morzul-hollowheart": "High Councillor Morzul Hollowheart, a very old bent orc warlock with grey-green wrinkled skin and a long white braided beard, black robes stitched with seven candles, a green glow shining through his chest, a staff topped with a closed iron eye",
  "xalvereth-the-veiled": "Xalvereth the Veiled, a tall dreadlord demon with dark purple-blue skin, great leathery bat wings, curling horns, glowing green eyes and a fanged smile, ornate dark plate armor under a tattered grey hood pushed back",
};

/** Boxed text to read aloud: as each chapter opens, and as each fight begins. Second person, present tense, short. */
export const COUNCIL_IN_THE_SHADOW_READ_ALOUD: Record<string, string> = {
  // Chapters
  ashenvale: "North of the Barrens the yellow grass gives way, all at once, to trees taller than any tower in Orgrimmar. Their leaves are blue and green, the light beneath them violet and cool. Somewhere ahead an axe rings, and somewhere far off, something answers it with a howl. The road climbs to Splintertree Post, where the smoke of last night's fire still hangs over the palisade.",
  desolace: "The road out of Stonetalon drops into a land the colour of ash. Nothing grows here but bone-white trees; the skeletons of beasts bigger than houses lie half-buried in the dust. On the coast, a troll village stands on stilts above a grey sea. Far to the north, on a ridge, green fire burns in the towers of a fortress.",
  needles: "The canyon of Thousand Needles opens below you: a sea of stone spires, red and gold in the afternoon sun, each one taller than the last. Far off, on the highest spire, the lanterns of Freewind Post are being lit. Somewhere among the spires, drums are beating that are not tauren drums of welcome.",
  felwood: "The forest changes as you ride north: the trees darken, twist and weep a green sap, and the river beside the road turns the colour of poison. No birds sing in Felwood. Bloodvenom Post's black palisade appears through the haze, and a grunt on the wall calls down to you: \"Don't drink the water!\"",
  "shadow-hold": "The Timbermaw tunnel ends at a door of old stone. Behind it, the air is warm and smells of candle wax and sulfur. You hear chanting far below, seven voices and then one more, deeper than the rest. The door is unbarred, just as the note promised.",
  // Fights
  "as-lumber": "The lumber camp's dogs start barking all at once. Out of the dark between the giant trees come furbolgs, bear-like and huge, green froth on their muzzles, roaring like they don't feel pain. A shed goes up in flames. Peons scatter behind the log piles, shouting your names.",
  "as-sentinels": "An arrow thuds into the wagon beside you, then another. Two great cats pad out of the ferns, silver-striped and silent. Above them on a mossy root stands a tall elf woman with a three-bladed glaive. \"You are far from your barren lands, orcs,\" she says. \"Turn back, or stay here forever.\"",
  "as-satyrnaar": "Violet fire burns among the broken arches of Satyrnaar. Goat-legged figures caper around it, laughing, and an iron token on a cord swings from each of their necks. One of them sniffs the air, grins with too many teeth, and simply vanishes.",
  "st-windshear": "The mountainside is a field of stumps. Above you, on a wooden platform full of cranes and saws, a goblin in a hard hat waves a ledger at his workers. Then he sees you. \"Oh, for the love of profit,\" he groans, and slaps a lever. Behind him, a steam shredder clanks to life.",
  "as-demonfall": "The canyon floor is cold and green with mist. At its heart a spring bubbles, glowing like poison, and a gaunt orc in grey robes kneels beside it, pouring a vial into the water with his withered black hand. Felhounds raise their heads. \"Thrall's dogs,\" says Vorgash Bleakhand softly. \"The Council said you might come.\"",
  "de-ghostwalker": "The sun is setting behind the bones of the giant when the drumming of hooves begins. Centaurs pour over the grey rise, whooping, spears glowing green. At their head rides a war chief who points his spear straight at the old tauren elder by the spirit fire.",
  "de-magram": "The Magram war camp is loud with drums and boasting. In front of the largest tent, a huge centaur lifts a blade that burns with a sick green light, and the drums stop. \"Orcs,\" he sneers. \"The Doomcaller's cousins come to beg?\" His warriors lower their spears.",
  "de-sargeron": "In the ruins of Sargeron a gate of green fire hangs in the air between three standing stones, and through it the Nether breathes. Felhounds stalk out of the flames, and imps tumble after them, cackling. A satyr by the nearest stone raises his staff, and the fire flares higher.",
  "de-thunderaxe": "The gate of Thunder Axe's yard creaks open on a scene of ogres around a cauldron, arguing over a pile of coin. The biggest one looks up, scratches his head, and grins. \"More pay coming,\" he says. \"Walking right in.\"",
  "de-doomcaller": "The great hall of Thunder Axe glows with green fire. On the dais a massive orc in rune-etched plate rises from a broken throne, his greataxe dripping flame onto the stones. A felguard steps forward beside him. \"Thrall sent children to Thunder Axe?\" laughs Gorvak Doomcaller. \"I'm insulted. Then flattered. Then bored.\"",
  "tn-canyon": "Drums echo off the stone spires, louder and louder, and the canyon road comes alive. Scorpids the size of wagons pour from the rocks, claws clacking, and hyenas laugh in the shadows. The kodos bellow in panic, and the caravan master shouts for help.",
  "tn-pinnacle": "Lightning cracks over the top of the spire. Chained to the rock with glowing green iron, great shapes of stone and wind strain and howl in fury. Among them stands a tall tauren in black war paint, his totem crackling. \"Orc dogs,\" says Grenn Darkcloud. \"The storm is ours. Let it take you.\"",
  "tb-traitor": "Emissary Bloodmantle sets down his wine and smiles, warm as ever. \"Friends. You've been through my things. That's rude.\" He sighs, and snaps a small vial between his ringed fingers. The lamplight dims; out of the shadows behind his chair, two felhounds slink, hungry.",
  "fw-deadwood": "Black feathers and bones rattle in the wind above the Deadwood village. Furbolgs rise from the rotting huts, fur matted, eyes burning green, and a den watcher with an iron token around his neck howls an order. They come at you all at once.",
  "fw-jadefire": "Green fire burns on the black trees of Jadefire Glen without making a sound. Between the open graves, satyrs dance and giggle. One of them holds up a grunt's broken helm and waves it at you, mocking. Then the shadows behind you start to move.",
  "fw-gnarlmaw": "The den under the dead oak stinks of rot and fel. A furbolg bigger than a bear sits on a heap of bones, tearing at a haunch of meat that glows green. He looks up, slavering, and roars until the ground shakes. The Deadwood around him roar back.",
  "fw-jaedenar": "The halls of Jaedenar are beautiful still, under the rot: white marble, purple stone, fountains that once held water and now hold green fire. On the great stair, two felguards turn their heads together. Imps cackle in the galleries above, and the felhounds begin to sniff.",
  "fw-raze": "Jadefire Run burns green from end to end. On a throne of antlers among shelves of glowing jars, a satyr prince crosses his hooves and smiles. Inside every jar, something presses against the glass. \"Customers,\" purrs Prince Raze. \"I'm afraid you'll have to be the merchandise.\"",
  "sh-gate": "The great doors of the Shadow Hold loom ahead, carved with the scowling faces of the old Council. Two felguards stand before them like statues until they move. A satyr in black armour lifts his blade, and imps pour from the carved stone mouths like sparks from a forge.",
  "sh-morzul": "Around a table carved as a closed eye sit empty chairs, and one that isn't. A very old orc in robes stitched with seven candles looks up at you, green light glowing through his ribs. \"The Hand. The Doomcaller. The Tongue. All yours,\" says Morzul Hollowheart. \"Impressive. Sit. Their seats are empty.\" No one sits. He sighs, and the chairs catch fire.",
  "sh-chains": "The Hall of Chains stretches away into green darkness, lined with jars in which something pale moves and whispers. Chains clank. Somewhere ahead, iron snaps, and then again, and then four shapes are free and coming for you: felguards, and the hounds of the Legion.",
  "sh-dreadlord": "At the bottom of the Hold a column of green fire roars up out of the Summoning Well. A tall hooded figure stands at its edge with its back to you. \"Little ones,\" it says, in the voice of a kindly old orc. Then it lowers the hood. Bat wings unfold. Horns curl. Green eyes smile. \"I gave your grandmothers the fire,\" says Xalvereth the Veiled. \"Shall I tell you how gladly they took it?\"",
};

/** The Council in the Shadow's pictures and boxed text, in the shape every plan's art takes. */
export const COUNCIL_IN_THE_SHADOW_ART: PlanArt = { maps: COUNCIL_IN_THE_SHADOW_MAPS, encounterMaps: COUNCIL_IN_THE_SHADOW_ENCOUNTER_MAPS, handouts: COUNCIL_IN_THE_SHADOW_HANDOUT_ART, villains: COUNCIL_IN_THE_SHADOW_VILLAINS, readAloud: COUNCIL_IN_THE_SHADOW_READ_ALOUD };
