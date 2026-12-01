"""Fit level-scaled monster grades.

For each level, sweep the monster CR (as a multiple of character level) and HP/damage multipliers,
and measure:
  - 1v1: chance a lone character wins a single fight (all classes, Azeroth and 5e)
  - 5v5: chance a full party completes the day (3 fights + boss)
Writes ../../reports/sim/sweep.json.
"""
import json
import pathlib
import statistics
from concurrent.futures import ProcessPoolExecutor

import scenarios

KS = [0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0, 1.25]
MULTS = [(1.0, 1.0), (1.5, 0.75)]           # (HP x, damage x): SRD-shaped vs Azeroth-shaped


def job(args):
    L, k, hpm, dprm, fmt, label, days = args
    key = f"sweep_{L}_{k}_{hpm}_{dprm}"
    scenarios.OPTIONS[key] = (key, lambda lvl, k=k, hpm=hpm, dprm=dprm: (max(0.125, k * lvl), hpm, dprm))
    r = scenarios.run_config((key, L, fmt, label, days, 7))
    return {"L": L, "k": k, "hp": hpm, "dmg": dprm, "format": fmt, "party": label,
            "first_fight_win": r["cum_win"][0], "day": r["day_success"], "deaths": r["deaths_per_day"],
            "rounds": r["rounds"][0]}


def main():
    jobs = []
    for L in scenarios.LEVELS:
        for k in KS:
            for hpm, dprm in MULTS:
                for label, _ in scenarios.COMPS["1v1"]:
                    jobs.append((L, k, hpm, dprm, "1v1", label, 300))
                for label, _ in scenarios.COMPS["5v5"]:
                    jobs.append((L, k, hpm, dprm, "5v5", label, 300))
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(job, jobs))
    out = pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim" / "sweep.json"
    out.write_text(json.dumps(rows, indent=1))
    print("wrote", out, len(rows))


if __name__ == "__main__":
    main()
