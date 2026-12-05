// Furnish a room: a kind of room and a rectangle become a sensible layout of props. Nothing overlaps, everything is
// inside the room, the way in from the door stays clear, and the same seed gives the same room (Shuffle changes it).
import { describe, expect, it } from "vitest";
import { ROOM_KINDS, furnishRoom, prop, roomKind, roomWalls, type Placement } from "../src";

const ROOM = { x: 3, y: 2, w: 9, h: 7 };
/** The box a placement covers once turned (they turn by quarter turns). */
const box = (p: Placement) => {
  const turned = p.rotation % 180 !== 0;
  const w = turned ? p.h : p.w, h = turned ? p.w : p.h;
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
};
const overlap = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
/** Rugs, circles and runners lie under things. */
const under = new Set(ROOM_KINDS.flatMap((k) => k.rules.flatMap((r) => ("under" in r && r.under) || r.at === "aisle" ? r.props : [])));

describe("furnishing rooms", () => {
  it("there are 18 kinds of room, each built from props that exist, with a door that is a door", () => {
    expect(ROOM_KINDS.length).toBe(18);
    expect(new Set(ROOM_KINDS.map((k) => k.id)).size).toBe(18);
    for (const k of ROOM_KINDS) {
      expect(prop(k.door)?.door, k.id).toBe(true);
      for (const r of k.rules) for (const id of r.props) expect(prop(id), `${k.id}: ${id}`).toBeTruthy();
      for (const r of k.rules) if ("flank" in r && r.flank) expect(prop(r.flank), r.flank).toBeTruthy();
      for (const r of k.rules) if ("seats" in r && r.seats) expect(prop(r.seats), r.seats).toBeTruthy();
    }
  });
  for (const k of ROOM_KINDS) it(`${k.name}: nothing overlaps, all inside, the way in is clear, at any size`, () => {
    for (const room of [ROOM, { x: 0, y: 0, w: 5, h: 4 }, { x: 1, y: 1, w: 7, h: 12 }, { x: 0, y: 0, w: 14, h: 10 }, { x: 2, y: 2, w: 3, h: 3 }]) {
      for (const seed of [1, 2, 3]) {
        const items = furnishRoom(k.id, room, seed);
        const solid = items.filter((p) => !under.has(p.propId)).map(box);
        for (const b of items.map(box)) {
          expect(b.x, k.id).toBeGreaterThanOrEqual(room.x - 0.01);
          expect(b.y, k.id).toBeGreaterThanOrEqual(room.y - 0.01);
          expect(b.x + b.w, k.id).toBeLessThanOrEqual(room.x + room.w + 0.01);
          expect(b.y + b.h, k.id).toBeLessThanOrEqual(room.y + room.h + 0.01);
        }
        for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++)
          expect(overlap(solid[i], solid[j]), `${k.id} ${room.w}x${room.h} seed ${seed}: ${JSON.stringify([items.filter((p) => !under.has(p.propId))[i], items.filter((p) => !under.has(p.propId))[j]])}`).toBe(false);
        // The doorway (middle of the near wall) and a square in front of it are clear of solid things.
        const lane = { x: room.x + room.w / 2 - 0.5, y: room.y + room.h - Math.min(2, room.h), w: 1, h: Math.min(2, room.h) };
        for (const b of solid) expect(overlap(b, lane), `${k.id} blocks the door`).toBe(false);
        // Only quarter turns and quarter squares.
        for (const p of items) { expect([0, 90, 180, 270]).toContain(p.rotation); expect((p.w * 4) % 1).toBe(0); }
      }
      // A decent room has something in it.
      if (room.w >= 5 && room.h >= 4) expect(furnishRoom(k.id, room, 1).length, `${k.id} ${room.w}x${room.h}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("the same seed lays it out the same way; Shuffle (another seed) changes it", () => {
    for (const k of ROOM_KINDS) expect(furnishRoom(k.id, ROOM, 42)).toEqual(furnishRoom(k.id, ROOM, 42));
    const differ = ROOM_KINDS.filter((k) => JSON.stringify(furnishRoom(k.id, ROOM, 1)) !== JSON.stringify(furnishRoom(k.id, ROOM, 2)));
    expect(differ.length).toBeGreaterThanOrEqual(ROOM_KINDS.length - 2);
  });
  it("rooms hold what they should", () => {
    const has = (kind: string, ids: string[]) => { const got = new Set(furnishRoom(kind, ROOM, 5).map((p) => p.propId)); return ids.filter((x) => !got.has(x)); };
    expect(has("library", ["bookshelf", "chair"])).toEqual([]);
    expect(furnishRoom("library", ROOM, 5).filter((p) => p.propId === "bookshelf").length).toBeGreaterThanOrEqual(6);
    expect(has("tavern", ["bar-counter", "stool"])).toEqual([]);
    expect(has("chapel", ["altar"])).toEqual([]);
    expect(furnishRoom("chapel", ROOM, 5).filter((p) => p.propId === "pews" || p.propId === "bench").length).toBeGreaterThanOrEqual(4);
    expect(has("throne-room", ["throne", "long-rug", "pillar"])).toEqual([]);
    expect(has("barracks", ["long-table"])).toEqual([]);
    expect(furnishRoom("barracks", ROOM, 5).filter((p) => p.propId === "bunk-beds" || p.propId === "bed").length).toBeGreaterThanOrEqual(4);
    expect(has("campsite", ["campfire", "bedroll"])).toEqual([]);
    expect(furnishRoom("treasure-vault", ROOM, 5).some((p) => prop(p.propId)?.trap)).toBe(true);
    // The throne and the altar sit centred on the far wall.
    const throne = furnishRoom("throne-room", ROOM, 5).find((p) => p.propId === "throne")!;
    expect(throne.y).toBe(ROOM.y);
    expect(throne.x + throne.w / 2).toBeCloseTo(ROOM.x + ROOM.w / 2, 0);
    // Bookshelves turn to lie flat against the side walls.
    const shelves = furnishRoom("library", ROOM, 5).filter((p) => p.propId === "bookshelf");
    expect(shelves.some((p) => p.rotation === 90)).toBe(true);
    expect(shelves.some((p) => p.rotation === 270)).toBe(true);
    expect(furnishRoom("nope", ROOM)).toEqual([]);
    expect(roomKind("library")?.name).toBe("Library");
  });
  it("walls go round the room with a doorway in the middle of the near wall", () => {
    const { walls, door } = roomWalls(ROOM, 1);
    expect(walls.length).toBe(5);
    expect(door).toEqual({ x: 7.5, y: 9 });
    const near = walls.filter((w) => w.a.y === 9 && w.b.y === 9);
    expect(near.map((w) => [w.a.x, w.b.x])).toEqual([[3, 7], [8, 12]]);
  });
});
