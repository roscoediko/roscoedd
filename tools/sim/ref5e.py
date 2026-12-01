"""SRD 5.2 reference characters (simplified) for levels 1-5: the power baseline.

Fighter (Champion, Great Weapon Fighting, greatsword), Rogue (two-weapon, Sneak Attack),
Wizard (Evoker), Cleric (Life, heavy armor). Ability scores use the same standard array
and the same +2/+1 increases as the Azeroth characters, with an ASI at 4th level.
"""
from __future__ import annotations

from engine import Battle
from pcs import NEXT_TURN, PC

SLOTS = {1: [2], 2: [3], 3: [4, 2], 4: [4, 3], 5: [4, 3, 2]}


class Caster5e(PC):
    def setup_slots(self):
        self.max_slots = list(SLOTS[self.level])
        self.slots = list(self.max_slots)

    def use_slot(self, minimum: int) -> int:
        for lvl in range(minimum, len(self.slots) + 1):
            if self.slots[lvl - 1] > 0:
                self.slots[lvl - 1] -= 1
                return lvl
        return 0

    def highest_slot(self) -> int:
        for lvl in range(len(self.slots), 0, -1):
            if self.slots[lvl - 1] > 0:
                return lvl
        return 0


class Fighter5e(PC):
    hit_die = 10
    role = "dps"

    def __init__(self, level, gear=0, tank=False):
        s = 19 if level >= 4 else 17
        super().__init__("5e Fighter" + (" (tank)" if tank else ""), level,
                         {"str": s, "agi": 13, "sta": 15, "int": 8, "spi": 12, "pre": 10}, gear)
        self.tank_mode = tank
        self.role = "tank" if tank else "dps"
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["str"] += self.pb
        self.saves["sta"] += self.pb
        self.ac = 18 if tank else 16                     # chain mail (+shield for the tank)
        self.atk = self.m("str") + self.pb + gear
        self.crit = 19 if level >= 3 else 20
        self.second_wind = 2
        self.action_surge = level >= 2

    def short_rest(self, dice):
        super().short_rest(dice)
        self.second_wind = min(2, self.second_wind + 1)
        self.action_surge = self.level >= 2

    def gwf(self, dice, n):
        return sum(max(3, dice.d(6)) for _ in range(n))

    def attack(self, battle, tgt):
        hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, True, self.crit)
        if hit:
            if self.tank_mode:
                dmg = battle.dice.d(8, 2 if crit else 1) + self.m("str") + self.gear
                tgt.cond["sapped"] = NEXT_TURN
            else:
                dmg = self.gwf(battle.dice, 4 if crit else 2) + self.m("str") + self.gear
            battle.deal(self, tgt, dmg)
        elif not self.tank_mode:
            battle.deal(self, tgt, self.m("str"))           # Graze

    def take_turn(self, battle):
        if self.second_wind and self.hp < self.max_hp * 0.5:
            self.second_wind -= 1
            battle.heal(self, self, battle.dice.d(10) + self.level)
        else:
            self.maybe_potion(battle)
        actions = 1
        if self.action_surge and battle.enemies_of(self) and (battle.round == 1 or any(m.boss for m in battle.enemies_of(self))):
            self.action_surge = False
            actions = 2
        for _ in range(actions):
            for _ in range(2 if self.level >= 5 else 1):
                tgt = self.focus_target(battle)
                if tgt is None:
                    return
                self.attack(battle, tgt)


class Rogue5e(PC):
    hit_die = 8
    role = "dps"

    def __init__(self, level, gear=0):
        a = 19 if level >= 4 else 17
        super().__init__("5e Rogue", level, {"str": 10, "agi": a, "sta": 14, "int": 12, "spi": 13, "pre": 8}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["agi"] += self.pb
        self.saves["int"] += self.pb
        self.ac = 12 + self.m("agi")                      # studded leather
        self.atk = self.m("agi") + self.pb + gear
        self.sneak = (level + 1) // 2
        self.vex = None

    def on_damaged(self, battle, amount, source):
        # Uncanny Dodge (5th level): halve one attack's damage (approximated after the fact).
        if self.level >= 5 and not self.reaction_used and amount >= 6 and self.alive:
            self.reaction_used = True
            self.hp = min(self.max_hp, self.hp + amount // 2)

    def take_turn(self, battle):
        self.maybe_potion(battle)
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        ally_adjacent = any(p.melee and p is not self for p in battle.alive("pc"))
        adv = 1 if (battle.round == 1 or self.vex is tgt or (self.level >= 3 and not ally_adjacent)) else 0
        sneak_used = False
        for die, use_mod in ((6, True), (4, False)):          # shortsword (Vex) + dagger (Nick)
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            hit, crit, _ = battle.attack_roll(self, tgt, self.atk, adv, True)
            if hit:
                n = 2 if crit else 1
                dmg = battle.dice.d(die, n) + (self.m("agi") + self.gear if use_mod else 0)
                if not sneak_used and (adv > 0 or ally_adjacent):
                    sneak_used = True
                    dmg += battle.dice.d(6, self.sneak * n)
                if die == 6:
                    self.vex = tgt
                battle.deal(self, tgt, dmg)


class Wizard5e(Caster5e):
    hit_die = 6
    role = "dps"
    melee = False

    def __init__(self, level, gear=0):
        i = 19 if level >= 4 else 17
        super().__init__("5e Wizard", level, {"str": 8, "agi": 14, "sta": 14, "int": i, "spi": 12, "pre": 10}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["int"] += self.pb
        self.saves["spi"] += self.pb
        self.setup_slots()
        self.ac = 13 + self.m("agi")                      # Mage Armor cast before the day (1st-level slot)
        self.slots[0] -= 1
        self.spell_atk = self.m("int") + self.pb
        self.dc = 8 + self.m("int") + self.pb
        self.recovery = True

    def short_rest(self, dice):
        super().short_rest(dice)
        if self.recovery:                                  # Arcane Recovery once per day
            self.recovery = False
            budget = (self.level + 1) // 2
            for lvl in range(len(self.slots), 0, -1):
                while budget >= lvl and self.slots[lvl - 1] < self.max_slots[lvl - 1]:
                    self.slots[lvl - 1] += 1
                    budget -= lvl

    def on_damaged(self, battle, amount, source):
        pass

    def ac_vs(self, attacker, melee):
        # Shield: spend a 1st-level slot as a reaction on a likely hit (approximated as +2 average AC
        # while 1st-level slots remain, which costs a slot per round of being attacked).
        if self.slots[0] > 1 and not self.reaction_used and self.hp < self.max_hp * 0.6:
            self.reaction_used = True
            self.slots[0] -= 1
            return self.ac + 5
        return self.ac

    def take_turn(self, battle):
        self.maybe_potion(battle)
        d = battle.dice
        foes = battle.enemies_of(self)
        if not foes:
            return
        tgt = self.focus_target(battle)
        eb = self.m("int") if self.level >= 6 else 0
        if self.level >= 5 and len(foes) >= 2 and self.slots[2] > 0:
            self.slots[2] -= 1
            for f in foes[:4]:
                dmg = d.d(6, 8)
                battle.deal(self, f, dmg // 2 if battle.save(f, "agi", self.dc) else dmg)
            return
        if self.level >= 3 and self.highest_slot() >= 2 and (tgt.hp > 15 or any(m.boss for m in foes)):
            self.use_slot(2)
            for _ in range(3):
                t = self.focus_target(battle)
                if t is None:
                    return
                hit, crit, _ = battle.attack_roll(self, t, self.spell_atk, 0, False)
                if hit:
                    battle.deal(self, t, d.d(6, 4 if crit else 2))
            return
        if self.slots[0] > 1 and (tgt.hp > 10 or any(m.boss for m in foes)):
            self.slots[0] -= 1
            for _ in range(3):
                t = self.focus_target(battle)
                if t:
                    battle.deal(self, t, d.d(4) + 1)
            return
        n = 2 if self.level >= 5 else 1
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(10, n * (2 if crit else 1)) + eb)


class Cleric5e(Caster5e):
    hit_die = 8
    role = "healer"
    melee = True

    def __init__(self, level, gear=0):
        w = 19 if level >= 4 else 17
        super().__init__("5e Cleric", level, {"str": 12, "agi": 10, "sta": 15, "int": 8, "spi": w, "pre": 13}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["spi"] += self.pb
        self.saves["pre"] += self.pb
        self.setup_slots()
        self.ac = 18                                       # chain mail + shield (Protector)
        self.spell_atk = self.m("spi") + self.pb
        self.dc = 8 + self.m("spi") + self.pb
        self.weapon_on = False
        self.guardians = False
        self.preserve = level >= 2

    def short_rest(self, dice):
        super().short_rest(dice)
        self.preserve = self.level >= 2
        self.weapon_on = False
        self.guardians = False

    def heal_bonus(self, slot):
        return 2 + slot                                   # Disciple of Life

    def take_turn(self, battle):
        d = battle.dice
        pats = [p for p in battle.pcs if not p.dead]
        pct = lambda p: 0 if p.down else p.hp / p.max_hp
        worst = min(pats, key=pct)
        foes = battle.enemies_of(self)
        if not foes:
            return
        # Bonus action: Healing Word on an emergency, else Spiritual Weapon attack.
        bonus_used = False
        if (worst.down or pct(worst) < 0.35) and self.highest_slot():
            slot = self.use_slot(1)
            battle.heal(self, worst, d.d(4, 2 * slot) + self.m("spi") + self.heal_bonus(slot))
            bonus_used = True
        elif self.weapon_on and self.focus_target(battle):
            t = self.focus_target(battle)
            hit, crit, _ = battle.attack_roll(self, t, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, t, d.d(8, 2 if crit else 1) + self.m("spi"))
            bonus_used = True
        if not bonus_used:
            self.maybe_potion(battle)
        # Action.
        low = [p for p in pats if pct(p) < 0.5]
        if self.preserve and len(low) >= 2:
            self.preserve = False
            pool = 5 * self.level
            for p in sorted(low, key=pct):
                amt = min(pool, max(0, p.max_hp // 2 - p.hp))
                battle.heal(self, p, amt)
                pool -= amt
            return
        if (worst.down or pct(worst) < 0.5) and self.highest_slot():
            slot = self.use_slot(1)
            battle.heal(self, worst, d.d(8, 2 * slot) + self.m("spi") + self.heal_bonus(slot))
            return
        if self.level >= 5 and not self.guardians and self.slots[2] > 0 and len(foes) >= 2:
            self.slots[2] -= 1
            self.guardians = True
            return
        if self.level >= 3 and not self.weapon_on and self.slots[1] > 0:
            self.slots[1] -= 1
            self.weapon_on = True
            return
        t = self.focus_target(battle)
        if t is None:
            return
        n = 2 if self.level >= 5 else 1
        if not battle.save(t, "agi", self.dc):
            battle.deal(self, t, d.d(8, n))

    def start_of_turn(self, battle):
        if self.guardians:
            for f in battle.enemies_of(self)[:3]:
                dmg = battle.dice.d(8, 3)
                battle.deal(self, f, dmg // 2 if battle.save(f, "spi", self.dc) else dmg)
