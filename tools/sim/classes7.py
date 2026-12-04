"""Heroes of Azeroth classes for levels 1-20 (all nine), built from chapters/04-classes/*.md.

Each class follows one example build. Talent points = level - 1, spent in the order listed in
TALENTS (19 picks, respecting the 0/3/6/9/12-point tier gates). Abilities unlock at the levels in
each chapter's tables. Mana abilities rank up at 5th and 11th level; Rage and Energy techniques
at 9th and 15th.
"""
from __future__ import annotations

from engine import Battle, Combatant
from pcs import NEXT_TURN, PC, mod

BUFF_DIE = {"battle_shout": 4, "might": 4, "might6": 6, "strength_earth": 4}
RANK_DIE = {1: 4, 2: 6, 3: 8}


def spell_rank(level: int) -> int:
    return 1 if level < 5 else (2 if level < 11 else 3)


def tech_rank(level: int) -> int:
    """Rage and Energy techniques: Rank II at 9th, Rank III at 15th."""
    return 1 if level < 9 else (2 if level < 15 else 3)


def set_buff(pc, name, die, rounds):
    """Apply a weapon damage buff with its die size (rank-dependent)."""
    pc.cond[name] = rounds
    pc.__dict__.setdefault("buff_die", {})[name] = die


def buff_bonus(pc, battle) -> int:
    """Weapon damage buffs (Battle Shout, Blessing of Might, Strength of Earth): only the largest, once per turn."""
    key = (battle.round, id(pc))
    if pc.__dict__.get("_b_turn") == key:
        return 0
    own = pc.__dict__.get("buff_die", {})
    dice = [own.get(buff, die) for buff, die in BUFF_DIE.items() if buff in pc.cond]
    if not dice:
        return 0
    pc._b_turn = key
    return battle.dice.d(max(dice))


TALENTS = {
    # Picks 1-6 (levels 2-7) are tiers 1-2; picks 7-9 tier 3; picks 10-12 tier 4; pick 13 (14th level) tier 5.
    "arms": ["imp_hs", "imp_hs", "deflection", "imp_rend", "imp_rend", "imp_charge",
             "deep_wounds", "deep_wounds", "deep_wounds", "two_hand_spec", "two_hand_spec", "impale",
             "mortal_strike", "impale", "imp_overpower", "imp_overpower", "anger_management", "sweeping_strikes", "imp_charge"],
    "prot": ["shield_spec", "shield_spec", "anticipation", "toughness", "toughness", "iron_will",
             "imp_shield_block", "imp_shield_block", "last_stand", "imp_sunder", "imp_sunder", "one_hand_spec",
             "shield_slam", "one_hand_spec", "imp_revenge", "imp_revenge", "concussion_blow", "defiance", "defiance"],
    "rogue": ["imp_ss", "imp_ss", "lightning_reflexes", "precision", "deflection", "endurance",
              "dw_spec", "dw_spec", "riposte", "aggression", "aggression", "sword_spec",
              "adrenaline_rush", "blade_flurry", "weapon_expertise", "weapon_expertise", "dagger_spec", "imp_kick", "imp_sprint"],
    "mage": ["imp_fireball", "imp_fireball", "impact", "flame_throwing", "ignite", "ignite",
             "pyroblast", "incineration", "incineration", "critical_mass", "fire_power", "fire_power",
             "combustion", "master_of_elements", "master_of_elements", "blast_wave", "imp_scorch", "burning_soul", "imp_flamestrike"],
    "priest": ["imp_renew", "imp_renew", "holy_spec", "holy_spec", "healing_focus", "divine_fury",
               "imp_healing", "imp_healing", "inspiration", "spiritual_healing", "spiritual_healing", "holy_reach",
               "lightwell", "blessed_recovery", "blessed_recovery", "holy_nova", "searing_light", "spell_warding", "imp_pw_fort"],
    "hunter": ["endurance", "endurance", "imp_hawk", "imp_hawk", "imp_monkey", "unleashed_fury",
               "ferocity", "spirit_bond", "spirit_bond", "bestial_discipline", "frenzy", "frenzy",
               "bestial_wrath", "imp_mend_pet", "intimidation", "lethal_shots", "efficiency", "imp_hunters_mark", "imp_arcane_shot"],
    "warlock": ["imp_corruption", "suppression", "imp_cow", "imp_tap", "imp_tap", "imp_drain_life",
                "nightfall", "nightfall", "amplify_curse", "siphon_life", "shadow_mastery", "shadow_mastery",
                "dark_pact", "fel_concentration", "grim_reach", "curse_exhaustion", "demonic_embrace", "imp_imp", "imp_imp"],
    "paladin": ["imp_might", "benediction", "imp_judgement", "conviction", "vindication", "deflection",
                "two_hand_spec", "two_hand_spec", "imp_ret_aura", "vengeance", "vengeance", "sanctity_aura",
                "repentance", "eye_for_eye", "pursuit", "divine_strength", "divine_intellect", "divine_intellect", "healing_light"],
    "shaman": ["imp_hw", "imp_hw", "tidal_focus", "imp_reinc", "ancestral_healing", "totemic_focus",
               "restorative_totems", "restorative_totems", "totemic_mastery", "purification", "purification", "natures_guidance",
               "mana_tide", "natures_swiftness", "tidal_mastery", "healing_focus", "guardian_totems", "convection", "concussion"],
    "druid": ["ferocity", "feral_aggression", "feral_aggression", "thick_hide", "sharpened_claws", "brutal_impact",
              "predatory_strikes", "predatory_strikes", "blood_frenzy", "savage_fury", "heart_of_wild", "heart_of_wild",
              "leader_of_pack", "primal_fury", "faerie_fire_feral", "imp_shred", "furor", "furor", "imp_mark"],
}


def armor_quality(level):
    """Chest quality AC: Rare +1 from 9th, Epic +2 from 16th (Chapter 6)."""
    return 0 if level < 9 else (1 if level < 16 else 2)


def heavy_armor(level):
    """Mundane heavy armor by level: chain mail 16, banded mail 17 (5th), plate 18 (9th)."""
    return 16 if level < 5 else (17 if level < 9 else 18)


def leather(level):
    """Leather 11, reinforced leather 12 from 5th."""
    return 11 if level < 5 else 12


class Az(PC):
    """Shared Azeroth helpers: talents, Mana, primary score by level."""
    tree = ""
    uses_mana = False
    weapon_user = True                # benefits from Leader of the Pack

    def __init__(self, name, level, scores, gear=0):
        scores = dict(scores)
        # Ability Score Improvements: primary to 19 at 4th and 20 at 8th (see primary()); later ASIs go to Stamina.
        scores["sta"] += (2 if level >= 12 else 0) + (2 if level >= 16 else 0)
        super().__init__(name, level, scores, gear)
        self.tr = tech_rank(level)

    def crit_bonus(self):
        return 1 if (self.weapon_user and "lotp" in self.cond) else 0

    def signature(self):
        """18th level: two Rank I spells cost no Mana."""
        return self.level >= 18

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
        return 20 if level >= 8 else (19 if level >= 4 else 17)

    def spend(self, n):
        self.mana -= n
        self._spent = True

    flow = False                       # Spiritual Flow (priests, shamans): regen at half rate after spending

    def regen(self, battle):
        if self.uses_mana:
            if not getattr(self, "_spent", False):
                self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
            elif self.flow:
                self.mana = min(self.max_mana, self.mana + max(1, self.m("spi") // 2))
            self._spent = False

    def short_rest(self, dice):
        super().short_rest(dice)
        if self.uses_mana:
            self.mana = self.max_mana                      # drink of their tier
        self.sr_used = set()
        self.sr_counts = {}

    def ready(self, key):
        return key not in getattr(self, "sr_used", set())

    def use(self, key):
        if not hasattr(self, "sr_used"):
            self.sr_used = set()
        self.sr_used.add(key)

    def sr_count(self, key):
        return getattr(self, "sr_counts", {}).get(key, 0)

    def use_count(self, key):
        if not hasattr(self, "sr_counts"):
            self.sr_counts = {}
        self.sr_counts[key] = self.sr_counts.get(key, 0) + 1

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


class HunterPet(Pet):
    """Hunter's beast: Beast Mastery talents, Pack Leader and Master Hunter."""

    def take_turn(self, battle):
        o = self.owner
        tgt = None if o.dead else o.focus_target(battle)
        if tgt is None:
            foes = battle.enemies_of(self)
            tgt = foes[0] if foes else None
        if tgt is None:
            return
        n = 1
        frenzy_used = False
        i = 0
        while i < n and tgt is not None and tgt.alive:
            i += 1
            adv = 1 if (o.tal("bestial_discipline") and not getattr(self, "_first_done", False)) else 0
            self._first_done = True
            hit, crit, _ = battle.attack_roll(self, tgt, self.atk, adv, self.melee, 19 if o.tal("ferocity") else 20)
            if hit:
                dmg = battle.dice.d(self.die, self.n_dice * (2 if crit else 1)) + self.bonus
                if "bestial_wrath" in o.cond:
                    dmg += battle.dice.d(8)
                if o.level >= 18:
                    dmg += battle.dice.d(8, 2 if crit else 1)        # Pack Leader: +1d8
                if o.level >= 20 and getattr(o, "_hit_turn", None) == (battle.round, id(tgt)) \
                        and getattr(o, "_mh_turn", None) != battle.round:
                    o._mh_turn = battle.round                         # Master Hunter: +2d6
                    dmg += battle.dice.d(6, 2)
                battle.deal(self, tgt, dmg)
                if crit and o.tal("frenzy") and (o.tal("frenzy") >= 2 or not frenzy_used):
                    frenzy_used = True
                    n += 1                                            # Frenzy: one more attack


# =========================================================================== Warrior

class Warrior(Az):
    hit_die = 10

    def __init__(self, level, spec="arms", gear=0):
        scores = {"str": self.primary(level), "agi": 13, "sta": 15, "int": 8, "spi": 12, "pre": 10}
        if level >= 20:                                              # Warlord: Strength and Stamina +4 (max 24)
            scores["str"] += 4
            scores["sta"] += 4
        super().__init__(f"Warrior ({spec})", level, scores, gear)
        self.spec = spec
        self.tree = spec
        self.init_common(("str", "sta"))
        self.role = "tank" if spec == "prot" else "dps"
        self.ac = heavy_armor(level) + (2 if spec == "prot" else 0) + armor_quality(level)
        self.max_hp += level * self.tal("toughness")
        if level >= 13:
            self.max_hp += level                                     # Veteran (13th): +level hit points
        self.hp = self.max_hp
        self.init_bonus += self.pb if self.tal("anticipation") else 0
        self.max_rage = 8 if level >= 4 else 6
        if level >= 14:
            self.max_rage = 12
        elif level >= 9:
            self.max_rage = 10
        self.atk = self.m("str") + self.pb + self.gear
        self.stance = "defensive" if (spec == "prot" and level >= 4) else "battle"
        self.n_attacks = 2 if level >= 5 else 1
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.rage = 4 if self.level >= 20 else 1
        self.charged = False
        self.overpower = None
        self.rage_events = {}
        self.sunder = {}
        self.sweeping = 0
        self.block_turn = None
        self._shouted = False

    def gain(self, n):
        self.rage = min(self.max_rage, self.rage + n)

    def ac_vs(self, attacker, melee):
        ac = self.ac + (1 if self.stance == "defensive" else 0) + (1 if melee and self.tal("deflection") else 0)
        if melee and self.block_turn:
            self.block_turn -= 1                                     # Improved Shield Block (rank 2): one more attack
            ac += self.pb + (1 if self.tal("shield_spec") >= 2 else 0)
        return ac

    def modify_damage(self, battle, amount, source, dot):
        if "shield_wall" in self.cond:
            return amount // 2
        return amount

    def on_drop(self, battle):
        if self.level >= 14 and self.lr_ready("unbreakable"):            # Unbreakable
            self.lr_use("unbreakable")
            self.hp = 1
            self.gain(2)
            return True
        return False

    def start_of_turn(self, battle):
        self.block_turn = None
        if self.tal("anger_management") and self.rage == 0:
            self.rage = 1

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
        # Shield Block (6th, Protection): +PB AC against a melee hit, 1 Rage (0 with Improved Shield Block).
        cost = 0 if self.tal("imp_shield_block") else 1
        if self.spec == "prot" and self.level >= 6 and melee and self.rage >= cost and total < ac + self.pb + (1 if self.tal("shield_spec") >= 2 else 0):
            self.reaction_used = True
            self.rage -= cost
            if self.tal("imp_shield_block") >= 2:
                self.block_turn = 1                                   # also covers the next melee attack before your next turn
            return self.pb + (1 if self.tal("shield_spec") >= 2 else 0)
        return 0

    def on_missed_by(self, battle, attacker, melee):
        if self.tal("shield_spec") and melee:
            self.gain(1)
        if self.level >= 5 and self.stance == "defensive" and melee and not self.reaction_used and self.rage >= 2:
            self.reaction_used = True
            self.rage -= 2                                    # Revenge: 2 Rage, fixed damage, no attack roll
            battle.deal(self, attacker, (4, 8, 12)[self.tr - 1] + self.m("str") + self.gear + 2 * self.tal("imp_revenge"))
            self.gain(1)                                      # counts as a weapon hit: magic bonus applies, gain 1 Rage

    def on_enemy_cast(self, battle, caster):
        if self.spec == "prot" and self.level >= 4 and not self.reaction_used and self.rage >= 2 and self.alive:
            self.reaction_used = True
            self.rage -= 2
            hit, _, _ = battle.attack_roll(self, caster, self.atk, 0, True)
            if hit:
                battle.deal(self, caster, battle.dice.d(4) + self.m("str"))
                return True
        return False

    def weapon_die(self):
        return (6, 2) if self.spec == "arms" else (8, 1)

    def weapon_damage(self, battle, crit):
        d = battle.dice
        die, n = self.weapon_die()
        dmg = d.d(die, n * (2 if crit else 1))
        if crit and self.tal("impale"):
            dmg += d.d(die, self.tal("impale"))                       # Impale: extra weapon die per rank
        spec = self.tal("two_hand_spec") if self.spec == "arms" else self.tal("one_hand_spec")
        vet = 0
        if self.level >= 13 and getattr(self, "_vet_round", None) != battle.round:
            self._vet_round = battle.round                           # Veteran (13th): +PB on the first weapon hit each turn
            vet = self.pb
        return dmg + self.m("str") + self.gear + spec + buff_bonus(self, battle) + vet

    def swing(self, battle, target, extra=None, rider=True, crit_range=20):
        if target is None or not target.alive:
            return False
        adv = 1 if self.overpower is target else 0
        overpowering = self.overpower is target
        self.overpower = None
        if overpowering and self.tal("imp_overpower"):
            crit_range = min(crit_range, 20 - self.tal("imp_overpower"))
        hit, crit, _ = battle.attack_roll(self, target, self.atk, adv, True, crit_range)
        if not hit:
            target.on_missed_by(battle, self, True)
            if self.spec == "arms":
                battle.deal(self, target, self.m("str"))              # Graze
                if self.level >= 4:
                    self.overpower = target
            return False
        dmg = self.weapon_damage(battle, crit) + (extra(crit) if extra and extra.__code__.co_argcount else (extra() if extra else 0))
        self.gain(1)
        if self.spec == "prot":
            target.cond["sapped"] = NEXT_TURN                         # Sap mastery
        if rider:
            dmg += self.rider(battle, target, crit, overpowering)
        if crit and self.tal("deep_wounds"):
            n = self.tal("deep_wounds")
            target.dots.append({"name": "deep_wounds", "rounds": 2, "src": self, "dmg": lambda: battle.dice.d(6, n)})
        battle.deal(self, target, dmg)
        if self.sweeping:
            others = [f for f in self.active_foes(battle) if f is not target]
            if others:
                die, _ = self.weapon_die()
                battle.deal(self, others[0], battle.dice.d(die) + self.m("str"))
        return True

    def rider(self, battle, target, crit, overpowering):
        d = battle.dice
        if self.rage < 1:
            return 0
        hs_die, hs_n = ((8, 1), (12, 1), (8, 2))[self.tr - 1]        # Heroic Strike 1d8 / 1d12 / 2d8
        hs_flat = self.tal("imp_hs")                                 # Improved Heroic Strike: +1 per rank
        n = hs_n * (2 if crit else 1)
        foes = self.active_foes(battle)
        if self.spec == "arms":
            if overpowering:
                self.rage -= 1
                return self.pb
            if not any(x["name"] == "rend" for x in target.dots) and target.hp > 12:
                self.rage -= 1
                die = 4 + 2 * (self.tr - 1) + 2 * self.tal("imp_rend")
                target.dots.append({"name": "rend", "rounds": 3, "src": self, "dmg": lambda: d.d(die)})
                return 0
            if self.level >= 7 and len(foes) >= 2 and self.rage >= 2:
                self.rage -= 2                                         # Cleave
                other = next(f for f in foes if f is not target)
                battle.deal(self, other, d.d(8, self.tr) + self.m("str"))
                return 0
            self.rage -= 1
            return d.d(hs_die, n) + hs_flat
        stacks = self.sunder.get(id(target), 0)
        cap = 3 if self.tal("imp_sunder") >= 2 else 2
        if self.level >= 3 and stacks < cap:
            free = self.tal("imp_sunder") and getattr(self, "_free_sunder", None) != battle.round
            if free:
                self._free_sunder = battle.round
            else:
                self.rage -= 1
            self.sunder[id(target)] = stacks + 1
            target.ac -= 1
            return 0
        if self.rage >= 4:
            self.rage -= 1
            return d.d(hs_die, n) + hs_flat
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

    def intimidate(self, battle):
        """Intimidating Shout (8th, action, 2 Rage): fear up to three enemies that aren't held by the tank."""
        act = [f for f in self.active_foes(battle) if not f.boss and f.taunted_by is None]
        if (self.spec != "arms" or self.level < 8 or self.rage < 2 or len(self.active_foes(battle)) < 3
                or not act or getattr(self, "_shouted", False)):
            return False
        self._shouted = True
        self.rage -= 2
        dc = 8 + self.m("str") + self.pb
        for f in act[:3]:
            if not battle.save(f, "spi", dc):
                f.cond["feared"] = 10
                f.cond_dc["feared"] = dc
        return True

    def strike(self, battle, tgt):
        """One Strike per turn. Returns True if a Strike replaced the attack."""
        d = battle.dice
        alive = self.active_foes(battle)
        if self.level >= 2 and len(alive) >= 3 and self.rage >= 2 and self.stance == "battle":
            self.rage -= 2                                             # Thunder Clap
            dc = 8 + self.m("str") + self.pb
            for f in alive[:3]:
                dmg = d.d(8, self.tr)
                battle.deal(self, f, dmg // 2 if battle.save(f, "sta", dc) else dmg)
            return True
        if self.spec == "arms":
            bloodied = tgt.hp <= tgt.max_hp // 2
            if self.level >= 8 and bloodied and self.rage >= 2:
                extra = min(self.pb, self.rage - 2)
                self.rage -= 2 + extra                                 # Execute
                self.swing(battle, tgt, extra=lambda c: d.d(6, (2 + extra) * (2 if c else 1)), rider=False)
                return True
            if self.tal("mortal_strike") and self.rage >= 3:
                self.rage -= 3                                         # Mortal Strike
                k = 3 if self.level >= 15 else 2
                self.swing(battle, tgt, extra=lambda c: d.d(8, k * (2 if c else 1)))
                return True
            if self.level >= 10 and self.rage >= 2:
                self.rage -= 1                                         # Slam
                k = 3 if self.tr >= 3 else 2
                self.swing(battle, tgt, extra=lambda c: d.d(6, k * (2 if c else 1)))
                return True
            return False
        if self.tal("shield_slam") and self.rage >= 2:
            self.rage -= 2                                             # Shield Slam
            k = 3 if self.level >= 15 else 2
            self.swing(battle, tgt, extra=lambda c: d.d(8, k * (2 if c else 1)))
            return True
        if self.tal("concussion_blow") and self.ready("concussion") and self.rage >= 2 and not tgt.boss:
            self.use("concussion")
            self.rage -= 2
            if self.swing(battle, tgt, rider=False) and not battle.save(tgt, "sta", 8 + self.m("str") + self.pb):
                tgt.cond["stunned"] = NEXT_TURN + 1
            return True
        return False

    def take_turn(self, battle):
        if not battle.enemies_of(self):
            return
        if self.stance == "battle" and not self.charged:
            self.charged = True
            self.gain(2 + self.tal("imp_charge"))
        if self.sweeping:
            self.sweeping -= 1
        self.bonus_action(battle)
        if self.intimidate(battle):
            return
        struck = False
        for i in range(self.n_attacks):
            tgt = self.target(battle)
            if tgt is None:
                return
            if not struck and self.strike(battle, tgt):
                struck = True
                continue
            self.swing(battle, tgt)

    def bonus_action(self, battle):
        grit_uses = 2 if self.level >= 11 else 1                     # Improved Grit (11th): two uses, 2d10
        if self.hp < self.max_hp * 0.4 and self.sr_count("grit") < grit_uses:
            self.use_count("grit")
            battle.heal(self, self, battle.dice.d(10, 2 if self.level >= 11 else 1) + self.level)
            return
        if self.tal("last_stand") and self.hp < self.max_hp * 0.35 and self.lr_ready("last_stand"):
            self.lr_use("last_stand")                                  # Last Stand
            self.temp_hp = max(self.temp_hp, self.max_hp // 3)
            return
        if (self.spec == "prot" and self.level >= 10 and self.hp < self.max_hp * 0.35 and self.lr_ready("desperate")
                and len(battle.enemies_of(self)) >= 2):
            self.lr_use("desperate")                                   # Shield Wall
            self.cond["shield_wall"] = 10
            return
        if self.maybe_potion(battle):
            return
        foes = battle.enemies_of(self)
        dc = 8 + self.m("str") + self.pb
        if (self.spec == "arms" and self.level >= 7 and self.lr_ready("desperate") and len(foes) >= 2
                and self.hp < self.max_hp * 0.5):
            self.lr_use("desperate")
            self.cond["retaliation"] = NEXT_TURN
            return
        if (self.tal("sweeping_strikes") and self.ready("sweeping") and len(self.active_foes(battle)) >= 2
                and self.rage >= 2):
            self.use("sweeping")
            self.rage -= 2
            self.sweeping = 2
            return
        if self.role == "tank":
            loose = [f for f in self.active_foes(battle) if f.taunted_by is not self]
            if loose:
                f = loose[0]
                if not battle.save(f, "spi", dc + 2 * (self.tal("defiance") >= 1)):
                    f.taunted_by, f.taunt_turns = self, NEXT_TURN
                if self.tal("defiance") >= 2 and len(loose) > 1 and not battle.save(loose[1], "spi", dc + 2):
                    loose[1].taunted_by, loose[1].taunt_turns = self, NEXT_TURN
                return
            if self.level >= 5 and self.rage >= 1 and len(foes) >= 2 and not any("demoralized" in f.cond for f in foes):
                self.rage -= 1
                for f in foes:
                    if not battle.save(f, "spi", dc):
                        f.cond["demoralized"] = 10
                return
        if (self.role == "dps" and self.level >= 5 and self.rage >= 1 and len(foes) >= 2
                and not any("demoralized" in f.cond for f in foes)):
            self.rage -= 1                                             # Demoralizing Shout
            for f in foes:
                if not battle.save(f, "spi", dc):
                    f.cond["demoralized"] = 10
            return
        if self.level >= 3 and self.ready("bloodrage") and self.rage <= 2:
            self.use("bloodrage")
            self.hp = max(1, self.hp - self.level)
            self.gain(3)
            return
        if "battle_shout" not in self.cond and (self.rage >= 1 or self.level >= 18):
            if self.level < 18:
                self.rage -= 1                                         # Commanding Presence: free at 18th
            for a in battle.allies_of(self):
                set_buff(a, "battle_shout", RANK_DIE[self.tr], 10)


# =========================================================================== Rogue

class Rogue(Az):
    hit_die = 8
    role = "dps"
    tree = "rogue"

    def __init__(self, level, gear=0):
        super().__init__("Rogue (combat)", level, {"str": 10, "agi": self.primary(level), "sta": 14, "int": 12, "spi": 13, "pre": 8}, gear)
        self.init_common(("agi", "int"))
        self.ac = leather(level) + self.m("agi") + self.tal("lightning_reflexes") + armor_quality(level)
        self.atk = self.m("agi") + self.pb + self.gear + self.tal("precision")
        self.reset_fight()

    def ac_vs(self, attacker, melee):
        return self.ac + (1 if melee and self.tal("deflection") else 0)

    def reset_fight(self):
        super().reset_fight()
        self.max_energy = 12 if self.level >= 20 else 10              # Master of Shadows
        self.energy = self.max_energy
        self.cp, self.cp_target = 0, None
        self.stealth = None          # decided at the first turn: hidden in half of fights
        self.vex = None
        self.flurry = 0
        self.adrenaline = False
        if self.tal("endurance"):
            self.sr_used = getattr(self, "sr_used", set()) - {"evasion"}

    def start_of_turn(self, battle):
        if battle.round > 1:
            self.energy = min(self.max_energy, self.energy + (12 if self.adrenaline else 6))
        if self.flurry:
            self.flurry -= 1

    def on_missed_by(self, battle, attacker, melee):
        # Riposte (talent): reaction, 2 Energy.
        if self.tal("riposte") and melee and not self.reaction_used and self.energy >= 2 and attacker.alive:
            self.reaction_used = True
            self.energy -= 2
            if self.hit(battle, attacker, 6):
                self.add_cp(attacker)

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

    def hit(self, battle, target, die, extra=0, mod_dmg=True, builder=False, extra_die=6, flat=0, offhand=False):
        adv = 1 if (self.stealth or self.vex is target) else 0
        self.stealth = False
        hit, crit, roll = battle.attack_roll(self, target, self.atk, adv, True)
        if not hit and self.level >= 18 and self.ready("luck") and roll != 1:
            self.use("luck")                                         # Stroke of Luck
            hit = True
        if not hit:
            target.on_missed_by(battle, self, True)
            return False
        n = 2 if crit else 1
        d = battle.dice
        if offhand:
            mod_part = (self.m("agi") if self.tal("dw_spec") else 0) + (1 if self.tal("dw_spec") >= 2 else 0)
        else:
            mod_part = self.m("agi") + self.gear if mod_dmg else 0
        dmg = d.d(die, n) + mod_part + d.d(extra_die, extra * n) + buff_bonus(self, battle) + flat
        if "snd" in self.cond and getattr(self, "_snd_turn", None) != battle.round:
            self._snd_turn = battle.round                             # Slice and Dice: one hit per turn
            dmg += d.d(RANK_DIE[self.tr])
        if self.level >= 7 and getattr(self, "_poison_turn", None) != (battle.round, id(self)):
            self._poison_turn = (battle.round, id(self))
            dmg += d.d(8 if self.level >= 15 else 6)                 # Instant Poison 1d6 (Rank II 1d8)
        if crit and self.tal("weapon_expertise"):
            self.energy = min(self.max_energy, self.energy + self.tal("weapon_expertise"))
        if self.flurry:
            others = [f for f in self.active_foes(battle) if f is not target]
            if others:
                battle.deal(self, others[0], d.d(die) + self.m("agi"))   # Blade Flurry
        if (self.tal("sword_spec") and not offhand and roll >= 17 and target.alive
                and getattr(self, "_sword_turn", None) != battle.round):
            self._sword_turn = battle.round                           # Sword Specialization
            battle.deal(self, target, d.d(6) + self.m("agi") + self.gear)
        if die == 6:
            self.vex = target
        battle.deal(self, target, dmg)
        if builder:
            self.add_cp(target)
        return True

    def take_turn(self, battle):
        tgt0 = self.focus_target(battle)
        if tgt0 is None:
            return
        if self.stealth is None:
            self.stealth = battle.dice.chance(0.5)
            if self.level >= 20:
                self.add_cp(tgt0, 2)                                 # Master of Shadows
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
        elif self.level >= 8 and self.ready("vanish") and on_me and self.hp < self.max_hp * 0.3:
            self.use("vanish")                                       # Vanish: drop out of sight
            self.stealth = True
            self.cond["evasion"] = NEXT_TURN
            for f in on_me:
                f._last_target = None
            used_bonus = True
        elif self.maybe_potion(battle):
            used_bonus = True
        elif self.tal("adrenaline_rush") and not self.adrenaline and self.ready("adrenaline") and (tgt0.boss or len(battle.enemies_of(self)) >= 2):
            self.use("adrenaline")                                   # Adrenaline Rush
            self.adrenaline = True
            used_bonus = True
        elif self.tal("blade_flurry") and self.ready("flurry") and len(self.active_foes(battle)) >= 2 and self.energy >= 2 + 4:
            self.use("flurry")                                       # Blade Flurry
            self.energy -= 2
            self.flurry = 2
            used_bonus = True
        ss_cost = 4 - self.tal("imp_ss")
        builder = False
        for _ in range(2 if self.level >= 5 else 1):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            if self.stealth and self.level >= 9 and self.energy >= 6 and not builder and not tgt.boss:
                builder = True
                self.energy -= 6                                     # Cheap Shot
                hit, _, _ = battle.attack_roll(self, tgt, self.atk, 1, True)
                self.stealth = False
                if hit and not battle.save(tgt, "sta", 8 + self.m("agi") + self.pb):
                    tgt.cond["stunned"] = NEXT_TURN
                self.add_cp(tgt, 2)
                continue
            if self.stealth and self.level >= 5 and self.energy >= 5 and not builder:
                builder = True
                self.energy -= 5
                if self.hit(battle, tgt, 6, builder=True):
                    k = self.tr
                    tgt.dots.append({"name": "garrote", "rounds": 3, "src": self, "dmg": lambda: battle.dice.d(6, k)})
                continue
            if not builder and self.energy >= ss_cost:
                builder = True
                self.energy -= ss_cost
                ss_n = (1 if self.level >= 2 else 0) if self.tr == 1 else 2          # Sinister Strike 1d4 / 2d6 / 2d6
                self.hit(battle, tgt, 6, extra=ss_n, builder=True, extra_die=4 if self.level < 9 else 6,
                         flat=2 * self.tal("aggression") + (2 if self.tr >= 3 else 0))
            else:
                self.hit(battle, tgt, 6)
        tgt = self.focus_target(battle)
        if tgt:
            self.hit(battle, tgt, 4, mod_dmg=False, offhand=True)     # Nick off-hand
        t = self.cp_target
        if not used_bonus and t is not None and t.alive:
            if self.level >= 4 and "snd" not in self.cond and self.cp >= 2 and self.energy >= 2 and t.hp > 20:
                self.energy -= 2
                self.cond["snd"] = 2 * self.cp + 1
                self.cp = 0
            elif (self.level >= 10 and self.ready("kidney") and self.cp >= 3 and self.energy >= 2
                  and (t.boss or t.hp > t.max_hp * 0.6) and "stunned" not in t.cond):
                self.use("kidney")                                   # Kidney Shot
                self.energy -= 2
                cp, self.cp = self.cp, 0
                hit, _, _ = battle.attack_roll(self, t, self.atk, 1 if self.vex is t else 0, True)
                if hit and not battle.save(t, "sta", 8 + self.m("agi") + self.pb + cp - 1):
                    t.cond["stunned"] = NEXT_TURN
            elif self.energy >= 3 and (self.cp >= 3 or t.hp <= self.cp * 3.5 * self.tr + 6):
                self.energy -= 3
                cp, self.cp = self.cp, 0
                hit, crit, _ = battle.attack_roll(self, t, self.atk, 1 if self.vex is t else 0, True)
                if hit:
                    n = 2 if crit else 1
                    per, k = ((4, 1), (8, 1), (10, 1))[self.tr - 1]         # Eviscerate: 1d4 / 1d8 / 1d10 per point
                    battle.deal(self, t, battle.dice.d(6, n) + battle.dice.d(per, k * cp * n) + self.m("agi") + self.gear
                                + 2 * self.tal("aggression"))
        if self.cp_target is not None and not self.cp_target.alive:
            self.cp, self.cp_target = 0, None


# =========================================================================== Mage

class Mage(Az):
    EVO_LEVEL = 3                                                     # Evocation: 3rd level
    EVO_USES = staticmethod(lambda m: 1)                              # once per short rest
    hit_die = 6
    role = "dps"
    melee = False
    weapon_user = False
    tree = "mage"

    def __init__(self, level, gear=0):
        super().__init__("Mage (fire)", level, {"str": 8, "agi": 14, "sta": 14, "int": self.primary(level), "spi": 12, "pre": 10}, gear)
        self.init_common(("int", "spi"), mana_base=8 + 2 * level, mana_ability="int")
        self.max_mana += 2 + 2 + self.pb                          # +2 base, Arcane Intellect (self), gnome Expansive Mind
        if level >= 20:
            self.max_mana += self.scores["int"]                   # Archmage
        self.mana = self.max_mana
        self.ac = (14 if level >= 10 else 13) + self.m("agi") + armor_quality(level)    # Ice Armor from 10th
        self.spell_atk = self.m("int") + self.pb
        self.dc = 8 + self.m("int") + self.pb
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.fb_cd = self.nova_cd = self.cone_cd = self.wave_cd = self.blink_cd = 0
        self.poly = None
        self.shield = 0
        self.pyro = None
        self.combust = 0

    def regen(self, battle):
        before = self.mana
        super().regen(battle)
        if self.level >= 20 and self.mana > before:               # Archmage: twice as much
            self.mana = min(self.max_mana, self.mana + (self.mana - before))

    def start_of_turn(self, battle):
        self.regen(battle)
        self.fb_cd = max(0, self.fb_cd - 1)
        self.nova_cd = max(0, self.nova_cd - 1)
        self.cone_cd = max(0, self.cone_cd - 1)
        self.wave_cd = max(0, self.wave_cd - 1)
        self.blink_cd = max(0, self.blink_cd - 1)
        t, self.pyro = self.pyro, None
        if t is not None and t.alive:                             # Pyroblast resolves (Slow Cast)
            r = self.r
            n10, n6 = ((4, 2), (7, 3), (10, 4))[r - 1]
            if self.fire_hit(battle, t, n10, 10) and t.alive:
                t.dots.append({"name": "pyro", "rounds": 2, "src": self, "dmg": lambda: battle.dice.d(6, n6)})

    def on_damaged(self, battle, amount, source):
        if self.shield and self.mana > 0:                         # Mana Shield: 2 damage per Mana
            back = min(amount, self.shield, self.mana * 2)
            self.shield -= back
            self.mana -= (back + 1) // 2
            self.hp = min(self.max_hp, self.hp + back)

    def emp(self):
        return self.m("int")                                       # Empowered Spells from 1st level

    def fire_hit(self, battle, tgt, dice_n, die, crit_mult=True, crit_range=20, cost=0):
        adv = 0
        crit_range -= self.tal("critical_mass")
        if self.combust:
            self.combust -= 1                                      # Combustion: advantage, crit on 17-20 (floor 18 in the engine)
            adv, crit_range = 1, 17
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, adv, False, crit_range)
        if hit:
            battle.deal(self, tgt, battle.dice.d(die, dice_n * (2 if crit else 1)) + self.gear + self.emp() + self.tal("fire_power"))
            if crit and self.tal("master_of_elements") and cost:
                self.mana = min(self.max_mana, self.mana + (cost if self.tal("master_of_elements") >= 2 else cost // 2))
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
        elif self.level >= 5 and on_me and self.blink_cd == 0 and self.mana >= 2 and self.hp < self.max_hp * 0.6:
            self.spend(2)                                          # Blink: out of melee reach until your next turn
            self.blink_cd = 2
            self.cond["far"] = NEXT_TURN
        elif self.level >= 7 and on_me and self.hp < self.max_hp * 0.35 and not self.shield and self.mana >= 2:
            self.spend(r)
            self.shield = 10 * r
        elif self.level >= 10 and self.ready("gem") and self.mana < self.max_mana * 0.4:
            self.use("gem")                                        # Mana Gem
            self.mana = min(self.max_mana, self.mana + d.d(6, 4 if r >= 3 else 3))
        elif self.tal("combustion") and self.ready("combustion") and (len(foes) >= 3 or any(f.boss for f in foes)):
            self.use("combustion")
            self.combust = 3
        elif self.level >= 2 and self.fb_cd == 0 and self.mana >= 1 + r + 3:
            tgt = self.focus_target(battle)
            self.spend(1 + r)
            self.fb_cd = 2
            self.fire_hit(battle, tgt, (1, 3, 5)[r - 1], 8, crit_range=20 - self.tal("incineration"), cost=1 + r)
        foes = battle.enemies_of(self)
        if not foes:
            return
        # Evocation (7th): once per long rest when nearly out of Mana in a fight.
        if (self.level >= self.EVO_LEVEL and self.mana < self.max_mana * 0.25 and len(foes) >= 1
                and self.sr_count("evocation") < self.EVO_USES(self)):
            self.use_count("evocation")                            # Evocation (sim knob: level and uses per short rest)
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
        active = self.active_foes(battle)
        # Pyroblast (talent, Slow Cast) to open on a big target
        if (self.tal("pyroblast") and self.pyro is None and battle.round <= 2 and self.mana >= 3 * (r + 1) + 6):
            big = max(active or foes, key=lambda f: f.hp)
            if big.hp > 4 * self.level + 20:
                self.spend(3 * (r + 1))
                self.pyro = big
                return
        # Cone of Cold (9th) / Blast Wave (talent) on 3+ enemies
        if self.level >= 9 and self.cone_cd == 0 and len(active) >= 3 and self.mana >= (7 if r < 3 else 9):
            self.spend(7 if r < 3 else 9)
            self.cone_cd = 2
            for f in active[:4]:
                dmg = d.d(8, 3 if r < 3 else 4)                       # Cone of Cold 3d8 / 4d8
                battle.deal(self, f, dmg // 2 if battle.save(f, "sta", self.dc) else dmg)
            return
        if self.tal("blast_wave") and self.wave_cd == 0 and len(active) >= 3 and self.mana >= 2 + 2 * r:
            self.spend(2 + 2 * r)
            self.wave_cd = 2
            for f in active[:4]:
                dmg = d.d(6, (3, 4, 5)[r - 1])                         # Blast Wave 3d6 / 4d6 / 5d6
                battle.deal(self, f, dmg // 2 if battle.save(f, "agi", self.dc) else dmg)
            return
        # Flamestrike (6th) on 3+ enemies
        if self.level >= 6 and len(active) >= 3 and self.mana >= 3 + 2 * r:
            self.spend(3 + 2 * r)
            for f in active[:4]:
                dmg = d.d(6, (3, 4, 5)[r - 1]) + self.emp()            # Flamestrike 3d6 / 4d6 / 5d6
                battle.deal(self, f, dmg // 2 if battle.save(f, "agi", self.dc) else dmg)
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        cost = 2 * r - (1 if self.tal("imp_fireball") >= 2 else 0)
        if self.mana >= cost:
            self.spend(cost)
            if (self.fire_hit(battle, tgt, 2, 10, cost=cost) if r == 1 else self.fire_hit(battle, tgt, (10, 16)[r - 2], 8, cost=cost)) and tgt.alive:
                burn_n = r * (2 if self.tal("imp_fireball") else 1)
                tgt.dots = [x for x in tgt.dots if x["name"] != "fireball"]
                tgt.dots.append({"name": "fireball", "rounds": 1, "src": self, "dmg": lambda: d.d(4, burn_n)})
            return
        if self.level >= 8 and self.mana >= 1 + r:
            self.spend(1 + r)                                      # Scorch: cheap filler
            self.fire_hit(battle, tgt, 1 + r, 6, crit_range=20 - self.tal("incineration"))
            return
        if self.signature():
            self.fire_hit(battle, tgt, 2, 10)                      # Signature Spells: Rank I Fireball, no Mana
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))


# =========================================================================== Priest

class Priest(Az):
    flow = True
    hit_die = 6
    role = "healer"
    melee = False
    weapon_user = False
    tree = "priest"

    def __init__(self, level, gear=0):
        super().__init__("Priest (holy)", level, {"str": 8, "agi": 13, "sta": 15, "int": 12, "spi": self.primary(level), "pre": 10}, gear)
        self.init_common(("spi", "pre"), mana_base=8 + 2 * level, mana_ability="spi")
        if level >= 20:
            self.max_mana += self.scores["spi"]                     # High Priest
            self.mana = self.max_mana
        self.ac = (13 if level < 9 else (15 if level < 15 else 16)) + self.m("agi") + armor_quality(level)   # Inner Fire
        self.spell_atk = self.m("spi") + self.pb + self.tal("divine_fury")
        self.dc = 8 + self.m("spi") + self.pb
        self.hs = 2 * self.tal("holy_spec") // 2 if self.tal("holy_spec") else 0
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.mb_cd = 0
        self.pending_gh = None
        self.well = 0

    def start_of_turn(self, battle):
        self.regen(battle)
        self.mb_cd = max(0, self.mb_cd - 1)
        t, self.pending_gh = self.pending_gh, None
        if t is not None and not t.dead:                           # Greater Heal resolves (Slow Cast)
            self.cure(battle, t, self.hd(battle, 12 if self.r >= 3 else 9) + self.heal_bonus())
        if self.well:                                              # Lightwell: allies below half take a charge
            for p in self.patients(battle):
                if self.well and not p.down and self.pct(p) < 0.5:
                    self.well -= 1
                    battle.heal(self, p, self.hd(battle, 4 if self.level >= 15 else 3) + self.m("spi"))

    def heal_bonus(self):
        return self.m("spi") + self.gear + self.tal("holy_spec") + 2 * self.tal("spiritual_healing")

    def hd(self, battle, n):
        """Healing dice (d8). High Priest (20th): 1s and 2s count as 3."""
        if self.level >= 20:
            return sum(max(3, battle.dice.d(8)) for _ in range(n))
        return battle.dice.d(8, n)

    def cure(self, battle, p, amt, action=True):
        battle.heal(self, p, amt)
        if action and self.tal("inspiration") and not p.down:
            p.cond["ancestral"] = NEXT_TURN

    def heal_cost(self, base):
        return max(1, base - self.tal("imp_healing"))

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
        elif self.level >= 7 and (worst.down or pct(worst) < 0.35) and self.mana >= 3 + 2 * r + 3 + 4:
            self.spend(3 + 2 * r)                                    # Flash Heal (Rank II/III)
            self.cure(battle, worst, self.hd(battle, 1 + r) + self.heal_bonus(), action=False)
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
                elif self.level >= 2 and self.mana >= self.max_mana * (0.25 if len(pats) == 1 else 0.6):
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
        hurt3 = [p for p in pats if not p.dead and (p.down or pct(p) < 0.7)]
        if self.level >= 12 and len(hurt3) >= 3 and self.mana >= (12 if r < 3 else 16):
            self.spend(12 if r < 3 else 16)                          # Prayer of Healing
            for p in pats:
                if not p.dead:
                    self.cure(battle, p, self.hd(battle, 3 if r < 3 else 5) + self.heal_bonus())
            return
        if (self.tal("lightwell") and self.ready("lightwell") and len(hurt3) >= 2 and len(foes) >= 2):
            self.use("lightwell")                                    # Lightwell
            self.spend(min(self.mana, 8))
            self.well = 5
            return
        if (self.level >= 14 and self.pending_gh is None and not worst.down and pct(worst) < 0.55
                and pct(worst) > 0.25 and deficit >= 40 and self.mana >= self.heal_cost(15)):
            self.spend(self.heal_cost(15))                           # Greater Heal (Slow Cast)
            self.pending_gh = worst
            return
        if worst.down or pct(worst) < 0.55:
            heal_n, heal_cost = (5, 7) if r < 3 else (7, 9)
            if self.level >= 6 and deficit >= 20 and self.mana >= self.heal_cost(heal_cost):
                self.spend(self.heal_cost(heal_cost))                # Heal (Rank II/III)
                self.cure(battle, worst, self.hd(battle, heal_n) + self.heal_bonus())
                return
            lh = 0 if self.signature() else self.heal_cost(3)
            if self.mana >= lh:
                self.spend(lh)                                       # Lesser Heal (Signature Spell at 18th)
                self.cure(battle, worst, self.hd(battle, 3) + self.heal_bonus())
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
        emp = self.m("spi") + (d.d(8, 4 if self.level >= 14 else 2) if self.level >= 9 else 0)   # Blessed Strikes (9th 2d8, 14th 4d8)
        keep = 0.25 if len(self.patients(battle)) == 1 else 0.6      # alone: spend Mana on damage, not reserves
        if self.level >= 7 and self.mana >= 3 + 2 * r + 6 and self.mana >= self.max_mana * keep:
            self.spend(3 + 2 * r)                                          # Holy Fire
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                n8, n6 = (4, 2) if r < 3 else (7, 3)
                battle.deal(self, tgt, d.d(8, n8 * (2 if crit else 1)) + emp + self.tal("holy_spec"))
                tgt.dots.append({"name": "holyfire", "rounds": 2, "src": self, "dmg": lambda: d.d(6, n6)})
            return
        if self.level >= 4 and self.mb_cd == 0 and self.mana >= 2 + 2 * r + 6:
            self.spend(2 + 2 * r)
            self.mb_cd = 2
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk - self.tal("divine_fury"), 0, False)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 * r * (2 if crit else 1)) + emp)
            return
        if self.mana >= max(1 + 2 * r + 6, self.max_mana * keep):
            self.spend(1 + 2 * r)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 * r * (2 if crit else 1)) + emp + self.tal("holy_spec"))   # Smite (d8s)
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
        self.ac = leather(level) + self.m("agi") + armor_quality(level)
        self.atk = self.m("agi") + self.pb + self.gear + 1               # Archery
        self.ammo = 1 if level >= 5 else 0
        self.hawk = (1 if level < 9 else (3 if level < 15 else 5)) if level >= 4 else 0
        self.crit_at = 20 - self.tal("lethal_shots") - (1 if level >= 17 else 0)   # Deadly Aim
        self.reset_fight()

    def ac_vs(self, attacker, melee):
        # Aspect of the Monkey at 2nd-3rd; from 14th, Dual Aspects keeps it up beside the Hawk.
        monkey = 1 + self.tal("imp_monkey") if (melee and (2 <= self.level < 4 or self.level >= 14)) else 0
        return self.ac + monkey

    def start_turn_bond(self, battle):
        if self.tal("spirit_bond"):
            for c in [self] + [p for p in battle.pcs if getattr(p, "owner", None) is self]:
                if c.alive and not c.down:
                    battle.heal(self, c, self.tal("spirit_bond"))

    def make_pet(self):
        L, pb = self.level, self.pb
        hp = 6 * L + 5 + self.tal("endurance") * L
        dice = 1 if L < 9 else (2 if L < 15 else 3)
        hp += L if L >= 18 else 0                                        # Pack Leader
        return HunterPet("Cat", self, hp, 13 + pb, pb + self.m("agi"), 8, dice, pb // 2 + self.tal("unleashed_fury"))

    def reset_fight(self):
        super().reset_fight()
        self.mark = None
        self.arcane_cd = self.multi_cd = 0
        self.quick = False
        self.rapid = 0

    def start_of_turn(self, battle):
        self.regen(battle)
        self.arcane_cd = max(0, self.arcane_cd - 1)
        self.multi_cd = max(0, self.multi_cd - 1)
        self.start_turn_bond(battle)
        if self.rapid:
            self.rapid -= 1

    def shoot(self, battle, tgt, extra=0):
        hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, False, self.crit_at)
        if not hit:
            return
        self._hit_turn = (battle.round, id(tgt))
        n = 2 if crit else 1
        d = battle.dice
        dmg = d.d(8, n) + self.m("agi") + self.gear + self.ammo + self.hawk + buff_bonus(self, battle) + d.d(6, extra * n)
        if self.mark is tgt and (self.level >= 11 or getattr(self, "_mark_turn", None) != battle.round):
            self._mark_turn = battle.round                            # Hunter's Mark: once per turn (every hit from 11th)
            dmg += d.d(8, 2) if self.level >= 17 else d.d(RANK_DIE[self.r])   # Hunter's Mark 1d4 / 1d6 / 1d8; 2d8 with Deadly Aim
        if self.tal("imp_hawk") and self.hawk and d.d20() >= 21 - self.tal("imp_hawk"):
            self.quick = True
        battle.deal(self, tgt, dmg)

    def take_turn(self, battle):
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        d, r = battle.dice, self.r
        eff = self.tal("efficiency")
        if self.maybe_potion(battle):
            pass
        elif self.level >= 9 and self.ready("rapid") and self.mana >= 4 and (tgt.boss or len(battle.enemies_of(self)) >= 3):
            self.use("rapid")                                       # Rapid Fire
            self.spend(4)
            self.rapid = 2
        elif self.tal("bestial_wrath") and self.ready("wrath") and self.mana >= 4 and (tgt.boss or len(battle.enemies_of(self)) >= 3):
            self.use("wrath")                                       # Bestial Wrath
            self.spend(4)
            self.cond["bestial_wrath"] = 10
        elif self.level >= 2:
            if (self.mark is None or not self.mark.alive) and self.mana >= 1:
                self.spend(1)
                self.mark = tgt
            elif tgt.hp > 15 and not any(x["name"] == "sting" for x in tgt.dots) and self.mana >= 1 + r + 2:
                self.spend(max(1, 1 + r - eff))
                hit, _, _ = battle.attack_roll(self, tgt, self.atk, 0, False)
                if hit:
                    tgt.dots.append({"name": "sting", "rounds": 4, "src": self, "dmg": lambda: d.d(6, r)})
        pet = next((p for p in battle.pcs if getattr(p, "owner", None) is self and p.alive), None)
        if self.level >= 4 and pet is not None and pet.hp < pet.max_hp * 0.35 and self.mana >= 1 + r:
            self.spend(1 + r)                                       # Mend Pet (one round of the channel)
            battle.heal(self, pet, d.d(4, 2 * r))
            return
        act = self.active_foes(battle)
        if self.level >= 14 and len(act) >= 4 and self.mana >= (5 if r < 3 else 7):
            self.spend(5 if r < 3 else 7)                           # Volley
            for f in act:
                battle.deal(self, f, d.d(6, 2 if r < 3 else 3))
            return
        n = (2 if self.level >= 5 else 1) + (1 if self.quick else 0) + (1 if self.rapid else 0)
        self.quick = False
        for i in range(n):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            foes = self.active_foes(battle)
            if i == 0 and self.level >= 6 and self.multi_cd == 0 and len(foes) >= 2 and self.mana >= 2 + r:
                self.spend(max(1, 2 + r - eff))
                self.multi_cd = 2
                for f in foes[:2]:
                    self.shoot(battle, f)
            elif i == 0 and self.level >= 2 and (self.arcane_cd == 0 or self.tal("imp_arcane_shot")) and self.mana >= 1 + r:
                self.spend(max(1, 1 + r - eff))
                self.arcane_cd = 2
                self.shoot(battle, tgt, extra=r)
            else:
                self.shoot(battle, tgt)


# =========================================================================== Warlock

class Warlock(Az):
    hit_die = 6
    role = "dps"
    melee = False
    weapon_user = False
    tree = "warlock"

    def __init__(self, level, gear=0, solo=False):
        super().__init__("Warlock (affliction)", level, {"str": 8, "agi": 13, "sta": 15, "int": self.primary(level), "spi": 12, "pre": 10}, gear)
        self.init_common(("int", "spi"), mana_base=8 + 2 * level, mana_ability="int")
        if level >= 20:
            self.max_mana += self.scores["int"]                     # Lord of Demons
            self.mana = self.max_mana
        if self.tal("demonic_embrace"):
            self.max_hp += level
            self.hp = self.max_hp
        self.ac = (14 if level >= 7 else 12) + self.m("agi") + armor_quality(level)
        self.spell_atk = self.m("int") + self.pb
        self.dc = 8 + self.m("int") + self.pb + self.tal("suppression")
        self.solo = solo
        self.reset_fight()

    def make_pet(self):
        L, pb, r = self.level, self.pb, self.r
        lod = L if L >= 20 else 0                                    # Lord of Demons: +L HP, +1d8 (approximated as +4.5)
        bonus = pb + (4 if L >= 20 else 0)
        if self.solo and L >= 4:
            return Pet("Voidwalker", self, 8 * L + 5 + lod, 13 + pb, self.spell_atk, (8, 12, 8)[r - 1], (1, 1, 2)[r - 1], bonus)
        return Pet("Imp", self, 3 * L + 2 + lod, 12 + pb, self.spell_atk, 10, r, bonus, melee=False)

    def blood_pact(self):
        return self.pb + 1 if not (self.solo and self.level >= 4) else 0      # Imp kept in a party for Blood Pact

    def reset_fight(self):
        super().reset_fight()
        self.fear_t = None
        self.fears = 0
        self.trance = False
        self.soulfire = None
        self.infernal = 0

    def short_rest(self, dice):
        super().short_rest(dice)

    def start_of_turn(self, battle):
        self.regen(battle)
        d = battle.dice
        if self.tal("nightfall") and not self.trance:
            for f in battle.enemies_of(self):
                if any(x["name"] in ("corruption",) for x in f.dots) and d.d20() >= 21 - self.tal("nightfall"):
                    self.trance = True                              # Shadow Trance
                    break
        t, self.soulfire = self.soulfire, None
        if t is not None and t.alive:                               # Soul Fire resolves (Slow Cast)
            hit, crit, _ = battle.attack_roll(self, t, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, t, d.d(10, 10 * (2 if crit else 1)))
        if self.infernal > 0:                                       # the Infernal fights while you concentrate
            foes = self.active_foes(battle) or battle.enemies_of(self)
            if foes:
                f = foes[0]
                battle.deal(self, f, d.d(6, 2), dot=True)          # Immolation Aura
                if f.alive:
                    hit, crit, _ = battle.attack_roll(self, f, self.spell_atk, 0, True)
                    if hit:
                        battle.deal(self, f, d.d(10, 3 * (2 if crit else 1)) + self.pb)

    def bolt(self, battle, tgt, free_rank1=False):
        d, r = battle.dice, self.r
        n = 2 if free_rank1 else (2, 5, 9)[r - 1]                      # Shadow Bolt 2d6 / 5d6 / 9d6
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, n * (2 if crit else 1)) + self.gear + self.m("int") + self.tal("shadow_mastery"))

    def has(self, t, name):
        return any(x["name"] == name for x in t.dots)

    def _siphon(self, battle, amt):
        battle.heal(self, self, amt)
        return amt

    def corruption(self, battle, tgt):
        self.spend(1 + self.r)
        r = self.r
        k = (1, 3, 5)[r - 1]                                         # Corruption 1d6 / 3d6 / 5d6
        fel = self.m("int") if self.level >= 9 else 0                # Fel Potency (9th): +Int to each tick
        tgt.dots.append({"name": "corruption", "rounds": 4, "src": self, "dmg": lambda: battle.dice.d(6, k) + fel})

    def take_turn(self, battle):
        d, r = battle.dice, self.r
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        if self.maybe_potion(battle):
            pass
        elif self.level >= 14 and self.ready("coil") and (self.hp < self.max_hp * 0.5 or tgt.boss) and self.mana >= 8:
            self.use("coil")                                        # Death Coil
            self.spend(8)
            dmg = d.d(8, 6)
            dealt = battle.deal(self, tgt, dmg // 2 if battle.save(tgt, "spi", self.dc) else dmg)
            battle.heal(self, self, dealt)
        elif self.level >= 2 and self.mana < 1 + 2 * r and self.hp > self.max_hp * 0.4:
            n = min(2 * self.pb, self.hp - int(self.max_hp * 0.4))   # Life Tap first when Shadow Bolt is out of reach
            self.hp -= n
            self.mana = min(self.max_mana, self.mana + n + self.tal("imp_tap"))
        elif self.trance and self.mana >= 1 + 2 * r:
            self.trance = False                                     # Shadow Trance: Shadow Bolt as a bonus action
            self.spend(1 + 2 * r)
            self.bolt(battle, tgt)
        else:
            if self.level >= 3 and tgt.hp > 12 and not self.has(tgt, "agony") and self.mana >= 1 + r:
                self.spend(1 + r)
                fel = self.m("int") if self.level >= 9 else 0        # Fel Potency (9th)
                tgt.dots.append({"name": "agony", "rounds": 5, "src": self, "dmg": lambda: d.d(4, r) + fel})
            elif self.tal("imp_corruption") and tgt.hp > 12 and not self.has(tgt, "corruption") and self.mana >= 1 + r:
                self.corruption(battle, tgt)
            elif self.tal("siphon_life") and tgt.hp > 15 and not self.has(tgt, "siphon") and self.mana >= 2 + r + 3:
                self.spend(2 + r)                                   # Siphon Life
                me = self
                tgt.dots.append({"name": "siphon", "rounds": 3, "src": self,
                                 "dmg": lambda: me._siphon(battle, d.d(6, r))})
            elif self.level >= 2 and self.mana < 2 * (1 + 2 * r) and self.hp > self.max_hp * 0.4:
                n = min(2 * self.pb, self.hp - int(self.max_hp * 0.4))   # Life Tap: 1 hit point per Mana
                if n > 0:
                    self.hp -= n
                    self.mana = min(self.max_mana, self.mana + n + self.tal("imp_tap"))
            if self.tal("dark_pact") and self.mana < 6:
                pet = next((p for p in battle.pcs if getattr(p, "owner", None) is self and p.alive), None)
                if pet:
                    n = min(2 * self.pb, (pet.hp - 1) // 2)
                    if n > 0:                                       # Dark Pact (same turn as Life Tap)
                        pet.hp -= 2 * n
                        self.mana = min(self.max_mana, self.mana + n)
        foes = battle.enemies_of(self)
        if not foes:
            return
        tgt = self.focus_target(battle)
        if self.level >= 2 and not self.tal("imp_corruption") and tgt.hp > 12 and not self.has(tgt, "corruption") and self.mana >= 1 + r:
            self.corruption(battle, tgt)
            return
        if (self.level >= 3 and len(foes) >= 2 and self.mana >= 3
                and (self.fear_t is None or not self.fear_t.alive or "feared_wl" not in self.fear_t.cond)):
            cand = [f for f in foes if f is not tgt and not f.boss and f.taunted_by is None]
            if cand:
                f = max(cand, key=lambda x: x.hp)
                self.spend(3)
                if not battle.save(f, "spi", self.dc):
                    f.cond["feared_wl"] = 3                                  # Fear: 3 rounds, no repeat save
                    f.cond_dc["feared_wl"] = self.dc
                    self.fear_t = f
                return
        shards = getattr(self, "shards", 0)
        if self.level >= 17 and self.lr_ready("inferno") and shards and self.mana >= 12 and (tgt.boss or len(foes) >= 3):
            self.lr_use("inferno")                                   # Inferno
            self.shards = shards - 1
            self.spend(12)
            for f in self.active_foes(battle)[:3] or foes[:1]:
                dmg = d.d(10, 8)
                if battle.save(f, "sta", self.dc):
                    battle.deal(self, f, dmg // 2)
                else:
                    battle.deal(self, f, dmg)
                    if f.alive:
                        f.cond["stunned"] = NEXT_TURN
            self.infernal = 10
            return
        if self.level >= 16 and shards and self.soulfire is None and tgt.boss and self.mana >= 10:
            self.shards = shards - 1
            self.spend(10)                                           # Soul Fire (Slow Cast)
            self.soulfire = tgt
            return
        if self.level >= 7 and len(self.active_foes(battle)) >= 4 and self.mana >= 2 + 2 * r:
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
            self.bolt(battle, tgt)
            return
        if self.signature():
            self.bolt(battle, tgt, free_rank1=True)                  # Signature Spells: Rank I Shadow Bolt, no Mana
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))


# =========================================================================== Paladin

class Paladin(Az):
    LOH_MULT = 2                                                      # Lay on Hands: 2 x level
    FLASH_ACTION = True                                               # Flash of Light takes an action
    HL_LESS = 1                                                       # Holy Light: 1d8 / 2d8 / 3d8
    hit_die = 10
    role = "dps"
    tree = "paladin"

    def __init__(self, level, gear=0):
        super().__init__("Paladin (retribution)", level, {"str": self.primary(level), "agi": 12, "sta": 13, "int": 10, "spi": 15, "pre": 8}, gear)
        self.init_common(("spi", "pre"), mana_base=max(3, level), mana_ability="spi")  # Base - 6, minimum 3
        if level >= 20:
            self.max_mana += self.scores["spi"]                     # Avatar of the Light
            self.mana = self.max_mana
        self.ac = heavy_armor(level) + armor_quality(level)
        self.atk = self.m("str") + self.pb + self.gear
        self.dc = 8 + self.m("spi") + self.pb
        self.reset_fight()

    def ac_vs(self, attacker, melee):
        return self.ac + (1 if melee and self.tal("deflection") else 0)

    def reset_fight(self):
        super().reset_fight()
        self.seal = False
        self.judge_cd = 0
        self.veng = None

    def modify_damage(self, battle, amount, source, dot):
        if "divine_shield" in self.cond:
            return 0
        return amount

    def start_of_turn(self, battle):
        self.regen(battle)
        self.judge_cd = max(0, self.judge_cd - 1)
        t = getattr(self, "pending_hl", None)
        self.pending_hl = None
        if t is not None and not t.dead:
            battle.heal(self, t, battle.dice.d(8, 1 + self.r - self.HL_LESS) + self.m("spi"))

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
        elif self.level >= 12 and self.lr_ready("bubble") and self.hp < self.max_hp * 0.25 and self.mana >= 5:
            self.lr_use("bubble")                                     # Divine Shield
            self.spend(5)
            self.cond["divine_shield"] = NEXT_TURN
        elif self.level >= 2 and self.ready("dp") and self.hp < self.max_hp * 0.3 and self.mana >= 3:
            self.use("dp")                                            # Divine Protection: once per short rest
            self.spend(3)
            self.cond["resist_all"] = NEXT_TURN
        elif self.level >= 7 and self.pct(worst) < 0.4 and self.mana >= 1 + r and not self.FLASH_ACTION:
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
            battle.deal(self, tgt, d.d(6, 1 + r) + (d.d(8, 2) if self.level >= 20 else 0))   # Judgement of Righteousness
        else:
            self.maybe_potion(battle)
        if self.level >= 6 and self.lr_ready("loh") and worst.down:
            self.lr_use("loh")
            self.mana = 0
            battle.heal(self, worst, self.LOH_MULT * self.level)
            return
        if self.FLASH_ACTION and self.level >= 7 and self.pct(worst) < 0.4 and self.mana >= 1 + r:
            self.spend(1 + r)                                         # Flash of Light (Action)
            battle.heal(self, worst, d.d(8, r) + self.m("spi"))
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
                dmg = d.d(6, 4 if crit else 2) + self.m("str") + self.gear + buff_bonus(self, battle) + self.tal("two_hand_spec")
                if self.veng is not None and battle.round - self.veng <= 1:
                    dmg += 2 * self.tal("vengeance")                   # Vengeance
                if crit and self.tal("vengeance"):
                    self.veng = battle.round
                if self.level >= 9 and not getattr(self, "NO_STRIKES", False):
                    hs_n = 3 if self.level >= 20 else (2 if self.level >= 14 else 1)
                    dmg += d.d(8, hs_n * (2 if crit else 1))                         # Holy Strikes 1d8 / 2d8 (14th) / 3d8 (20th)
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
    STONESKIN = True                   # healer keeps Stoneskin (damage reduction) instead of Strength of Earth
    flow = True
    hit_die = 8
    role = "healer"
    melee = False                     # healers stand back from the front line
    tree = "shaman"

    def __init__(self, level, gear=0):
        super().__init__("Shaman (restoration)", level, {"str": 13, "agi": 12, "sta": 15, "int": 10, "spi": self.primary(level), "pre": 8}, gear)
        self.init_common(("sta", "spi"), mana_base=8 + 2 * level, mana_ability="spi")
        if level >= 20:
            self.max_mana += self.scores["spi"]                     # Farseer
            self.mana = self.max_mana
        # Leather, chain shirt (3rd), brigandine (5th), heavy mail (9th); Agility max +2; shield +2
        self.ac = (11 if level < 3 else (13 if level < 5 else (14 if level < 9 else 15))) + mod(12) + 2 + armor_quality(level)
        self.spell_atk = self.m("spi") + self.pb + self.tal("natures_guidance")
        self.dc = 8 + self.m("spi") + self.pb
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.totem_round = 0
        self.shock_cd = 0
        self.lshield = 3 if self.level >= 3 else 0
        self.searing = False
        self.stream = False
        self.tide = 0
        self.cl_cd = 0

    def on_death(self, battle):
        if self.level >= 10 and self.lr_ready("reincarnation"):
            self.lr_use("reincarnation")                             # Reincarnation
            self.hp = max(1, self.max_hp // 4)
            self.mana = max(self.mana, self.max_mana // 4)
            return True
        return super().on_death(battle)

    def start_of_turn(self, battle):
        self.regen(battle)
        self.shock_cd = max(0, self.shock_cd - 1)
        self.cl_cd = max(0, self.cl_cd - 1)
        d = battle.dice
        if self.tide:
            self.tide -= 1                                           # Mana Tide Totem
            for p in self.patients(battle):
                if p.uses_mana if hasattr(p, "uses_mana") else False:
                    p.mana = min(p.max_mana, p.mana + d.d(6, 3 if self.level >= 11 else 2))
        if self.searing:
            foes = self.active_foes(battle)
            if foes:
                hit, crit, _ = battle.attack_roll(self, foes[0], self.spell_atk, 0, False)
                if hit:
                    battle.deal(self, foes[0], d.d(6, self.r * (2 if crit else 1)))
        if self.stream:
            for p in self.patients(battle):
                if not p.down:
                    battle.heal(self, p, (1, 2, 4)[self.r - 1] + self.tal("restorative_totems"))   # Healing Stream 1 / 2 / 4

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
        per_action = 4 if self.level >= 17 else (3 if self.level >= 13 else (2 if self.level >= 5 else 1))
        wanted = []
        wanted.append("earth")
        if self.level >= 4:
            wanted.append("fire")
        if self.level >= 7:
            wanted.append("water")
        if self.level >= 14 and False:
            wanted.append("air")                                     # Grace of Air no longer gives AC
        placed = getattr(self, "_placed", set())
        todo = [w for w in wanted if w not in placed][:per_action]
        for w in todo:
            self.spend(max(1, self.r - tf))
            placed.add(w)
            if w == "air":
                for p in pats:
                    p.cond["grace_air"] = 99                         # Grace of Air: +1 AC
            elif w == "earth":
                if self.level >= 4 and not self.STONESKIN:
                    for p in pats:
                        set_buff(p, "strength_earth", RANK_DIE[self.r], 99)
                else:
                    for p in pats:
                        p.flat_reduction = 1                                # Stoneskin: 1 at every rank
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
        if (self.tal("natures_swiftness") and self.ready("ns") and (worst.down or self.pct(worst) < 0.25)
                and self.mana >= 1 + 2 * r):
            self.use("ns")                                           # Nature's Swiftness: instant Healing Wave
            self.spend(max(1, 1 + 2 * r - self.tal("tidal_focus")))
            battle.heal(self, worst, d.d(8, 3 if r == 1 else 2 * r) + self.m("spi") + self.tal("imp_hw") + 2 * self.tal("purification"))
        elif self.level >= 7 and (worst.down or self.pct(worst) < 0.35) and self.mana >= 2 + 2 * r:
            self.spend(2 + 2 * r)                                    # Lesser Healing Wave (Rank II/III)
            battle.heal(self, worst, d.d(8, 1 + r) + self.m("spi") + 2 * self.tal("purification"))
        elif self.tal("mana_tide") and self.ready("tide") and self.mana < self.max_mana * 0.35:
            self.use("tide")
            self.spend(2)
            self.tide = 3
        elif not self.place_totems(battle):
            self.maybe_potion(battle)
        foes = battle.enemies_of(self)
        if not foes:
            return
        pats = self.patients(battle)
        worst = min(pats, key=self.pct)
        hurt = sorted([p for p in pats if p.down or self.pct(p) < 0.7], key=self.pct)
        ch_cost = (10 if r < 3 else 12) - self.tal("tidal_focus")
        if self.level >= 10 and len(hurt) >= 2 and self.mana >= ch_cost:
            self.spend(ch_cost)                                      # Chain Heal (10th): 5d8, Rank III 6d8
            amt = d.d(8, 5 if r < 3 else 6) + self.m("spi") + 2 * self.tal("purification")
            for i, p in enumerate(hurt[:3]):
                battle.heal(self, p, amt if i == 0 else amt // 2)
            if self.tal("ancestral_healing") and not hurt[0].down:
                hurt[0].cond["ancestral"] = NEXT_TURN
            return
        cost = max(1, 1 + 2 * r - self.tal("tidal_focus"))
        if self.signature() and self.mana < cost:
            cost = 0                                                 # Signature Spells: Rank I Healing Wave
        if (worst.down or self.pct(worst) < 0.55) and self.mana >= cost:
            self.spend(cost)
            n = 3 if (r == 1 or cost == 0) else 2 * r
            battle.heal(self, worst, d.d(8, n) + self.m("spi") + self.tal("imp_hw") + 2 * self.tal("purification"))
            if self.tal("ancestral_healing") and not worst.down:
                worst.cond["ancestral"] = NEXT_TURN
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        crit_at = 19 if self.tal("tidal_mastery") else 20
        act = self.active_foes(battle)
        if self.level >= 11 and self.cl_cd == 0 and len(act) >= 2 and self.mana >= max(10 + 6, self.max_mana * 0.6):
            self.spend(10)                                           # Chain Lightning (Rank III)
            self.cl_cd = 2
            for f in act[:3]:
                hit, crit, _ = battle.attack_roll(self, f, self.spell_atk, 0, False, crit_at)
                if hit:
                    battle.deal(self, f, d.d(8, 4 * (2 if crit else 1)))
            return
        if self.mana >= max(1 + 2 * r + 6, self.max_mana * 0.6):
            self.spend(1 + 2 * r)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False, crit_at)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 * r * (2 if crit else 1)))
            return
        wf_used = False
        for _ in range(2 if self.level >= 6 else 1):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            hit, crit, _ = battle.attack_roll(self, tgt, self.m("str") + self.pb + self.tal("natures_guidance"), 0, True)
            if hit:
                imbue = d.d(4 + 2 * (r - 1)) if self.level < 10 else 0      # Rockbiter until Windfury Weapon
                battle.deal(self, tgt, d.d(6, 2 if crit else 1) + self.m("str") + imbue + buff_bonus(self, battle))
                if self.level >= 10 and not wf_used and d.d(6) >= 5 and tgt.alive:
                    wf_used = True                                   # Windfury Weapon: one extra attack, +1d6
                    hit, crit, _ = battle.attack_roll(self, tgt, self.m("str") + self.pb, 0, True)
                    if hit:
                        battle.deal(self, tgt, d.d(6, 2 if crit else 1) + d.d(6) + self.m("str"))


# =========================================================================== Druid

class Druid(Az):
    BEAR_SAP = True
    DIRE_AC = 20   # Dire Bear Form (Chapter 4, Druid): AC
    DIRE_HP = 4    # Dire Bear Form: extra hit points per druid level (raised from 3: tools/sim/dire_check.py)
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
        self.base_ac = leather(level) + self.m("agi")
        self.ac = self.base_ac
        self.spell_atk = self.m("spi") + self.pb
        self.atk = self.m("spi") + self.pb + self.gear              # natural weapons use Spirit
        self.dc = 8 + self.m("spi") + self.pb
        self.normal_max = self.max_hp
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.shifted = False
        self._prowl = None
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

    def modify_damage(self, battle, amount, source, dot):
        if "barkskin" in self.cond:
            return amount - self.pb
        return amount

    def on_damaged(self, battle, amount, source):
        if self.form == "bear" and self.shifted and source is not None:
            key = (battle.round, id(source))
            if self.rage_events.get(key, 0) < 1:
                self.rage_events[key] = 1
                self.rage = min(10, self.rage + 1)

    def shift(self, battle):
        self.shifted = True
        if self.level < 20:
            self.spend(2)                                            # Archdruid: shifting is free
        if self.tal("leader_of_pack"):
            for p in battle.allies_of(self):
                if p is self or getattr(p, "melee", False):
                    p.cond["lotp"] = 99                              # Leader of the Pack: you and melee allies within 10 ft
        if self.form == "bear":
            dire = self.level >= 14
            q = armor_quality(self.level)                            # magic armor bonuses still apply in forms
            bear = Druid.DIRE_AC if dire else (20 if self.level >= 9 else (19 if self.level >= 5 else 18))   # Bear 18/19/20, Dire Bear (chapter value)
            self.ac = (max(bear, self.base_ac + (4 if dire else 3)) + q + getattr(self, "_buff_ac", 0) + self.tal("thick_hide")
                       + (1 if self.level >= 20 else 0))             # Archdruid: +1 AC in Bear Form
            extra = ((Druid.DIRE_HP if dire else 3) * self.level + self.tal("heart_of_wild") * self.level
                     + (self.level if self.level >= 20 else 0))       # Bear +3 x level; Dire Bear (chapter value)
            self.max_hp += extra
            self.hp += extra
            self.rage = 4 if self.level >= 20 else 1
        else:
            cat = 18 if self.level >= 14 else (17 if self.level >= 9 else 16)    # Cat 16 / 17 (9th) / 18 (14th)
            self.ac = max(cat + armor_quality(self.level), self.base_ac) + getattr(self, "_buff_ac", 0) + self.tal("thick_hide")
            self.max_hp += 2 * self.level
            self.hp += 2 * self.level
            # Shifted before the fight: Energy is full when you roll initiative (as for rogues).
            self.energy = 10 if battle.round <= 1 else (6 if self.level >= 20 else 0)

    def unshift(self):
        """Leave the form (free): lose the form's extra hit points and AC."""
        if not self.shifted:
            return
        self.shifted = False
        self.max_hp = self.normal_max + getattr(self, "_buff_hp", 0)
        self.hp = min(self.hp, self.max_hp)
        self.ac = self.base_ac + getattr(self, "_buff_ac", 0)

    def take_turn(self, battle):
        foes = battle.enemies_of(self)
        if not foes:
            return
        dead = [p for p in battle.pcs if p.dead and not getattr(p, "is_pet", False) and p is not self]
        if dead and self.level >= 7 and self.lr_ready("rebirth") and self.mana >= 8:
            self.lr_use("rebirth")                                   # Rebirth: leave the form and raise an ally
            self.unshift()
            self.spend(8)
            p = dead[0]
            p.dead = p.down = False
            p.hp = max(1, p.max_hp // 4)
            if getattr(p, "uses_mana", False):
                p.mana = max(p.mana, p.max_mana // 4)
            self._reshift = True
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
        flat = 0
        if self.form == "cat":
            flat = self.tal("predatory_strikes") + self.tal("heart_of_wild")
            if crit and self.tal("blood_frenzy"):
                self._bonus_cp = 1
        elif crit and self.tal("primal_fury"):
            self.rage = min(10, self.rage + 2)
        dmg = battle.dice.d(die, n) + self.m("spi") + self.gear + buff_bonus(self, battle) + battle.dice.d(extra_die, extra_dice * n) + flat
        if self.form == "bear" and self.BEAR_SAP:
            tgt.cond["sapped"] = NEXT_TURN                            # bear claws: Sap mastery
        if "tf" in self.cond:
            dmg += battle.dice.d(RANK_DIE[self.tr])                   # Tiger's Fury
        battle.deal(self, tgt, dmg)
        return True, crit

    def bear_turn(self, battle, foes):
        d = battle.dice
        if not self.shifted:
            self.shift(battle)                                       # shifted before the fight: no action used
        if True:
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
            elif self.level >= 10 and self.ready("frenzied") and self.hp < self.max_hp * 0.4 and self.rage >= 2:
                self.use("frenzied")                                 # Frenzied Regeneration
                n, self.rage = self.rage, 0
                battle.heal(self, self, d.d(8 if self.tr >= 3 else 6, n))
            elif (self.level >= 15 and self.ready("barkskin") and self.hp < self.max_hp * 0.5 and self.mana >= 2
                  and len(battle.enemies_of(self)) >= 2):
                self.use("barkskin")                                 # Barkskin
                self.spend(2)
                self.cond["barkskin"] = NEXT_TURN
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
                    self.claw_hit(battle, f, 8, extra_dice=self.tal("savage_fury"), extra_die=8)
                continue
            maul = self.rage >= 3 - self.tal("ferocity")
            hit, crit = self.claw_hit(battle, tgt, 8,
                                      extra_dice=(self.tr + self.tal("savage_fury")) if maul else 0, extra_die=8)
            if hit:
                if self.rage >= 3 - self.tal("ferocity"):
                    self.rage -= max(0, 1 - self.tal("ferocity"))    # Maul
                self.rage = min(10, self.rage + 1)

    def cat_turn(self, battle, foes):
        d = battle.dice
        if not self.shifted:
            self.shift(battle)
        if getattr(self, "_prowl", None) is None:
            self._prowl = battle.dice.chance(0.5)                    # Prowl: hidden at the start of half the fights
        if self._prowl and self.level >= 10 and self.energy >= 6:
            self._prowl = False
            t0 = self.focus_target(battle)
            if t0 is not None and not t0.boss:
                self.energy -= 6                                     # Pounce: stun and bleed, 2 Combo Points
                hit, _, _ = battle.attack_roll(self, t0, self.atk, 1, True)
                if hit and not battle.save(t0, "sta", self.dc):
                    t0.cond["stunned"] = NEXT_TURN
                t0.dots.append({"name": "pounce", "rounds": 2, "src": self, "dmg": lambda: d.d(4)})
                self.cp, self.cp_target = 2, t0
        self._prowl = False
        on_me = [f for f in foes if getattr(f, "_last_target", None) is self]
        if self.level >= 6 and on_me and self.hp < self.max_hp * 0.55 and self.energy >= 2 + 4:
            self.energy -= 2                                         # Cower (as Feint)
            for f in on_me:
                f.cond["slowed_attack"] = NEXT_TURN
        if (self.level >= 15 and self.ready("barkskin") and self.hp < self.max_hp * 0.5 and self.mana >= 2
                and any(getattr(f, "_last_target", None) is self for f in foes)):
            self.use("barkskin")                                     # Barkskin works in any form
            self.spend(2)
            self.cond["barkskin"] = NEXT_TURN
        builder = False
        for _ in range(2 if self.level >= 5 else 1):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            cost = 4 - self.tal("ferocity")
            ally_adj = any(p.melee and p is not self for p in battle.alive("pc"))
            shred_cost = 6 - 2 * self.tal("imp_shred")
            if not builder and self.level >= 6 and ally_adj and self.energy >= shred_cost:
                builder = True
                self.energy -= shred_cost                            # Shred
                hit, crit = self.claw_hit(battle, tgt, 8, extra_dice=2 * self.tr)
            elif (not builder and self.level >= 6 and self.energy >= cost and tgt.hp > 15
                  and not any(x["name"] == "rake" for x in tgt.dots)):
                builder = True
                self.energy -= cost                                  # Rake
                hit, crit = self.claw_hit(battle, tgt, 8, extra_dice=self.tr + self.tal("savage_fury"), extra_die=4)
                if hit:
                    k = self.tr
                    tgt.dots.append({"name": "rake", "rounds": 3, "src": self, "dmg": lambda: d.d(4, k)})
            elif not builder and self.energy >= cost:
                builder = True
                self.energy -= cost                                  # Claw
                hit, crit = self.claw_hit(battle, tgt, 8, extra_dice=self.tr + self.tal("savage_fury"))
            else:
                hit, crit = self.claw_hit(battle, tgt, 8)
                continue
            if hit:
                if self.cp_target is not tgt:
                    self.cp, self.cp_target = 0, tgt
                self.cp = min(5, self.cp + 1 + self.__dict__.pop("_bonus_cp", 0))
        tgt = self.focus_target(battle)
        if tgt is not None:                                          # extra claw (Nick-like), no modifier
            hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, True, 19 if self.tal("sharpened_claws") else 20)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 if crit else 1) + (d.d(4) if "tf" in self.cond else 0))
        t = self.cp_target
        if t is not None and t.alive and self.energy >= 3 and (self.cp >= 3 or t.hp <= self.cp * 3.5 * self.tr + 6) and self.cp:
            cp, self.cp = self.cp, 0
            self.energy -= 3                                         # Ferocious Bite
            hit, crit, _ = battle.attack_roll(self, t, self.atk, 0, True)
            if hit:
                per = (6, 8, 10)[self.tr - 1]                        # Ferocious Bite 1d6 / 1d8 / 1d10 per point
                battle.deal(self, t, d.d(6, 2 if crit else 1) + d.d(per, cp * (2 if crit else 1)) + self.m("spi") + self.gear)
        elif self.level >= 4 and self.energy >= 3 and "tf" not in self.cond:
            self.energy -= 3
            self.cond["tf"] = NEXT_TURN
