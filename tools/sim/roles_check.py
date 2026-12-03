"""Chapter 10 roles: is each role worth about one Normal monster, as the encounter budget assumes?

For each role, five-person parties (every 5v5 comp) fight a budget's worth of that role, and the result is compared
with the same budget of plain Normal (or Elite) monsters from Chapter 9's table. Reports win rate and how much of the
party's hit points the fight cost. Writes ../../reports/sim/roles_check.md.

    python3 roles_check.py
"""
import pathlib
import random
import statistics
from concurrent.futures import ProcessPoolExecutor

from engine import Battle, Dice, Monster, level_stats
import run7
from calibrate import sample_combos

ROLE = {  # hp multiplier, AC change, weight (Chapter 10)
    "plain": (1.0, 0, 1.0), "brute": (1.25, -1, 1.0), "soldier": (0.85, 2, 1.0), "skirmisher": (0.9, 0, 1.0),
    "archer": (0.85, 0, 1.0), "caster": (0.8, -1, 1.0), "healer": (0.85, 0, 1.0), "minion": (0.5, -1, 0.5),
    "leader": (1.0, 1, 1.25),
}


class RoleMonster(Monster):
    def __init__(self, name, L, grade, role):
        st = dict(level_stats(L + (1 if role == "leader" else 0), grade))
        self.turn_damage = st["dpr"]
        hp_m, ac_d, _ = ROLE[role]
        if role == "minion":
            per = st["dpr"] / st["attacks"] * 0.75
            st["attacks"] = max(1, st["attacks"] - 1)
            st["dpr"] = per * st["attacks"]
        super().__init__(name, L, hp_mult=hp_m, ac_bonus=ac_d, stats=st)
        self.role_name = role
        self.ranged = role == "archer"
        self.locked = False
        self.cool = False
        self.rally = 0

    def half_attack(self, battle):
        target = self.choose_target(battle)
        if target is None:
            return
        battle.weapon_attack(self, target, self.attack_bonus + self.rally,
                             lambda crit: max(1, round(self.roll_damage(battle.dice, crit) / 2 * self.n_attacks)), melee=not self.ranged)

    def try_cast(self, battle, resolve):
        """Begin a Slow Cast; the party may interrupt it (then the monster is Locked Out for a turn)."""
        battle.log_cast(self)
        for pc in battle.alive("pc"):
            if pc.on_enemy_cast(battle, self):
                pc.stats["interrupts"] += 1
                self.locked = True
                return
        self.casting = resolve

    def take_turn(self, battle):
        self.turn_no += 1
        if self.casting:                    # a Slow Cast goes off at the start of the turn...
            spell, self.casting = self.casting, None
            spell(battle)
        if self.role_name == "caster":      # ...and the caster starts the next one with its action
            if self.locked:
                self.locked = False
                return self.half_attack(battle)
            target = self.choose_target(battle) or (battle.alive("pc") or [None])[0]
            if target is None:
                return
            dc = self.save_dc

            def bolt(b, t=target):
                if not t.alive:
                    return
                dmg = round(self.turn_damage * 1.5)
                if b.save(t, "agi", dc):
                    dmg //= 2
                b.deal(self, t, dmg)
            return self.try_cast(battle, bolt)
        if self.role_name == "healer":
            hurt = [m for m in battle.alive("monster") if m.hp < m.max_hp * 0.7]
            if hurt and not self.cool and not self.locked:
                t = min(hurt, key=lambda m: m.hp / m.max_hp)
                self.cool = True
                return self.try_cast(battle, lambda b, t=t: t.alive and b.heal(self, t, round(self.turn_damage * 1.5)))
            self.cool = False
            self.locked = False
            return self.half_attack(battle)
        # Everyone else: attack as normal (archers at range).
        for _ in range(self.n_attacks):
            target = self.choose_target(battle)
            if target is None:
                break
            adv = -1 if (self.taunted_by is not None and self.taunted_by.alive and target is not self.taunted_by) else 0
            battle.weapon_attack(self, target, self.attack_bonus + self.rally, lambda crit: self.roll_damage(battle.dice, crit),
                                 melee=not self.ranged, adv=adv)


def make(L, grade, role, points):
    w = ROLE[role][2] * (1.3 if role == "leader" else 1.0) * (2 if grade == "elite" else 1)
    n = max(1, round(points / w))
    mons = [RoleMonster(f"{role}{i}", L, grade, role) for i in range(n)]
    if role == "leader":
        for m in mons:
            m.rally = 1                     # each leader's Rally covers the others
    return mons


def fight(L, combo, grade, role, points, seed):
    dice = Dice(random.Random(seed))
    pcs = run7.build(combo, L)
    run7.day_buffs(pcs)
    run7.fight_buffs(pcs)
    pets = [pet for p in pcs if hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
    res = Battle(pcs + pets, make(L, grade, role, points), dice).run()
    hp = sum(max(0, p.hp) for p in pcs) / sum(p.max_hp for p in pcs)
    return res == "win", 1 - hp, sum(p.dead or p.down for p in pcs)


def job(a):
    L, grade, role, points, n = a
    out = []
    for combo in sample_combos(12):
        out += [fight(L, combo, grade, role, points, 1000 + i) for i in range(n)]
    return (L, grade, role, statistics.mean(w for w, _, _ in out), statistics.mean(c for _, c, _ in out),
            statistics.mean(d for _, _, d in out))


if __name__ == "__main__":
    jobs = [(L, grade, role, pts, 15) for L in (2, 5, 9, 14, 18) for grade, pts in (("normal", 10), ("elite", 8))
            for role in ROLE]
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(job, jobs))
    base = {(L, g): (w, c) for L, g, r, w, c, _ in rows if r == "plain"}
    lines = ["# Chapter 10 roles vs plain monsters", "",
             "Five-person parties (12 sampled tank + healer + 3 DPS parties, 15 fights each) against a Hard budget of 10 points of Normal monsters,",
             "or 8 points (four) of Elites, all of one role. **Cost** is the share of the party's hit points the fight took;",
             "**vs plain** compares it with the same budget of plain Chapter 9 monsters (1.00 = the same).", "",
             "| Level | Grade | Role | Win | Cost | vs plain | Down |", "|---|---|---|---|---|---|---|"]
    flagged = []
    for L, g, r, w, c, d in rows:
        rel = c / base[(L, g)][1] if base[(L, g)][1] else 1
        lines.append(f"| {L} | {g} | {r} | {w:.0%} | {c:.0%} | {rel:.2f} | {d:.2f} |")
        if r != "plain" and not 0.75 <= rel <= 1.3:
            flagged.append(f"{r} at level {L} ({g}): {rel:.2f}")
    summary = {}
    for L, g, r, w, c, d in rows:
        if r != "plain":
            summary.setdefault(r, []).append(c / base[(L, g)][1])
    lines += ["", "**Average cost vs plain, by role:** " + ", ".join(f"{r} {statistics.mean(v):.2f}" for r, v in summary.items()), "",
              "**Outside 0.75–1.30:** " + ("; ".join(flagged) if flagged else "none")]
    p = pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim" / "roles_check.md"
    p.write_text("\n".join(lines) + "\n")
    print("\n".join(lines[-3:]))
