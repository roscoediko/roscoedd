// Furnish a room: the DM draws a rectangle on the map, picks a kind of room (a library, a tavern, a barracks...) and
// it fills with props laid out the way that room would be: bookshelves along the walls, a reading table with chairs
// in the middle, candelabras in the corners, scrolls on the floor. Each kind is a recipe of rules run in order; the
// layout never overlaps two things, keeps the doorway and a lane into the room clear, and changes with the seed
// (Shuffle). The near wall (the bottom of the rectangle) is where the door goes; the far wall (the top) is where the
// throne, the altar or the bar stands.
import { prop } from "./props";

export interface Rect { x: number; y: number; w: number; h: number }
type Side = "top" | "bottom" | "left" | "right";

/** One prop to put on the map: its unturned top-left corner and size (squares), turned about its centre. */
export interface Placement { propId: string; x: number; y: number; w: number; h: number; rotation: number }

type Rule =
  /** Against the walls, one after another: each prop's width runs along the wall and its depth into the room. */
  | { at: "walls"; props: string[]; sides?: Side[]; gap?: number; chance?: number; max?: number }
  /** Centred against the far wall (a throne, an altar, the bar). */
  | { at: "far wall"; props: string[]; flank?: string }
  /** One in each corner. */
  | { at: "corners"; props: string[]; chance?: number }
  /** In the middle of the room, with seats around it. */
  | { at: "centre"; props: string[]; seats?: string; under?: boolean; minRoom?: number }
  /** Rows filling the room (tables, pews, coffins), with an aisle down the middle if asked. */
  | { at: "rows"; props: string[]; seats?: string; gap?: number; aisle?: boolean; max?: number }
  /** A runner from the door up to the far wall. */
  | { at: "aisle"; props: string[] }
  /** Here and there on the free floor. */
  | { at: "scatter"; props: string[]; count: [number, number] };

export interface RoomKind {
  id: string;
  name: string;
  blurb: string;
  /** The door the walls get. */
  door: string;
  /** The floor it's laid on, and what its walls are made of. */
  floor: string;
  wall: string;
  /** Rooms that are really outdoor spots don't get walls unless asked. */
  outdoor?: boolean;
  rules: Rule[];
}

export const ROOM_KINDS: RoomKind[] = [
  { id: "library", name: "Library", blurb: "Bookshelves along the walls, a reading table, a lectern and scrolls.", floor: "wood-planks", wall: "stone", door: "wooden-door", rules: [
    { at: "centre", props: ["round-rug"], under: true },
    { at: "walls", props: ["bookshelf"], sides: ["top", "left", "right"], gap: 0 },
    { at: "corners", props: ["candelabra"], chance: 0.8 },
    { at: "centre", props: ["long-table"], seats: "chair", minRoom: 6 },
    { at: "centre", props: ["round-table"], seats: "chair" },
    { at: "scatter", props: ["lectern", "armchair", "scroll-pile", "spellbook-stand", "desk"], count: [2, 4] },
  ] },
  { id: "tavern", name: "Tavern common room", blurb: "A bar at the far wall with kegs, tables with stools, a fireplace.", floor: "wood-planks", wall: "timber", door: "wooden-door", rules: [
    { at: "far wall", props: ["bar-counter"] },
    { at: "walls", props: ["kegs", "wine-rack"], sides: ["top"], gap: 0.5, max: 2 },
    { at: "walls", props: ["fireplace"], sides: ["left", "right"], max: 1 },
    { at: "corners", props: ["barrel", "barrel-cluster"], chance: 0.7 },
    { at: "rows", props: ["table-with-mugs", "round-table", "card-table"], seats: "stool", gap: 1, max: 8 },
    { at: "walls", props: ["bench", "dartboard"], sides: ["left", "right"], gap: 1, max: 3 },
    { at: "scatter", props: ["spilled-tankards", "standing-torch"], count: [1, 2] },
  ] },
  { id: "bedroom", name: "Bedroom", blurb: "A bed against the far wall, wardrobe, drawers, a chest and a rug.", floor: "wood-planks", wall: "timber", door: "wooden-door", rules: [
    { at: "far wall", props: ["double-bed", "bed"], flank: "nightstand" },
    { at: "centre", props: ["bearskin-rug", "round-rug"], under: true },
    { at: "walls", props: ["wardrobe", "chest-of-drawers", "wooden-chest", "desk"], sides: ["left", "right"], gap: 1, max: 4 },
    { at: "corners", props: ["candelabra", "armchair"], chance: 0.5 },
    { at: "scatter", props: ["candles", "bathtub", "folding-screen"], count: [0, 2] },
  ] },
  { id: "barracks", name: "Barracks", blurb: "Bunks along the side walls, weapon racks, footlockers and a mess table.", floor: "wood-planks", wall: "stone", door: "reinforced-door", rules: [
    { at: "walls", props: ["sword-rack", "spear-rack", "shield-rack"], sides: ["top"], gap: 0.5, max: 3 },
    { at: "walls", props: ["bunk-beds", "bed"], sides: ["left", "right"], gap: 0.5 },
    { at: "centre", props: ["long-table"], seats: "bench" },
    { at: "corners", props: ["footlocker", "standing-torch"], chance: 0.7 },
    { at: "scatter", props: ["footlocker", "helmet", "packs-and-gear"], count: [1, 3] },
  ] },
  { id: "armory", name: "Armory", blurb: "Racks of every weapon on the walls, armor stands down the middle.", floor: "flagstone", wall: "stone", door: "iron-door", rules: [
    { at: "walls", props: ["sword-rack", "spear-rack", "axe-rack", "bow-rack", "shield-rack", "mixed-weapon-rack"], gap: 0.5 },
    { at: "rows", props: ["plate-armor-stand", "leather-armor-stand"], gap: 1, max: 6 },
    { at: "corners", props: ["crate-of-weapons", "pile-of-weapons"], chance: 0.8 },
    { at: "scatter", props: ["training-dummy", "anvil"], count: [0, 1] },
  ] },
  { id: "kitchen", name: "Kitchen", blurb: "An oven at the far wall, pantry shelves, a work table, sacks and barrels.", floor: "flagstone", wall: "brick", door: "wooden-door", rules: [
    { at: "far wall", props: ["stone-oven"] },
    { at: "walls", props: ["pantry-shelves", "wine-rack", "butcher-block", "washtub"], sides: ["top", "left", "right"], gap: 0.5, chance: 0.85 },
    { at: "centre", props: ["long-table", "workbench"] },
    { at: "corners", props: ["barrel", "grain-sacks", "crate"], chance: 0.8 },
    { at: "scatter", props: ["cauldron", "bread-and-cheese", "roast-boar", "wicker-basket", "crate-of-apples"], count: [2, 4] },
  ] },
  { id: "dining-hall", name: "Dining hall", blurb: "A feast table down the middle, a fireplace, a chandelier, torches.", floor: "dark-wood", wall: "stone", door: "double-doors", rules: [
    { at: "far wall", props: ["fireplace"] },
    { at: "centre", props: ["feast-table"], seats: "chair", minRoom: 7 },
    { at: "centre", props: ["long-table"], seats: "chair" },
    { at: "corners", props: ["standing-torch", "candelabra"] },
    { at: "walls", props: ["wall-shelves", "wine-rack"], sides: ["left", "right"], gap: 2, max: 2 },
    { at: "scatter", props: ["kegs", "barrel"], count: [0, 2] },
  ] },
  { id: "throne-room", name: "Throne room", blurb: "A throne at the far wall, a long rug, pillars and braziers.", floor: "marble", wall: "stone", door: "double-doors", rules: [
    { at: "far wall", props: ["throne"], flank: "standing-torch" },
    { at: "aisle", props: ["long-rug"] },
    { at: "walls", props: ["pillar"], sides: ["left", "right"], gap: 1.5 },
    { at: "corners", props: ["brazier"] },
    { at: "scatter", props: ["king-statue", "statue-of-a-hero"], count: [0, 1] },
  ] },
  { id: "chapel", name: "Chapel", blurb: "An altar, rows of pews with an aisle, candles and a holy brazier.", floor: "marble", wall: "stone", door: "temple-doors", rules: [
    { at: "far wall", props: ["altar"], flank: "candelabra" },
    { at: "rows", props: ["pews", "bench"], aisle: true, gap: 1 },
    { at: "corners", props: ["holy-brazier", "candelabra"], chance: 0.8 },
    { at: "scatter", props: ["holy-shrine", "lectern"], count: [0, 1] },
  ] },
  { id: "wizard-study", name: "Wizard's study", blurb: "Books and potions on the walls, a glowing circle, orbs and scrolls.", floor: "dark-wood", wall: "stone", door: "wooden-door", rules: [
    { at: "centre", props: ["arcane-circle"], under: true },
    { at: "walls", props: ["bookshelf", "potion-shelf"], sides: ["top", "left", "right"], gap: 0.5 },
    { at: "corners", props: ["candelabra", "mana-crystal"], chance: 0.8 },
    { at: "scatter", props: ["desk", "crystal-ball", "arcane-orb-pedestal", "spellbook-stand", "scroll-pile", "enchanting-table"], count: [3, 5] },
  ] },
  { id: "alchemy-lab", name: "Alchemy lab", blurb: "Workbenches of flasks, potion shelves, a cauldron and ingredients.", floor: "flagstone", wall: "stone", door: "wooden-door", rules: [
    { at: "walls", props: ["potion-shelf", "wall-shelves", "alchemy-table"], sides: ["top", "left", "right"], gap: 0.5 },
    { at: "centre", props: ["alchemy-table"] },
    { at: "corners", props: ["barrel", "clay-urns", "amphorae"], chance: 0.8 },
    { at: "scatter", props: ["cauldron", "scroll-pile", "wicker-basket", "candles"], count: [2, 3] },
  ] },
  { id: "storeroom", name: "Storeroom", blurb: "Crates, barrels and sacks stacked along the walls and in the corners.", floor: "wood-planks", wall: "timber", door: "wooden-door", rules: [
    { at: "corners", props: ["stacked-crates", "barrel-cluster", "pile-of-sacks"] },
    { at: "walls", props: ["crate", "barrel", "grain-sacks", "wall-shelves", "amphorae"], gap: 0, chance: 0.8 },
    { at: "scatter", props: ["crate", "barrel", "wicker-basket", "grain-sacks", "crate-of-apples"], count: [2, 5] },
  ] },
  { id: "prison", name: "Prison", blurb: "Shackles and straw pallets along the walls, a cage, bones and a rack.", floor: "dungeon-stone", wall: "dungeon", door: "cell-door", rules: [
    { at: "walls", props: ["wall-shackles", "straw-pallet"], sides: ["top", "left", "right"], gap: 1 },
    { at: "corners", props: ["cobwebs", "bone-pile"], chance: 0.7 },
    { at: "centre", props: ["hanging-cage", "torture-rack"] },
    { at: "scatter", props: ["bone-pile", "skeleton", "standing-torch", "floor-grate"], count: [1, 3] },
  ] },
  { id: "smithy", name: "Smithy", blurb: "A forge at the far wall, an anvil, grindstone, racks and a quench barrel.", floor: "cobblestone", wall: "brick", door: "wooden-door", rules: [
    { at: "far wall", props: ["dwarven-forge"] },
    { at: "walls", props: ["workbench", "sword-rack", "axe-rack", "woodpile"], sides: ["left", "right"], gap: 0.5 },
    { at: "centre", props: ["anvil"] },
    { at: "corners", props: ["rain-barrel", "crate-of-weapons", "firewood-pile"], chance: 0.8 },
    { at: "scatter", props: ["grindstone", "pile-of-weapons", "warhammer"], count: [1, 2] },
  ] },
  { id: "crypt", name: "Crypt", blurb: "Rows of sarcophagi and coffins, bones, cobwebs and candles.", floor: "dungeon-stone", wall: "dungeon", door: "stone-door", rules: [
    { at: "rows", props: ["sarcophagus", "coffin", "open-coffin"], gap: 1, aisle: true },
    { at: "corners", props: ["cobwebs", "skull-pile", "candles"] },
    { at: "walls", props: ["candles"], sides: ["left", "right"], gap: 2, chance: 0.6 },
    { at: "scatter", props: ["bone-pile", "skeleton", "spider-egg-sac"], count: [1, 3] },
  ] },
  { id: "treasure-vault", name: "Treasure vault", blurb: "A hoard in the middle, chests on the walls, and a trap or two (hidden).", floor: "dungeon-stone", wall: "dungeon", door: "iron-door", rules: [
    { at: "centre", props: ["treasure-hoard"] },
    { at: "walls", props: ["ornate-chest", "wooden-chest", "strongbox", "open-chest-with-gold"], gap: 0.5 },
    { at: "corners", props: ["brazier", "king-statue"] },
    { at: "scatter", props: ["pressure-plate", "dart-trap", "rune-trap"], count: [1, 2] },
    { at: "scatter", props: ["coin-purse", "skeleton"], count: [1, 2] },
  ] },
  { id: "ritual-chamber", name: "Ritual chamber", blurb: "A summoning circle, an altar, braziers, candles and shackled captives.", floor: "cave-floor", wall: "cave", door: "iron-door", rules: [
    { at: "centre", props: ["summoning-circle", "blood-ritual-circle"], under: true },
    { at: "far wall", props: ["altar", "burning-blade-altar"], flank: "fel-brazier" },
    { at: "corners", props: ["fel-brazier", "brazier", "ritual-candles"] },
    { at: "walls", props: ["wall-shackles"], sides: ["left", "right"], gap: 1, chance: 0.7 },
    { at: "scatter", props: ["candles", "bone-pile", "bloodstain"], count: [1, 3] },
  ] },
  { id: "campsite", name: "Campsite", blurb: "A campfire ringed by bedrolls, tents at the edges, gear and firewood.", floor: "grass", wall: "palisade", door: "wooden-gate", outdoor: true, rules: [
    { at: "centre", props: ["campfire"], seats: "bedroll" },
    { at: "corners", props: ["small-tent", "lean-to"], chance: 0.8 },
    { at: "scatter", props: ["packs-and-gear", "firewood-pile", "cooking-pot", "saddle", "woodpile"], count: [2, 4] },
  ] },
];

export const roomKind = (id: string): RoomKind | undefined => ROOM_KINDS.find((r) => r.id === id);

/** A small seeded random number source, so the same seed lays a room out the same way (and Shuffle changes it). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lay a room out: the props to place, with nothing overlapping and the way in kept clear. */
export function furnishRoom(kindId: string, room: Rect, seed = 1): Placement[] {
  const kind = roomKind(kindId);
  if (!kind) return [];
  const rand = rng(seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const Q = 4; // quarter squares
  const cols = Math.round(room.w * Q), rows = Math.round(room.h * Q);
  const taken = new Uint8Array(cols * rows);
  const out: Placement[] = [];
  // Keep the doorway and a lane into the room clear (the middle of the near wall, 2 squares in; 1 wide).
  const lane = { x: room.w / 2 - 0.5, y: Math.max(0, room.h - 2), w: 1, h: Math.min(2, room.h) };
  const cells = (r: Rect) => {
    const x0 = Math.round((r.x - room.x) * Q), y0 = Math.round((r.y - room.y) * Q);
    return { x0, y0, x1: x0 + Math.round(r.w * Q), y1: y0 + Math.round(r.h * Q) };
  };
  const inLane = (r: Rect) => r.x - room.x < lane.x + lane.w && r.x - room.x + r.w > lane.x && r.y - room.y < lane.y + lane.h && r.y - room.y + r.h > lane.y;
  const free = (r: Rect) => {
    const { x0, y0, x1, y1 } = cells(r);
    if (x0 < 0 || y0 < 0 || x1 > cols || y1 > rows || inLane(r)) return false;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (taken[y * cols + x]) return false;
    return true;
  };
  const mark = (r: Rect) => {
    const { x0, y0, x1, y1 } = cells(r);
    for (let y = Math.max(0, y0); y < Math.min(rows, y1); y++) for (let x = Math.max(0, x0); x < Math.min(cols, x1); x++) taken[y * cols + x] = 1;
  };
  /** Place a prop so its turned footprint is the box r (rotation 0/90/180/270). */
  const put = (propId: string, r: Rect, rotation: number, under = false): boolean => {
    const p = prop(propId);
    if (!p) return false;
    if (!under && !free(r)) return false;
    if (!under) mark(r);
    const turned = rotation % 180 !== 0;
    const w = turned ? r.h : r.w, h = turned ? r.w : r.h;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    out.push({ propId, x: cx - w / 2, y: cy - h / 2, w, h, rotation });
    return true;
  };
  const size = (id: string) => { const p = prop(id); return p ? { w: p.w, h: p.h } : { w: 1, h: 1 }; };
  /** A prop's footprint against a wall: its width along the wall, its depth into the room. */
  const onWall = (id: string, side: Side, along: number): { r: Rect; rot: number } => {
    const { w, h } = size(id);
    switch (side) {
      case "top": return { r: { x: room.x + along, y: room.y, w, h }, rot: 0 };
      case "bottom": return { r: { x: room.x + along, y: room.y + room.h - h, w, h }, rot: 180 };
      case "left": return { r: { x: room.x, y: room.y + along, w: h, h: w }, rot: 270 };
      case "right": return { r: { x: room.x + room.w - h, y: room.y + along, w: h, h: w }, rot: 90 };
    }
  };
  /** Seats around a table (or bedrolls round a fire): along each side, about one a square, facing in. */
  const seatAround = (t: Rect, seat: string) => {
    // A seat's width runs along the table's edge and its depth away from it (a bedroll lies pointing out).
    const { w: wide, h: deep } = size(seat);
    const per = (len: number) => Math.max(1, Math.floor((len + 0.25) / (wide + 0.5)));
    const q = (n: number) => Math.round(n * 4) / 4;
    const n1 = per(t.w), n2 = per(t.h);
    const small = t.w <= 2.5 && t.h <= 2.5;
    // Seats go along the long sides (both pairs for a small table).
    if (small || t.w >= t.h) for (let i = 0; i < n1; i++) {
      const x = q(t.x + (t.w / n1) * (i + 0.5) - wide / 2);
      put(seat, { x, y: q(t.y - deep), w: wide, h: deep }, 180);
      put(seat, { x, y: q(t.y + t.h), w: wide, h: deep }, 0);
    }
    if (small || t.h > t.w) for (let i = 0; i < n2; i++) {
      const y = q(t.y + (t.h / n2) * (i + 0.5) - wide / 2);
      put(seat, { x: q(t.x - deep), y, w: deep, h: wide }, 90);
      put(seat, { x: q(t.x + t.w), y, w: deep, h: wide }, 270);
    }
  };
  /** The middle of the room, nudged so a footprint fits on the quarter grid. */
  const middle = (w: number, h: number, dy = 0): Rect => ({ x: room.x + Math.round(((room.w - w) / 2) * 4) / 4, y: room.y + Math.round(((room.h - h) / 2 + dy) * 4) / 4, w, h });

  let centred = false; // one centrepiece (the first of the centre rules that fits)
  for (const rule of kind.rules) {
    switch (rule.at) {
      case "far wall": {
        const id = pick(rule.props.filter((x) => size(x).w <= room.w - 1)) ?? rule.props[0];
        const { w, h } = size(id);
        const r = { x: room.x + Math.round(((room.w - w) / 2) * 4) / 4, y: room.y, w, h };
        if (put(id, r, 0) && rule.flank) {
          const f = size(rule.flank);
          put(rule.flank, { x: r.x - f.w - 0.25, y: room.y, w: f.w, h: f.h }, 0);
          put(rule.flank, { x: r.x + w + 0.25, y: room.y, w: f.w, h: f.h }, 0);
        }
        break;
      }
      case "walls": {
        let placed = 0;
        for (const side of rule.sides ?? (["top", "left", "right", "bottom"] as Side[])) {
          const len = side === "top" || side === "bottom" ? room.w : room.h;
          let along = 0;
          while (along < len && (rule.max == null || placed < rule.max)) {
            const id = pick(rule.props);
            const { w } = size(id);
            if (along + w > len) { along += 0.25; continue; }
            const spot = onWall(id, side, along);
            if ((rule.chance == null || rand() < rule.chance) && put(id, spot.r, spot.rot)) { placed++; along += w + (rule.gap ?? 0); } else along += 0.25;
          }
        }
        break;
      }
      case "corners": {
        const corners: [number, number][] = [[0, 0], [1, 0], [0, 1], [1, 1]];
        for (const [cx, cy] of corners) {
          if (rule.chance != null && rand() > rule.chance) continue;
          const id = pick(rule.props);
          const { w, h } = size(id);
          // Long things lie along the near/far wall.
          const r = { x: cx ? room.x + room.w - w : room.x, y: cy ? room.y + room.h - h : room.y, w, h };
          put(id, r, 0);
        }
        break;
      }
      case "centre": {
        if (!rule.under && (centred || (rule.minRoom && Math.max(room.w, room.h) < rule.minRoom))) break;
        const id = pick(rule.props);
        let { w, h } = size(id);
        // A long piece turns to run the long way of the room.
        let rot = 0;
        if (room.h > room.w && w > h) { rot = 90; [w, h] = [h, w]; }
        if (w > room.w - 1 || h > room.h - 2) break;
        const r = middle(w, h, -0.5);
        if (put(id, r, rot, rule.under)) {
          if (!rule.under) centred = true;
          if (rule.seats) seatAround(r, rule.seats);
        }
        break;
      }
      case "rows": {
        // The first piece that fits sets the size (pews, or benches in a narrow chapel); the rest of that size mix in.
        for (const id0 of [...new Set(rule.props)]) {
        const { w, h } = size(id0);
        const gap = rule.gap ?? 1;
        // Leave a square's walk all round (inside whatever's on the walls), and an aisle down the middle if asked.
        const seatPad = rule.seats ? 0.75 : 0;
        const stepX = w + gap + seatPad * 2, stepY = h + gap + seatPad * 2;
        let n = 0;
        for (let y = room.y + 1 + seatPad; y + h <= room.y + room.h - 1 - seatPad; y += stepY) {
          const xs: number[] = [];
          if (rule.aisle) {
            // Out from an aisle down the middle, both ways.
            const mid = room.x + room.w / 2;
            for (let x = mid - 0.75 - w; x >= room.x; x -= stepX) xs.push(x);
            for (let x = mid + 0.75; x + w <= room.x + room.w; x += stepX) xs.push(x);
          } else {
            const row: number[] = [];
            for (let x = room.x + 0.75 + seatPad; x + w <= room.x + room.w - 0.75 - seatPad; x += stepX) row.push(x);
            // centre the row
            const span = row.length ? row[row.length - 1] + w - row[0] : 0;
            const shift = row.length ? (room.w - span) / 2 - (row[0] - room.x) : 0;
            for (const x of row) xs.push(x + shift);
          }
          for (const x0 of xs) {
            if (rule.max != null && n >= rule.max) break;
            const r = { x: Math.round(x0 * 4) / 4, y: Math.round(y * 4) / 4, w, h };
            const id = rule.props.length > 1 ? pick(rule.props.filter((p) => size(p).w === w && size(p).h === h)) ?? id0 : id0;
            if (put(id, r, 0)) { n++; if (rule.seats) seatAround(r, rule.seats); }
          }
          if (rule.max != null && n >= rule.max) break;
        }
        if (n) break;
        }
        break;
      }
      case "aisle": {
        const id = pick(rule.props);
        const { w, h } = size(id);
        // Turned to run from the door to the far wall (its length up the room), under everything.
        const len = Math.min(w, room.h - 2);
        put(id, { x: room.x + Math.round(((room.w - h) / 2) * 4) / 4, y: room.y + Math.round(((room.h - len) / 2 + 0.5) * 4) / 4, w: h, h: len }, 90, true);
        break;
      }
      case "scatter": {
        const n = rule.count[0] + Math.floor(rand() * (rule.count[1] - rule.count[0] + 1));
        for (let i = 0; i < n; i++) {
          const id = pick(rule.props);
          const { w, h } = size(id);
          for (let tries = 0; tries < 40; tries++) {
            const r = { x: room.x + 0.5 + Math.round(rand() * Math.max(0, room.w - w - 1) * 4) / 4, y: room.y + 0.5 + Math.round(rand() * Math.max(0, room.h - h - 1) * 4) / 4, w, h };
            if (put(id, r, 0)) break;
          }
        }
        break;
      }
    }
  }
  return out;
}

/** The walls round a room: the far and side walls whole, the near wall with a doorway in the middle for its door. */
export function roomWalls(room: Rect, doorWidth = 1): { walls: { a: { x: number; y: number }; b: { x: number; y: number } }[]; door: { x: number; y: number } } {
  const { x, y, w, h } = room;
  const mid = x + w / 2;
  return {
    walls: [
      { a: { x, y }, b: { x: x + w, y } },
      { a: { x, y }, b: { x, y: y + h } },
      { a: { x: x + w, y }, b: { x: x + w, y: y + h } },
      { a: { x, y: y + h }, b: { x: mid - doorWidth / 2, y: y + h } },
      { a: { x: mid + doorWidth / 2, y: y + h }, b: { x: x + w, y: y + h } },
    ],
    door: { x: mid, y: y + h },
  };
}
