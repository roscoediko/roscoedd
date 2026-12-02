"""Find, for each level, the monster multiplier m (applied to HP and damage per round) that puts a
5-person party's day success against the reference pull near a target.

    python3 calibrate.py --levels 5-20 --target 0.78 --k 6
"""
import argparse
import random
from concurrent.futures import ProcessPoolExecutor

import engine
import run7


def sample_combos(n, seed=7):
    pool = [c for c in run7.party_combos() if len(c["dps"]) == 3 and c["tank"] != "5e"]
    return random.Random(seed).sample(pool, n)


def job(a):
    combo, L, k, days, m = a
    engine.LEVEL_SCALE[L] = m
    return run7.party_job((combo, L, k, days))["day"]


def success(ex, combos, L, k, days, m):
    rs = list(ex.map(job, [(c, L, k, days, m) for c in combos]))
    return sum(rs) / len(rs)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--levels", default="5-20")
    ap.add_argument("--target", type=float, default=0.78)
    ap.add_argument("--k", type=int, default=6)
    ap.add_argument("--combos", type=int, default=16)
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--lo", type=float, default=0.8)
    ap.add_argument("--hi", type=float, default=4.0)
    a = ap.parse_args()
    combos = sample_combos(a.combos)
    with ProcessPoolExecutor() as ex:
        for L in run7.parse_levels(a.levels):
            lo, hi = a.lo, a.hi
            for _ in range(7):
                mid = (lo + hi) / 2
                s = success(ex, combos, L, a.k, a.days, mid)
                if s > a.target:
                    lo = mid
                else:
                    hi = mid
            m = (lo + hi) / 2
            print(f"L{L} m={m:.2f} success@m={success(ex, combos, L, a.k, a.days, m):.2f}", flush=True)


if __name__ == "__main__":
    main()
