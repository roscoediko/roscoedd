"""Floor tiles and wall textures for the tabletop, drawn in code so they repeat without a seam.

Every floor is a 512 px square that covers 2 x 2 squares on the map and tiles in both directions; every wall is a
512 x 128 strip that tiles along the wall. Patterns that need randomness use periodic noise (filtered in frequency
space, so it wraps) and Voronoi cells measured with wrap-around, so the right edge meets the left and the bottom
meets the top.

  python3 tools/art/tiles.py            # writes app/data/art/tiles/*.webp and app/data/art/walls/*.webp
  python3 tools/art/tiles.py --sheet x.png   # also a contact sheet (each tile 2 x 2, to see the seams)
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
N = 512


def rng(seed):
    return np.random.default_rng(seed)


def noise(size, cutoff, seed, aspect=(1.0, 1.0)):
    """Periodic smooth noise in 0..1: white noise low-passed in frequency space (so it tiles)."""
    h, w = size if isinstance(size, tuple) else (size, size)
    white = rng(seed).standard_normal((h, w))
    fy = np.fft.fftfreq(h)[:, None] * h / aspect[0]
    fx = np.fft.fftfreq(w)[None, :] * w / aspect[1]
    f = np.sqrt(fx ** 2 + fy ** 2)
    out = np.real(np.fft.ifft2(np.fft.fft2(white) * np.exp(-(f / cutoff) ** 2)))
    out -= out.min()
    return out / max(out.max(), 1e-9)


def fbm(size, seed, octaves=5, base=4, aspect=(1.0, 1.0)):
    total = 0
    amp = 1.0
    norm = 0
    for i in range(octaves):
        total = total + amp * noise(size, base * 2 ** i, seed + i * 17, aspect)
        norm += amp
        amp *= 0.55
    return total / norm


def voronoi(n_pts, seed, size=N, relax=0):
    """Periodic Voronoi: the nearest and second-nearest distances, and the nearest cell's index, for every pixel."""
    r = rng(seed)
    pts = r.random((n_pts, 2)) * size
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    for _ in range(relax + 1):
        d1 = np.full((size, size), 1e9, np.float32)
        d2 = np.full((size, size), 1e9, np.float32)
        idx = np.zeros((size, size), np.int32)
        for i, (px, py) in enumerate(pts):
            dx = np.abs(xx - px)
            dx = np.minimum(dx, size - dx)
            dy = np.abs(yy - py)
            dy = np.minimum(dy, size - dy)
            d = np.sqrt(dx * dx + dy * dy)
            closer = d < d1
            d2 = np.where(closer, d1, np.minimum(d2, d))
            idx = np.where(closer, i, idx)
            d1 = np.where(closer, d, d1)
        if relax:
            # Lloyd relaxation (wrapped centroids), for evenly sized stones.
            for i in range(n_pts):
                m = idx == i
                if m.any():
                    ang_x = np.angle(np.mean(np.exp(2j * np.pi * xx[m] / size))) % (2 * np.pi)
                    ang_y = np.angle(np.mean(np.exp(2j * np.pi * yy[m] / size))) % (2 * np.pi)
                    pts[i] = [ang_x / (2 * np.pi) * size, ang_y / (2 * np.pi) * size]
            relax -= 1
    return d1, d2, idx


def cell_tint(r, n, var):
    """Each stone or board a little lighter or darker, with only a slight shift in hue."""
    return (r.normal(0, var, (n, 1)) + r.normal(0, var * 0.18, (n, 3))).astype(np.float32)


def rgb(*c):
    return np.array(c, np.float32)


def mix(a, b, t):
    t = t[..., None] if np.ndim(t) == 2 else t
    return a * (1 - t) + b * t


def to_img(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


# ------------------------------------------------------------------------------------------------ floors
def stones(seed, n, base, var, mortar_col, mortar_w, relax=1, dome=0.25, grain=0.18):
    d1, d2, idx = voronoi(n, seed, relax=relax)
    r = rng(seed + 1)
    tint = cell_tint(r, n, var)
    shade = r.uniform(-1, 1, n).astype(np.float32) * var * 0.6
    col = base[None, None, :] + tint[idx] + shade[idx][..., None]
    edge = d2 - d1
    # A little dome to each stone: lighter in the middle, darker toward its edge.
    col *= (1 - dome + dome * np.clip(edge / 18, 0, 1))[..., None]
    tex = fbm(N, seed + 3, base=6)
    col *= (1 - grain + grain * 2 * tex)[..., None]
    m = np.clip((mortar_w - edge) / 2.0, 0, 1)
    col = mix(col, mortar_col * (0.8 + 0.4 * fbm(N, seed + 4, base=10))[..., None], m)
    return col


def flagstone():
    return stones(11, 26, rgb(128, 124, 116), 10, rgb(52, 48, 44), 5)


def cobblestone():
    return stones(12, 110, rgb(120, 112, 100), 12, rgb(46, 40, 34), 4.5, relax=2, dome=0.45)


def cave_floor():
    a = fbm(N, 21, base=3)
    b = fbm(N, 22, base=12)
    ridge = 1 - np.abs(2 * fbm(N, 23, base=5) - 1)
    col = mix(rgb(72, 64, 56), rgb(118, 106, 92), a)[...]
    col *= (0.75 + 0.35 * b)[..., None]
    col = mix(col, rgb(40, 34, 30), np.clip((ridge - 0.82) * 5, 0, 1) * 0.8)
    return col


def blocks(seed, rows, cols, base, var, mortar, mw, offset=0.5, grain=0.22, chip=True):
    """Rectangular blocks in running bond (bricks, dungeon flagging, sandstone)."""
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    bh = N / rows
    bw = N / cols
    row = np.floor(yy / bh).astype(int)
    xs = (xx + (row % 2) * offset * bw) % N
    col_i = np.floor(xs / bw).astype(int)
    cell = row * cols + col_i
    r = rng(seed)
    tint = cell_tint(r, rows * cols, var)
    col = base[None, None, :] + tint[cell]
    fx = xs - col_i * bw
    fy = yy - row * bh
    edge = np.minimum(np.minimum(fx, bw - fx), np.minimum(fy, bh - fy))
    col *= (0.82 + 0.18 * np.clip(edge / 10, 0, 1))[..., None]
    col *= (1 - grain + 2 * grain * fbm(N, seed + 5, base=8))[..., None]
    if chip:
        wobble = (fbm(N, seed + 6, base=20) - 0.5) * 3
        edge = edge + wobble
    col = mix(col, mortar, np.clip((mw - edge) / 1.5, 0, 1))
    return col


def dungeon_stone():
    return blocks(31, 4, 2, rgb(96, 92, 88), 9, rgb(34, 31, 29), 3.5)


def sandstone_tiles():
    return blocks(32, 4, 4, rgb(196, 168, 120), 8, rgb(120, 98, 70), 2.5, offset=0, grain=0.12)


def brick_floor():
    return blocks(33, 16, 8, rgb(150, 74, 52), 11, rgb(92, 84, 74), 3)


def planks(seed, base, var, seam, rows=8, dark=1.0):
    """Wooden boards running left to right, each row cut into lengths at staggered joints."""
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    ph = N / rows
    row = np.floor(yy / ph).astype(int)
    r = rng(seed)
    # Each row: two boards per 512 px, joints at a random place (wrapping).
    joint = r.uniform(0, N, rows)
    xs = (xx - joint[row]) % N
    board = row * 2 + (xs >= N / 2)
    tint = cell_tint(r, rows * 2, var)
    col = base[None, None, :] + tint[board]
    grain = fbm((N, N), seed + 2, octaves=4, base=3, aspect=(0.12, 3.0))
    fine = noise((N, N), 60, seed + 3, aspect=(0.08, 4.0))
    col *= (0.78 + 0.3 * grain + 0.12 * fine)[..., None] * dark
    fy = yy - row * ph
    fxb = xs % (N / 2)
    edge_y = np.minimum(fy, ph - fy)
    edge_x = np.minimum(fxb, N / 2 - fxb)
    col *= (0.86 + 0.14 * np.clip(edge_y / 6, 0, 1))[..., None]
    col = mix(col, seam, np.clip((1.6 - np.minimum(edge_y, edge_x * 3)) / 1.2, 0, 1))
    return col


def wood_planks():
    return planks(41, rgb(142, 100, 62), 10, rgb(52, 34, 20))


def dark_wood():
    return planks(42, rgb(96, 62, 38), 8, rgb(30, 20, 12), rows=6)


def marble():
    """Chequered marble: cream and dark green squares a square across, with veins."""
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    sq = N / 2
    chk = ((np.floor(xx / sq) + np.floor(yy / sq)) % 2).astype(np.float32)
    turb = fbm(N, 51, base=4)
    vein = np.abs(np.sin((xx + yy) / N * 2 * np.pi * 3 + turb * 9))
    vein = np.clip((0.12 - vein) / 0.12, 0, 1) ** 1.5
    light = mix(rgb(226, 220, 204), rgb(196, 188, 170), fbm(N, 52, base=5))
    darkc = mix(rgb(40, 62, 54), rgb(24, 38, 33), fbm(N, 53, base=5))
    col = mix(light, darkc, chk)
    col = mix(col, mix(rgb(150, 140, 120), rgb(180, 200, 186), chk), vein * 0.7)
    fx = xx % sq
    fy = yy % sq
    edge = np.minimum(np.minimum(fx, sq - fx), np.minimum(fy, sq - fy))
    col = mix(col, rgb(120, 110, 96), np.clip((2 - edge) / 1.5, 0, 1))
    return col


def ground(seed, a, b, base=4, speck=None):
    t = fbm(N, seed, base=base)
    col = mix(a, b, t)
    col *= (0.85 + 0.3 * fbm(N, seed + 1, base=40))[..., None]
    if speck is not None:
        d1, d2, idx = voronoi(90, seed + 2)
        pebble = np.clip((5 - d1) / 3, 0, 1) * (rng(seed + 3).random(90) > 0.4)[idx]
        col = mix(col, speck, pebble * 0.7)
    return col


def dirt():
    return ground(61, rgb(92, 68, 46), rgb(132, 100, 68), speck=rgb(150, 140, 126))


def grass():
    col = ground(62, rgb(58, 92, 40), rgb(104, 136, 60), base=3)
    blades = noise((N, N), 90, 64, aspect=(1.0, 0.4))
    col *= (0.82 + 0.3 * blades)[..., None]
    flowers = noise(N, 30, 65)
    col = mix(col, rgb(120, 150, 70), np.clip((flowers - 0.8) * 4, 0, 1) * 0.5)
    return col


def sand():
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    t = fbm(N, 71, base=3)
    ripple = 0.5 + 0.5 * np.sin(yy / N * 2 * np.pi * 14 + t * 8 + xx / N * 2 * np.pi * 2)
    col = mix(rgb(206, 176, 124), rgb(232, 206, 156), t)
    col *= (0.9 + 0.12 * ripple)[..., None]
    col *= (0.94 + 0.1 * fbm(N, 72, base=50))[..., None]
    return col


def snow():
    t = fbm(N, 81, base=3)
    col = mix(rgb(210, 220, 232), rgb(246, 248, 252), t)
    col *= (0.95 + 0.07 * fbm(N, 82, base=40))[..., None]
    return col


def mud():
    t = fbm(N, 91, base=3)
    col = mix(rgb(62, 54, 36), rgb(98, 84, 52), t)
    wet = np.clip((fbm(N, 92, base=3) - 0.58) * 6, 0, 1)
    col = mix(col, rgb(48, 58, 50), wet * 0.85)
    col = mix(col, rgb(120, 130, 120), np.clip((fbm(N, 93, base=30) - 0.75) * 6, 0, 1) * wet * 0.5)
    return col


def water():
    t = fbm(N, 101, base=3)
    col = mix(rgb(30, 70, 100), rgb(50, 110, 140), t)
    glint = noise((N, N), 40, 102, aspect=(0.6, 1.4))
    col = mix(col, rgb(170, 210, 230), np.clip((glint - 0.72) * 5, 0, 1) * 0.6)
    return col


def lava():
    t = fbm(N, 111, base=3)
    crust = np.clip((fbm(N, 112, base=4) - 0.45) * 5, 0, 1)
    hot = mix(rgb(255, 190, 60), rgb(230, 70, 20), t)
    return mix(hot, rgb(40, 28, 24) * (0.8 + 0.4 * fbm(N, 113, base=20))[..., None], crust)


def carpet():
    """A red patterned rug weave: gold diamonds on crimson."""
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    u = (xx / (N / 4)) % 1
    v = (yy / (N / 4)) % 1
    dia = np.abs(u - 0.5) + np.abs(v - 0.5)
    ring = np.clip(1 - np.abs(dia - 0.32) / 0.04, 0, 1)
    dot = np.clip(1 - dia / 0.08, 0, 1)
    col = mix(rgb(128, 28, 32), rgb(150, 40, 40), fbm(N, 121, base=4))
    col = mix(col, rgb(206, 160, 70), np.maximum(ring, dot) * 0.85)
    weave = 0.92 + 0.08 * (np.sin(xx * 1.6) * np.sin(yy * 1.6))
    return col * weave[..., None]


def straw():
    col = ground(131, rgb(170, 140, 70), rgb(212, 182, 104), base=4)
    for k, a in enumerate([(0.1, 3.0), (3.0, 0.1), (0.4, 1.8)]):
        col *= (0.88 + 0.2 * noise((N, N), 70, 132 + k, aspect=a))[..., None]
    return col


FLOORS = {
    "wood-planks": ("Wooden planks", wood_planks),
    "dark-wood": ("Dark wood", dark_wood),
    "flagstone": ("Flagstones", flagstone),
    "cobblestone": ("Cobblestones", cobblestone),
    "dungeon-stone": ("Dungeon stone", dungeon_stone),
    "sandstone-tiles": ("Sandstone tiles", sandstone_tiles),
    "brick-floor": ("Brick floor", brick_floor),
    "marble": ("Marble", marble),
    "carpet": ("Red carpet", carpet),
    "straw": ("Straw", straw),
    "cave-floor": ("Cave floor", cave_floor),
    "dirt": ("Dirt", dirt),
    "grass": ("Grass", grass),
    "sand": ("Sand", sand),
    "snow": ("Snow", snow),
    "mud": ("Mud", mud),
    "water": ("Water", water),
    "lava": ("Lava", lava),
}


# ------------------------------------------------------------------------------------------------ walls (seen from above)
def strip(fn):
    """Walls: 512 x 128 strips that tile along the wall. Drawn by taking a band of a floor-style pattern."""
    return fn()


def wall_blocks(seed, base, var, mortar):
    H = 128
    yy, xx = np.mgrid[0:H, 0:N].astype(np.float32)
    bw = N / 4
    bh = H / 2
    row = np.floor(yy / bh).astype(int)
    xs = (xx + (row % 2) * bw / 2) % N
    ci = np.floor(xs / bw).astype(int)
    cell = row * 4 + ci
    tint = cell_tint(rng(seed), 8, var)
    col = base[None, None, :] + tint[cell]
    fx = xs - ci * bw
    fy = yy - row * bh
    edge = np.minimum(np.minimum(fx, bw - fx), np.minimum(fy, bh - fy))
    col *= (0.75 + 0.25 * np.clip(edge / 9, 0, 1))[..., None]
    col *= (0.82 + 0.3 * fbm((H, N), seed + 2, base=6))[..., None]
    col = mix(col, mortar, np.clip((3 - edge) / 1.5, 0, 1))
    # dark outer edges, so the wall reads as raised
    ey = np.minimum(yy, H - 1 - yy)
    col *= (0.55 + 0.45 * np.clip(ey / 10, 0, 1))[..., None]
    return col


def wall_stone():
    return wall_blocks(201, rgb(132, 128, 120), 12, rgb(44, 40, 36))


def wall_dungeon():
    return wall_blocks(202, rgb(86, 82, 80), 8, rgb(26, 24, 22))


def wall_brick():
    H = 128
    yy, xx = np.mgrid[0:H, 0:N].astype(np.float32)
    bw, bh = N / 8, H / 4
    row = np.floor(yy / bh).astype(int)
    xs = (xx + (row % 2) * bw / 2) % N
    ci = np.floor(xs / bw).astype(int)
    tint = cell_tint(rng(203), 4 * 8, 12)
    col = rgb(156, 72, 50)[None, None, :] + tint[row * 8 + ci]
    fx = xs - ci * bw
    fy = yy - row * bh
    edge = np.minimum(np.minimum(fx, bw - fx), np.minimum(fy, bh - fy))
    col *= (0.85 + 0.25 * fbm((H, N), 204, base=8))[..., None]
    col = mix(col, rgb(170, 160, 146), np.clip((2.5 - edge) / 1.2, 0, 1))
    ey = np.minimum(yy, H - 1 - yy)
    return col * (0.6 + 0.4 * np.clip(ey / 8, 0, 1))[..., None]


def wall_timber():
    H = 128
    yy, xx = np.mgrid[0:H, 0:N].astype(np.float32)
    grain = fbm((H, N), 205, octaves=4, base=3, aspect=(0.15, 3.0))
    col = mix(rgb(96, 64, 38), rgb(140, 98, 58), grain)
    # boards along the wall, and a post every 256 px
    fy = yy % (H / 3)
    col = mix(col, rgb(40, 26, 16), np.clip((1.5 - np.minimum(fy, H / 3 - fy)) / 1.2, 0, 1))
    px = xx % 256
    post = np.clip((14 - np.abs(px - 128)) / 2, 0, 1)
    col = mix(col, rgb(70, 46, 28) * (0.8 + 0.3 * grain)[..., None], post)
    ey = np.minimum(yy, H - 1 - yy)
    return col * (0.6 + 0.4 * np.clip(ey / 8, 0, 1))[..., None]


def wall_cave():
    H = 128
    t = fbm((H, N), 206, base=4)
    ridge = 1 - np.abs(2 * fbm((H, N), 207, base=6) - 1)
    col = mix(rgb(54, 48, 44), rgb(104, 94, 84), t)
    col = mix(col, rgb(30, 26, 24), np.clip((ridge - 0.75) * 4, 0, 1) * 0.7)
    yy = np.mgrid[0:H, 0:N][0].astype(np.float32)
    ey = np.minimum(yy, H - 1 - yy)
    return col * (0.5 + 0.5 * np.clip(ey / 18, 0, 1))[..., None]


def wall_palisade():
    """Upright logs seen from above: a row of round log ends."""
    H = 128
    yy, xx = np.mgrid[0:H, 0:N].astype(np.float32)
    r = H / 2
    cx = (np.floor(xx / H) + 0.5) * H
    d = np.sqrt((xx - cx) ** 2 + (yy - r) ** 2)
    rings = 0.5 + 0.5 * np.sin(d / 3.2 + fbm((H, N), 208, base=10) * 4)
    col = mix(rgb(150, 112, 70), rgb(196, 156, 104), rings)
    col *= (1 - 0.35 * np.clip(d / r, 0, 1) ** 2)[..., None]
    bark = np.clip((d - (r - 9)) / 4, 0, 1)
    col = mix(col, rgb(70, 48, 30), bark)
    return mix(col, rgb(28, 20, 14), np.clip((d - r + 1) / 1.5, 0, 1))


def wall_hedge():
    H = 128
    t = fbm((H, N), 209, base=8)
    col = mix(rgb(36, 70, 30), rgb(84, 124, 50), t)
    col *= (0.75 + 0.4 * noise((H, N), 60, 210))[..., None]
    yy = np.mgrid[0:H, 0:N][0].astype(np.float32)
    ey = np.minimum(yy, H - 1 - yy)
    return col * (0.55 + 0.45 * np.clip(ey / 16, 0, 1))[..., None]


WALLS = {
    "stone": ("Stone", wall_stone),
    "dungeon": ("Dark dungeon stone", wall_dungeon),
    "brick": ("Brick", wall_brick),
    "timber": ("Timber", wall_timber),
    "cave": ("Cave rock", wall_cave),
    "palisade": ("Log palisade", wall_palisade),
    "hedge": ("Hedge", wall_hedge),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sheet", help="write a contact sheet here (each floor shown 2 x 2 to check the seams)")
    a = ap.parse_args()
    fdir = ROOT / "app/data/art/tiles"
    wdir = ROOT / "app/data/art/walls"
    fdir.mkdir(parents=True, exist_ok=True)
    wdir.mkdir(parents=True, exist_ok=True)
    made = {}
    for k, (_, fn) in FLOORS.items():
        im = to_img(fn())
        im.save(fdir / f"{k}.webp", "WEBP", quality=88, method=6)
        made[k] = im
        print("floor", k)
    walls = {}
    for k, (_, fn) in WALLS.items():
        im = to_img(fn())
        im.save(wdir / f"{k}.webp", "WEBP", quality=88, method=6)
        walls[k] = im
        print("wall", k)
    if a.sheet:
        cols = 6
        cell = 256
        rows = (len(made) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * cell, rows * cell + len(walls) * 40 + 10), (20, 16, 12))
        for i, im in enumerate(made.values()):
            small = im.resize((cell // 2, cell // 2))
            for dx in (0, 1):
                for dy in (0, 1):
                    sheet.paste(small, ((i % cols) * cell + dx * cell // 2, (i // cols) * cell + dy * cell // 2))
        y = rows * cell + 10
        for im in walls.values():
            s = im.resize((256, 32))
            for k in range(cols * cell // 256):
                sheet.paste(s, (k * 256, y))
            y += 40
        sheet.save(a.sheet)


if __name__ == "__main__":
    main()
