"""Heroes of Azeroth classes for levels 1-7 (all nine), built from chapters/04-classes/*.md.

Each class follows one example build. Talent points = level - 1, spent in the order listed in
TALENTS. Abilities unlock at the levels in each chapter's tables. Mana abilities rank up at 5th
level; Rage and Energy techniques stay Rank I through 8th.
"""
from __future__ import annotations

from engine import Battle, Combatant
from pcs import NEXT_TURN, PC, mod

BUFF_DIE = {"battle_shout": 4, "might": 4, "might6": 6, "strength_earth": 4}


def spell_rank(level: int) -> int:
    return 1 if level < 5 else (2 if level < 11 else 3)


def buff_bonus(pc, battle) -> int:
    """Weapon damage buffs (Battle Shout, Blessing of Might, Strength of Earth): only the largest, once per turn."""
    key = (battle.round, id(pc))
    if pc.__dict__.get("_b_turn") == key:
        return 0
    dice = [die for buff, die in BUFF_DIE.items() if buff in pc.cond]
    if not dice:
        return 0
    pc._b_turn = key
    return battle.dice.d(max(dice))


TALENTS = {
    "arms": ["imp_hs", "imp_hs", "deflection", "imp_rend", "imp_rend", "imp_charge"],
    "prot": ["shield_spec", "shield_spec", "anticipation", "toughness", "toughness", "iron_will"],
    "rogue": ["imp_ss", "imp_ss", "lightning_reflexes", "precision", "deflection", "endurance"],
    "mage": ["imp_fireball", "imp_fireball", "impact", "flame_throwing", "ignite", "ignite"],
    "priest": ["imp_renew", "imp_renew", "holy_spec", "holy_spec", "healing_focus", "divine_fury"],
    "hunter": ["endurance", "endurance", "imp_hawk", "imp_hawk", "imp_monkey", "unleashed_fury"],
    "warlock": ["imp_corruption", "suppression", "imp_cow", "imp_tap", "imp_tap", "imp_drain_life"],
    "paladin": ["imp_might", "benediction", "imp_judgement", "conviction", "vindication", "deflection"],
    "shaman": ["imp_hw", "imp_hw", "tidal_focus", "imp_reinc", "ancestral_healing", "totemic_focus"],
    "druid": ["ferocity", "feral_aggression", "feral_aggression", "thick_hide", "sharpened_claws", "brutal_impact"],
}


class Az(PC):
    """Shared Azeroth helpers: talents, Mana, primary score by level."""
    tree = ""
    uses_mana = False

    def init_common(self, saves, mana_base=None, mana_ability=None):
        self.saves = {k: self.m(k) for k in self.scores}
        for s in saves:
            self.saves[s] += self.pb
        picks = TALENTS[self.tree][: max(0, self.level - 1)]
        self.t = {k: picks.count(k) for k in set(picks)}
        self.r = spell_rank(self.level)
        if mana_base is not None:
            self.uses_mana = True
            self.max_mana = mana_base + self.m(mana_ability)
            self.mana = self.max_mana

    def tal(self, k):
        return self.t.get(k, 0)

    @staticmethod
    def primary(level):
        return 19 if level >= 4 else 17

    def spend(self, n):
        self.mana -= n
        self._spent = True

    def regen(self, battle):
        if self.uses_mana:
            if not getattr(self, "_spent", False):
                self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
            self._spent = False

    def short_rest(self, dice):
        super().short_rest(dice)
        if self.uses_mana:
            self.mana = self.max_mana                      # drink of their tier
        self.sr_used = set()

    def ready(self, key):
        return key not in getattr(self, "sr_used", set())

    def use(self, key):
        if not hasattr(self, "sr_used"):
            self.sr_used = set()
        self.sr_used.add(key)

    def lr_ready(self, key):
        return key not in getattr(self, "lr_used", set())

    def lr_use(self, key):
        if not hasattr(self, "lr_used"):
            self.lr_used = set()
        self.lr_used.add(key)

    def patients(self, battle):
        return [p for p in battle.pcs if not p.dead and not getattr(p, "is_pet", False)]

    @staticmethod
    def pct(p):
        return 0 if p.down else p.hp / p.max_hp


# =========================================================================== pets

class Pet(Combatant):
    side = "pc"
    is_pet = True
    role = "pet"

    def __init__(self, name, owner, hp, ac, atk, die, n_dice, bonus, melee=True, reach_all=True):
        super().__init__(name, owner.level)
        self.owner, self.max_hp, self.hp, self.ac = owner, hp, hp, ac
        self.atk, self.die, self.n_dice, self.bonus, self.melee = atk, die, n_dice, bonus, melee
        self.saves = {k: owner.pb for k in self.saves}

    def take_turn(self, battle):
        tgt = None if self.owner.dead else self.owner.focus_target(battle)
        if tgt is None:
            foes = battle.enemies_of(self)
            tgt = foes[0] if foes else None
        if tgt is None:
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, self.melee)
        if hit:
            battle.deal(self, tgt, battle.dice.d(self.die, self.n_dice * (2 if crit else 1)) + self.bonus)


# =========================================================================== Warrior

class Warrior(Az):
    hit_die = 10

    def __init__(self, level, spec="arms", gear=0):
        super().__init__(f"Warrior ({spec})", level,
                         {"str": self.primary(level), "agi": 13, "sta": 15, "int": 8, "spi": 12, "pre": 10}, gear)
        self.spec = spec
        self.tree = spec
        self.init_common(("str", "sta"))
        self.role = "tank" if spec == "prot" else "dps"
        self.ac = 18 if spec == "prot" else 16
        self.max_hp += level * self.tal("toughness")
        self.hp = self.max_hp
        self.init_bonus += self.pb if self.tal("anticipation") else 0
        self.max_rage = 8 if level >= 4 else 6
        self.atk = self.m("str") + self.pb + self.gear
        self.stance = "defensive" if (spec == "prot" and level >= 4) else "battle"
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.rage = 1
        self.charged = False
        self.overpower = None
        self.rage_events = {}
        self.sunder = {}

    def gain(self, n):
        self.rage = min(self.max_rage, self.rage + n)

    def ac_vs(self, attacker, melee):
        return self.ac + (1 if self.stance == "defensive" else 0) + (1 if melee and self.tal("deflection") else 0)

    def on_damaged(self, battle, amount, source):
        if source is None:
            return
        if "retaliation" in self.cond and source.side == "monster" and source.alive:
            self.swing(battle, source, rider=False)                   # Retaliation
        key = (battle.round, id(source))
        limit = 2 if self.stance == "defensive" else 1
        if self.rage_events.get(key, 0) < limit:
            self.rage_events[key] = self.rage_events.get(key, 0) + 1
            self.gain(1)

    def defend(self, battle, attacker, total, ac, melee):
        # Shield Block (6th, Protection): +PB AC against a melee hit, 1 Rage.
        if self.spec == "prot" and self.level >= 6 and melee and self.rage >= 1 and total < ac + self.pb:
            self.reaction_used = True
            self.rage -= 1
            return self.pb
        return 0

    def on_missed_by(self, battle, attacker, melee):
        if self.tal("shield_spec") and melee:
            self.gain(1)
        if self.level >= 5 and self.stance == "defensive" and melee and not self.reaction_used and self.rage >= 2:
            self.reaction_used = True
            self.rage -= 2                                    # Revenge: 2 Rage
            self.swing(battle, attacker, extra=lambda: battle.dice.d(6), rider=False)

    def on_enemy_cast(self, battle, caster):
        if self.spec == "prot" and self.level >= 4 and not self.reaction_used and self.rage >= 2 and self.alive:
            self.reaction_used = True
            self.rage -= 2
            hit, _, _ = battle.attack_roll(self, caster, self.atk, 0, True)
            if hit:
                battle.deal(self, caster, battle.dice.d(4) + self.m("str"))
                return True
        return False

    def weapon_damage(self, battle, crit):
        d = battle.dice
        dmg = d.d(6, 4 if crit else 2) if self.spec == "arms" else d.d(8, 2 if crit else 1)
        return dmg + self.m("str") + self.gear + buff_bonus(self, battle)

    def swing(self, battle, target, extra=None, rider=True):
        if target is None or not target.alive:
            return
        adv = 1 if self.overpower is target else 0
        overpowering = self.overpower is target
        self.overpower = None
        hit, crit, _ = battle.attack_roll(self, target, self.atk, adv, True)
        if not hit:
            target.on_missed_by(battle, self, True)
            if self.spec == "arms":
                battle.deal(self, target, self.m("str"))              # Graze
                if self.level >= 4:
                    self.overpower = target
            return
        dmg = self.weapon_damage(battle, crit) + (extra() if extra else 0)
        self.gain(1)
        if self.spec == "prot":
            target.cond["sapped"] = NEXT_TURN                         # Sap mastery
        if rider:
            dmg += self.rider(battle, target, crit, overpowering)
        battle.deal(self, target, dmg)

    def rider(self, battle, target, crit, overpowering):
        d = battle.dice
        if self.rage < 1:
            return 0
        hs = (8, 10, 12)[self.tal("imp_hs")]
        foes = self.active_foes(battle)
        if self.spec == "arms":
            if overpowering:
                self.rage -= 1
                return self.pb
            if not any(x["name"] == "rend" for x in target.dots) and target.hp > 12:
                self.rage -= 1
                die = 4 + 2 * self.tal("imp_rend")
                target.dots.append({"name": "rend", "rounds": 3, "src": self, "dmg": lambda: d.d(die)})
                return 0
            if self.level >= 7 and len(foes) >= 2 and self.rage >= 2:
                self.rage -= 2                                         # Cleave
                other = next(f for f in foes if f is not target)
                battle.deal(self, other, d.d(8) + self.m("str"))
                return 0
            self.rage -= 1
            return d.d(hs, 2 if crit else 1)
        stacks = self.sunder.get(id(target), 0)
        if self.level >= 3 and stacks < 2:
            self.rage -= 1
            self.sunder[id(target)] = stacks + 1
            target.ac -= 1
            return 0
        if self.rage >= 4:
            self.rage -= 1
            return d.d(hs, 2 if crit else 1)
        return 0

    def target(self, battle):
        foes = battle.enemies_of(self)
        if not foes:
            return None
        if self.role == "tank":
            foes = self.active_foes(battle) or foes
            loose = [f for f in foes if f.taunted_by is not self]
            return loose[0] if loose else min(foes, key=lambda f: f.hp)
        return self.focus_target(battle)

    def take_turn(self, battle):
        if not battle.enemies_of(self):
            return
        if self.stance == "battle" and not self.charged:
            self.charged = True
            self.gain(2 + self.tal("imp_charge"))
        self.bonus_action(battle)
        for i in range(2 if self.level >= 5 else 1):
            tgt = self.target(battle)
            if tgt is None:
                return
            alive = self.active_foes(battle)
            if i == 0 and self.level >= 2 and len(alive) >= 3 and self.rage >= 2 and self.stance == "battle":
                self.rage -= 2
                dc = 8 + self.m("str") + self.pb
                for f in alive[:3]:
                    dmg = battle.dice.d(8)
                    battle.deal(self, f, dmg // 2 if battle.save(f, "sta", dc) else dmg)
                continue
            self.swing(battle, tgt)

    def bonus_action(self, battle):
        if self.hp < self.max_hp * 0.4 and self.ready("grit"):
            self.use("grit")                                           # Grit: once per short rest
            battle.heal(self, self, battle.dice.d(10) + self.level)
            return
        if self.maybe_potion(battle):
            return
        foes = battle.enemies_of(self)
        dc = 8 + self.m("str") + self.pb
        if (self.spec == "arms" and self.level >= 7 and self.lr_ready("retaliation") and len(foes) >= 2
                and self.hp < self.max_hp * 0.5):
            self.lr_use("retaliation")
            self.cond["retaliation"] = NEXT_TURN
            return
        if self.role == "tank":
            loose = [f for f in self.active_foes(battle) if f.taunted_by is not self]
            if loose:
                f = loose[0]
                if not battle.save(f, "spi", dc):
                    f.taunted_by, f.taunt_turns = self, NEXT_TURN
                return
            if self.level >= 5 and self.rage >= 1 and len(foes) >= 2 and not any("demoralized" in f.cond for f in foes):
                self.rage -= 1
                for f in foes:
                    if not battle.save(f, "spi", dc):
                        f.cond["demoralized"] = 10
                return
        if self.level >= 3 and self.ready("bloodrage") and self.rage <= 2:
            self.use("bloodrage")
            self.hp = max(1, self.hp - self.level)
            self.gain(3)
            return
        if "battle_shout" not in self.cond and self.rage >= 1:
            self.rage -= 1
            for a in battle.allies_of(self):
                a.cond["battle_shout"] = 10



# =========================================================================== Rogue

class Rogue(Az):
    hit_die = 8
    role = "dps"
    tree = "rogue"

    def __init__(self, level, gear=0):
        super().__init__("Rogue (combat)", level, {"str": 10, "agi": self.primary(level), "sta": 14, "int": 12, "spi": 13, "pre": 8}, gear)
        self.init_common(("agi", "int"))
        self.ac = 11 + self.m("agi") + self.tal("lightning_reflexes")
        self.atk = self.m("agi") + self.pb + self.gear + self.tal("precision")
        self.reset_fight()

    def ac_vs(self, attacker, melee):
        return self.ac + (1 if melee and self.tal("deflection") else 0)

    def reset_fight(self):
        super().reset_fight()
        self.energy = 10
        self.cp, self.cp_target = 0, None
        self.stealth = None          # decided at the first turn: hidden in half of fights
        self.vex = None
        if self.tal("endurance"):
            self.sr_used = getattr(self, "sr_used", set()) - {"evasion"}

    def start_of_turn(self, battle):
        if battle.round > 1:
            self.energy = min(10, self.energy + 6)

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

    def hit(self, battle, target, die, extra=0, mod_dmg=True, builder=False, extra_die=6):
        adv = 1 if (self.stealth or self.vex is target) else 0
        self.stealth = False
        hit, crit, _ = battle.attack_roll(self, target, self.atk, adv, True)
        if not hit:
            target.on_missed_by(battle, self, True)
            return False
        n = 2 if crit else 1
        d = battle.dice
        dmg = d.d(die, n) + (self.m("agi") + self.gear if mod_dmg else 0) + d.d(extra_die, extra * n) + buff_bonus(self, battle)
        if "snd" in self.cond:
            dmg += d.d(4)
        if self.level >= 7 and getattr(self, "_poison_turn", None) != (battle.round, id(self)):
            self._poison_turn = (battle.round, id(self))
            dmg += d.d(6)                                            # Instant Poison
        if die == 6:
            self.vex = target
        battle.deal(self, target, dmg)
        if builder:
            self.add_cp(target)
        return True

    def take_turn(self, battle):
        if self.focus_target(battle) is None:
            return
        if self.stealth is None:
            self.stealth = battle.dice.chance(0.5)
        used_bonus = False
        on_me = [f for f in battle.enemies_of(self) if getattr(f, "_last_target", None) is self]
        if self.level >= 3 and self.ready("evasion") and self.hp < self.max_hp * 0.6 and on_me:
            self.use("evasion")
            self.cond["evasion"] = NEXT_TURN
            used_bonus = True
        elif self.level >= 6 and on_me and self.hp < self.max_hp * 0.55 and self.energy >= 2 + 4:
            self.energy -= 2                                         # Feint
            for f in on_me:
                f.cond["slowed_attack"] = NEXT_TURN
            used_bonus = True
        elif self.maybe_potion(battle):
            used_bonus = True
        ss_cost = 4 - self.tal("imp_ss")
        builder = False
        for _ in range(2 if self.level >= 5 else 1):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            if self.stealth and self.level >= 5 and self.energy >= 5 and not builder:
                builder = True
                self.energy -= 5
                if self.hit(battle, tgt, 6, builder=True):
                    tgt.dots.append({"name": "garrote", "rounds": 3, "src": self, "dmg": lambda: battle.dice.d(6)})
                continue
            if not builder and self.energy >= ss_cost:
                builder = True
                self.energy -= ss_cost
                self.hit(battle, tgt, 6, extra=1 if self.level >= 2 else 0, builder=True, extra_die=4 if self.level < 9 else 6)
            else:
                self.hit(battle, tgt, 6)
        tgt = self.focus_target(battle)
        if tgt:
            self.hit(battle, tgt, 4, mod_dmg=False)                   # Nick off-hand
        t = self.cp_target
        if not used_bonus and t is not None and t.alive:
            if self.level >= 4 and "snd" not in self.cond and self.cp >= 2 and self.energy >= 2 and t.hp > 20:
                self.energy -= 2
                self.cond["snd"] = 2 * self.cp + 1
                self.cp = 0
            elif self.energy >= 3 and (self.cp >= 3 or t.hp <= self.cp * 3.5 + 6):
                self.energy -= 3
                cp, self.cp = self.cp, 0
                hit, crit, _ = battle.attack_roll(self, t, self.atk, 1 if self.vex is t else 0, True)
                if hit:
                    n = 2 if crit else 1
                    per = 4 if self.level < 9 else 6
                    battle.deal(self, t, battle.dice.d(6, n) + battle.dice.d(per, cp * n) + self.m("agi") + self.gear)
        if self.cp_target is not None and not self.cp_target.alive:
            self.cp, self.cp_target = 0, None


# =========================================================================== Mage

class Mage(Az):
    hit_die = 6
    role = "dps"
    melee = False
    tree = "mage"

    def __init__(self, level, gear=0):
        super().__init__("Mage (fire)", level, {"str": 8, "agi": 14, "sta": 14, "int": self.primary(level), "spi": 12, "pre": 10}, gear)
        self.init_common(("int", "spi"), mana_base=8 + 2 * level, mana_ability="int")
        self.max_mana += 2 + 2 + self.pb                          # +2 base, Arcane Intellect (self), gnome Expansive Mind
        self.mana = self.max_mana
        self.ac = 13 + self.m("agi")
        self.spell_atk = self.m("int") + self.pb
        self.dc = 8 + self.m("int") + self.pb
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.fb_cd = self.nova_cd = 0
        self.poly = None
        self.shield = 0

    def start_of_turn(self, battle):
        self.regen(battle)
        self.fb_cd = max(0, self.fb_cd - 1)
        self.nova_cd = max(0, self.nova_cd - 1)

    def on_damaged(self, battle, amount, source):
        if self.shield and self.mana > 0:                         # Mana Shield: 2 damage per Mana
            back = min(amount, self.shield, self.mana * 2)
            self.shield -= back
            self.mana -= (back + 1) // 2
            self.hp = min(self.max_hp, self.hp + back)

    def emp(self):
        return self.m("int")                                       # Empowered Spells from 1st level

    def fire_hit(self, battle, tgt, dice_n, die, crit_mult=True):
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, battle.dice.d(die, dice_n * (2 if crit else 1)) + self.gear + self.emp())
            if crit and tgt.alive:
                if self.tal("impact") and not battle.save(tgt, "sta", self.dc):
                    tgt.cond["stunned"] = NEXT_TURN
                if self.tal("ignite"):
                    n = self.tal("ignite")
                    tgt.dots.append({"name": "ignite", "rounds": 2, "src": self, "dmg": lambda: battle.dice.d(8, n)})
        return hit

    def take_turn(self, battle):
        foes = battle.enemies_of(self)
        if not foes:
            return
        d, r = battle.dice, self.r
        on_me = [f for f in foes if getattr(f, "_last_target", None) is self]
        # Bonus action
        if self.maybe_potion(battle):
            pass
        elif self.level >= 7 and on_me and self.hp < self.max_hp * 0.35 and not self.shield and self.mana >= 2:
            self.spend(2)
            self.shield = 20
        elif self.level >= 2 and self.fb_cd == 0 and self.mana >= 1 + r + 3:
            tgt = self.focus_target(battle)
            self.spend(1 + r)
            self.fb_cd = 2
            self.fire_hit(battle, tgt, r, 8)
        foes = battle.enemies_of(self)
        if not foes:
            return
        # Evocation (7th): once per long rest when nearly out of Mana in a fight.
        if self.level >= 7 and self.mana < self.max_mana * 0.25 and self.lr_ready("evocation") and len(foes) >= 1:
            self.lr_use("evocation")
            self.mana = min(self.max_mana, self.mana + self.max_mana // 2)
            return
        # Polymorph
        if (self.level >= 3 and len(foes) >= 2 and self.mana >= 4
                and (self.poly is None or not self.poly.alive or "polymorph" not in self.poly.cond)):
            focus = self.focus_target(battle)
            cand = [f for f in foes if f.humanoid_or_beast and not f.boss and f is not focus and f.taunted_by is None]
            if cand:
                tgt = max(cand, key=lambda f: f.hp)
                self.spend(4)
                if not battle.save(tgt, "spi", self.dc):
                    tgt.cond["polymorph"] = 10                         # 1 minute, ends on damage
                    tgt.cond_dc["polymorph"] = self.dc
                    self.poly = tgt
                return
        # Frost Nova
        if self.level >= 4 and self.nova_cd == 0 and self.mana >= 2 + r and on_me:
            self.spend(2 + r)
            self.nova_cd = 2
            for f in self.active_foes(battle):
                battle.deal(self, f, d.d(6, r))
                if f.alive and not battle.save(f, "agi", self.dc):
                    f.cond["rooted"] = NEXT_TURN
            return
        # Flamestrike (6th) on 3+ enemies
        active = self.active_foes(battle)
        if self.level >= 6 and len(active) >= 3 and self.mana >= 3 + 2 * r:
            self.spend(3 + 2 * r)
            for f in active[:4]:
                dmg = d.d(6, 1 + 2 * r) + self.emp()
                battle.deal(self, f, dmg // 2 if battle.save(f, "agi", self.dc) else dmg)
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        cost = 2 * r - (1 if self.tal("imp_fireball") >= 2 else 0)
        if self.mana >= cost:
            self.spend(cost)
            if (self.fire_hit(battle, tgt, 2, 10) if r == 1 else self.fire_hit(battle, tgt, (6, 8)[r - 2], 8)) and tgt.alive:
                burn_n = r * (2 if self.tal("imp_fireball") else 1)
                tgt.dots = [x for x in tgt.dots if x["name"] != "fireball"]
                tgt.dots.append({"name": "fireball", "rounds": 1, "src": self, "dmg": lambda: d.d(4, burn_n)})
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))


# =========================================================================== Priest

class Priest(Az):
    hit_die = 6
    role = "healer"
    melee = False
    tree = "priest"

    def __init__(self, level, gear=0):
        super().__init__("Priest (holy)", level, {"str": 8, "agi": 13, "sta": 15, "int": 12, "spi": self.primary(level), "pre": 10}, gear)
        self.init_common(("spi", "pre"), mana_base=8 + 2 * level, mana_ability="spi")
        self.ac = 13 + self.m("agi")                               # Inner Fire from 1st level
        self.spell_atk = self.m("spi") + self.pb + self.tal("divine_fury")
        self.dc = 8 + self.m("spi") + self.pb
        self.hs = 2 * self.tal("holy_spec") // 2 if self.tal("holy_spec") else 0
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.mb_cd = 0

    def start_of_turn(self, battle):
        self.regen(battle)
        self.mb_cd = max(0, self.mb_cd - 1)

    def heal_bonus(self):
        return self.m("spi") + self.gear + self.tal("holy_spec")

    def take_turn(self, battle):
        d, r = battle.dice, self.r
        pats = self.patients(battle)
        pct = self.pct
        tank = next((p for p in pats if p.role == "tank" and not p.down), None)
        worst = min(pats, key=pct)
        # Bonus action
        if self.level >= 4 and self.ready("desperate") and self.hp < self.max_hp * 0.35:
            self.use("desperate")
            battle.heal(self, self, d.d(8, 1 + 2 * r) + self.m("spi"))
        elif (self.level >= 3 and self.ready("fade") and self.mana >= 1 and pct(self) < 0.5
              and any(getattr(f, "_last_target", None) is self for f in battle.enemies_of(self))):
            self.use("fade")                                         # Fade: attacks against you have disadvantage
            self.spend(1)
            self.cond["evasion"] = NEXT_TURN
        elif self.level >= 7 and (worst.down or pct(worst) < 0.35) and self.mana >= 7:
            self.spend(7)                                            # Flash Heal (Rank II)
            battle.heal(self, worst, d.d(8, 3) + self.heal_bonus())
        elif self.maybe_potion(battle):
            pass
        else:
            on_me = [f for f in battle.enemies_of(self) if getattr(f, "_last_target", None) is self]
            if on_me and pct(self) < 0.7 and "weakened_soul" not in self.cond:
                st = self
            else:
                st = tank if (tank and (battle.round == 1 or pct(tank) < 0.7)) else (worst if pct(worst) < 0.6 else None)
            if (self.level >= 2 and st and not st.down and "weakened_soul" not in st.cond and self.mana >= 1 + 2 * r + 3):
                self.spend(1 + 2 * r)
                st.temp_hp = max(st.temp_hp, d.d(6, 3 if r == 1 else 2 * r) + self.m("spi") + self.tal("holy_spec"))
                st.cond["weakened_soul"] = 4
            else:
                hurt = [p for p in pats if not p.down and pct(p) < 0.8 and not any(h["name"] == "renew" for h in p.hots)]
                if self.level >= 3 and hurt and self.mana >= 2 + r + 3:
                    p = min(hurt, key=pct)
                    self.spend(2 + r)
                    bonus = self.tal("imp_renew")
                    p.hots.append({"name": "renew", "rounds": 4, "src": self, "amt": lambda: d.d(6, r + 1) + bonus})
                elif self.level >= 2 and self.mana >= self.max_mana * 0.6:
                    t = next((f for f in battle.enemies_of(self) if not any(x["name"] == "swp" for x in f.dots)), None)
                    if t:
                        self.spend(1 + r)
                        t.dots.append({"name": "swp", "rounds": 3, "src": self, "dmg": lambda: d.d(6, r)})
        # Action
        pats = self.patients(battle)
        worst = min(pats, key=pct)
        foes = battle.enemies_of(self)
        if not foes:
            return
        deficit = worst.max_hp - worst.hp
        if worst.down or pct(worst) < 0.55:
            if self.level >= 6 and deficit >= 20 and self.mana >= 7:
                self.spend(7)                                        # Heal (Rank II)
                battle.heal(self, worst, d.d(8, 5) + self.heal_bonus())
                return
            if self.mana >= 3:
                self.spend(3)                                        # Lesser Heal
                battle.heal(self, worst, d.d(8, 3) + self.heal_bonus())
                return
        on_me = [f for f in foes if getattr(f, "_last_target", None) is self]
        if self.level >= 5 and self.ready("scream") and self.mana >= 4 and len(on_me) >= 2:
            self.use("scream")
            self.spend(4)
            for f in foes:
                if not f.boss and not battle.save(f, "spi", self.dc):
                    f.cond["feared"] = 99
                    f.cond_dc["feared"] = self.dc
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        emp = self.m("spi")
        if self.level >= 7 and self.mana >= 7 + 6 and self.mana >= self.max_mana * 0.6:
            self.spend(7)                                            # Holy Fire
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(8, 4 * (2 if crit else 1)) + emp + self.tal("holy_spec"))
                tgt.dots.append({"name": "holyfire", "rounds": 2, "src": self, "dmg": lambda: d.d(6, 2)})
            return
        if self.level >= 4 and self.mb_cd == 0 and self.mana >= 2 + 2 * r + 6:
            self.spend(2 + 2 * r)
            self.mb_cd = 2
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk - self.tal("divine_fury"), 0, False)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 * r * (2 if crit else 1)) + emp)
            return
        if self.mana >= max(1 + 2 * r + 6, self.max_mana * 0.6):
            self.spend(1 + 2 * r)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(6, 2 * r * (2 if crit else 1)) + emp + self.tal("holy_spec"))
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk - self.tal("divine_fury"), 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))


# =========================================================================== Hunter

class Hunter(Az):
    hit_die = 8
    role = "dps"
    melee = False
    tree = "hunter"

    def __init__(self, level, gear=0):
        super().__init__("Hunter (beast mastery)", level, {"str": 12, "agi": self.primary(level), "sta": 15, "int": 10, "spi": 13, "pre": 8}, gear)
        self.init_common(("agi", "spi"), mana_base=5 + level, mana_ability="spi")
        self.ac = 11 + self.m("agi")
        self.atk = self.m("agi") + self.pb + self.gear + 1               # Archery
        self.ammo = 1 if level >= 5 else 0
        self.hawk = (1 if level < 9 else 2) if level >= 4 else 0
        self.reset_fight()

    def ac_vs(self, attacker, melee):
        monkey = 1 + self.tal("imp_monkey") if (melee and 2 <= self.level < 4) else 0
        return self.ac + monkey

    def make_pet(self):
        L, pb = self.level, self.pb
        hp = 6 * L + 5 + self.tal("endurance") * L
        dice = 1 if L < 9 else (2 if L < 15 else 3)
        return Pet("Cat", self, hp, 13 + pb, pb + self.m("agi"), 8, dice, pb // 2 + self.tal("unleashed_fury"))

    def reset_fight(self):
        super().reset_fight()
        self.mark = None
        self.arcane_cd = self.multi_cd = 0
        self.quick = False

    def start_of_turn(self, battle):
        self.regen(battle)
        self.arcane_cd = max(0, self.arcane_cd - 1)
        self.multi_cd = max(0, self.multi_cd - 1)

    def shoot(self, battle, tgt, extra=0):
        hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, False)
        if not hit:
            return
        n = 2 if crit else 1
        d = battle.dice
        dmg = d.d(8, n) + self.m("agi") + self.gear + self.ammo + self.hawk + buff_bonus(self, battle) + d.d(6, extra * n)
        if self.mark is tgt and getattr(self, "_mark_turn", None) != battle.round:
            self._mark_turn = battle.round                            # Hunter's Mark: once per turn
            dmg += d.d(4)
        if self.tal("imp_hawk") and self.hawk and d.d20() >= 21 - self.tal("imp_hawk"):
            self.quick = True
        battle.deal(self, tgt, dmg)

    def take_turn(self, battle):
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        d, r = battle.dice, self.r
        if not self.maybe_potion(battle) and self.level >= 2:
            if (self.mark is None or not self.mark.alive) and self.mana >= 1:
                self.spend(1)
                self.mark = tgt
            elif tgt.hp > 15 and not any(x["name"] == "sting" for x in tgt.dots) and self.mana >= 1 + r + 2:
                self.spend(1 + r)
                hit, _, _ = battle.attack_roll(self, tgt, self.atk, 0, False)
                if hit:
                    tgt.dots.append({"name": "sting", "rounds": 4, "src": self, "dmg": lambda: d.d(6, r)})
        n = (2 if self.level >= 5 else 1) + (1 if self.quick else 0)
        self.quick = False
        for i in range(n):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            foes = self.active_foes(battle)
            if i == 0 and self.level >= 6 and self.multi_cd == 0 and len(foes) >= 2 and self.mana >= 2 + r:
                self.spend(2 + r)
                self.multi_cd = 2
                for f in foes[:2]:
                    self.shoot(battle, f)
            elif i == 0 and self.level >= 2 and self.arcane_cd == 0 and self.mana >= 1 + r:
                self.spend(1 + r)
                self.arcane_cd = 2
                self.shoot(battle, tgt, extra=r)
            else:
                self.shoot(battle, tgt)


# =========================================================================== Warlock

class Warlock(Az):
    hit_die = 6
    role = "dps"
    melee = False
    tree = "warlock"

    def __init__(self, level, gear=0, solo=False):
        super().__init__("Warlock (affliction)", level, {"str": 8, "agi": 13, "sta": 15, "int": self.primary(level), "spi": 12, "pre": 10}, gear)
        self.init_common(("int", "spi"), mana_base=8 + 2 * level, mana_ability="int")
        self.ac = (14 if level >= 7 else 12) + self.m("agi")
        self.spell_atk = self.m("int") + self.pb
        self.dc = 8 + self.m("int") + self.pb + self.tal("suppression")
        self.solo = solo
        self.reset_fight()

    def make_pet(self):
        L, pb, r = self.level, self.pb, self.r
        if self.solo and L >= 4:
            return Pet("Voidwalker", self, 8 * L + 5, 13 + pb, self.spell_atk, 8, r, pb)
        if L >= 7:
            return Pet("Succubus", self, 5 * L + 5, 13 + pb, self.spell_atk, 10, r, pb)
        return Pet("Imp", self, 3 * L + 2, 12 + pb, self.spell_atk, 10, r, pb, melee=False)

    def blood_pact(self):
        return 2 * self.pb if (not (self.solo and self.level >= 4) and self.level < 7) else 0

    def reset_fight(self):
        super().reset_fight()
        self.fear_t = None

    def start_of_turn(self, battle):
        self.regen(battle)

    def has(self, t, name):
        return any(x["name"] == name for x in t.dots)

    def corruption(self, battle, tgt):
        self.spend(1 + self.r)
        r = self.r
        tgt.dots.append({"name": "corruption", "rounds": 4, "src": self, "dmg": lambda: battle.dice.d(6, r)})

    def take_turn(self, battle):
        d, r = battle.dice, self.r
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        if not self.maybe_potion(battle):
            if self.level >= 3 and tgt.hp > 12 and not self.has(tgt, "agony") and self.mana >= 1 + r:
                self.spend(1 + r)
                tgt.dots.append({"name": "agony", "rounds": 5, "src": self, "dmg": lambda: d.d(4, r)})
            elif self.tal("imp_corruption") and tgt.hp > 12 and not self.has(tgt, "corruption") and self.mana >= 1 + r:
                self.corruption(battle, tgt)
            elif self.level >= 2 and self.mana < 6 and self.hp > self.max_hp * 0.6:
                n = min(2 * self.pb, (self.hp - self.max_hp // 2) // 2)
                if n > 0:
                    self.hp -= 2 * n
                    self.mana = min(self.max_mana, self.mana + n + self.tal("imp_tap"))
        foes = battle.enemies_of(self)
        if not foes:
            return
        tgt = self.focus_target(battle)
        if self.level >= 2 and not self.tal("imp_corruption") and tgt.hp > 12 and not self.has(tgt, "corruption") and self.mana >= 1 + r:
            self.corruption(battle, tgt)
            return
        tanks = [p for p in battle.alive("pc") if p.role == "tank"]
        if (self.level >= 3 and len(foes) >= 2 and self.mana >= 3 and not tanks
                and (self.fear_t is None or not self.fear_t.alive or "feared_wl" not in self.fear_t.cond)):
            cand = [f for f in foes if f is not tgt and not f.boss and f.taunted_by is None]
            if cand:
                f = max(cand, key=lambda x: x.hp)
                self.spend(3)
                if not battle.save(f, "spi", self.dc):
                    f.cond["feared_wl"] = 99
                    f.cond_dc["feared_wl"] = self.dc
                    self.fear_t = f
                return
        if self.level >= 7 and len(foes) >= 3 and self.mana >= 2 + 2 * r:
            self.spend(2 + 2 * r)                                    # Rain of Fire
            for f in self.active_foes(battle)[:4]:
                battle.deal(self, f, d.d(4, 2 * r))
            return
        if self.level >= 5 and self.hp < self.max_hp * 0.45 and self.mana >= 1 + 2 * r:
            self.spend(1 + 2 * r)
            dmg = d.d(6, 1 + r + self.tal("imp_drain_life"))
            dealt = battle.deal(self, tgt, dmg // 2 if battle.save(tgt, "sta", self.dc) else dmg)
            battle.heal(self, self, dealt)
            return
        cost = 1 + 2 * r
        if self.mana >= cost:
            self.spend(cost)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(6, 2 * r * (2 if crit else 1)) + self.gear + self.m("int"))
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))


# =========================================================================== Paladin

class Paladin(Az):
    hit_die = 10
    role = "dps"
    tree = "paladin"

    def __init__(self, level, gear=0):
        super().__init__("Paladin (retribution)", level, {"str": self.primary(level), "agi": 12, "sta": 13, "int": 10, "spi": 15, "pre": 8}, gear)
        self.init_common(("spi", "pre"), mana_base=level, mana_ability="spi")
        self.ac = 16
        self.atk = self.m("str") + self.pb + self.gear
        self.dc = 8 + self.m("spi") + self.pb
        self.reset_fight()

    def ac_vs(self, attacker, melee):
        return self.ac + (1 if melee and self.tal("deflection") else 0)

    def reset_fight(self):
        super().reset_fight()
        self.seal = False
        self.judge_cd = 0

    def start_of_turn(self, battle):
        self.regen(battle)
        self.judge_cd = max(0, self.judge_cd - 1)
        t = getattr(self, "pending_hl", None)
        self.pending_hl = None
        if t is not None and not t.dead:
            battle.heal(self, t, battle.dice.d(8, 1 + self.r) + self.m("spi"))

    def on_damaged(self, battle, amount, source):
        if "resist_all" in self.cond:
            self.hp = min(self.max_hp, self.hp + amount // 2)

    def take_turn(self, battle):
        d, r = battle.dice, self.r
        foes = battle.enemies_of(self)
        if not foes:
            return
        casting = [f for f in foes if f.casting and not getattr(f, "casting_unstoppable", False)]
        pats = self.patients(battle)
        worst = min(pats, key=self.pct)
        ben = self.tal("benediction")
        if self.level >= 3 and self.ready("hoj") and casting and self.mana >= 2:
            self.use("hoj")
            self.spend(2)
            f = casting[0]
            f.casting = None
            self.stats["interrupts"] += 1
            if not battle.save(f, "sta", self.dc):
                f.cond["stunned"] = NEXT_TURN
        elif self.level >= 2 and self.ready("dp") and self.hp < self.max_hp * 0.3 and self.mana >= 3:
            self.use("dp")
            self.spend(3)
            self.cond["resist_all"] = NEXT_TURN
        elif self.level >= 7 and self.pct(worst) < 0.4 and self.mana >= 1 + r:
            self.spend(1 + r)                                         # Flash of Light
            battle.heal(self, worst, d.d(8, r) + self.m("spi"))
        elif not self.seal and self.mana >= max(0, 1 + r - ben):
            self.spend(max(0, 1 + r - ben))
            self.seal = True
        elif self.seal and self.level >= 2 and self.judge_cd == 0 and self.mana >= 1:
            self.spend(max(0, 1 - ben))
            self.seal = False
            self.judge_cd = 0 if self.tal("imp_judgement") else 2
            tgt = self.focus_target(battle)
            battle.deal(self, tgt, d.d(6, 1 + r))                    # Judgement of Righteousness
        else:
            self.maybe_potion(battle)
        if self.level >= 6 and self.lr_ready("loh") and worst.down:
            self.lr_use("loh")
            self.mana = 0
            battle.heal(self, worst, 5 * self.level)
            return
        if self.pct(worst) < 0.3 and self.mana >= 1 + 2 * r and not getattr(self, "pending_hl", None):
            self.spend(1 + 2 * r)
            self.pending_hl = worst                                     # Holy Light: Slow Cast
            return
        for _ in range(2 if self.level >= 5 else 1):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, True, 19 if self.tal("conviction") else 20)
            if hit:
                dmg = d.d(6, 4 if crit else 2) + self.m("str") + self.gear + buff_bonus(self, battle)
                if self.seal and getattr(self, "_seal_turn", None) != battle.round:
                    self._seal_turn = battle.round                     # Seal of Righteousness: once per turn
                    dmg += d.d(2 + 2 * r)
                battle.deal(self, tgt, dmg)
                if self.tal("vindication"):
                    tgt.cond["slowed_attack"] = NEXT_TURN
            else:
                battle.deal(self, tgt, self.m("str"))


# =========================================================================== Shaman

class Shaman(Az):
    hit_die = 8
    role = "healer"
    melee = False                     # healers stand back from the front line
    tree = "shaman"

    def __init__(self, level, gear=0):
        super().__init__("Shaman (restoration)", level, {"str": 13, "agi": 12, "sta": 15, "int": 10, "spi": self.primary(level), "pre": 8}, gear)
        self.init_common(("sta", "spi"), mana_base=8 + 2 * level, mana_ability="spi")
        self.ac = (13 if level >= 3 else 11) + mod(12) + 2
        self.spell_atk = self.m("spi") + self.pb
        self.dc = 8 + self.m("spi") + self.pb
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.totem_round = 0
        self.shock_cd = 0
        self.lshield = 3 if self.level >= 3 else 0
        self.searing = False
        self.stream = False

    def start_of_turn(self, battle):
        self.regen(battle)
        self.shock_cd = max(0, self.shock_cd - 1)
        d = battle.dice
        if self.searing:
            foes = self.active_foes(battle)
            if foes:
                hit, crit, _ = battle.attack_roll(self, foes[0], self.spell_atk, 0, False)
                if hit:
                    battle.deal(self, foes[0], d.d(6, self.r * (2 if crit else 1)))
        if self.stream:
            for p in self.patients(battle):
                if not p.down:
                    battle.heal(self, p, 1 + self.r)

    def on_enemy_cast(self, battle, caster):
        if self.level >= 2 and not self.reaction_used and self.shock_cd == 0 and self.mana >= 1 + self.r and self.alive:
            self.reaction_used = True
            self.spend(1 + self.r)
            self.shock_cd = 2
            hit, _, _ = battle.attack_roll(self, caster, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, caster, battle.dice.d(8, self.r))
                return True
        return False

    def on_damaged(self, battle, amount, source):
        if self.lshield and source is not None and source.side == "monster":
            self.lshield -= 1
            battle.deal(self, source, battle.dice.d(6, self.r), dot=True)

    def place_totems(self, battle):
        """Bonus action. 5th level: Totem Call places two at once."""
        pats = self.patients(battle)
        tf = self.tal("totemic_focus")
        per_action = 2 if self.level >= 5 else 1
        wanted = []
        wanted.append("earth")
        if self.level >= 4:
            wanted.append("fire")
        if self.level >= 7:
            wanted.append("water")
        placed = getattr(self, "_placed", set())
        todo = [w for w in wanted if w not in placed][:per_action]
        for w in todo:
            self.spend(max(1, self.r - tf))
            placed.add(w)
            if w == "earth":
                if self.level >= 4:
                    for p in pats:
                        p.cond["strength_earth"] = 99
                else:
                    for p in pats:
                        p.flat_reduction = self.r
            elif w == "fire":
                self.searing = True
            elif w == "water":
                self.stream = True
        self._placed = placed
        return bool(todo)

    def take_turn(self, battle):
        d, r = battle.dice, self.r
        if battle.round == 1:
            self._placed = set()
        pats = self.patients(battle)
        worst = min(pats, key=self.pct)
        if self.level >= 7 and (worst.down or self.pct(worst) < 0.35) and self.mana >= 6:
            self.spend(6)                                            # Lesser Healing Wave (Rank II)
            battle.heal(self, worst, d.d(8, 3) + self.m("spi"))
        elif not self.place_totems(battle):
            self.maybe_potion(battle)
        foes = battle.enemies_of(self)
        if not foes:
            return
        worst = min(self.patients(battle), key=self.pct)
        cost = max(1, 1 + 2 * r - self.tal("tidal_focus"))
        if (worst.down or self.pct(worst) < 0.55) and self.mana >= cost:
            self.spend(cost)
            battle.heal(self, worst, d.d(8, 3 if r == 1 else 2 * r) + self.m("spi") + self.tal("imp_hw"))
            if self.tal("ancestral_healing") and not worst.down:
                worst.cond["ancestral"] = NEXT_TURN
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        if self.mana >= max(1 + 2 * r + 6, self.max_mana * 0.6):
            self.spend(1 + 2 * r)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 * r * (2 if crit else 1)))
            return
        for _ in range(2 if self.level >= 6 else 1):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            hit, crit, _ = battle.attack_roll(self, tgt, self.m("str") + self.pb, 0, True)
            if hit:
                battle.deal(self, tgt, d.d(6, 2 if crit else 1) + self.m("str") + d.d(4 + 2 * (r - 1)) + buff_bonus(self, battle))


# =========================================================================== Druid

class Druid(Az):
    hit_die = 8
    tree = "druid"

    def __init__(self, level, gear=0, tank=False):
        super().__init__("Druid (feral" + (" tank)" if tank else ")"), level,
                         {"str": 12, "agi": 15, "sta": 13, "int": 10, "spi": self.primary(level), "pre": 8}, gear)
        self.init_common(("int", "spi"), mana_base=8 + 2 * level, mana_ability="spi")
        self.wants_tank = tank
        self.form = "bear" if (tank and level >= 3) else ("cat" if not tank else None)
        self.role = "tank" if self.form == "bear" else "dps"
        self.melee = self.form is not None
        self.base_ac = 11 + self.m("agi")
        self.ac = self.base_ac
        self.spell_atk = self.m("spi") + self.pb
        self.atk = self.m("spi") + self.pb + self.gear              # natural weapons use Spirit
        self.dc = 8 + self.m("spi") + self.pb
        self.normal_max = self.max_hp
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.shifted = False
        self.rage = 0
        self.energy = 0
        self.cp, self.cp_target = 0, None
        self.max_hp = self.normal_max + getattr(self, "_buff_hp", 0)
        self.hp = min(self.hp, self.max_hp)
        self.ac = self.base_ac + getattr(self, "_buff_ac", 0)
        self.rage_events = {}

    def start_of_turn(self, battle):
        self.regen(battle)
        if self.form == "cat" and self.shifted:
            self.energy = min(10, self.energy + 6)

    def on_damaged(self, battle, amount, source):
        if self.form == "bear" and self.shifted and source is not None:
            key = (battle.round, id(source))
            if self.rage_events.get(key, 0) < 1:
                self.rage_events[key] = 1
                self.rage = min(10, self.rage + 1)

    def shift(self, battle):
        self.shifted = True
        self.spend(2)
        if self.form == "bear":
            self.ac = max(18, self.base_ac + 3) + getattr(self, "_buff_ac", 0) + self.tal("thick_hide")
            self.max_hp += 3 * self.level
            self.hp += 3 * self.level
            self.rage = 1
        else:
            self.ac = max(16, self.base_ac) + getattr(self, "_buff_ac", 0) + self.tal("thick_hide")
            self.max_hp += 2 * self.level
            self.hp += 2 * self.level
            self.energy = 0

    def take_turn(self, battle):
        foes = battle.enemies_of(self)
        if not foes:
            return
        if self.form == "bear":
            return self.bear_turn(battle, foes)
        if self.form == "cat":
            return self.cat_turn(battle, foes)
        return self.caster_turn(battle)

    def caster_turn(self, battle):
        d, r = battle.dice, self.r
        pats = self.patients(battle)
        worst = min(pats, key=self.pct)
        tgt = self.focus_target(battle)
        if not self.maybe_potion(battle) and self.level >= 2:
            hurt = [p for p in pats if not p.down and self.pct(p) < 0.7 and not any(h["name"] == "rejuv" for h in p.hots)]
            if hurt and self.mana >= 2 + r:
                p = min(hurt, key=self.pct)
                self.spend(2 + r)
                p.hots.append({"name": "rejuv", "rounds": 4, "src": self, "amt": lambda: d.d(4, r)})
            elif tgt and self.mana >= 1 + r + 3:
                self.spend(1 + r)
                hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
                if hit:
                    battle.deal(self, tgt, d.d(6, r * (2 if crit else 1)))
                    tgt.dots = [x for x in tgt.dots if x["name"] != "moonfire"]
                    tgt.dots.append({"name": "moonfire", "rounds": 3, "src": self, "dmg": lambda: d.d(4, r)})
        if (worst.down or self.pct(worst) < 0.4) and self.mana >= 1 + 2 * r:
            self.spend(1 + 2 * r)
            battle.heal(self, worst, d.d(8, 2 * r) + self.m("spi"))
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        if self.mana >= 1 + 2 * r:
            self.spend(1 + 2 * r)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(6, 2 * r * (2 if crit else 1)))
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))

    def claw_hit(self, battle, tgt, die, extra_dice=0, extra_die=6):
        hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, True, 19 if self.tal("sharpened_claws") else 20)
        if not hit:
            return False, False
        n = 2 if crit else 1
        dmg = battle.dice.d(die, n) + self.m("spi") + self.gear + buff_bonus(self, battle) + battle.dice.d(extra_die, extra_dice * n)
        if "tf" in self.cond:
            dmg += battle.dice.d(4)                                   # Tiger's Fury
        battle.deal(self, tgt, dmg)
        return True, crit

    def bear_turn(self, battle, foes):
        d = battle.dice
        if not self.shifted:
            self.shift(battle)
        else:
            loose = [f for f in self.active_foes(battle) if f.taunted_by is not self]
            if loose:
                f = loose[0]
                if not battle.save(f, "spi", self.dc):
                    f.taunted_by, f.taunt_turns = self, NEXT_TURN
            elif self.rage >= 1 and len(foes) >= 2 and not any("demoralized" in f.cond for f in foes):
                self.rage -= 1                                       # Demoralizing Roar
                for f in foes:
                    if not battle.save(f, "spi", self.dc):
                        f.cond["demoralized"] = 10
            elif self.ready("enrage") and self.rage <= 2:
                self.use("enrage")
                self.rage = min(10, self.rage + 3)
        for i in range(2 if self.level >= 5 else 1):
            foes = battle.enemies_of(self)
            if not foes:
                return
            tgt = next((f for f in self.active_foes(battle) if f.taunted_by is self), None) or self.focus_target(battle)
            casting = tgt.casting and not getattr(tgt, "casting_unstoppable", False)
            if self.level >= 4 and self.ready("bash") and self.rage >= 2 and (casting or tgt.boss):
                self.use("bash")
                self.rage -= 2
                hit, _ = self.claw_hit(battle, tgt, 8)
                if hit:
                    if casting:
                        tgt.casting = None
                        self.stats["interrupts"] += 1
                    if not battle.save(tgt, "sta", self.dc):
                        tgt.cond["stunned"] = NEXT_TURN + (1 if self.tal("brutal_impact") else 0)
                continue
            act = self.active_foes(battle)
            if i == 0 and self.level >= 5 and len(act) >= 2 and self.rage >= 2 - self.tal("ferocity"):
                self.rage -= 2 - self.tal("ferocity")                # Swipe
                for f in act[:3]:
                    self.claw_hit(battle, f, 8)
                continue
            hit, crit = self.claw_hit(battle, tgt, 8,
                                      extra_dice=1 if self.rage >= 3 - self.tal("ferocity") else 0, extra_die=8)
            if hit:
                if self.rage >= 3 - self.tal("ferocity"):
                    self.rage -= max(0, 1 - self.tal("ferocity"))    # Maul
                self.rage = min(10, self.rage + 1)

    def cat_turn(self, battle, foes):
        d = battle.dice
        if not self.shifted:
            self.shift(battle)
        builder = False
        for _ in range(2 if self.level >= 5 else 1):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            cost = 4 - self.tal("ferocity")
            ally_adj = any(p.melee and p is not self for p in battle.alive("pc"))
            if not builder and self.level >= 6 and ally_adj and self.energy >= 6:
                builder = True
                self.energy -= 6                                     # Shred
                hit, crit = self.claw_hit(battle, tgt, 8, extra_dice=2)
            elif (not builder and self.level >= 6 and self.energy >= cost and tgt.hp > 15
                  and not any(x["name"] == "rake" for x in tgt.dots)):
                builder = True
                self.energy -= cost                                  # Rake
                hit, crit = self.claw_hit(battle, tgt, 8, extra_dice=1, extra_die=4)
                if hit:
                    tgt.dots.append({"name": "rake", "rounds": 3, "src": self, "dmg": lambda: d.d(4)})
            elif not builder and self.energy >= cost:
                builder = True
                self.energy -= cost                                  # Claw
                hit, crit = self.claw_hit(battle, tgt, 8, extra_dice=1)
            else:
                hit, crit = self.claw_hit(battle, tgt, 8)
                continue
            if hit:
                if self.cp_target is not tgt:
                    self.cp, self.cp_target = 0, tgt
                self.cp = min(5, self.cp + 1)
        tgt = self.focus_target(battle)
        if tgt is not None:                                          # extra claw (Nick-like), no modifier
            hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, True, 19 if self.tal("sharpened_claws") else 20)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 if crit else 1) + (d.d(4) if "tf" in self.cond else 0))
        t = self.cp_target
        if t is not None and t.alive and self.energy >= 3 and (self.cp >= 3 or t.hp <= self.cp * 3.5 + 6) and self.cp:
            cp, self.cp = self.cp, 0
            self.energy -= 3                                         # Ferocious Bite
            hit, crit, _ = battle.attack_roll(self, t, self.atk, 0, True)
            if hit:
                battle.deal(self, t, d.d(6, (1 + cp) * (2 if crit else 1)) + self.m("spi") + self.gear)
        elif self.level >= 4 and self.energy >= 3 and "tf" not in self.cond:
            self.energy -= 3
            self.cond["tf"] = NEXT_TURN
