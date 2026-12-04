"""A planned campaign's fights in the simulator: every fight, fought by sampled four-hero parties at the fight's
level, many times. Reports the win rate and the share of the party's hit points each fight costs.
Writes ../../reports/sim/campaign_<id>.md.

    (cd ../../app/rules && npx tsx ../../tools/campaigns/export-fights.mts) > fights.json
    python3 campaign_check.py fights.json defias-brotherhood
"""
import json
import pathlib
import random
import statistics
import sys
from concurrent.futures import ProcessPoolExecutor

import run7
from calibrate import sample_combos
from engine import Battle, Dice
from generated_check import GenMonster


def job(a):
    i, enc, reps = a
    L = enc["level"]
    out = []
    for k, combo in enumerate(sample_combos(10, seed=21 + i % 7)):
        four = dict(combo, dps=combo["dps"][:2])  # a party of four: tank, healer and two damage dealers
        for r in range(reps):
            dice = Dice(random.Random(1300 + 97 * i + 13 * k + r))
            pcs = run7.build(four, L)
            run7.day_buffs(pcs)
            run7.fight_buffs(pcs)
            pets = [pet for p in pcs if hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
            mons = [GenMonster(f"m{j}", L, m) for j, m in enumerate(enc["monsters"])]
            res = Battle(pcs + pets, mons, dice).run()
            down = sum(1 for p in pcs if p.hp <= 0)
            out.append((res == "win", 1 - sum(max(0, p.hp) for p in pcs) / sum(p.max_hp for p in pcs), down))
    return i, statistics.mean(w for w, _, _ in out), statistics.mean(c for _, c, _ in out), statistics.mean(d for _, _, d in out)


if __name__ == "__main__":
    encs = json.load(open(sys.argv[1]))
    plan = sys.argv[2] if len(sys.argv) > 2 else "campaign"
    with ProcessPoolExecutor() as ex:
        rows = sorted(ex.map(job, [(i, e, 6) for i, e in enumerate(encs)]))
    lines = [f"# {plan}: every planned fight in the simulator", "",
             f"{len(encs)} fights, each fought 60 times by 10 sampled four-hero parties (tank, healer, two damage dealers) at the fight's level, after their usual buffs.",
             "**Win** is how often the party wins; **cost** is the share of the party's hit points the fight took; **down** is how many heroes drop on average.", "",
             "| Chapter | Fight | Level | Rated | Win | Cost | Down |", "|---|---|---|---|---|---|---|"]
    for i, win, cost, down in rows:
        e = encs[i]
        lines.append(f"| {e['chapter']} | {e['name']} | {e['level']} | {e['rated']} | {win:.0%} | {cost:.0%} | {down:.1f} |")
    p = pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim" / f"campaign_{plan}.md"
    p.write_text("\n".join(lines) + "\n")
    print("\n".join(lines[5:]))
