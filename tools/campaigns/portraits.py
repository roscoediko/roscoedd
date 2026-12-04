#!/usr/bin/env python3
"""Paint the NPC portraits for a planned campaign with OpenAI's image API.

Reads the NPCs from the plan (app/rules/src/plans/), paints each one in a shared portrait style, and saves
app/data/campaigns/<plan>/portraits/<npc>.webp. Loading the campaign in the app puts each portrait on its
NPC card. Existing portraits are skipped unless --force. The key works as for tools/icons/generate.py.

  python3 tools/campaigns/portraits.py --only dughan     # one test portrait
  python3 tools/campaigns/portraits.py                   # every missing portrait
"""

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "icons"))
import generate as gen  # the icon generator's API call and image handling

ROOT = Path(__file__).resolve().parents[2]
STYLE = (
    "An original fantasy RPG character portrait for a tabletop game's NPC card. Head and shoulders, three-quarter view, "
    "hand-painted high-fantasy MMO art style, rich colours, warm dramatic lighting, softly painted background that suits "
    "the setting. No text, no letters, no border, no frame, no watermark. An original character, not copied from any game. "
)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--plan", default="defias-brotherhood")
    ap.add_argument("--only", help="comma-separated NPC ids")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--quality", default="medium", choices=["low", "medium", "high"])
    ap.add_argument("--model", default=None)
    a = ap.parse_args()
    out = subprocess.run(["npx", "tsx", str(ROOT / "tools/campaigns/plan-npcs.mts"), a.plan], cwd=ROOT / "app/rules", capture_output=True, text=True, check=True)
    npcs = json.loads(out.stdout.strip().splitlines()[-1])
    if a.only:
        want = {x.strip() for x in a.only.split(",")}
        npcs = [n for n in npcs if n["id"] in want]
    dest = ROOT / "app/data/campaigns" / a.plan / "portraits"
    dest.mkdir(parents=True, exist_ok=True)
    todo = [n for n in npcs if a.force or not (dest / f"{n['id']}.webp").exists()]
    print(f"{len(npcs)} NPCs, {len(todo)} to paint.")
    model = a.model or os.environ.get("ICON_MODEL", "gpt-image-2")
    for i, n in enumerate(todo, 1):
        png = gen.generate_prompt(STYLE + "The character: " + n["look"] + ".", model, a.quality)
        from PIL import Image
        import io
        img = Image.open(io.BytesIO(png)).convert("RGB")
        side = min(img.size)
        img = img.crop(((img.width - side) // 2, (img.height - side) // 2, (img.width + side) // 2, (img.height + side) // 2)).resize((384, 384), Image.LANCZOS)
        img.save(dest / f"{n['id']}.webp", "WEBP", quality=88, method=6)
        print(f"[{i}/{len(todo)}] {n['name']} -> {(dest / (n['id'] + '.webp')).relative_to(ROOT)}", flush=True)


if __name__ == "__main__":
    main()
