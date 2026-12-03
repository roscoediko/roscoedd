"""Calibrate the Chapter 10 encounter rating.

A fight's strength is modelled as (total effective HP) x (total effective damage) of the monsters, expressed as
an **equivalent number of plain Normal monsters of the party's level** (n_eq = sqrt(sum a * sum b), where a and b
are each monster's HP and damage relative to a plain Normal). This script measures, for each level, how much of a
five-person party's hit points a fight of n_eq plain Normals costs, and checks that Elites follow the same curve.

    python3 encounter_calib.py            -> reports/sim/encounter_calib.json and .md
"""
import json
import math
import pathlib
import random
import statistics
from concurrent.futures import ProcessPoolExecutor

import run7
from calibrate import sample_combos
from engine import Battle, Dice, Monster, level_stats

LEVELS = (1, 2, 3, 4, 5, 7, 9, 11, 14, 17, 20)
AC_STEP = 1.08     # one point of AC (or attack bonus) is worth about 8% effective HP (or damage)


def rel(L, grade):
    """a, b for one monster of this grade, relative to a plain Normal of level L."""
    s0, s = level_stats(L, "normal"), level_stats(L, grade)
    a = s["hp"] / s0["hp"] * AC_STEP ** (s["ac"] - s0["ac"])
    b = s["dpr"] / s0["dpr"] * AC_STEP ** (s["atk"] - s0["atk"])
    return a, b


def fight(L, combo, grade, n, seed):
    dice = Dice(random.Random(seed))
    pcs = run7.build(combo, L)
    run7.day_buffs(pcs)
    run7.fight_buffs(pcs)
    pets = [pet for p in pcs if hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
    mons = [Monster(f"m{i}", L, stats=level_stats(L, grade)) for i in range(n)]
    res = Battle(pcs + pets, mons, dice).run()
    hp = sum(max(0, p.hp) for p in pcs) / sum(p.max_hp for p in pcs)
    return res == "win", 1 - hp


def job(a):
    L, grade, n, reps = a
    out = [fight(L, combo, grade, n, 500 + i) for combo in sample_combos(12) for i in range(reps)]
    a_, b_ = rel(L, grade)
    neq = math.sqrt(n * a_ * n * b_)
    return {"L": L, "grade": grade, "n": n, "neq": round(neq, 2), "win": statistics.mean(w for w, _ in out),
            "cost": statistics.mean(c for _, c in out)}


if __name__ == "__main__":
    jobs = [(L, "normal", n, 10) for L in LEVELS for n in range(1, 15)]
    jobs += [(L, "elite", n, 10) for L in LEVELS for n in range(1, 9)]
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(job, jobs))
    out = pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim"
    (out / "encounter_calib.json").write_text(json.dumps(rows, indent=1))
    lines = ["# Encounter calibration: party HP cost by equivalent monsters", "",
             "| Level | Grade | Monsters | n_eq | Win | Cost |", "|---|---|---|---|---|---|"]
    for r in rows:
        lines.append(f"| {r['L']} | {r['grade']} | {r['n']} | {r['neq']} | {r['win']:.0%} | {r['cost']:.0%} |")
    (out / "encounter_calib.md").write_text("\n".join(lines) + "\n")
    print("done", len(rows))
