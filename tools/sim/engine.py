"""Core combat engine for the Heroes of Azeroth balance simulator.

Abstractions (see docs/simulation-plan.md, Limitations):
- No grid. Melee characters can reach any enemy; monsters prefer the front line.
- Monsters are generic stat blocks built from SRD 5.2.1 medians per CR.
- Each character class implements `take_turn(battle)` with role-based logic.
"""
from __future__ import annotations

import json
import math
import pathlib
import random

DATA = pathlib.Path(__file__).parent / "data" / "srd_cr_benchmarks.json"
CR_TABLE = {float(k): v for k, v in json.loads(DATA.read_text())["by_cr"].items()}
CR_KEYS = sorted(CR_TABLE)

# 2024 XP values by CR and per-character encounter budgets (Low / Moderate / High).
XP_BY_CR = {0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800,
            6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900}
BUDGET_PER_CHAR = {1: (50, 75, 100), 2: (100, 150, 200), 3: (150, 225, 400), 4: (250, 375, 500),
                   5: (500, 750, 1100), 6: (600, 1000, 1400), 7: (750, 1300, 1700), 8: (1000, 1700, 2100)}


# --------------------------------------------------------------------------- dice

class Dice:
    def __init__(self, rng: random.Random):
        self.rng = rng

    def d(self, sides: int, n: int = 1) -> int:
        return sum(self.rng.randint(1, sides) for _ in range(n))

    def d20(self, adv: int = 0) -> int:
        """adv > 0 advantage, < 0 disadvantage, 0 straight."""
        a = self.rng.randint(1, 20)
        if adv == 0:
            return a
        b = self.rng.randint(1, 20)
        return max(a, b) if adv > 0 else min(a, b)

    def chance(self, p: float) -> bool:
        return self.rng.random() < p


# --------------------------------------------------------------------------- combatants

class Combatant:
    side = "pc"
    role = "dps"          # tank / healer / dps / monster
    melee = True          # front line (monsters prefer melee targets)

    def __init__(self, name: str, level: int):
        self.name = name
        self.level = level
        self.max_hp = 1
        self.hp = 1
        self.temp_hp = 0
        self.ac = 10
        self.saves = {"str": 0, "agi": 0, "sta": 0, "int": 0, "spi": 0, "pre": 0}
        self.dots: list[dict] = []       # {"dmg": callable, "rounds": n, "src": combatant, "name": str}
        self.hots: list[dict] = []
        self.cond: dict[str, int] = {}   # condition -> remaining "until" counter (in owner turns)
        self.taunted_by: Combatant | None = None
        self.taunt_turns = 0
        self.dead = False
        self.down = False                # at 0 HP, making death saves (PCs only)
        self.death_fail = 0
        self.death_succ = 0
        self.reaction_used = False
        self.stats = {"damage": 0, "healing": 0, "taken": 0, "turns": 0, "interrupts": 0}
        self.last_attacker: Combatant | None = None

    # -- state ---------------------------------------------------------------
    @property
    def alive(self) -> bool:
        return not self.dead and not self.down and self.hp > 0

    @property
    def bloodied(self) -> bool:
        return self.hp <= self.max_hp / 2

    def incapacitated(self) -> bool:
        return any(c in self.cond for c in ("stunned", "incapacitated", "polymorph", "asleep", "feared", "feared_wl", "gouged"))

    def ac_vs(self, attacker: "Combatant", melee: bool) -> int:
        return self.ac

    def save_bonus(self, ability: str) -> int:
        return self.saves.get(ability, 0)

    # -- events (overridden by classes) --------------------------------------
    def on_damaged(self, battle: "Battle", amount: int, source: "Combatant | None") -> None:
        pass

    def on_missed_by(self, battle: "Battle", attacker: "Combatant", melee: bool) -> None:
        pass

    def modify_damage(self, battle: "Battle", amount: int, source: "Combatant | None", dot: bool) -> int:
        """Damage reduction (Shield Wall, Barkskin, Divine Shield). Return the new amount."""
        return amount

    def on_drop(self, battle: "Battle") -> bool:
        """Called when reduced to 0 HP. Return True if a feature keeps the creature up (it sets hp)."""
        return False

    def on_death(self, battle: "Battle") -> bool:
        """Called when a creature would die. Return True if a feature brings it back (it sets hp)."""
        return False

    def crit_bonus(self) -> int:
        """Extra critical range from party effects (Leader of the Pack)."""
        return 0

    def defend(self, battle: "Battle", attacker: "Combatant", total: int, ac: int, melee: bool) -> int:
        """Reaction when hit: return extra AC (and set reaction_used) or 0."""
        return 0

    def on_enemy_cast(self, battle: "Battle", caster: "Combatant") -> bool:
        """Return True if this combatant interrupted the cast."""
        return False

    def start_of_turn(self, battle: "Battle") -> None:
        pass

    def take_turn(self, battle: "Battle") -> None:
        pass

    def short_rest(self, dice: Dice) -> None:
        pass

    def long_rest(self) -> None:
        pass


# --------------------------------------------------------------------------- monsters

def interp_cr(cr: float) -> dict:
    """Linear interpolation of SRD median stats between CR table keys."""
    cr = max(CR_KEYS[0], min(cr, CR_KEYS[-1]))
    lo = max(k for k in CR_KEYS if k <= cr)
    hi = min(k for k in CR_KEYS if k >= cr)
    if lo == hi:
        return dict(CR_TABLE[lo])
    t = (cr - lo) / (hi - lo)
    a, b = CR_TABLE[lo], CR_TABLE[hi]
    return {k: a[k] + (b[k] - a[k]) * t for k in ("ac", "hp", "attack_bonus", "dpr")}


def xp_for_cr(cr: float) -> float:
    keys = sorted(XP_BY_CR)
    cr = max(keys[0], min(cr, keys[-1]))
    lo = max(k for k in keys if k <= cr)
    hi = min(k for k in keys if k >= cr)
    if lo == hi:
        return XP_BY_CR[lo]
    t = (cr - lo) / (hi - lo)
    return XP_BY_CR[lo] + (XP_BY_CR[hi] - XP_BY_CR[lo]) * t


def cr_for_xp(xp: float) -> float:
    keys = sorted(XP_BY_CR)
    for lo, hi in zip(keys, keys[1:]):
        if XP_BY_CR[lo] <= xp <= XP_BY_CR[hi]:
            t = (xp - XP_BY_CR[lo]) / (XP_BY_CR[hi] - XP_BY_CR[lo])
            return lo + (hi - lo) * t
    return keys[-1] if xp > XP_BY_CR[keys[-1]] else keys[0]


SALVATION_PENALTY = 1                    # 0 = disadvantage; otherwise a flat penalty to the first attack each round
LEVEL_SCALE: dict[int, float] = {}       # calibration override: multiplies HP and damage at a level


def level_stats(level: int, grade: str = "normal") -> dict:
    """Azeroth monster statistics by level (see chapters/09-bestiary.md).

    Normal: a fair 1-on-1 fight for a character of the same level.
    Elite: a group fight; Rare elite: elite with an extra attack.
    """
    pb = 2 + (level - 1) // 4
    st = {
        # Levels 1-4 fitted in rounds 1-2; 5-20 calibrated so six elites give ~75-80% day success (calibrate.py).
        "hp": (8 + 8 * level if level < 5 else 10 + 12 * level if level < 9 else 12 + 13 * level if level < 11
               else 15 * level if level < 16 else 16 * level),
        "ac": 12 + level // 4,
        "atk": 2 + pb,
        "dpr": (3 + 2.5 * level if level < 5 else 3 + 3.5 * level if level < 9 else 3 + 4 * level if level < 11
                else 4.5 * level if level < 16 else 4.9 * level),
        "attacks": 1 if level < 5 else (2 if level < 11 else 3),
        "save": 1 + level // 3,
        "dc": 10 + pb,
    }
    # calibration rounds 5-6: ~75% day success at six elites
    tune = 1.0 if level < 2 else 1.07 if level < 5 else 1.11 if level < 16 else 1.06 if level < 17 else 1.02
    # balance pass 5: levels 13 and 19 ran ~10 points harder than their neighbours for every party
    tune *= {13: 0.94, 19: 0.94}.get(level, 1.0)
    st["hp"] = round(st["hp"] * tune)
    st["dpr"] *= tune
    m = LEVEL_SCALE.get(level)
    if m:
        st["hp"] = round(st["hp"] * m)
        st["dpr"] *= m
    if grade in ("elite", "rare"):
        st["hp"] *= 2
        st["ac"] += 2
        st["atk"] += 2
        st["save"] += 2
        st["dc"] += 2
    if grade == "rare":
        st["dpr"] *= 1.5
        st["attacks"] += 1
    return st


class Monster(Combatant):
    side = "monster"
    role = "monster"

    def __init__(self, name: str, cr: float, hp_mult: float = 1.0, dpr_mult: float = 1.0,
                 ac_bonus: int = 0, atk_bonus: int = 0, stats: dict | None = None):
        super().__init__(name, level=max(1, round(cr)))
        s = stats or interp_cr(cr)
        self.cr = cr
        self.max_hp = self.hp = max(1, round(s["hp"] * hp_mult))
        self.ac = round(s["ac"]) + ac_bonus
        if stats:
            self.attack_bonus = stats["atk"] + atk_bonus
            self.n_attacks = stats["attacks"]
            self.per_attack = max(1.0, stats["dpr"] * dpr_mult / self.n_attacks)
            self.saves = {k: stats["save"] for k in self.saves}
            self.save_dc = stats["dc"]
        else:
            self.attack_bonus = round(s["attack_bonus"]) + atk_bonus
            self.n_attacks = 1 if cr < 2 else (2 if cr < 8 else 3)
            self.per_attack = max(1.0, s["dpr"] * dpr_mult / self.n_attacks)
            sb = 1 + int(cr // 3)
            self.saves = {k: sb for k in self.saves}
            self.save_dc = 10 + int(cr // 2) + 1
        self.humanoid_or_beast = True
        self.boss = False
        self.casting = None       # pending Slow Cast
        self.cast_every = 0       # boss: begin a Slow Cast every N turns
        self.turn_no = 0
        self.enrage_round = 0
        self.cond_dc: dict[str, int] = {}

    def roll_damage(self, dice: Dice, crit: bool) -> int:
        dmg = max(1, round(dice.rng.gauss(self.per_attack, self.per_attack * 0.25)))
        if crit:
            dmg += round(self.per_attack * 0.7)
        if "demoralized" in self.cond:
            dmg -= dice.d(4)
        if "weakened" in self.cond:
            dmg -= dice.d(4)
        return max(0, dmg)

    def start_of_turn(self, battle: "Battle") -> None:
        # Repeat saves against lasting control effects (made at the start of the turn for simplicity).
        for cond, ability in (("asleep", "spi"), ("feared", "spi")):   # Polymorph and Warlock Fear: no repeat save
            if cond in self.cond and battle.save(self, ability, self.cond_dc.get(cond, 12)):
                self.cond.pop(cond, None)

    def choose_target(self, battle: "Battle") -> Combatant | None:
        foes = [c for c in battle.alive("pc")]
        if not foes:
            return None
        if self.taunted_by is not None and self.taunted_by.alive:
            return self.taunted_by
        near = [f for f in foes if "far" not in f.cond]       # Blink: out of reach this turn
        if not near:
            return None
        foes = near
        rooted = "rooted" in self.cond
        if rooted:
            reach = [f for f in foes if f.melee]
            if not reach:
                return None
            foes = reach
        weights = []
        for f in foes:
            w = 3.0 if f.melee else 1.0
            if f is self.last_attacker:
                w += 1.5
            if f.role == "healer" and battle.round > 1:
                w += 0.5
            weights.append(w)
        return battle.dice.rng.choices(foes, weights=weights)[0]

    def take_turn(self, battle: "Battle") -> None:
        self.turn_no += 1
        # Slow Cast resolves at the start of the next turn.
        if self.casting:
            spell = self.casting
            self.casting = None
            spell(battle)
            return
        if self.boss and self.cast_every and self.turn_no % self.cast_every == 0:
            self.begin_slow_cast(battle)
            # Bosses still swing once while channelling up the spell.
            attacks = 1
        else:
            attacks = self.n_attacks
        if self.boss and self.bloodied:
            attacks += 1
        for _ in range(attacks):
            target = self.choose_target(battle)
            if target is None:
                break
            self._last_target = target
            adv = 0
            if self.taunted_by is not None and self.taunted_by.alive and target is not self.taunted_by:
                adv = -1
            if "sapped" in self.cond:
                adv -= 1
                self.cond.pop("sapped")
            if "slowed_attack" in self.cond:
                adv -= 1
            mult = 2.0 if (self.enrage_round and battle.round >= self.enrage_round) else 1.0
            battle.weapon_attack(self, target, self.attack_bonus, lambda crit: round(self.roll_damage(battle.dice, crit) * mult),
                                 melee=True, adv=max(-1, min(1, adv)))

    def begin_slow_cast(self, battle: "Battle") -> None:
        """Boss signature: a big area spell that resolves next turn unless interrupted."""
        def resolve(b: "Battle") -> None:
            for pc in b.alive("pc"):
                dmg = round(self.per_attack * 1.5)
                if b.save(pc, "agi", self.save_dc):
                    dmg //= 2
                b.deal(self, pc, dmg)
        battle.log_cast(self)
        self.casts_begun = getattr(self, "casts_begun", 0) + 1
        unstoppable = self.casts_begun % 2 == 0          # Unstoppable casts alternate with interruptible ones
        self.casting_unstoppable = unstoppable
        if not unstoppable:
            for pc in battle.alive("pc"):
                if pc.on_enemy_cast(battle, self):
                    pc.stats["interrupts"] += 1
                    return
        self.casting = resolve


# --------------------------------------------------------------------------- battle

class Battle:
    def __init__(self, pcs: list[Combatant], monsters: list[Monster], dice: Dice, max_rounds: int = 20):
        self.pcs = pcs
        self.monsters = monsters
        self.dice = dice
        self.round = 0
        self.max_rounds = max_rounds
        self.casts = 0

    def everyone(self):
        return self.pcs + self.monsters

    def alive(self, side: str) -> list[Combatant]:
        group = self.pcs if side == "pc" else self.monsters
        return [c for c in group if c.alive]

    def enemies_of(self, c: Combatant) -> list[Combatant]:
        return self.alive("monster" if c.side == "pc" else "pc")

    def allies_of(self, c: Combatant) -> list[Combatant]:
        return self.alive(c.side)

    def log_cast(self, caster):
        self.casts += 1

    # -- core resolution ------------------------------------------------------
    def attack_roll(self, attacker: Combatant, target: Combatant, bonus: int, adv: int = 0,
                    melee: bool = True, crit_range: int = 20) -> tuple[bool, bool, int]:
        if target.incapacitated() or "stunned" in target.cond:
            adv += 1
        if "evasion" in target.cond:
            adv -= 1
        if ("salvation" in target.cond and attacker.side == "monster" and attacker.taunted_by is not target
                and target.__dict__.get("_salv_round") != self.round):
            target._salv_round = self.round                     # Blessing of Salvation: first attack each round
            if SALVATION_PENALTY:
                bonus -= SALVATION_PENALTY
            else:
                adv -= 1
        adv = max(-1, min(1, adv))
        roll = self.dice.d20(adv)
        if roll == 1:
            return False, False, roll
        crit = roll >= max(18, crit_range - attacker.crit_bonus())
        ac = (target.ac_vs(attacker, melee) + (1 if "ancestral" in target.cond else 0)   # Ancestral Healing / Inspiration
              + (1 if "grace_air" in target.cond else 0))                               # Grace of Air Totem
        hit = crit or roll + bonus >= ac
        if hit and not crit and not target.reaction_used and target.alive:
            # Reactions that raise AC against a hit (Shield Block, Shield, Deterrence...).
            extra = target.defend(self, attacker, roll + bonus, ac, melee)
            if roll + bonus < ac + extra:
                hit = False
        return hit, crit, roll

    def weapon_attack(self, attacker, target, bonus, damage_fn, melee=True, adv=0, crit_range=20):
        hit, crit, roll = self.attack_roll(attacker, target, bonus, adv, melee, crit_range)
        if hit:
            self.deal(attacker, target, damage_fn(crit))
        else:
            target.on_missed_by(self, attacker, melee)
        return hit, crit, roll

    def save(self, target: Combatant, ability: str, dc: int, adv: int = 0) -> bool:
        return self.dice.d20(adv) + target.save_bonus(ability) >= dc

    def deal(self, source: Combatant | None, target: Combatant, amount: int, dot: bool = False) -> int:
        if target.dead:
            return 0
        if source is not None and source.side == "monster" and not dot:
            amount -= getattr(target, "flat_reduction", 0)
        amount = target.modify_damage(self, amount, source, dot)
        if amount <= 0:
            return 0
        if target.down:
            # Damage to a downed PC is a failed death save.
            target.death_fail += 1
            if target.death_fail >= 3:
                target.dead = True
                if target.on_death(self):
                    target.dead = target.down = False
            return 0
        absorbed = min(target.temp_hp, amount)
        target.temp_hp -= absorbed
        rest = amount - absorbed
        dealt = min(rest, target.hp)
        target.hp -= rest
        if source is not None:
            source.stats["damage"] += dealt + absorbed
            target.last_attacker = source
        target.stats["taken"] += dealt + absorbed
        if any(c in target.cond for c in ("polymorph", "asleep", "gouged", "feared", "feared_wl")):
            for c in ("polymorph", "asleep", "gouged", "feared"):
                target.cond.pop(c, None)
            if not dot:
                target.cond.pop("feared_wl", None)
        if target.hp <= 0:
            target.hp = 0
            if target.side == "pc" and not getattr(target, "is_pet", False):
                if target.on_drop(self):
                    return dealt + absorbed
                target.down = True
                target.death_fail = target.death_succ = 0
            else:
                target.dead = True
        else:
            target.on_damaged(self, dealt + absorbed, source)
        return dealt + absorbed

    def heal(self, source: Combatant, target: Combatant, amount: int) -> int:
        if target.dead or amount <= 0:
            return 0
        if target.down:
            target.down = False
            target.hp = 0
            target.death_fail = target.death_succ = 0
        gained = min(amount, target.max_hp - target.hp)
        target.hp += gained
        source.stats["healing"] += gained
        return gained

    # -- turn loop -------------------------------------------------------------
    def tick_effects(self, c: Combatant) -> None:
        for dot in list(c.dots):
            self.deal(dot["src"], c, dot["dmg"](), dot=True)
            dot["rounds"] -= 1
            if dot["rounds"] <= 0:
                c.dots.remove(dot)
        for hot in list(c.hots):
            if not c.dead:
                self.heal(hot["src"], c, hot["amt"]())
            hot["rounds"] -= 1
            if hot["rounds"] <= 0:
                c.hots.remove(hot)
        for k in list(c.cond):
            c.cond[k] -= 1
            if c.cond[k] <= 0:
                del c.cond[k]
        if c.taunt_turns > 0:
            c.taunt_turns -= 1
            if c.taunt_turns == 0:
                c.taunted_by = None

    def death_save(self, c: Combatant) -> None:
        roll = self.dice.d20()
        if roll == 20:
            c.down = False
            c.hp = 1
        elif roll == 1:
            c.death_fail += 2
        elif roll >= 10:
            c.death_succ += 1
        else:
            c.death_fail += 1
        if c.death_fail >= 3:
            c.dead = True
            if c.on_death(self):
                c.dead = c.down = False
        elif c.death_succ >= 3:
            c.cond["stable"] = 999

    def run(self) -> str:
        order = sorted(self.everyone(), key=lambda c: self.dice.d20() + getattr(c, "init_bonus", 0), reverse=True)
        while self.round < self.max_rounds:
            self.round += 1
            for c in order:
                if not [p for p in self.alive("pc") if not getattr(p, "is_pet", False)]:
                    return "loss"
                if not self.alive("monster"):
                    return "win"
                if c.dead:
                    continue
                c.reaction_used = False
                if c.down:
                    if "stable" not in c.cond:
                        self.death_save(c)
                    continue
                self.tick_effects(c)
                if not c.alive:
                    continue
                c.start_of_turn(self)
                c.stats["turns"] += 1
                if c.incapacitated():
                    continue
                c.take_turn(self)
        return "timeout"
