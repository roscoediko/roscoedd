"""How many monsters per pull should a party face? Party sizes 3-5, varying the count of Normal or
Elite monsters per fight (boss always sized for the party). Writes ../../reports/sim/pulls.json."""
import json, pathlib, random, statistics
from concurrent.futures import ProcessPoolExecutor

import scenarios
from engine import Battle, Dice
from scenarios import COMPS, make_level_monsters, revive_between_fights, day_buffs, fight_buffs, give_healthstones


def day(L, comp_fn, grade, count, party_n, seed):
    dice = Dice(random.Random(seed))
    pcs = comp_fn(L)
    day_buffs(pcs)
    rounds, results = [], []
    for i in range(4):
        mons = make_level_monsters(L, grade, party_n if i == 3 else count, i == 3)
        for p in pcs:
            p.reset_fight()
        fight_buffs(pcs)
        pets = [pet for p in pcs if not p.dead and hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
        b = Battle(pcs + pets, mons, dice)
        res = b.run()
        results.append(res); rounds.append(b.round)
        if res != "win":
            break
        for p in pcs:
            if p.down: p.cond["stable"] = 99
        revive_between_fights(pcs)
        for p in pcs:
            p.short_rest(dice)
        give_healthstones(pcs)
    return results, rounds, sum(p.dead for p in pcs)


def job(a):
    L, fmt, label, grade, count, days = a
    fn = dict(COMPS[fmt])[label]
    party_n = int(fmt[0])
    out = [day(L, fn, grade, count, party_n, 99 + d) for d in range(days)]
    return {"L": L, "format": fmt, "party": label, "grade": grade, "count": count,
            "first": sum(1 for r, _, _ in out if r[0] == "win") / days,
            "day": sum(1 for r, _, _ in out if len(r) == 4 and r[3] == "win") / days,
            "deaths": statistics.mean(d for _, _, d in out),
            "rounds": statistics.mean(rr[0] for _, rr, _ in out)}


if __name__ == "__main__":
    jobs = []
    for L in (1, 3, 5):
        for fmt in ("3v3", "4v4", "5v5"):
            for label, _ in COMPS[fmt]:
                for count in (1, 2, 3, 4, 5):
                    jobs.append((L, fmt, label, "elite", count, 400))
                for count in (int(fmt[0]), int(fmt[0]) * 2, int(fmt[0]) * 3):
                    jobs.append((L, fmt, label, "normal", count, 400))
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(job, jobs))
    p = pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim" / "pulls.json"
    p.write_text(json.dumps(rows, indent=1))
    for r in rows:
        if r["format"] == "5v5" or r["grade"] == "elite":
            print(f"L{r['L']} {r['format']} {r['party'][:8]:8} {r['grade']:6} x{r['count']:<2} first {r['first']:.2f} day {r['day']:.2f} deaths {r['deaths']:.2f} rounds {r['rounds']:.1f}")
