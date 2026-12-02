"""Round 3: all nine classes, levels 1-7, solo and every party combination.

Solo: each class against one same-level Normal per fight (3 fights + a boss sized for one).
Parties: every combination of 1 tank, 1 healer and 1-3 damage dealers, against k Elites per pull
(k = 1..6) plus a boss sized for the party. Each configuration is simulated from scratch.

Usage: python3 run7.py [--days N] [--tag NAME]   -> reports/sim/round_<tag>.json
"""
from __future__ import annotations

import argparse
import itertools
import json
import pathlib
import random
import statistics
from concurrent.futures import ProcessPoolExecutor

import classes7 as C
from engine import Battle, Dice, Monster, level_stats
from ref5e import Cleric5e, Fighter5e, Rogue5e, Wizard5e

LEVELS = range(1, 8)


def gear(L):
    """Weapon/spell bonus from gear: Uncommon (+1) from 3rd, Rare (+2) from 9th, Epic (+3) from 16th."""
    return 0 if L < 3 else (1 if L < 9 else (2 if L < 16 else 3))


SOLO = {
    "Warrior (arms)": lambda L: C.Warrior(L, "arms", gear(L)),
    "Warrior (prot)": lambda L: C.Warrior(L, "prot", gear(L)),
    "Rogue": lambda L: C.Rogue(L, gear(L)),
    "Mage": lambda L: C.Mage(L, gear(L)),
    "Priest": lambda L: C.Priest(L, gear(L)),
    "Hunter": lambda L: C.Hunter(L, gear(L)),
    "Warlock": lambda L: C.Warlock(L, gear(L), solo=True),
    "Paladin": lambda L: C.Paladin(L, gear(L)),
    "Shaman": lambda L: C.Shaman(L, gear(L)),
    "Druid (cat)": lambda L: C.Druid(L, gear(L)),
    "Druid (bear)": lambda L: C.Druid(L, gear(L), tank=True),
    "5e Fighter": lambda L: Fighter5e(L, gear(L)),
    "5e Rogue": lambda L: Rogue5e(L, gear(L)),
    "5e Wizard": lambda L: Wizard5e(L, gear(L)),
    "5e Cleric": lambda L: Cleric5e(L, gear(L)),
}

TANKS = {"Warrior": lambda L: C.Warrior(L, "prot", gear(L)), "Druid": lambda L: C.Druid(L, gear(L), tank=True)}
HEALERS = {"Priest": lambda L: C.Priest(L, gear(L)), "Shaman": lambda L: C.Shaman(L, gear(L))}
DPS = {"Warrior": lambda L: C.Warrior(L, "arms", gear(L)), "Rogue": lambda L: C.Rogue(L, gear(L)),
       "Mage": lambda L: C.Mage(L, gear(L)), "Hunter": lambda L: C.Hunter(L, gear(L)),
       "Warlock": lambda L: C.Warlock(L, gear(L)), "Paladin": lambda L: C.Paladin(L, gear(L)),
       "Druid": lambda L: C.Druid(L, gear(L))}


def party_combos():
    out = []
    for n_dps in (1, 2, 3):
        for t, h in itertools.product(TANKS, HEALERS):
            for ds in itertools.combinations(DPS, n_dps):
                out.append({"tank": t, "healer": h, "dps": list(ds)})
    out.append({"tank": "5e", "healer": "5e", "dps": ["5e Rogue", "5e Wizard", "5e Fighter"]})
    return out


def build(combo, L):
    if combo["tank"] == "5e":
        return [Fighter5e(L, gear(L), tank=True), Cleric5e(L, gear(L)), Rogue5e(L, gear(L)),
                Wizard5e(L, gear(L)), Fighter5e(L, gear(L))]
    return [TANKS[combo["tank"]](L), HEALERS[combo["healer"]](L)] + [DPS[d](L) for d in combo["dps"]]


# ---------------------------------------------------------------- monsters and the day

def monsters(L, grade, n, boss, party_n):
    if not boss:
        return [Monster(f"m{i}", L, stats=level_stats(L, grade)) for i in range(n)]
    st = level_stats(L, "elite" if party_n > 1 else "normal")
    st = dict(st, hp=st["hp"] * max(1.5, party_n), attacks=max(2, party_n),
              dpr=st["dpr"] / st["attacks"] * max(2, party_n) * 0.8, ac=st["ac"] + 1, atk=st["atk"] + 1, save=st["save"] + 1)
    b = Monster("boss", L, stats=st)
    b.boss, b.humanoid_or_beast, b.cast_every, b.enrage_round = True, False, 3, 12
    return [b]


def day_buffs(pcs):
    priest = next((p for p in pcs if isinstance(p, C.Priest)), None)
    hp = 3 * priest.r if priest else 0                               # Power Word: Fortitude +3 / +6 / +9
    hp += sum(w.blood_pact() for w in pcs if isinstance(w, C.Warlock))
    druid = next((p for p in pcs if isinstance(p, C.Druid)), None)
    mark = 1 if druid else 0
    pal = next((p for p in pcs if isinstance(p, C.Paladin)), None)
    dev = 1 if pal else 0                                            # Devotion Aura
    for p in pcs:
        # Devotion Aura reaches allies within 5 ft (the tank the paladin fights beside); Aura Mastery (17th): everyone.
        # Devotion Aura reaches allies within 10 ft, not the paladin; a retribution paladin on the flank reaches no one.
        near = False
        ac = mark + (dev if near else 0)
        if druid and druid.r >= 2:
            p.saves = {k: v + 1 for k, v in p.saves.items()}         # Mark of the Wild Rank II: +1 saves
        p.max_hp += hp
        p.hp += hp
        p.ac += ac
        if isinstance(p, C.Druid):
            p._buff_ac, p._buff_hp = ac, hp
            p.normal_max = p.max_hp - hp
            p.base_ac = p.ac - ac


def healthstones(pcs):
    for w in pcs:
        if isinstance(w, C.Warlock) and w.level >= 4 and not w.dead:
            for p in pcs:
                p.healthstone = 3 * w.r
                p.hs_bonus = w.m("int")


BLESS_CAP = lambda pal: max(1, pal.m("spi") + 1)
SALVATION = True


def fight_buffs(pcs):
    """Blessings, recast before each fight: 1 Mana per creature (keeps 3 Mana for a seal and a heal).
    Might for weapon users; from 9th, Salvation for the back line. Greater Blessings (18th): 4 Mana per blessing, everyone."""
    for pal in pcs:
        if isinstance(pal, C.Paladin) and pal.level >= 2 and not pal.dead:
            die = (6 if pal.r >= 3 else 4) + (2 if pal.tal("imp_might") else 0)   # Might: d4, d6 at Rank III; Improved +1 size
            shout = any(isinstance(w, C.Warrior) for w in pcs)
            alive = [p for p in pcs if not p.dead]
            back = [p for p in alive if not p.melee and p.role != "tank"] if (pal.level >= 9 and SALVATION) else []
            front = [p for p in alive if p not in back]
            if shout and not pal.tal("imp_might"):
                front = []                                           # Battle Shout already covers it
            if pal.level >= 18:
                for group, kind in ((front, "might"), (back, "salvation")):
                    if group and pal.mana > 3 + 4:
                        pal.mana -= 4
                        for p in group:
                            if kind == "might":
                                C.set_buff(p, "might", die, 99)
                            else:
                                p.cond["salvation"] = 99
                continue
            order = back + sorted(front, key=lambda p: (p.role == "healer", not p.melee))
            cap = BLESS_CAP(pal)                                     # creatures that can hold your Blessings
            for p in order[:cap]:
                if pal.mana <= 3:
                    break
                pal.mana -= 1
                if p in back:
                    p.cond["salvation"] = 99
                else:
                    C.set_buff(p, "might", die, 99)


def revive(pcs):
    for h in pcs:
        if h.dead or h.down:
            continue
        for p in pcs:
            if not p.dead:
                continue
            if isinstance(h, (C.Priest, C.Shaman, C.Paladin)) and h.level >= 4 and h.mana >= 8:
                h.mana -= 8
            elif isinstance(h, Cleric5e) and h.level >= 5 and h.slots[2] > 0:
                h.slots[2] -= 1
            else:
                continue
            p.dead = p.down = False
            p.hp = max(1, p.max_hp // 4)


def run_day(make_party, L, grade, count, seed):
    dice = Dice(random.Random(seed))
    pcs = make_party()
    day_buffs(pcs)
    healthstones(pcs)
    for w in pcs:
        if isinstance(w, C.Warlock):
            w.shards = 2                                             # Soul Shards gathered with Drain Soul
            if w.level >= 6 and len(pcs) > 1:                        # Soulstone on the healer (or the tank)
                keep = next((p for p in pcs if p.role == "healer"), None) or next((p for p in pcs if p.role == "tank"), w)
                keep.soulstone = True
    res = []
    for i in range(4):
        boss = i == 3
        mons = monsters(L, grade, count, boss, len(pcs))
        for p in pcs:
            p.reset_fight()
        fight_buffs(pcs)
        pets = [pet for p in pcs if not p.dead and hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
        b = Battle(pcs + pets, mons, dice)
        r = b.run()
        for pet in pets:
            pet.owner.stats["damage"] += pet.stats["damage"]
        res.append((r, b.round))
        if r != "win":
            break
        for p in pcs:
            if p.down:
                p.cond["stable"] = 99
        revive(pcs)
        for p in pcs:
            p.short_rest(dice)
        healthstones(pcs)
    return res, pcs


def summarize(days_out, pcs_out):
    n = len(days_out)
    per = {}
    for pcs in pcs_out:
        for p in pcs:
            a = per.setdefault(p.name, {"damage": 0, "healing": 0, "turns": 0, "deaths": 0, "n": 0})
            a["damage"] += p.stats["damage"]; a["healing"] += p.stats["healing"]; a["turns"] += p.stats["turns"]
            a["deaths"] += p.dead; a["n"] += 1
    return {
        "first": sum(d[0][0] == "win" for d in days_out) / n,
        "day": sum(len(d) == 4 and d[3][0] == "win" for d in days_out) / n,
        "rounds": statistics.mean(d[0][1] for d in days_out),
        "per": {k: {"dpt": round(v["damage"] / max(1, v["turns"]), 2), "hpt": round(v["healing"] / max(1, v["turns"]), 2),
                    "death_rate": round(v["deaths"] / v["n"], 3)} for k, v in per.items()},
    }


def solo_job(a):
    name, L, days = a
    outs = [run_day(lambda: [SOLO[name](L)], L, "normal", 1, 10_000 + d) for d in range(days)]
    s = summarize([o[0] for o in outs], [o[1] for o in outs])
    return {"kind": "solo", "class": name, "level": L, **s}


def party_job(a):
    combo, L, k, days = a
    outs = [run_day(lambda: build(combo, L), L, "elite", k, 20_000 + d) for d in range(days)]
    s = summarize([o[0] for o in outs], [o[1] for o in outs])
    return {"kind": "party", "combo": combo, "size": 2 + len(combo["dps"]), "level": L, "elites": k, **s}


def parse_levels(text):
    out = []
    for part in text.split(","):
        if "-" in part:
            lo, hi = part.split("-")
            out += list(range(int(lo), int(hi) + 1))
        else:
            out.append(int(part))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=150)
    ap.add_argument("--solo-days", type=int, default=400)
    ap.add_argument("--tag", default="latest")
    ap.add_argument("--levels", default="1-7", help="e.g. 1-20 or 8,11,14")
    ap.add_argument("--kmax", type=int, default=6, help="largest elite pull")
    a = ap.parse_args()
    levels = parse_levels(a.levels)
    # The SRD 5.2 reference characters are built only to 7th level.
    solo = [(n, L, a.solo_days) for n in SOLO for L in levels if not (n.startswith("5e") and L > 7)]
    party = [(c, L, k, a.days) for c in party_combos() for L in levels for k in range(1, a.kmax + 1)
             if not (c["tank"] == "5e" and L > 7)]
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(solo_job, solo, chunksize=4)) + list(ex.map(party_job, party, chunksize=8))
    out = pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim" / f"round_{a.tag}.json"
    out.write_text(json.dumps(rows))
    print("wrote", out, len(rows))


if __name__ == "__main__":
    main()
