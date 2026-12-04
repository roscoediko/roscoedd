#!/usr/bin/env python3
"""Paint the item icons with OpenAI's image API.

Reads the list in art/ITEM_ICONS.md (the `name` | description tables), asks the API for each icon in one shared
style, shrinks it to 256 x 256 and saves app/web/src/icons/<name>.webp (small enough for phones), where the app picks it up in place of the
drawn icon. Icons that already exist are skipped unless --force. The full-size originals go to art/icons-full/
(not committed).

The key: in a cloud session, add it as a network secret for api.openai.com (the proxy sends it); elsewhere set
OPENAI_API_KEY. Costs a few cents per image: try one first.

  python3 tools/icons/generate.py --only sword          # one test icon
  python3 tools/icons/generate.py                       # all missing icons
  python3 tools/icons/generate.py --only bow,axe --force --quality high
  python3 tools/icons/generate.py --list                # what it would make, no API calls
"""

import argparse
import base64
import io
import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BRIEF = ROOT / "art" / "ITEM_ICONS.md"
OUT = ROOT / "app" / "web" / "src" / "icons"
FULL = ROOT / "art" / "icons-full"

STYLE = (
    "An original inventory icon for a fantasy tabletop RPG app. Square, hand-painted high-fantasy MMO "
    "inventory-icon style: rich colours, strong rim lighting from the top left, slight three-quarter view, "
    "the object centred and filling about 80% of the frame, bold and readable when shown at 40 pixels. "
    "Dark, softly lit painted backdrop in a tint that suits the item. No border, no frame, no text, no "
    "letters, no numbers, no watermark, no UI. Original design, not copied from any existing game. "
)


def icon_list():
    """(name, description) pairs from the tables in the brief, in order."""
    rows = re.findall(r"^\|\s*`([a-z0-9-]+)`\s*\|\s*(.+?)\s*\|\s*$", BRIEF.read_text(), re.M)
    return [(n, d) for n, d in rows]


def save_icon(png_bytes: bytes, name: str, size: int = 256) -> Path:
    """Keep the original, and save a small copy for the app."""
    FULL.mkdir(parents=True, exist_ok=True)
    (FULL / f"{name}.png").write_bytes(png_bytes)
    img = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    side = min(img.size)  # centre-crop to a square, just in case
    left, top = (img.width - side) // 2, (img.height - side) // 2
    img = img.crop((left, top, left + side, top + side)).resize((size, size), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.webp"
    img.save(path, "WEBP", quality=88, method=6)
    (OUT / f"{name}.png").unlink(missing_ok=True)
    return path


def ssl_context():
    ca = os.environ.get("SSL_CERT_FILE") or ("/root/.ccr/ca-bundle.crt" if Path("/root/.ccr/ca-bundle.crt").exists() else None)
    return ssl.create_default_context(cafile=ca) if ca else ssl.create_default_context()


class Blocked(Exception):
    """OpenAI's safety filter turned the image down (it happens now and then with weapons; a retry often passes)."""


def generate(desc: str, model: str, quality: str) -> bytes:
    return generate_prompt(STYLE + "The item: " + desc + ".", model, quality)


def generate_prompt(prompt: str, model: str, quality: str, size: str = "1024x1024") -> bytes:
    """One image from a full prompt (the NPC portrait painter and tools/art/paint.py use this too)."""
    body = json.dumps({"model": model, "prompt": prompt, "size": size, "quality": quality, "n": 1}).encode()
    # In a cloud session the proxy puts the real key in; the placeholder only gets the request out the door.
    key = os.environ.get("OPENAI_API_KEY", "sk-placeholder-proxy-adds-the-key")
    req = urllib.request.Request("https://api.openai.com/v1/images/generations", data=body, method="POST",
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, context=ssl_context(), timeout=300) as r:
                data = json.loads(r.read())
            item = data["data"][0]
            if item.get("b64_json"):
                return base64.b64decode(item["b64_json"])
            with urllib.request.urlopen(item["url"], context=ssl_context(), timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:400]
            if "moderation_blocked" in msg:
                raise Blocked(msg)
            if e.code in (429, 500, 502, 503) and attempt < 3:
                time.sleep(5 * (attempt + 1))
                continue
            raise SystemExit(f"OpenAI said {e.code}: {msg}")
    raise SystemExit("OpenAI didn't answer after 4 tries.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="comma-separated icon names (default: all)")
    ap.add_argument("--force", action="store_true", help="redo icons that already exist")
    ap.add_argument("--quality", default="medium", choices=["low", "medium", "high"])
    ap.add_argument("--model", default=os.environ.get("ICON_MODEL", "gpt-image-2"))
    ap.add_argument("--list", action="store_true", help="print what would be made and stop")
    a = ap.parse_args()

    icons = icon_list()
    if a.only:
        want = [x.strip() for x in a.only.split(",") if x.strip()]
        unknown = [w for w in want if w not in dict(icons)]
        if unknown:
            raise SystemExit(f"Not in the list: {', '.join(unknown)}")
        icons = [(n, d) for n, d in icons if n in want]
    todo = [(n, d) for n, d in icons if a.force or not ((OUT / f"{n}.webp").exists() or (OUT / f"{n}.png").exists())]
    print(f"{len(icons)} icons listed, {len(todo)} to make ({a.model}, {a.quality}).")
    if a.list:
        for n, d in todo:
            print(f"  {n}: {d}")
        return
    skipped = []
    for i, (n, d) in enumerate(todo, 1):
        for tries in range(3):
            try:
                path = save_icon(generate(d, a.model, a.quality), n)
                print(f"[{i}/{len(todo)}] {n} -> {path.relative_to(ROOT)}", flush=True)
                break
            except Blocked:
                print(f"[{i}/{len(todo)}] {n}: blocked by OpenAI's safety filter (try {tries + 1} of 3)", flush=True)
        else:
            skipped.append(n)
    if skipped:
        print(f"Skipped (blocked 3 times; reword them in {BRIEF.relative_to(ROOT)} and run again): {', '.join(skipped)}")


if __name__ == "__main__":
    sys.exit(main())
