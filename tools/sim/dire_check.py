"""Dire Bear Form: compare druid-tanked parties with the old (AC 20, +3 x level HP) and proposed (AC 21, +4 x level HP)
versions, against warrior-tanked parties, at levels 14-20 (six-elite days, as in the Bestiary calibration)."""
import statistics, sys
from concurrent.futures import ProcessPoolExecutor
import classes7 as C
import run7


def job(a):
    ac, hp, combo, L, days = a
    C.Druid.DIRE_AC, C.Druid.DIRE_HP = ac, hp
    return (ac, hp, combo["tank"], L, run7.party_job((combo, L, 6, days))["day"])


if __name__ == "__main__":
    combos = [c for c in run7.party_combos() if len(c["dps"]) == 3 and c["tank"] in ("Warrior", "Druid")]
    jobs = [(ac, hp, c, L, 40) for ac, hp in ((20, 3), (21, 3), (20, 4)) for c in combos for L in (14, 16, 18, 20)
            if not (c["tank"] == "Warrior" and (ac, hp) != (20, 3))]
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(job, jobs, chunksize=4))
    print("| Level | Warrior tank | Druid now (AC 20, 3x) | AC 21, 3x | AC 20, 4x |")
    print("|---|---|---|---|---|")
    for L in (14, 16, 18, 20):
        m = lambda t, ac, hp: statistics.mean(r[4] for r in rows if r[2] == t and r[3] == L and (r[0], r[1]) == (ac, hp))
        print(f"| {L} | {m('Warrior', 20, 3):.0%} | {m('Druid', 20, 3):.0%} | {m('Druid', 21, 3):.0%} | {m('Druid', 20, 4):.0%} |")
