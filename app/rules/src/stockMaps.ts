// Stock battle maps: places a fight can break out that no campaign plans for (a camp at night, a road, an inn,
// a cave). Painted once in the campaign maps' style (top-down, 24 × 16 squares) and kept in data/art/stock-maps;
// the DM picks one on the Map page and it becomes a new map, its picture copied into the campaign.

export interface StockMap {
  id: string;
  name: string;
  /** Where it fits, for the picker. */
  group: "On the road" | "Settled places" | "Underground and ruins" | "Wild places";
  /** A line for the picker: what's there and what it's good for. */
  blurb: string;
  /** What the picture shows, for the painter (no text, no people). */
  scene: string;
}

const m = (id: string, name: string, group: StockMap["group"], blurb: string, scene: string): StockMap => ({ id, name, group, blurb, scene });

export const STOCK_MAPS: StockMap[] = [
  // On the road
  m("campsite-night", "Campsite at night", "On the road", "A camp in a forest clearing: an ambush while the party sleeps.",
    "a small forest clearing at night: a crackling campfire ringed with stones in the middle, four bedrolls and two small canvas tents around it, packs and a cooking pot, a tethered horse at one edge, dense dark pine and oak trees all around with a few gaps leading into the woods, a fallen log to sit on, moonlight and warm firelight"),
  m("wagon-circle", "Wagon circle camp", "On the road", "A caravan circled for the night beside the road.",
    "a caravan camp on open grassland: five covered wagons drawn into a rough circle, a campfire and cooking tripod inside the circle, crates and barrels stacked between the wagons, horses picketed outside the ring, a dirt road passing along one side, scattered bushes and a lone tree, evening light"),
  m("forest-road", "Forest road ambush", "On the road", "A road through thick woods, blocked by a fallen tree.",
    "a dirt road winding through a dense forest from one side to the other, a large fallen tree lying across the road, thick undergrowth and ferns on both verges, boulders and old tree stumps for cover, a shallow ditch along the road, a broken cart wheel, dappled daylight"),
  m("crossroads", "Crossroads", "On the road", "Four roads meet at a signpost and an old watchtower.",
    "a crossroads of two dirt roads meeting in the middle, a wooden signpost with blank arms at the centre, a small ruined stone watchtower on one corner, low stone walls and hedges along the roads, a wooden trough and a well on another corner, grass fields, daylight"),
  m("river-ford", "River ford and bridge", "On the road", "A shallow ford beside an old stone bridge.",
    "a river flowing across the middle of the map, an old arched stone bridge crossing it on one side, a shallow rocky ford with stepping stones on the other side, reeds and willows on the banks, a dirt road leading to the bridge on both banks, mossy rocks, daylight"),
  // Settled places
  m("village-square", "Village square", "Settled places", "A market square: a brawl, a riot or a raid.",
    "a small village square paved with cobblestones: a stone well in the centre, four wooden market stalls with awnings, crates of vegetables and barrels, timber-framed houses with thatched roofs around the edges with doors facing the square, a notice board with blank pages, alleys leading out between the houses, daylight"),
  m("farmstead", "Farmstead", "Settled places", "A farm under attack: barn, fields and pens.",
    "a farmstead: a timber farmhouse and a large red barn, a fenced pen with a trough, rows of crops in tilled fields, haystacks, a scarecrow, a wooden windmill at one corner, a dirt track and a stone wall around the yard, daylight"),
  m("inn-common-room", "Inn common room", "Settled places", "Inside a tavern: tables, bar, hearth and stairs.",
    "the interior of a cosy tavern common room seen from above with the roof removed: a long wooden bar with stools and casks behind it, a large stone hearth with a fire, round tables with chairs and benches, a staircase going up in one corner, a door to the kitchen, a front door, rugs on wooden floorboards, warm candlelight"),
  m("inn-yard", "Inn yard and stables", "Settled places", "The yard behind a roadside inn.",
    "the yard of a roadside inn: the back of a timber inn building along the top edge with a back door, a stable block with open stalls and hay bales, a water trough, a parked wagon, a woodpile with an axe in a block, a small vegetable garden, a gate to the road, cobbles and dirt, evening light"),
  m("city-streets", "City streets at night", "Settled places", "Narrow streets and alleys between tall houses.",
    "narrow cobbled city streets at night between tall stone and timber houses: a crossroads of streets with two dark alleys, a canal with a small footbridge along one side, lamp posts casting pools of light, barrels, crates and a parked handcart, steps down to a cellar door, rooftops edging the map, moonlight"),
  m("harbor-docks", "Harbor docks", "Settled places", "Wooden piers, a warehouse and a moored ship.",
    "a harbour seen from above: wooden piers jutting into dark water, a moored two-masted ship alongside one pier, a stone quay with a warehouse with open doors, stacks of crates, barrels, coiled ropes and fishing nets, a small crane, a rowing boat tied up, daylight"),
  m("ship-deck", "Ship's deck", "Settled places", "Aboard a ship at sea: boarders or a storm.",
    "the deck of a large two-masted sailing ship at sea seen from directly above, filling most of the map: wooden planking, two masts with rigging, a ship's wheel on a raised stern deck, cannons along both sides, hatches to the hold, barrels and coiled ropes, a small rowing boat lashed to the deck, blue sea water all around"),
  // Underground and ruins
  m("cavern", "Natural cavern", "Underground and ruins", "A cave with chambers, a pool and a narrow passage.",
    "a natural cave system: two large rocky chambers joined by a narrow passage, a still underground pool, stalagmites and fallen boulders, a ledge a few feet higher along one wall, glowing mushrooms giving a faint light, an opening to daylight at one edge, dark rock walls"),
  m("mine-tunnels", "Mine tunnels", "Underground and ruins", "Timbered tunnels, rails and ore carts.",
    "old mine tunnels: tunnels shored up with wooden beams branching through rock, a minecart rail track running through them, two ore carts, a central chamber with a lantern on a post, picks and shovels, piles of ore and rubble, a wooden ladder down a shaft, a collapsed section, lantern light"),
  m("crypt", "Crypt", "Underground and ruins", "Stone vaults of the dead.",
    "an underground crypt: a vaulted stone hall with a row of stone sarcophagi, burial niches in the walls, two side vaults behind iron gates, a raised altar at the far end with candles, cracked flagstones, cobwebs, a stone stair coming down into the crypt, cold candlelight"),
  m("ruined-keep", "Ruined keep", "Underground and ruins", "A broken castle courtyard full of rubble.",
    "the courtyard of a ruined stone keep: crumbling outer walls with a broken gatehouse, the roofless shell of a tower in one corner, piles of fallen masonry, a collapsed well, grass and weeds growing between the flagstones, a stair up to a broken wall walk, an old banner pole, overcast daylight"),
  m("bandit-hideout", "Bandit hideout", "Underground and ruins", "A palisaded camp in a rocky ravine.",
    "a bandit hideout in a rocky ravine: a rough wooden palisade with a gate, tents and lean-to shelters, a campfire with a spit, a stockade pen, stolen crates and barrels, a lookout platform on stilts, a cave mouth in the cliff at one edge, scrubby bushes, dusk light"),
  m("graveyard-chapel", "Graveyard and chapel", "Underground and ruins", "A walled graveyard around a small stone chapel.",
    "a graveyard surrounded by a low stone wall with an iron gate: rows of gravestones and a few stone tombs, freshly dug graves, a small stone chapel with an open door at one edge, gnarled dead trees, a lantern on a post, a muddy path between the graves, mist and moonlight"),
  // Wild places
  m("mountain-pass", "Mountain pass", "Wild places", "A narrow path between a cliff and a drop.",
    "a narrow mountain pass: a rocky path winding along a cliff face, a sheer drop on one side, boulders and scree, a rope bridge crossing a gorge at one end, patches of snow, a small cave in the cliff, scrubby pines, cold daylight"),
  m("frozen-lake", "Frozen lake", "Wild places", "Snowfield and cracking ice.",
    "a frozen lake in a snowy wilderness: an expanse of cracked blue ice in the middle with a few holes of dark water, snow-covered banks with pine trees, a small abandoned ice-fishing hut, snowdrifts and boulders, footprints in the snow, pale winter light"),
  m("desert-oasis", "Desert oasis", "Wild places", "Palms and water among the dunes.",
    "a desert oasis: a small pool of clear water surrounded by palm trees and green grass, sand dunes all around, a ruined sandstone archway, a few tents and a tethered pack animal, scattered rocks and dry bushes, bright sunlight"),
  m("swamp-boardwalk", "Swamp boardwalks", "Wild places", "Rickety walkways over murky water.",
    "a swamp: rickety wooden boardwalks and planks crossing murky green water between small muddy islands, twisted trees draped with moss, reeds and lily pads, a stilt hut on one island, a half-sunken rowing boat, fog, dim light"),
  m("jungle-ruins", "Jungle ruins", "Wild places", "Overgrown stone ruins in thick jungle.",
    "overgrown jungle ruins: broken stone steps leading up to a small crumbling temple platform, fallen carved stone pillars, thick jungle trees and giant leaves, hanging vines, a stream running across one corner, a shallow pool, dappled light"),
  m("standing-stones", "Standing stones", "Wild places", "A ring of old stones on a hilltop.",
    "seen straight down from directly above with no sky and no horizon anywhere in the picture: a ring of tall ancient standing stones on flat grassy ground filling the frame, a flat altar stone in the centre, a smaller outer ring of fallen stones, heather and gorse bushes around, a dirt path crossing to the ring, a lone twisted tree, soft twilight light on the grass"),
  m("beach-cove", "Beach cove and shipwreck", "Wild places", "A sandy cove with a wrecked ship.",
    "a sandy beach cove: gentle waves along one edge, the broken hull of a wrecked ship lying on its side in the shallows, scattered crates and barrels washed ashore, rocks and tide pools, palm trees and dunes at the top edge, a small cave in the rocks, bright daylight"),
];
export const stockMap = (id: string) => STOCK_MAPS.find((x) => x.id === id);
