"""Heroes of Azeroth classes for levels 1-5: Warrior (Arms, Protection), Rogue (Combat), Mage (Fire), Priest (Holy).

Rules follow chapters/04-classes/*.md. Talents follow the example builds, using the points
available at each level (0 at 1st, 2 at 3rd, 4 at 5th).
"""
from __future__ import annotations

from engine import Battle, Combatant, Dice
from pcs import NEXT_TURN, PC, mod


def spell_rank(level: int) -> int:
    """Mana abilities: Rank II at 5th, Rank III at 11th."""
    return 1 if level < 5 else (2 if level < 11 else 3)


BUFF_DIE = {"battle_shout": 4, "might": 4, "might6": 6, "strength_earth": 4}


def battle_shout_bonus(pc: PC, battle: Battle) -> int:
    """Once-per-turn weapon damage buffs: Battle Shout, Blessing of Might, Strength of Earth Totem."""
    key = (battle.round, id(pc))
    total = 0
    for buff, die in BUFF_DIE.items():
        if buff in pc.cond and pc.__dict__.get("_buff_" + buff) != key:
            pc.__dict__["_buff_" + buff] = key
            total += battle.dice.d(die)
    return total


# =========================================================================== Warrior

class Warrior(PC):
    hit_die = 10

    def __init__(self, level: int, spec: str = "arms", gear: int = 0):
        str_score = 19 if level >= 4 else 17
        super().__init__(f"Warrior ({spec})", level,
                         {"str": str_score, "agi": 13, "sta": 15, "int": 8, "spi": 12, "pre": 10}, gear)
        self.spec = spec
        self.role = "tank" if spec == "prot" else "dps"
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["str"] += self.pb
        self.saves["sta"] += self.pb
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.t = {}
        if spec == "arms":
            self.t["imp_hs"] = min(2, pts)
            self.t["deflection"] = 1 if pts >= 3 else 0
            self.t["imp_rend"] = 1 if pts >= 4 else 0
            self.ac = 16
        else:
            self.t["shield_spec"] = min(2, pts)
            self.t["anticipation"] = 1 if pts >= 3 else 0
            self.t["toughness"] = 1 if pts >= 4 else 0
            self.ac = 18
            self.max_hp += self.level * self.t["toughness"]
            self.hp = self.max_hp
            if self.t["anticipation"]:
                self.init_bonus += self.pb
        self.max_rage = 8 if level >= 4 else 6
        self.atk = self.m("str") + self.pb + self.gear
        self.stance = "defensive" if (spec == "prot" and level >= 4) else "battle"
        self.reset_fight()
        self.bloodrage_ready = True

    # -- resources ----------------------------------------------------------------
    def reset_fight(self) -> None:
        super().reset_fight()
        self.rage = 1
        self.charged = False
        self.overpower = None
        self.rage_events: dict = {}
        self.sunder: dict[int, int] = {}

    def gain(self, n: int) -> None:
        self.rage = min(self.max_rage, self.rage + n)

    def ac_vs(self, attacker, melee):
        ac = self.ac + (1 if self.stance == "defensive" else 0)
        if melee and self.t.get("deflection"):
            ac += 1
        return ac

    def on_damaged(self, battle, amount, source):
        """+1 Rage once per creature's turn when it damages you (twice in Defensive Stance)."""
        if source is None:
            return
        key = (battle.round, id(source))
        limit = 2 if self.stance == "defensive" else 1
        if self.rage_events.get(key, 0) < limit:
            self.rage_events[key] = self.rage_events.get(key, 0) + 1
            self.gain(1)

    def on_missed_by(self, battle, attacker, melee):
        if self.t.get("shield_spec") and melee:
            self.gain(1)
        if self.level >= 5 and self.stance == "defensive" and melee and not self.reaction_used and self.rage >= 1:
            self.reaction_used = True
            self.rage -= 1
            self.swing(battle, attacker, extra=lambda: battle.dice.d(6), allow_rider=False)

    def on_enemy_cast(self, battle, caster):
        # Shield Bash: reaction, 2 Rage, requires a shield (Protection only).
        if self.spec == "prot" and self.level >= 4 and not self.reaction_used and self.rage >= 2 and self.alive:
            self.reaction_used = True
            self.rage -= 2
            hit, _, _ = battle.attack_roll(self, caster, self.atk, 0, True)
            if hit:
                battle.deal(self, caster, battle.dice.d(4) + self.m("str"))
                return True
        return False

    def short_rest(self, dice):
        super().short_rest(dice)
        self.bloodrage_ready = True

    # -- attacks ------------------------------------------------------------------
    def weapon_damage(self, battle, crit: bool) -> int:
        dice = battle.dice
        if self.spec == "arms":
            dmg = dice.d(6, 4 if crit else 2)
        else:
            dmg = dice.d(8, 2 if crit else 1)
        return dmg + self.m("str") + self.gear + battle_shout_bonus(self, battle)

    def swing(self, battle: Battle, target: Combatant, extra=None, allow_rider=True, adv=0):
        if target is None or not target.alive:
            return
        if self.overpower is target:
            adv = 1
        bonus = self.atk
        hit, crit, roll = battle.attack_roll(self, target, bonus, adv, True)
        overpowering = self.overpower is target
        self.overpower = None
        if not hit:
            target.on_missed_by(battle, self, True)
            if self.spec == "arms":
                battle.deal(self, target, self.m("str"))           # Graze mastery
                if self.level >= 4:
                    self.overpower = target
            return
        dmg = self.weapon_damage(battle, crit)
        if extra:
            dmg += extra()
        self.gain(1)
        if self.spec == "prot":
            target.cond["sapped"] = NEXT_TURN                       # Sap mastery
        if allow_rider:
            dmg += self.rider(battle, target, crit, overpowering)
        battle.deal(self, target, dmg)

    def rider(self, battle, target, crit, overpowering) -> int:
        d = battle.dice
        if self.rage < 1:
            return 0
        hs_die = (8, 10, 12)[self.t.get("imp_hs", 0)]
        if self.spec == "arms":
            if overpowering:
                self.rage -= 1
                return self.pb
            if not any(x["name"] == "rend" for x in target.dots) and target.hp > 12:
                self.rage -= 1
                die = 6 if self.t.get("imp_rend") else 4
                target.dots.append({"name": "rend", "rounds": 3, "src": self, "dmg": lambda: d.d(die)})
                return 0
            self.rage -= 1
            return d.d(hs_die, 2 if crit else 1)
        # Protection: Sunder to -3, then Heroic Strike only with spare Rage (keep 2 for reactions).
        stacks = self.sunder.get(id(target), 0)
        if self.level >= 3 and stacks < 2:
            self.rage -= 1
            self.sunder[id(target)] = stacks + 1
            target.ac -= 1
            return 0
        if self.rage >= 3:
            self.rage -= 1
            return d.d(hs_die, 2 if crit else 1)
        return 0

    # -- turn ---------------------------------------------------------------------
    def target(self, battle):
        foes = battle.enemies_of(self)
        if not foes:
            return None
        if self.role == "tank":
            loose = [f for f in foes if f.taunted_by is not self]
            return min(foes, key=lambda f: f.hp) if not loose else loose[0]
        return self.focus_target(battle)

    def take_turn(self, battle: Battle) -> None:
        foes = battle.enemies_of(self)
        if not foes:
            return
        if self.stance == "battle" and not self.charged:
            self.charged = True
            self.gain(2)
        self.bonus_action(battle)
        n = 2 if self.level >= 5 else 1
        for i in range(n):
            tgt = self.target(battle)
            if tgt is None:
                return
            alive = battle.enemies_of(self)
            if (i == 0 and self.level >= 2 and len(alive) >= 3 and self.rage >= 2 and self.stance == "battle"):
                self.rage -= 2
                dc = 8 + self.m("str") + self.pb
                for f in alive[:3]:
                    dmg = battle.dice.d(8)
                    battle.deal(self, f, dmg if not battle.save(f, "sta", dc) else dmg // 2)
                continue
            self.swing(battle, tgt)

    def bonus_action(self, battle: Battle) -> None:
        if self.maybe_potion(battle):
            return
        foes = battle.enemies_of(self)
        if self.role == "tank":
            loose = [f for f in foes if f.taunted_by is not self and f.last_attacker is not self]
            loose = loose or [f for f in foes if f.taunted_by is not self]
            if loose:
                f = loose[0]
                if not battle.save(f, "spi", 8 + self.m("str") + self.pb):
                    f.taunted_by, f.taunt_turns = self, NEXT_TURN
                return
            if self.level >= 5 and self.rage >= 1 and len(foes) >= 2 and not any("demoralized" in f.cond for f in foes):
                self.rage -= 1
                for f in foes:
                    if not battle.save(f, "spi", 8 + self.m("str") + self.pb):
                        f.cond["demoralized"] = 10
                return
        if self.level >= 3 and self.bloodrage_ready and self.rage <= 2:
            self.bloodrage_ready = False
            self.hp = max(1, self.hp - self.level)
            self.gain(3)
            return
        if "battle_shout" not in self.cond and self.rage >= 1:
            self.rage -= 1
            for a in battle.allies_of(self):
                a.cond["battle_shout"] = 10


# =========================================================================== Rogue

class Rogue(PC):
    hit_die = 8
    role = "dps"

    def __init__(self, level: int, gear: int = 0):
        agi = 19 if level >= 4 else 17
        super().__init__("Rogue (combat)", level, {"str": 10, "agi": agi, "sta": 14, "int": 12, "spi": 13, "pre": 8}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["agi"] += self.pb
        self.saves["int"] += self.pb
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.imp_ss = min(2, pts)
        self.lr = 1 if pts >= 3 else 0
        self.precision = 1 if pts >= 4 else 0
        self.ac = 11 + self.m("agi") + self.lr
        self.atk = self.m("agi") + self.pb + self.gear + self.precision
        self.evasion_ready = True
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.energy = 10
        self.cp = 0
        self.cp_target = None
        self.stealth = True            # opens from Stealth
        self.vex = None

    def short_rest(self, dice):
        super().short_rest(dice)
        self.evasion_ready = True

    def start_of_turn(self, battle):
        self.energy = min(10, self.energy + 6) if battle.round > 1 else self.energy

    def on_enemy_cast(self, battle, caster):
        if self.level >= 4 and not self.reaction_used and self.energy >= 2 and self.alive:
            self.reaction_used = True
            self.energy -= 2
            hit, _, _ = battle.attack_roll(self, caster, self.atk, 0, True)
            if hit:
                battle.deal(self, caster, battle.dice.d(6) + self.m("agi") + self.gear)
                return True
        return False

    def add_cp(self, target, n=1):
        if self.cp_target is not target:
            self.cp, self.cp_target = 0, target
        self.cp = min(5, self.cp + n)

    def hit(self, battle, target, die: int, extra=0, mod_dmg=True, builder=False):
        adv = 1 if (self.stealth or self.vex is target) else 0
        self.stealth = False
        hit, crit, _ = battle.attack_roll(self, target, self.atk, adv, True)
        if not hit:
            target.on_missed_by(battle, self, True)
            return False
        dmg = battle.dice.d(die, 2 if crit else 1) + (self.m("agi") + self.gear if mod_dmg else 0)
        if extra:
            dmg += battle.dice.d(6, extra * (2 if crit else 1))
        dmg += battle_shout_bonus(self, battle)
        if "snd" in self.cond:
            dmg += battle.dice.d(4)
        if die == 6:
            self.vex = target                                  # Vex (shortsword)
        battle.deal(self, target, dmg)
        if builder:
            self.add_cp(target)
        return True

    def take_turn(self, battle):
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        # Bonus action first if it's defensive.
        used_bonus = False
        if self.level >= 3 and self.evasion_ready and self.hp < self.max_hp * 0.4:
            self.evasion_ready = False
            self.cond["evasion"] = NEXT_TURN
            used_bonus = True
        elif self.maybe_potion(battle):
            used_bonus = True
        n = 2 if self.level >= 5 else 1
        ss_cost = 4 - self.imp_ss
        builder_used = False
        for _ in range(n):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            if self.stealth and self.level >= 5 and self.energy >= 5 and not builder_used:
                builder_used = True
                self.energy -= 5
                if self.hit(battle, tgt, 6, builder=True):
                    tgt.dots.append({"name": "garrote", "rounds": 3, "src": self, "dmg": lambda: battle.dice.d(6)})
                continue
            if not builder_used and self.energy >= ss_cost:
                builder_used = True
                self.energy -= ss_cost
                self.hit(battle, tgt, 6, extra=1, builder=True)
            else:
                self.hit(battle, tgt, 6)
        # Nick: off-hand dagger attack as part of the Attack action (no modifier to damage).
        tgt = self.focus_target(battle)
        if tgt:
            self.hit(battle, tgt, 4, mod_dmg=False)
        # Finisher.
        if (not used_bonus and self.level >= 4 and "snd" not in self.cond and self.cp >= 2 and self.energy >= 2
                and self.cp_target is not None and self.cp_target.alive):
            self.energy -= 2
            self.cond["snd"] = 2 * self.cp + 1
            self.cp = 0
            used_bonus = True
        if not used_bonus and self.cp_target is not None and self.cp_target.alive and self.energy >= 3:
            t = self.cp_target
            expected = self.cp * 3.5 + 6
            if self.cp >= 3 or t.hp <= expected:
                self.energy -= 3
                cp = self.cp
                self.cp = 0
                hit, crit, _ = battle.attack_roll(self, t, self.atk, 1 if self.vex is t else 0, True)
                if hit:
                    battle.deal(self, t, battle.dice.d(6, 2 if crit else 1) + self.m("agi") + self.gear
                                + battle.dice.d(6, cp * (2 if crit else 1)))
        if self.cp_target is not None and not self.cp_target.alive:
            self.cp, self.cp_target = 0, None


# =========================================================================== Mage

class Mage(PC):
    hit_die = 6
    role = "dps"
    melee = False

    def __init__(self, level: int, gear: int = 0):
        intel = 19 if level >= 4 else 17
        super().__init__("Mage (fire)", level, {"str": 8, "agi": 14, "sta": 14, "int": intel, "spi": 12, "pre": 10}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["int"] += self.pb
        self.saves["spi"] += self.pb
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.imp_fireball = min(2, pts)
        self.impact = 1 if pts >= 3 else 0
        self.ac = 13 + self.m("agi")                        # Frost Armor
        # Base Mana 8 + 2/level, + Int, + Arcane Intellect (+2), + gnome Expansive Mind (+PB).
        self.max_mana = 8 + 2 * level + self.m("int") + 2 + self.pb
        self.mana = self.max_mana
        self.spell_atk = self.m("int") + self.pb
        self.dc = 8 + self.m("int") + self.pb
        self.r = spell_rank(level)
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.spent_last = False
        self.spent_now = False
        self.fire_blast_cd = 0
        self.nova_cd = 0
        self.poly = None

    def short_rest(self, dice):
        super().short_rest(dice)
        self.mana = self.max_mana                            # drinks Tier I water (conjured)

    def start_of_turn(self, battle):
        if not self.spent_last:
            self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
        self.spent_last = False
        self.fire_blast_cd = max(0, self.fire_blast_cd - 1)
        self.nova_cd = max(0, self.nova_cd - 1)

    def spend(self, n):
        self.mana -= n
        self.spent_last = True

    def empower(self) -> int:
        return self.m("int") if self.level >= 5 else 0

    def spell_hit(self, battle, target, adv=0):
        return battle.attack_roll(self, target, self.spell_atk, adv, False)

    def take_turn(self, battle):
        foes = battle.enemies_of(self)
        if not foes:
            return
        d = battle.dice
        # Bonus action: Fire Blast (Cooldown) or a potion.
        fb_cost = 1 + self.r
        if not self.maybe_potion(battle) and self.level >= 2 and self.fire_blast_cd == 0 and self.mana >= fb_cost + 3:
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            self.spend(fb_cost)
            self.fire_blast_cd = 2
            hit, crit, _ = self.spell_hit(battle, tgt)
            if hit:
                battle.deal(self, tgt, d.d(8, self.r * (2 if crit else 1)) + self.gear + self.empower())
                self.impact_check(battle, tgt, crit)
        foes = battle.enemies_of(self)
        if not foes:
            return
        # Polymorph the healthiest extra enemy (levels 3+), one at a time.
        if (self.level >= 3 and len(foes) >= 2 and (self.poly is None or not self.poly.alive
                or "polymorph" not in self.poly.cond) and self.mana >= 4):
            cand = [f for f in foes if f.humanoid_or_beast and not f.boss and f is not self.focus_target(battle)
                    and f.taunted_by is None]
            if cand:
                tgt = max(cand, key=lambda f: f.hp)
                self.spend(4)
                if not battle.save(tgt, "spi", self.dc):
                    tgt.cond["polymorph"] = 99
                    tgt.cond_dc["polymorph"] = self.dc
                    self.poly = tgt
                return
        # Frost Nova when something is on top of us.
        on_me = [f for f in foes if getattr(f, "_last_target", None) is self]
        if self.level >= 4 and self.nova_cd == 0 and self.mana >= 2 + self.r and on_me:
            self.spend(2 + self.r)
            self.nova_cd = 2
            for f in foes:
                battle.deal(self, f, d.d(6, self.r))
                if f.alive and not battle.save(f, "agi", self.dc):
                    f.cond["rooted"] = NEXT_TURN
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        cost = 1 + 2 * self.r - (1 if self.imp_fireball >= 2 else 0)
        if self.mana >= cost:
            self.spend(cost)
            hit, crit, _ = self.spell_hit(battle, tgt)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 * self.r * (2 if crit else 1)) + self.gear + self.empower())
                r = self.r
                burn = (lambda: d.d(4, 2 * r)) if self.imp_fireball >= 1 else (lambda: d.d(4, r))
                if tgt.alive:
                    tgt.dots = [x for x in tgt.dots if x["name"] != "fireball"]
                    tgt.dots.append({"name": "fireball", "rounds": 1, "src": self, "dmg": burn})
                self.impact_check(battle, tgt, crit)
            return
        # Wand.
        hit, crit, _ = self.spell_hit(battle, tgt)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))

    def impact_check(self, battle, tgt, crit):
        if crit and self.impact and tgt.alive and not battle.save(tgt, "sta", self.dc):
            tgt.cond["stunned"] = NEXT_TURN


# =========================================================================== Priest

class Priest(PC):
    hit_die = 6
    role = "healer"
    melee = False

    def __init__(self, level: int, gear: int = 0):
        spi = 19 if level >= 4 else 17
        super().__init__("Priest (holy)", level, {"str": 8, "agi": 13, "sta": 15, "int": 12, "spi": spi, "pre": 10}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["spi"] += self.pb
        self.saves["pre"] += self.pb
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.imp_renew = min(2, pts)
        self.holy_spec = 2 if pts >= 4 else 0
        self.ac = (12 if level >= 4 else 10) + self.m("agi")      # Inner Fire from 4th level
        self.max_mana = 8 + 2 * level + self.m("spi")
        self.mana = self.max_mana
        self.spell_atk = self.m("spi") + self.pb
        self.dc = 8 + self.m("spi") + self.pb
        self.desperate_ready = True
        self.scream_ready = True
        self.r = spell_rank(level)
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.spent_last = False
        self.mb_cd = 0

    def short_rest(self, dice):
        super().short_rest(dice)
        self.mana = self.max_mana
        self.desperate_ready = True
        self.scream_ready = True

    def start_of_turn(self, battle):
        if not self.spent_last:
            self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
        self.spent_last = False
        self.mb_cd = max(0, self.mb_cd - 1)

    def spend(self, n):
        self.mana -= n
        self.spent_last = True

    def heal_amt(self, dice, n) -> int:
        return dice.d(8, n) + self.m("spi") + self.gear + self.holy_spec

    def patients(self, battle):
        return [p for p in battle.pcs if not p.dead]

    def pct(self, p):
        return 0 if p.down else p.hp / p.max_hp

    def take_turn(self, battle):
        d = battle.dice
        pats = self.patients(battle)
        tank = next((p for p in pats if p.role == "tank" and not p.down), None)
        worst = min(pats, key=self.pct)
        # ---- Bonus action
        if self.level >= 4 and self.desperate_ready and self.hp < self.max_hp * 0.35:
            self.desperate_ready = False
            battle.heal(self, self, d.d(8, 1 + 2 * self.r) + self.m("spi"))
        elif self.maybe_potion(battle):
            pass
        else:
            shield_t = tank if (tank and (battle.round == 1 or self.pct(tank) < 0.7)) else (worst if self.pct(worst) < 0.6 else None)
            if (self.level >= 2 and shield_t and not shield_t.down and "weakened_soul" not in shield_t.cond
                    and self.mana >= 1 + 2 * self.r):
                self.spend(1 + 2 * self.r)
                shield_t.temp_hp = max(shield_t.temp_hp, d.d(6, 2 * self.r) + self.m("spi") + self.holy_spec)
                shield_t.cond["weakened_soul"] = 4
            else:
                hurt = [p for p in pats if not p.down and self.pct(p) < 0.8 and not any(h["name"] == "renew" for h in p.hots)]
                if self.level >= 3 and hurt and self.mana >= 2 + self.r:
                    p = min(hurt, key=self.pct)
                    self.spend(2 + self.r)
                    bonus, r = self.imp_renew, self.r
                    p.hots.append({"name": "renew", "rounds": 3, "src": self, "amt": lambda: d.d(6, r) + bonus})
                elif self.level >= 2 and self.mana >= self.max_mana * 0.6:
                    foes = battle.enemies_of(self)
                    t = next((f for f in foes if not any(x["name"] == "swp" for x in f.dots)), None)
                    if t:
                        self.spend(1 + self.r)
                        r = self.r
                        t.dots.append({"name": "swp", "rounds": 3, "src": self, "dmg": lambda: d.d(6, r)})
        # ---- Action
        pats = self.patients(battle)
        worst = min(pats, key=self.pct)
        foes = battle.enemies_of(self)
        if not foes:
            return
        if worst.down or self.pct(worst) < 0.55:
            if self.mana >= 3:
                self.spend(3)
                battle.heal(self, worst, self.heal_amt(d, 2))
                return
        if (self.level >= 5 and self.scream_ready and self.mana >= 4
                and sum(1 for f in foes if getattr(f, "_last_target", None) is self) >= 2):
            self.scream_ready = False
            self.spend(4)
            for f in foes:
                if not f.boss and not battle.save(f, "spi", self.dc):
                    f.cond["feared"] = 99
                    f.cond_dc["feared"] = self.dc
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        if self.level >= 4 and self.mb_cd == 0 and self.mana >= 2 + 2 * self.r + 6:
            self.spend(2 + 2 * self.r)
            self.mb_cd = 2
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 * self.r * (2 if crit else 1)) + (self.m("spi") if self.level >= 5 else 0))
            return
        if self.mana >= max(1 + 2 * self.r + 6, self.max_mana * 0.6):
            self.spend(1 + 2 * self.r)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(6, 2 * self.r * (2 if crit else 1)) + self.holy_spec + (self.m("spi") if self.level >= 5 else 0))
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))
