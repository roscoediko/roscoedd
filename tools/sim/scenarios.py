"""Adventuring-day scenarios: 1v1 to 5v5, three equal fights plus a boss, across enemy-scaling options.

Usage: python3 scenarios.py [--days N] [--out DIR]
Writes DIR/results.json and DIR/report.md.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import random
import statistics
from concurrent.futures import ProcessPoolExecutor

from azeroth import Mage, Priest, Rogue, Warrior
from azeroth2 import Druid, Hunter, Paladin, Shaman, Warlock
from engine import BUDGET_PER_CHAR, Battle, Dice, Monster, cr_for_xp, interp_cr, level_stats
from ref5e import Cleric5e, Fighter5e, Rogue5e, Wizard5e

LEVELS = [1, 3, 5]
GEAR = {1: 0, 3: 1, 5: 1}

# ---------------------------------------------------------------- enemy scaling options
# Each returns (cr, hp_mult, dpr_mult) for one "equal" monster facing a character of level L.
OPTIONS = {
    "cr_eq_level": ("SRD monster, CR = level", lambda L: (L, 1.0, 1.0)),
    "cr_3q_level": ("SRD monster, CR = 3/4 level", lambda L: (0.75 * L, 1.0, 1.0)),
    "cr_half_level": ("SRD monster, CR = 1/2 level", lambda L: (0.5 * L, 1.0, 1.0)),
    "budget_high": ("5.5E budget: each monster = one character's High XP budget",
                    lambda L: (cr_for_xp(BUDGET_PER_CHAR[L][2]), 1.0, 1.0)),
    "azeroth_level": ("Azeroth level-scaled: CR 3/4 level, HP x1.5, damage x0.75",
                      lambda L: (0.75 * L, 1.5, 0.75)),
    # Candidate grades fitted from sweep.py (see reports/sim/report.md):
    "az_normal": ("Azeroth Normal: CR (level - 1/2) / 2", lambda L: ((L - 0.5) / 2, 1.0, 1.0)),
    "az_elite": ("Azeroth Elite: Normal with HP x2, +2 AC, +2 attack (Chapter 8)",
                 lambda L: ((L - 0.5) / 2, 2.0, 1.0, 2, 2)),
    # Level-based monster table (engine.level_stats). Spec: ("level", grade).
    "lvl_normal": ("Level table: Normal monsters of the party's level", lambda L: ("level", "normal")),
    "lvl_elite": ("Level table: Elite monsters of the party's level", lambda L: ("level", "elite")),
}

# ---------------------------------------------------------------- party compositions
COMPS = {
    "1v1": [("Az Warrior (arms)", lambda L: [Warrior(L, "arms", GEAR[L])]),
            ("Az Warrior (prot)", lambda L: [Warrior(L, "prot", GEAR[L])]),
            ("Az Rogue", lambda L: [Rogue(L, GEAR[L])]),
            ("Az Mage", lambda L: [Mage(L, GEAR[L])]),
            ("Az Priest", lambda L: [Priest(L, GEAR[L])]),
            ("Az Hunter", lambda L: [Hunter(L, GEAR[L])]),
            ("Az Warlock", lambda L: [Warlock(L, GEAR[L], solo=True)]),
            ("Az Paladin", lambda L: [Paladin(L, GEAR[L])]),
            ("Az Shaman", lambda L: [Shaman(L, GEAR[L])]),
            ("Az Druid", lambda L: [Druid(L, GEAR[L])]),
            ("5e Fighter", lambda L: [Fighter5e(L, GEAR[L])]),
            ("5e Rogue", lambda L: [Rogue5e(L, GEAR[L])]),
            ("5e Wizard", lambda L: [Wizard5e(L, GEAR[L])]),
            ("5e Cleric", lambda L: [Cleric5e(L, GEAR[L])])],
    "2v2": [("Az tank+healer", lambda L: [Warrior(L, "prot", GEAR[L]), Priest(L, GEAR[L])]),
            ("Az rogue+mage", lambda L: [Rogue(L, GEAR[L]), Mage(L, GEAR[L])]),
            ("Az hunter+warlock", lambda L: [Hunter(L, GEAR[L]), Warlock(L, GEAR[L])]),
            ("5e tank+healer", lambda L: [Fighter5e(L, GEAR[L], tank=True), Cleric5e(L, GEAR[L])]),
            ("5e rogue+wizard", lambda L: [Rogue5e(L, GEAR[L]), Wizard5e(L, GEAR[L])])],
    "3v3": [("Az party", lambda L: [Warrior(L, "prot", GEAR[L]), Priest(L, GEAR[L]), Rogue(L, GEAR[L])]),
            ("Az party B", lambda L: [Paladin(L, GEAR[L]), Shaman(L, GEAR[L]), Hunter(L, GEAR[L])]),
            ("5e party", lambda L: [Fighter5e(L, GEAR[L], tank=True), Cleric5e(L, GEAR[L]), Rogue5e(L, GEAR[L])])],
    "4v4": [("Az party", lambda L: [Warrior(L, "prot", GEAR[L]), Priest(L, GEAR[L]), Rogue(L, GEAR[L]), Mage(L, GEAR[L])]),
            ("Az party B", lambda L: [Paladin(L, GEAR[L]), Shaman(L, GEAR[L]), Hunter(L, GEAR[L]), Warlock(L, GEAR[L])]),
            ("5e party", lambda L: [Fighter5e(L, GEAR[L], tank=True), Cleric5e(L, GEAR[L]), Rogue5e(L, GEAR[L]),
                                    Wizard5e(L, GEAR[L])])],
    "5v5": [("Az party", lambda L: [Warrior(L, "prot", GEAR[L]), Priest(L, GEAR[L]), Rogue(L, GEAR[L]), Mage(L, GEAR[L]),
                                    Warrior(L, "arms", GEAR[L])]),
            ("Az party B", lambda L: [Druid(L, GEAR[L]), Shaman(L, GEAR[L]), Hunter(L, GEAR[L]), Warlock(L, GEAR[L]),
                                      Paladin(L, GEAR[L])]),
            ("Az party C", lambda L: [Warrior(L, "prot", GEAR[L]), Shaman(L, GEAR[L]), Rogue(L, GEAR[L]), Warlock(L, GEAR[L]),
                                      Hunter(L, GEAR[L])]),
            ("5e party", lambda L: [Fighter5e(L, GEAR[L], tank=True), Cleric5e(L, GEAR[L]), Rogue5e(L, GEAR[L]),
                                    Wizard5e(L, GEAR[L]), Fighter5e(L, GEAR[L])])],
}


def make_monsters(option: str, L: int, n: int, boss: bool) -> list[Monster]:
    spec = OPTIONS[option][1](L)
    if spec[0] == "level":
        return make_level_monsters(L, spec[1], n, boss)
    cr, hpm, dprm = spec[:3]
    acb, atkb = (spec[3], spec[4]) if len(spec) > 3 else (0, 0)
    if not boss:
        return [Monster(f"m{i}", cr, hpm, dprm, ac_bonus=acb, atk_bonus=atkb) for i in range(n)]
    # Boss: the whole encounter's HP in one body, n attacks (min 2), a Slow Cast area spell every
    # 3rd turn (interruptible), an extra attack while Bloodied, and an enrage at round 12.
    b = Monster("boss", cr, hpm * max(1.5, n), dprm * 0.8, ac_bonus=1 + acb, atk_bonus=1 + atkb)
    base = interp_cr(cr)["dpr"] * dprm
    b.n_attacks = max(2, n)
    b.per_attack = max(1.0, base * 0.8 / (1 if cr < 2 else 2))
    b.boss = True
    b.humanoid_or_beast = False
    b.cast_every = 3
    b.enrage_round = 12
    b.saves = {k: v + 1 for k, v in b.saves.items()}
    return [b]


def make_level_monsters(L: int, grade: str, n: int, boss: bool) -> list[Monster]:
    if not boss:
        return [Monster(f"m{i}", L, stats=level_stats(L, grade)) for i in range(n)]
    st = level_stats(L, grade)
    # Boss of the party's level: the group's combined HP, one attack per character (min 2),
    # a Slow Cast area spell every 3rd turn, +1 attack while Bloodied, enrage at round 12.
    st = dict(st, hp=st["hp"] * max(1.5, n), attacks=max(2, n), dpr=st["dpr"] / st["attacks"] * max(2, n) * 0.8,
              ac=st["ac"] + 1, atk=st["atk"] + 1, save=st["save"] + 1)
    b = Monster("boss", L, stats=st)
    b.boss = True
    b.humanoid_or_beast = False
    b.cast_every = 3
    b.enrage_round = 12
    return [b]


def day_buffs(pcs):
    """Long-lasting buffs cast before the day: Power Word: Fortitude, Blood Pact, Devotion Aura, Mark of the Wild,
    Healthstones."""
    hp = 0
    ac = 0
    if any(isinstance(x, Priest) for x in pcs):
        hp += 3
    for w in pcs:
        if isinstance(w, Warlock):
            hp += w.blood_pact()
    if any(isinstance(x, Paladin) for x in pcs):
        ac += 1
    if any(isinstance(x, Druid) for x in pcs):
        ac += 1
    for p in pcs:
        p.max_hp += hp
        p.hp += hp
        p.ac += ac
        if isinstance(p, Druid):
            p._buff_ac, p._buff_hp = ac, hp
            p.normal_max = p.max_hp - hp
            p.base_ac = p.ac - ac
    give_healthstones(pcs)


def give_healthstones(pcs):
    for w in pcs:
        if isinstance(w, Warlock) and w.level >= 4 and not w.dead:
            for p in pcs:
                p.healthstone = 3 * w.r
                p.hs_bonus = w.m("int")


def fight_buffs(pcs):
    """Buffs refreshed before each fight: Blessing of Might."""
    for pal in pcs:
        if isinstance(pal, Paladin) and pal.level >= 2 and not pal.dead:
            for p in pcs:
                p.cond["might6" if pal.imp_might else "might"] = 99


def revive_between_fights(pcs):
    """Out-of-combat resurrection: Az Priest (4th+, Resurrection) or 5e Cleric (5th, Revivify, if a 3rd slot is left)."""
    for healer in pcs:
        if healer.dead or healer.down:
            continue
        for p in pcs:
            if not p.dead:
                continue
            if isinstance(healer, (Priest, Shaman, Paladin)) and healer.level >= 4 and healer.mana >= 8:
                healer.mana -= 8
            elif isinstance(healer, Cleric5e) and healer.level >= 5 and healer.slots[2] > 0:
                healer.slots[2] -= 1
            else:
                continue
            p.dead = False
            p.down = False
            p.hp = max(1, p.max_hp // 4)


def run_day(option, L, comp_fn, n_enemies, seed):
    rng = random.Random(seed)
    dice = Dice(rng)
    pcs = comp_fn(L)
    day_buffs(pcs)
    out = {"fights": [], "deaths": 0}
    for i in range(4):
        boss = i == 3
        mons = make_monsters(option, L, n_enemies, boss)
        for p in pcs:
            p.reset_fight()
        fight_buffs(pcs)
        pets = [pet for p in pcs if not p.dead and hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
        for pet in pets:
            pet.command = 1 if pet.owner.name.startswith("Orc") else 0
        b = Battle(pcs + pets, mons, dice)
        res = b.run()
        for pet in pets:
            pet.owner.stats["damage"] += pet.stats["damage"]
        alive_frac = sum(p.hp for p in pcs if not p.dead) / sum(p.max_hp for p in pcs)
        mana = [getattr(p, "mana", None) / p.max_mana for p in pcs if hasattr(p, "max_mana")]
        out["fights"].append({"result": res, "rounds": b.round, "hp_left": alive_frac,
                              "mana_left": statistics.mean(mana) if mana else None,
                              "casts": b.casts, "interrupts": sum(p.stats["interrupts"] for p in pcs)})
        if res != "win":
            break
        for p in pcs:
            if p.down and "stable" not in p.cond:
                p.cond["stable"] = 99
        revive_between_fights(pcs)
        for p in pcs:
            p.short_rest(dice)
        give_healthstones(pcs)
    out["deaths"] = sum(1 for p in pcs if p.dead)
    out["pcs"] = [{"name": p.name, "damage": p.stats["damage"], "healing": p.stats["healing"],
                   "turns": p.stats["turns"], "taken": p.stats["taken"]} for p in pcs]
    return out


def run_config(args):
    option, L, fmt, label, days, seed0 = args
    comp_fn = dict(COMPS[fmt])[label]
    n = int(fmt[0])
    days_out = [run_day(option, L, comp_fn, n, seed0 + d) for d in range(days)]
    fights_won = [sum(1 for dd in days_out if len(dd["fights"]) > i and dd["fights"][i]["result"] == "win") / days
                  for i in range(4)]
    reached = lambda i: [dd["fights"][i] for dd in days_out if len(dd["fights"]) > i]
    summary = {
        "option": option, "level": L, "format": fmt, "party": label,
        "day_success": sum(1 for dd in days_out if len(dd["fights"]) == 4 and dd["fights"][3]["result"] == "win") / days,
        "cum_win": fights_won,
        "rounds": [round(statistics.mean(f["rounds"] for f in reached(i)), 2) if reached(i) else None for i in range(4)],
        "hp_left": [round(statistics.mean(f["hp_left"] for f in reached(i) if f["result"] == "win"), 3)
                    if [f for f in reached(i) if f["result"] == "win"] else None for i in range(4)],
        "deaths_per_day": round(statistics.mean(dd["deaths"] for dd in days_out), 3),
        "boss_interrupt_rate": None,
    }
    boss = reached(3)
    if boss and sum(f["casts"] for f in boss):
        summary["boss_interrupt_rate"] = round(sum(f["interrupts"] for f in boss) / sum(f["casts"] for f in boss), 3)
    per_pc = {}
    for dd in days_out:
        for pc in dd["pcs"]:
            agg = per_pc.setdefault(pc["name"], {"damage": 0, "healing": 0, "turns": 0, "n": 0})
            agg["damage"] += pc["damage"]; agg["healing"] += pc["healing"]; agg["turns"] += pc["turns"]; agg["n"] += 1
    summary["per_pc"] = {k: {"dpt": round(v["damage"] / max(1, v["turns"]), 2),
                             "hpt": round(v["healing"] / max(1, v["turns"]), 2)} for k, v in per_pc.items()}
    return summary


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=400)
    ap.add_argument("--out", default=str(pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim"))
    a = ap.parse_args()
    jobs = []
    seed = 1000
    for option in OPTIONS:
        for L in LEVELS:
            for fmt, comps in COMPS.items():
                for label, _ in comps:
                    jobs.append((option, L, fmt, label, a.days, seed))
                    seed += 100000
    with ProcessPoolExecutor() as ex:
        results = list(ex.map(run_config, jobs))
    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "results.json").write_text(json.dumps({"options": {k: v[0] for k, v in OPTIONS.items()},
                                                  "days_per_config": a.days, "results": results}, indent=1))
    print(f"wrote {len(results)} configurations to {out / 'results.json'}")


if __name__ == "__main__":
    main()
