"""Does the Chapter 10 budget scale with party size? Cost of n plain Normals for 3-, 4- and 5-person parties."""
import random, statistics
from concurrent.futures import ProcessPoolExecutor
import run7
from engine import Battle, Dice, Monster, level_stats


def combos(size, k=10, seed=3):
    pool = [c for c in run7.party_combos() if len(c["dps"]) == size - 2 and c["tank"] != "5e"]
    return random.Random(seed).sample(pool, min(k, len(pool)))


def job(a):
    L, size, n = a
    out = []
    for combo in combos(size):
        for i in range(10):
            dice = Dice(random.Random(700 + i))
            pcs = run7.build(combo, L); run7.day_buffs(pcs); run7.fight_buffs(pcs)
            pets = [pet for p in pcs if hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
            res = Battle(pcs + pets, [Monster(f"m{j}", L, stats=level_stats(L, "normal")) for j in range(n)], dice).run()
            out.append((res == "win", 1 - sum(max(0, p.hp) for p in pcs) / sum(p.max_hp for p in pcs)))
    return L, size, n, statistics.mean(w for w, _ in out), statistics.mean(c for _, c in out)


if __name__ == "__main__":
    jobs = [(L, s, n) for L in (3, 7, 14) for s in (3, 4, 5) for n in range(2, 13)]
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(job, jobs))
    for L in (3, 7, 14):
        for s in (3, 4, 5):
            r = [x for x in rows if x[0] == L and x[1] == s]
            print(L, s, " ".join(f"{n / s:.2f}:{c:.2f}/{w:.2f}" for _, _, n, w, c in r))
