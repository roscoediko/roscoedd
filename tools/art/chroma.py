"""Cut a prop out of its flat key-colour background (green #00FF00, or magenta #FF00FF for green things).

The image model can't paint a transparent background, so props are painted on a flat key colour and cut out here:
pixels close to the key become clear, the fringe fades out, and the key colour spilled onto the edges is removed.
The result is cropped to the prop with a small margin.
"""
import numpy as np
from PIL import Image


def cut(img: Image.Image, key: str = "green", margin: int = 6) -> Image.Image:
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if key == "magenta":
        # how much more red-and-blue than green: magenta is (255, 0, 255)
        k = np.minimum(r, b) - g
    else:
        k = g - np.maximum(r, b)
    # k: ~255 on the key, <= ~40 on the prop. Fade between.
    alpha = np.clip((150 - k) / (150 - 60), 0, 1)
    # Spill: on the fringe, take the key colour's excess back out of its channel(s).
    spill = np.maximum(k, 0)
    if key == "magenta":
        a[..., 0] -= spill
        a[..., 2] -= spill
    else:
        a[..., 1] -= spill
    out = np.dstack([np.clip(a, 0, 255), alpha * 255]).astype(np.uint8)
    im = Image.fromarray(out, "RGBA")
    # drop specks: anything faint becomes fully clear
    al = np.asarray(im)[..., 3]
    ys, xs = np.where(al > 40)
    if len(xs) == 0:
        return im
    x0, x1, y0, y1 = max(0, xs.min() - margin), min(im.width, xs.max() + margin + 1), max(0, ys.min() - margin), min(im.height, ys.max() + margin + 1)
    return im.crop((x0, y0, x1, y1))


def coverage(img: Image.Image) -> float:
    """How much of the cropped picture is solid (a sanity check: a failed cut leaves almost nothing, or everything)."""
    al = np.asarray(img)[..., 3]
    return float((al > 128).mean())
