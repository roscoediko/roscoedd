// The Shadow in the Court's pictures: a battle map for each fight, a picture for each handout, the villains' looks and
// the boxed text to read aloud. The prompts are written here, next to the plan, so the art and the adventure stay in
// step; tools/art/jobs.mts turns them into jobs and app/data/campaigns/shadow-in-the-court/ holds the results.

import { MAP_COLS, MAP_ROWS, type PlanArt, type PlanMap } from "./defias-art";

export const SHADOW_IN_THE_COURT_MAPS: PlanMap[] = [
  { id: "jungle-road", title: "The jungle road", party: { x: 3, y: 8 }, foes: { x: 19, y: 8 },
    scene: "a muddy jungle road winding from left to right through dense tropical undergrowth: huge ferns and broad-leaved plants pressing in from both edges, tall trees with hanging vines, a fallen mossy log across part of the road, a broken supply cart with spilled sacks, deep shade and patches of sunlight, raptor tracks in the mud" },
  { id: "zulkunda-outpost", title: "The burning outpost", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a small wooden palisade outpost in a jungle clearing, partly on fire: a watchtower with a smouldering roof, a broken gate in the lower left, tents and supply crates, a crumbling overgrown troll stone wall with carved faces along the top right, jungle trees all around, smoke drifting" },
  { id: "nazferiti-camp", title: "The Venture camp at Lake Nazferiti", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a goblin logging camp on the shore of a jungle lake: stumps and felled tree trunks, a large clanking shredder machine parked by a half-cut tree, piles of lumber and wagons loaded with heavy iron-banded chests, a wooden payroll tent with steps in the upper right, a muddy track entering from the lower left, the lake along the top edge" },
  { id: "wild-shore", title: "The Wild Shore", party: { x: 3, y: 4 }, foes: { x: 16, y: 11 },
    scene: "a tropical beach at night: pale sand with palm trees and jungle along the top edge, longboats drawn up on the sand near the bottom, stacked wooden crates and barrels, a driftwood campfire, rocks and tide pools, dark sea water along the bottom edge with moonlight on the waves" },
  { id: "bloodsail-deck", title: "The Bloodsail ship", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "the deck of a large pirate sailing ship seen from above at night, filling the map from left to right: wooden planks, a raised quarterdeck with a ship's wheel on the right, two masts with rigging and furled red sails, deck cannons along both rails, hatches, coils of rope, barrels and crates, a longboat tied alongside on the left, dark sea at the edges" },
  { id: "badlands-gulch", title: "The dry gulch", party: { x: 3, y: 4 }, foes: { x: 18, y: 11 },
    scene: "a dry rocky gulch in a red desert badland: cracked red earth, a winding dry streambed through the middle, steep red rock walls along the top and bottom edges, scattered boulders, huge half-buried bleached dragon bones and a giant skull, scrubby dead bushes, a mule carcass" },
  { id: "angor-bridge", title: "The Angor road bridge", party: { x: 3, y: 8 }, foes: { x: 19, y: 8 },
    scene: "a natural red rock bridge crossing a deep chasm in a desert badland: the chasm running top to bottom through the middle of the map, the rock arch spanning it from left to right, a crude ogre camp on the right side with a heap of stolen packs and a fire pit, red mesas, boulders and dust" },
  { id: "angor-yard", title: "Angor's yard", party: { x: 3, y: 13 }, foes: { x: 17, y: 5 },
    scene: "the inner yard of a squat dark stone dwarven fortress: a culvert grate opening in the lower left, thick grey stone walls with walkways and arrow slits along the top, a heavy gatehouse in the upper right, a stone stair, crates of weapons, a forge brazier, an anvil, red dust drifting in" },
  { id: "angor-strongroom", title: "Vorgrim's strongroom", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a vaulted stone strongroom inside a dwarven fortress: open chests of gold coins, stacked crates of black steel weapons, a large glowing furnace and a hanging crucible of molten metal on the right, iron shelves of ledgers, a heavy iron door on the left, runes carved on the pillars" },
  { id: "thorium-scaffolds", title: "Thorium Point's scaffolds", party: { x: 4, y: 4 }, foes: { x: 18, y: 12 },
    scene: "wooden scaffolding platforms and walkways built along the rim of a volcanic gorge: plank platforms joined by rope bridges, a small forge and anvil, crates, the edge of the platforms dropping to a smoky crater filled with glowing lava along the bottom of the map, black rock, ash" },
  { id: "slag-pit", title: "The Slag Pit", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a huge underground dwarven foundry: channels of glowing molten slag running across a black stone floor, a great anvil on a raised platform in the upper right, iron quenching vats of dark blood, hanging chains and hooks, piles of black steel blades, heaps of coal, braziers, slave shackles on a wall" },
  { id: "old-town-canals", title: "The canals of Old Town", party: { x: 3, y: 12 }, foes: { x: 18, y: 4 },
    scene: "a canal in an old stone city at night: a wide canal of dark water running across the middle from left to right, stone walkways along both banks, two arched stone bridges over it, a moored barge, lanterns on iron posts, narrow alleys between tall timber-framed houses along the edges, crates and barrels on the quay" },
  { id: "falconcrest-manor", title: "Falconcrest Manor", party: { x: 3, y: 12 }, foes: { x: 17, y: 4 },
    scene: "a noble manor's study and the gallery outside it: a polished wooden floor, a large desk with papers and a candelabra in the upper right, bookshelves, tall mirrors in gilded frames along one wall, a gallery with portraits, fallen masks and spilled wine glasses, rich red carpets, tall windows" },
  { id: "ash-road", title: "The ash road", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a rough road across a plain of black ash and cinders: an overturned supply cart with spilled sacks and a panicked mule's broken harness in the middle, black rock outcrops, glowing lava cracks in the ground, smouldering dead trees, a raised black rock outcrop in the upper right" },
  { id: "dreadmaul-rock", title: "Dreadmaul Rock", party: { x: 3, y: 12 }, foes: { x: 17, y: 4 },
    scene: "an orcish war camp on a black volcanic rock: spiked wooden palisades, red war banners with a black mountain emblem, racks of black steel weapons, a huge war drum, worg pens, a raised rock platform in the upper right, a path climbing in from the lower left, ash and embers" },
  { id: "flame-crest", title: "The Flame Crest", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a high ridge of black volcanic rock under a red smoky sky: glowing lava vents and small fire geysers, cracked basalt slabs, scorched bones of a horse and rider, a nest of black rock and charred branches with large dark eggshells in the upper right, a narrow path from the lower left" },
  { id: "detention-block", title: "The Detention Block", party: { x: 3, y: 8 }, foes: { x: 18, y: 8 },
    scene: "a dwarven prison carved into dark volcanic rock: a ring of barred cells around a central guard post with a desk and weapon rack, an iron walkway above along the top edge, a collapsed ore chute opening in the left wall with rubble, red forge light, chains and shackles, a stair on the right" },
  { id: "interrogation-chamber", title: "The interrogation chamber", party: { x: 3, y: 12 }, foes: { x: 17, y: 5 },
    scene: "a round stone interrogation chamber deep in a volcano: an iron frame with chains against the far wall in the upper right, braziers of glowing irons, a table of cruel instruments, a rune circle on the floor, a heavy iron door in the lower left, red light from lava seeping through cracks" },
  { id: "spire-gate", title: "The Spire's lower gate", party: { x: 3, y: 13 }, foes: { x: 17, y: 4 },
    scene: "a wide stone stair climbing up the inside of a huge volcano toward an enormous iron-banded gate in the upper right, flanked by giant carved orc statues, red banners with a black mountain emblem, chains, a lava lake far below glowing at the left edge, smoke and embers in the air" },
  { id: "lakeshire-bridge", title: "Lakeshire's bridge", party: { x: 2, y: 8 }, foes: { x: 19, y: 8 },
    scene: "a long wooden bridge crossing a blue mountain lake from left to right, with a half-timbered town burning on the far right bank: red-roofed houses with flames and smoke, barricades of carts on the bridge, a mill wheel, reeds and rocks along the shore at the left, broken planks where sections have fallen into the water" },
  { id: "throne-room", title: "The throne room of Stormwind Keep", party: { x: 3, y: 12 }, foes: { x: 17, y: 4 },
    scene: "a grand royal throne room of white stone and gold: a raised dais with a lion-crested throne in the upper right, tall pillars in two rows, blue and gold lion banners, a long blue carpet, tall stained-glass windows along the top edge, candelabra, fallen masks and overturned tables from a masked ball, scattered flowers" },
];

// Every spot must be on the 24 × 16 grid.
for (const m of SHADOW_IN_THE_COURT_MAPS) for (const p of [m.party, m.foes]) if (p.x < 0 || p.y < 0 || p.x >= MAP_COLS || p.y >= MAP_ROWS) throw new Error(`${m.id}: a spot is off the map`);

/** Which map each fight is played on. */
export const SHADOW_IN_THE_COURT_ENCOUNTER_MAPS: Record<string, string> = {
  "stv-raptors": "jungle-road", "stv-trolls": "zulkunda-outpost", "stv-grizzik": "nazferiti-camp", "stv-bloodsail": "wild-shore", "stv-stillwater": "bloodsail-deck",
  "bad-hyenas": "badlands-gulch", "bad-ogres": "angor-bridge", "bad-angor": "angor-yard", "bad-vorgrim": "angor-strongroom", "sg-elementals": "thorium-scaffolds", "sg-gorosh": "slag-pit",
  "sw-canals": "old-town-canals", "sw-falconcrest": "falconcrest-manor",
  "bs-ogres": "ash-road", "bs-dreadmaul": "dreadmaul-rock", "bs-scald": "flame-crest", "brd-detention": "detention-block", "brd-interrogator": "interrogation-chamber", "brs-gate": "spire-gate",
  "rr-lakeshire": "lakeshire-bridge", "sk-samuelson": "throne-room", "sk-onyxia": "throne-room",
};

/** A picture for each handout (no writing in the picture: the handout's text carries the words). */
export const SHADOW_IN_THE_COURT_HANDOUT_ART: Record<string, string> = {
  "vancleef-ledgers": "three water-stained ledgers bound in sailcloth lying on a steward's desk, one open to pages of tiny unreadable columns of numbers, a torn stub where the last page was ripped out, a candle and a brass inkwell, grey light from a tall window",
  "bloodsail-lading": "a ship's bill of lading on stiff paper pinned to a captain's table by a dagger, the writing too small to read, a blot of plain black wax at the bottom, a lantern, a spilled pouch of gold coins and a red Bloodsail bandana beside it",
  "dark-iron-contract": "a thin sheet of hammered dark metal engraved with unreadable dwarven runes, lying on an anvil in a forge, three wax seals along its foot (an anvil, a clan mark and a plain black blot), red forge light and sparks",
  "gorosh-orders": "a strip of tanned hide written in rough unreadable orcish script, lying on a black stone floor beside a smouldering forge, a small black dragon scale resting on it, glowing slag in the background",
  "coyle-confession": "two pages of neat unreadable handwriting on a prison bench under a barred window's moonlight, an official wax seal with a dagger emblem at the foot, a quill and an iron candle-holder beside them",
  "masquerade-invitation": "an elegant card of heavy black paper edged in gold with silver writing too small to read, lying on a velvet cushion beside a black and gold feathered masquerade mask, candlelight, a single black rose",
  "blackrock-war-map": "a map painted in red and black on a stretched worg hide, showing mountains, a lake and a town with skull marks on watchtowers and arrows running down a valley, no readable writing, pinned to a rough table with a black steel dagger in an orc war tent",
  "windsor-notes": "a bundle of soot-stained and bloodstained pages tied with a marshal's blue ribbon, the handwriting too small to read, a small sketch of a dragon's head in the margin, lying on a stone step in red volcanic light",
  "onyxia-scale": "a huge black dragon scale as big as a shield lying on a white marble floor among broken stained glass and fallen masquerade masks, faint heat shimmer above it, a lion banner torn in the background",
};

/** The look of the villains who aren't in the Bestiary, for their tokens. */
export const SHADOW_IN_THE_COURT_VILLAINS: Record<string, string> = {
  "smelt-master-vorgrim-coalbeard": "Smelt-Master Vorgrim Coalbeard, a fat Dark Iron dwarf with soot-grey skin and glowing orange eyes, a glossy dyed-black beard, gold-chased black plate armor, rings on every finger and a glowing forge hammer",
  "veiled-assassin": "the Veiled Assassin, a slender woman in dark grey leathers with a black silk veil over her face, amber eyes with slit pupils, two curved daggers, a faint pattern of black scales at her throat",
  "battlemaster-gorvash": "Battlemaster Gorvash, a huge Blackrock orc with grey-green skin, a topknot and war paint, black steel plate armor with red cloth, a great black steel cleaver, a war drum on his back",
  "high-interrogator-dravna-ashvein": "High Interrogator Dravna Ashvein, a thin female Dark Iron dwarf with soot-grey skin, glowing orange eyes, braided white hair, black robes stitched with red runes, an iron rod glowing at the tip, shadow curling around her hands",
  "warlord-kragg-bonecrusher": "Warlord Kragg Bonecrusher, a massive Blackrock orc with grey-green skin and long black braids, a scarred face, black steel plate armor with a crested helm, a huge black steel maul and a satchel of papers at his belt",
  "major-samuelson": "Major Samuelson, half-transformed: a tall Stormwind officer in a torn blue and gold uniform, his face splitting into black dragon scales, amber slit-pupilled eyes, clawed hands on a scorched longsword",
  "onyxia": "Onyxia, a huge black dragon half-uncoiled in a throne room, glossy black scales, burning amber eyes, a crown of horns, wings folded against stone pillars, fire glowing in her throat, a shred of a black and gold gown caught on one claw",
};

/** Boxed text to read aloud: as each chapter opens, and as each fight begins. Second person, present tense, short. */
export const SHADOW_IN_THE_COURT_READ_ALOUD: Record<string, string> = {
  // Chapters
  stranglethorn: "The road south from Duskwood drops into a wall of green. The air turns hot and wet, birds scream in the canopy, and somewhere ahead a raptor calls to another. Three ledgers ride in your pack, stained with Deadmines water, every column pointing the same way: Booty Bay, at the bottom of the jungle, where everything has a price.",
  badlands: "Beyond Loch Modan the green runs out. The Badlands open before you, red and cracked and silent, mesas standing like broken teeth, the bones of dragons long dead jutting out of the dust. Somewhere out there are wagons with Stormwind axles and Dark Iron drivers, and a fortress that counts Stormwind gold.",
  stormwind: "Stormwind's white walls rise over Elwynn's green, lion banners snapping on every tower. People in the Trade District point at you and whisper: the ones who broke the Defias. A page in royal blue is waiting at the gate. The Regent wishes to thank you, before the court. Lady Prestor, the page adds, is most eager to meet you.",
  "burning-steppes": "East of Redridge the grass dies, then the trees, then the colour. The Burning Steppes stretch away under a sky the shade of a bruise, black ash drifting like snow. Far to the west, Blackrock Mountain smokes against the clouds. Ahead, on a low rise, the blue banners of Morgan's Vigil hang limp and scorched.",
  masquerade: "You ride west with a sick marshal, a satchel of notes and three days until the new moon. Behind you, the Burning Steppes. Ahead, Redridge's green hills, and rising from beyond them, where Lakeshire should be, a column of black smoke.",
  // Fights
  "stv-raptors": "The jungle goes quiet. No birds, no insects, nothing. Then something clicks in the ferns to your left, and something answers to your right. Lean, striped shapes slide out onto the road, heads low, and behind them a bigger one raises its crest and screams.",
  "stv-trolls": "Smoke rises from the Rebel Camp's outpost. Through it you see tall, blue-skinned trolls with painted faces and bone ornaments, axes in their hands, kicking down the last of the palisade. A witch doctor on the ruined wall points a feathered staff at you and shrieks.",
  "stv-grizzik": "The shredder's saw whines through a jungle giant, and the tree crashes into the lake. On the steps of the payroll tent, a goblin in a foreman's helmet looks up from his ledger. \"Visitors! Lovely. Union rules say I can't fight you myself.\" He grins. \"Good thing I'm management.\"",
  "stv-bloodsail": "Longboats lie on the moonlit sand, and pirates in red bandanas pass crates hand to hand from the surf. Someone shouts. Cutlasses come out, a pistol cracks from behind a beached boat, and the deckhands come at you across the sand, laughing.",
  "stv-stillwater": "You come over the rail onto a deck slick with spray. Lanterns swing in the rigging. On the quarterdeck, a woman in a long red coat sets down her spyglass and draws a black-hilted cutlass. \"Seahorn's dogs,\" says Captain Stillwater. \"He always did send other people to drown.\"",
  "bad-hyenas": "Laughter echoes down the gulch: high, giggling, wrong. Spotted shapes lope out from behind a dragon's skull half-buried in the dust, and more come over the rim above you. A huge bone-white female throws back her head and howls.",
  "bad-ogres": "A rock bridge spans the chasm, and on it sit three ogres around a heap of stolen packs. The biggest stands, cracks his knuckles and points a club the size of a tree at you. \"Toll,\" he says. \"You pay. With you.\"",
  "bad-angor": "The culvert grate gives with a groan, and you climb out into Angor's yard. For a moment no one sees you. Then a Dark Iron watchman turns, his eyes glowing orange in his soot-dark face, and bellows. Rifles swing toward you from the walls.",
  "bad-vorgrim": "The strongroom glows with furnace light and gold. A fat Dark Iron dwarf in gold-chased armor looks up from a chest of Stormwind crowns, rings flashing on his fingers. \"Thieves? In my strongroom?\" Smelt-Master Vorgrim reaches for the crucible's chain. \"I'll weigh you after you're melted.\"",
  "sg-elementals": "The scaffolds shudder. Over the edge of the platform climbs a shape of living flame, then another, then three small ones that skitter like burning cats. The planks under them start to smoke.",
  "sg-gorosh": "The Slag Pit roars with heat. Molten slag runs in channels across the floor; black steel blades hiss as they're plunged into vats of dark blood. At the great anvil, a Dark Iron dwarf wreathed in fire turns, hammer in hand, and two black whelps uncurl from the coals at his feet.",
  "sw-canals": "The canal is silent except for the lap of water against the stones. Then a figure drops from a bridge ahead of you, another rises from a barge, and a woman in a black veil steps out of an alley, two curved daggers in her hands. Her eyes catch the lantern light like a cat's: amber, with slit pupils.",
  "sw-falconcrest": "The study door swings open behind you. Lord Falconcrest stands in it, still masked, a glass of wine in one hand and a rapier in the other. Two guards fill the gallery behind him. \"How rude,\" he says, and sets the glass down. \"In Alterac, we would have killed you before dessert.\"",
  "bs-ogres": "The supply cart lurches to a stop on the ash road, mules screaming. Ogres come out of the cinders at a run, black steel cleavers in their fists, and on a rock above them an ogre in a ragged robe lifts a hand wreathed in fire.",
  "bs-dreadmaul": "The war drum on Dreadmaul Rock booms as you crest the path. Worgs strain at their chains; an ogre lord lumbers to his feet. In the middle of it all, a huge orc in black steel plate hefts a cleaver as long as you are tall. \"Maxwell sends children now?\" says Battlemaster Gorvash. \"Good. Children die quickly.\"",
  "bs-scald": "Heat ripples over the Flame Crest. A shadow passes over you, and a black drake drops onto the ridge with a crash that splits the rock, molten light glowing between its scales. Whelps scramble out of the nest behind it, shrieking.",
  "brd-detention": "You drop out of the ore chute into red light and the smell of hot iron. Cells ring the chamber, and in them, thin faces press against the bars. At the guard post, Dark Iron watchmen leap to their feet, and a sorcerer on the walkway above begins to chant.",
  "brd-interrogator": "The iron door opens on a round chamber lit by braziers of glowing irons. A gaunt man hangs in chains against the far wall. Before him, a thin Dark Iron woman in rune-stitched black robes turns, a glowing rod in her hand. \"More questions,\" says the High Interrogator, \"and so many new mouths to answer them.\"",
  "brs-gate": "Above you, the Spire's great gate is grinding shut. On the stair before it, a massive orc in a crested helm turns, a satchel of papers at his belt, and beside him a black-scaled drakonid unfolds to its full height. Worgs snarl at his heels. \"Windsor's little friends,\" says Kragg Bonecrusher. \"I'll add your heads to his notes.\"",
  "rr-lakeshire": "Lakeshire's bridge is a line of fire across the lake. Dragon-men with black scales and burning eyes hold the middle, and on the far bank, a robed wyrmkin raises its claws and another house bursts into flame. Whelps wheel shrieking through the smoke.",
  "sk-samuelson": "Midnight. The orchestra stops mid-note. The new guards at the doors draw their swords, and Major Samuelson steps out from beside the throne, his perfect smile splitting wider, and wider, into a mouth full of fangs. Black scales ripple up his neck. \"Regulations, I'm afraid,\" he says, and the guards behind him grow taller.",
  "sk-onyxia": "The Seal of Ascension blazes in your hand, and Lady Prestor laughs. The laugh deepens, and keeps deepening, until the windows shake. Her gown tears; black wings unfold and scrape the pillars; a head crowned with horns rises toward the vaulted ceiling. Amber eyes look down at you, burning. \"Little mortals,\" says Onyxia. \"You have ruined a very good party.\"",
};

/** The Shadow in the Court's pictures and boxed text, in the shape every plan's art takes. */
export const SHADOW_IN_THE_COURT_ART: PlanArt = { maps: SHADOW_IN_THE_COURT_MAPS, encounterMaps: SHADOW_IN_THE_COURT_ENCOUNTER_MAPS, handouts: SHADOW_IN_THE_COURT_HANDOUT_ART, villains: SHADOW_IN_THE_COURT_VILLAINS, readAloud: SHADOW_IN_THE_COURT_READ_ALOUD };
