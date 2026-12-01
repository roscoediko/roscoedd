"""Fit a per-level strength factor for the monster level table.

Targets: (A) Normal monster 1v1: Azeroth classes win a single fight about 85-90% of the time;
(B) 5-character party vs 3 Elites per fight + boss: completes the day about 80% of the time.
Writes ../../reports/sim/fit_levels.json.
"""
import json, pathlib, statistics
from concurrent.futures import ProcessPoolExecutor

import engine
import pulls
import scenarios

SCALES = [0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6]
_base = engine.level_stats


def scaled(scale):
    def f(level, grade="normal"):
        st = _base(level, grade)
        st["hp"] = st["hp"] * scale
        st["dpr"] = st["dpr"] * scale
        return st
    return f


def job(a):
    L, s, kind, label = a
    engine.level_stats = scaled(s)
    scenarios.level_stats = engine.level_stats
    if kind == "1v1":
        fn = dict(scenarios.COMPS["1v1"])[label]
        res = [pulls.day(L, fn, "normal", 1, 1, 500 + d) for d in range(400)]
        return {"L": L, "s": s, "kind": kind, "party": label, "value": sum(r[0][0] == "win" for r in res) / 400}
    fn = dict(scenarios.COMPS["5v5"])[label]
    res = [pulls.day(L, fn, "elite", 3, 5, 900 + d) for d in range(400)]
    return {"L": L, "s": s, "kind": kind, "party": label,
            "value": sum(len(r[0]) == 4 and r[0][3] == "win" for r in res) / 400}


if __name__ == "__main__":
    jobs = []
    for L in (1, 3, 5):
        for s in SCALES:
            for label, _ in scenarios.COMPS["1v1"]:
                jobs.append((L, s, "1v1", label))
            for label, _ in scenarios.COMPS["5v5"]:
                jobs.append((L, s, "party", label))
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(job, jobs))
    pathlib.Path(__file__).resolve().parents[2].joinpath("reports/sim/fit_levels.json").write_text(json.dumps(rows, indent=1))
    for L in (1, 3, 5):
        print(f"\nL{L}  scale: 1v1 Az-avg / 5e-avg | 5v5 vs 3 elites day Az / 5e")
        for s in SCALES:
            g = lambda kind, pre: statistics.mean(r["value"] for r in rows if r["L"] == L and r["s"] == s and r["kind"] == kind and r["party"].startswith(pre))
            print(f"  s={s:<4} 1v1 {g('1v1','Az'):.2f} / {g('1v1','5e'):.2f} | party {g('party','Az'):.2f} / {g('party','5e'):.2f}")
