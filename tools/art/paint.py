#!/usr/bin/env python3
"""Paint a list of pictures with OpenAI's image API, several at a time.

The jobs come from a JSON file made by tools/art/jobs.mts: [{"id", "out", "prompt", "size", "px", "crop"}]. Each
picture is saved as WebP at "out" (relative to the repository), "px" wide; "crop": "square" centre-crops first.
Pictures that already exist are skipped unless --force, so a stopped run picks up where it left off.

  npx tsx tools/art/jobs.mts                          # writes art/jobs/*.json
  python3 tools/art/paint.py art/jobs/monsters.json --list
  python3 tools/art/paint.py art/jobs/monsters.json --only kobold-vermin
  python3 tools/art/paint.py art/jobs/*.json --workers 8

The key works as for tools/icons/generate.py (a network secret for api.openai.com, or OPENAI_API_KEY).
"""

import argparse
import io
import json
import sys
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "icons"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from generate import Blocked, generate_prompt  # noqa: E402
from chroma import coverage, cut  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
FULL = ROOT / "art" / "full"
lock = threading.Lock()


def save(png: bytes, job: dict) -> Path:
    FULL.mkdir(parents=True, exist_ok=True)
    (FULL / f"{job['id'].replace('/', '__')}.png").write_bytes(png)
    if job.get("cut"):
        # A prop painted on a flat key colour: cut it out, keep it clear around the edges, longest side "px".
        img = cut(Image.open(io.BytesIO(png)), job["cut"])
        if coverage(img) < 0.05:
            raise ValueError("the cut-out left almost nothing")
        px = int(job.get("px", 512))
        k = px / max(img.size)
        img = img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.LANCZOS)
        out = ROOT / job["out"]
        out.parent.mkdir(parents=True, exist_ok=True)
        img.save(out, "WEBP", quality=88, method=6)
        return out
    img = Image.open(io.BytesIO(png)).convert("RGB")
    if job.get("crop") == "square":
        side = min(img.size)
        left, top = (img.width - side) // 2, (img.height - side) // 2
        img = img.crop((left, top, left + side, top + side))
    px = int(job.get("px", 256))
    img = img.resize((px, round(img.height * px / img.width)), Image.LANCZOS)
    out = ROOT / job["out"]
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "WEBP", quality=86, method=6)
    return out


def run(job: dict, model: str, quality: str) -> str:
    for attempt in range(3):
        try:
            png = generate_prompt(job["prompt"], model, job.get("quality", quality), job.get("size", "1024x1024"))
            save(png, job)
            return "ok"
        except Blocked:
            continue
        except SystemExit as e:  # an API error: report it, keep the others going
            return f"error: {e}"
        except Exception as e:  # noqa: BLE001
            if attempt == 2:
                return f"error: {e}"
    return "blocked"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="+")
    ap.add_argument("--only", help="comma-separated job ids")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--limit", type=int, default=0, help="at most this many pictures")
    ap.add_argument("--quality", default="medium", choices=["low", "medium", "high"])
    ap.add_argument("--model", default="gpt-image-2")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    jobs = [j for f in a.files for j in json.loads(Path(f).read_text())]
    if a.only:
        want = {x.strip() for x in a.only.split(",")}
        jobs = [j for j in jobs if j["id"] in want]
    todo = [j for j in jobs if a.force or not (ROOT / j["out"]).exists()]
    if a.limit:
        todo = todo[: a.limit]
    print(f"{len(jobs)} pictures listed, {len(todo)} to paint.", flush=True)
    if a.list:
        for j in todo:
            print(f"  {j['id']} -> {j['out']}: {j['prompt'][-160:]}")
        return
    done = failed = 0
    with ThreadPoolExecutor(max_workers=a.workers) as pool:
        futs = {pool.submit(run, j, a.model, a.quality): j for j in todo}
        for f in as_completed(futs):
            j, r = futs[f], f.result()
            with lock:
                if r == "ok":
                    done += 1
                else:
                    failed += 1
                print(f"[{done + failed}/{len(todo)}] {j['id']}: {r}", flush=True)
    print(f"Painted {done}, failed {failed}.")


if __name__ == "__main__":
    main()
