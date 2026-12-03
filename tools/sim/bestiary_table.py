"""Rebuild the Monster Table in chapters/09-bestiary.md from engine.level_stats (the simulator's numbers).

    python3 bestiary_table.py           # print the rows
    python3 bestiary_table.py --write   # replace the table in the chapter
"""
import pathlib
import re
import sys

import engine


def rows():
    out = []
    for L in range(1, 21):
        n, e = engine.level_stats(L), engine.level_stats(L, "elite")
        per = round(n["dpr"] / n["attacks"])
        out.append(f"| {L} | {n['hp']} | {n['ac']} | +{n['atk']} | {n['attacks']} × {per} | +{n['save']} | {n['dc']} | "
                   f"{e['hp']} | {e['ac']} | +{e['atk']} | +{e['save']} | {e['dc']} |")
    return out


if __name__ == "__main__":
    new = rows()
    if "--write" not in sys.argv:
        print("\n".join(new))
        sys.exit()
    p = pathlib.Path(__file__).resolve().parents[2] / "chapters" / "09-bestiary.md"
    text = p.read_text()
    old = re.findall(r"^\| \d+ \| \d+ \| \d+ \| \+\d+ \| \d+ × \d+ \|.*$", text, re.M)
    assert len(old) == 20, len(old)
    for o, n in zip(old, new):
        text = text.replace(o, n, 1)
    p.write_text(text)
    print("changed:", [n.split(" | ")[0] for o, n in zip(old, new) if o != n])
