"""End-to-end check of the app's encounter generator: fight encounters it generated (exported as JSON with each
monster's stat block and role) with sampled five-person parties, and report the party's HP cost and win rate by
the difficulty the generator was asked for. Writes ../../reports/sim/generated_check.md.

    python3 generated_check.py encounters.json
"""
import json
import pathlib
import random
import statistics
import sys
from concurrent.futures import ProcessPoolExecutor

import run7
from calibrate import sample_combos
from engine import Battle, Dice, Monster
from roles_check import RoleMonster


class GenMonster(RoleMonster):
    def __init__(self, name, L, m):
        Monster.__init__(self, name, L, stats={"hp": m["hp"], "ac": m["ac"], "atk": m["atk"], "attacks": m["attacks"],
                                               "dpr": m["per"] * m["attacks"], "save": m["save"], "dc": m["dc"]})
        self.role_name = m["role"] if m["role"] not in ("rare", "plain") else "plain"
        self.turn_damage = m["turn"] or m["per"] * m["attacks"]
        self.ranged = m["role"] == "archer"
        self.locked = False
        self.cool = False
        self.rally = 0


def job(a):
    i, enc, reps = a
    L = enc["level"]
    out = []
    for combo in sample_combos(8, seed=11 + i % 5):
        for r in range(reps):
            dice = Dice(random.Random(900 + 31 * i + r))
            pcs = run7.build(combo, L)
            run7.day_buffs(pcs)
            run7.fight_buffs(pcs)
            pets = [pet for p in pcs if hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
            mons = [GenMonster(f"g{j}", L, m) for j, m in enumerate(enc["monsters"])]
            if any(m["role"] == "leader" for m in enc["monsters"]):
                for m in mons:
                    if m.role_name != "leader":
                        m.rally = 1
            res = Battle(pcs + pets, mons, dice).run()
            out.append((res == "win", 1 - sum(max(0, p.hp) for p in pcs) / sum(p.max_hp for p in pcs)))
    return enc["difficulty"], L, statistics.mean(w for w, _ in out), statistics.mean(c for _, c in out)


if __name__ == "__main__":
    encs = json.load(open(sys.argv[1]))
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(job, [(i, e, 3) for i, e in enumerate(encs)]))
    lines = ["# Generated encounters in the simulator", "",
             f"{len(encs)} encounters from the app's generator (Chapter 10), each fought by 8 sampled five-person parties, 3 times.",
             "**Cost** is the share of the party's hit points the fight took.", "",
             "| Asked for | Level | Win | Cost (mean) | Cost (10th–90th) |", "|---|---|---|---|---|"]
    for d in ("easy", "medium", "hard", "deadly"):
        for L in sorted({r[1] for r in rows}):
            rs = [r for r in rows if r[0] == d and r[1] == L]
            costs = sorted(r[3] for r in rs)
            q = lambda f: costs[min(len(costs) - 1, int(f * len(costs)))]
            lines.append(f"| {d} | {L} | {statistics.mean(r[2] for r in rs):.0%} | {statistics.mean(costs):.0%} | {q(0.1):.0%}–{q(0.9):.0%} |")
    lines.append("")
    for d in ("easy", "medium", "hard", "deadly"):
        rs = [r for r in rows if r[0] == d]
        lines.append(f"- **{d.capitalize()}:** win {statistics.mean(r[2] for r in rs):.0%}, cost {statistics.mean(r[3] for r in rs):.0%}")
    p = pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim" / "generated_check.md"
    p.write_text("\n".join(lines) + "\n")
    print("\n".join(lines[6:]))
