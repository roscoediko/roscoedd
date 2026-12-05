// Floors and walls for maps without a painted background (or to build a room on one): floor tiles that repeat
// seamlessly across any rectangle, and wall styles drawn along walls so everyone sees stone, brick or timber where
// the walls are. The textures are drawn by tools/art/tiles.py (keep the ids in step with it).

export interface FloorTile { id: string; name: string; outdoor?: boolean }
export interface WallStyle { id: string; name: string }

export const FLOOR_TILES: FloorTile[] = [
  { id: "wood-planks", name: "Wooden planks" }, { id: "dark-wood", name: "Dark wood" }, { id: "flagstone", name: "Flagstones" },
  { id: "cobblestone", name: "Cobblestones" }, { id: "dungeon-stone", name: "Dungeon stone" }, { id: "sandstone-tiles", name: "Sandstone tiles" },
  { id: "brick-floor", name: "Brick floor" }, { id: "marble", name: "Marble" }, { id: "carpet", name: "Red carpet" }, { id: "straw", name: "Straw" },
  { id: "cave-floor", name: "Cave floor" }, { id: "dirt", name: "Dirt", outdoor: true }, { id: "grass", name: "Grass", outdoor: true },
  { id: "sand", name: "Sand", outdoor: true }, { id: "snow", name: "Snow", outdoor: true }, { id: "mud", name: "Mud", outdoor: true },
  { id: "water", name: "Water", outdoor: true }, { id: "lava", name: "Lava", outdoor: true },
];

export const WALL_STYLES: WallStyle[] = [
  { id: "stone", name: "Stone" }, { id: "dungeon", name: "Dark dungeon stone" }, { id: "brick", name: "Brick" }, { id: "timber", name: "Timber" },
  { id: "cave", name: "Cave rock" }, { id: "palisade", name: "Log palisade" }, { id: "hedge", name: "Hedge" },
];

export const floorTile = (id: string) => FLOOR_TILES.find((f) => f.id === id);
export const wallStyle = (id: string) => WALL_STYLES.find((w) => w.id === id);

/** Squares one floor picture covers (it repeats every 2 squares). */
export const TILE_SQUARES = 2;
/** How thick a drawn wall looks, in squares. */
export const WALL_THICKNESS = 0.3;
