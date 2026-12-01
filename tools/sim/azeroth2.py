"""Heroes of Azeroth classes, second batch, levels 1-5: Hunter (Beast Mastery), Warlock (Affliction),
Paladin (Retribution), Shaman (Restoration), Druid (Feral: caster at 1-3, Bear tank from 4).
Pets are combatants on the characters' side (`is_pet`). Rules follow chapters/04-classes/*.md."""
from __future__ import annotations

from azeroth import battle_shout_bonus, spell_rank
from engine import Battle, Combatant
from pcs import NEXT_TURN, PC, mod


# =========================================================================== pets

class Pet(Combatant):
    side = "pc"
    is_pet = True
    role = "pet"

    def __init__(self, name, owner, hp, ac, atk, die, n_dice, bonus, melee=True):
        super().__init__(name, owner.level)
        self.owner, self.max_hp, self.hp, self.ac = owner, hp, hp, ac
        self.atk, self.die, self.n_dice, self.bonus, self.melee = atk, die, n_dice, bonus, melee
        self.saves = {k: owner.pb for k in self.saves}

    def take_turn(self, battle):
        tgt = self.owner.focus_target(battle) if not self.owner.dead else None
        if tgt is None:
            foes = battle.enemies_of(self)
            tgt = foes[0] if foes else None
        if tgt is None:
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, self.melee)
        if hit:
            battle.deal(self, tgt, battle.dice.d(self.die, self.n_dice * (2 if crit else 1)) + self.bonus
                        + (1 if getattr(self, "command", 0) else 0))


# =========================================================================== Hunter

class Hunter(PC):
    hit_die = 8
    role = "dps"
    melee = False

    def __init__(self, level, gear=0):
        agi = 19 if level >= 4 else 17
        super().__init__("Hunter (beast mastery)", level, {"str": 12, "agi": agi, "sta": 15, "int": 10, "spi": 13, "pre": 8}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["agi"] += self.pb; self.saves["spi"] += self.pb
        self.r = spell_rank(level)
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.endurance = min(2, pts)
        self.imp_hawk = 2 if pts >= 4 else 0
        self.ac = 11 + self.m("agi")
        self.max_mana = 5 + level + self.m("spi")
        self.mana = self.max_mana
        self.atk = self.m("agi") + self.pb + self.gear + 2            # Archery
        self.ammo = 1 if level >= 5 else 0
        self.hawk = (1 if self.r == 1 else 2) if level >= 4 else 0
        self.reset_fight()

    def make_pet(self):
        if self.level < 3:
            return None
        L, pb = self.level, self.pb
        hp = 7 * L + 5 + self.endurance * L
        return Pet("Cat", self, hp, 13 + pb, pb + self.m("agi"), 8, self.r, pb)

    def reset_fight(self):
        super().reset_fight()
        self.mark = None
        self.arcane_cd = 0
        self.quick = False

    def short_rest(self, dice):
        super().short_rest(dice)
        self.mana = self.max_mana

    def start_of_turn(self, battle):
        self.arcane_cd = max(0, self.arcane_cd - 1)
        if not getattr(self, "_spent", False):
            self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
        self._spent = False

    def spend(self, n):
        self.mana -= n
        self._spent = True

    def shoot(self, battle, tgt, extra_dice=0):
        hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, False)
        if not hit:
            return
        n = 2 if crit else 1
        dmg = battle.dice.d(8, n) + self.m("agi") + self.gear + self.ammo + self.hawk + battle_shout_bonus(self, battle)
        if self.mark is tgt:
            dmg += battle.dice.d(4)
        if extra_dice:
            dmg += battle.dice.d(6, extra_dice * n)
        if self.imp_hawk and battle.dice.d20() >= 19:
            self.quick = True
        battle.deal(self, tgt, dmg)

    def take_turn(self, battle):
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        d = battle.dice
        if not self.maybe_potion(battle) and self.level >= 2:
            if (self.mark is None or not self.mark.alive) and self.mana >= 1:
                self.spend(1)
                self.mark = tgt
            elif tgt.hp > 15 and not any(x["name"] == "sting" for x in tgt.dots) and self.mana >= 1 + self.r + 2:
                self.spend(1 + self.r)
                hit, _, _ = battle.attack_roll(self, tgt, self.atk, 0, False)
                if hit:
                    r = self.r
                    tgt.dots.append({"name": "sting", "rounds": 4, "src": self, "dmg": lambda: d.d(6, r)})
        n = (2 if self.level >= 5 else 1) + (1 if self.quick else 0)
        self.quick = False
        for i in range(n):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            if i == 0 and self.level >= 2 and self.arcane_cd == 0 and self.mana >= 1 + self.r:
                self.spend(1 + self.r)
                self.arcane_cd = 2
                self.shoot(battle, tgt, extra_dice=self.r)
            else:
                self.shoot(battle, tgt)


# =========================================================================== Warlock

class Warlock(PC):
    hit_die = 6
    role = "dps"
    melee = False

    def __init__(self, level, gear=0, solo=False):
        i = 19 if level >= 4 else 17
        super().__init__("Warlock (affliction)", level, {"str": 8, "agi": 13, "sta": 15, "int": i, "spi": 12, "pre": 10}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["int"] += self.pb; self.saves["spi"] += self.pb
        self.r = spell_rank(level)
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.imp_corr = pts >= 1
        self.supp = 1 if pts >= 2 else 0
        self.imp_tap = 1 if pts >= 4 else 0
        self.ac = 12 + self.m("agi")
        self.max_mana = 8 + 2 * level + self.m("int")
        self.mana = self.max_mana
        self.spell_atk = self.m("int") + self.pb
        self.dc = 8 + self.m("int") + self.pb + self.supp
        self.solo = solo
        self.reset_fight()

    def make_pet(self):
        L, pb = self.level, self.pb
        if self.solo and L >= 4:                                     # Voidwalker
            return Pet("Voidwalker", self, 8 * L + 5, 13 + pb, self.spell_atk, 8, self.r, pb)
        return Pet("Imp", self, 3 * L + 2, 12 + pb, self.spell_atk, 10, self.r, pb, melee=False)

    def blood_pact(self) -> int:
        return 0 if (self.solo and self.level >= 4) else 2 * self.pb

    def reset_fight(self):
        super().reset_fight()
        self.fear_t = None

    def short_rest(self, dice):
        super().short_rest(dice)
        self.mana = self.max_mana

    def start_of_turn(self, battle):
        if not getattr(self, "_spent", False):
            self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
        self._spent = False

    def spend(self, n):
        self.mana -= n
        self._spent = True

    def has(self, t, name):
        return any(x["name"] == name for x in t.dots)

    def corruption(self, battle, tgt):
        self.spend(1 + self.r)
        r = self.r
        tgt.dots.append({"name": "corruption", "rounds": 4, "src": self, "dmg": lambda: battle.dice.d(6, r)})

    def take_turn(self, battle):
        d = battle.dice
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        # Bonus action
        if not self.maybe_potion(battle):
            if self.level >= 3 and tgt.hp > 12 and not self.has(tgt, "agony") and self.mana >= 1 + self.r:
                self.spend(1 + self.r)
                r = self.r
                tgt.dots.append({"name": "agony", "rounds": 5, "src": self, "dmg": lambda: d.d(4, r)})
            elif self.imp_corr and tgt.hp > 12 and not self.has(tgt, "corruption") and self.mana >= 1 + self.r:
                self.corruption(battle, tgt)
            elif self.level >= 2 and self.mana < 6 and self.hp > self.max_hp * 0.6:
                n = min(2 * self.pb, (self.hp - self.max_hp // 2) // 2)
                if n > 0:
                    self.hp -= 2 * n
                    self.mana = min(self.max_mana, self.mana + n + self.imp_tap)
        # Action
        foes = battle.enemies_of(self)
        if not foes:
            return
        tgt = self.focus_target(battle)
        if self.level >= 2 and not self.imp_corr and tgt.hp > 12 and not self.has(tgt, "corruption") and self.mana >= 1 + self.r:
            self.corruption(battle, tgt)
            return
        if (self.level >= 3 and len(foes) >= 2 and self.mana >= 3 and (self.fear_t is None or not self.fear_t.alive
                or "feared_wl" not in self.fear_t.cond)):
            cand = [f for f in foes if f is not tgt and not f.boss and f.taunted_by is None]
            if cand and len([p for p in battle.alive("pc") if p.role == "tank"]) == 0:
                f = max(cand, key=lambda x: x.hp)
                self.spend(3)
                if not battle.save(f, "spi", self.dc):
                    f.cond["feared_wl"] = 99
                    f.cond_dc["feared_wl"] = self.dc
                    self.fear_t = f
                return
        if self.level >= 5 and self.hp < self.max_hp * 0.45 and self.mana >= 1 + 2 * self.r:
            self.spend(1 + 2 * self.r)
            dmg = d.d(6, 1 + self.r)
            dealt = battle.deal(self, tgt, dmg // 2 if battle.save(tgt, "sta", self.dc) else dmg)
            battle.heal(self, self, dealt)
            return
        cost = 1 + 2 * self.r
        if self.mana >= cost:
            self.spend(cost)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(6, 2 * self.r * (2 if crit else 1)) + self.gear
                            + (self.m("int") if self.level >= 5 else 0))
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))


# =========================================================================== Paladin

class Paladin(PC):
    hit_die = 10
    role = "dps"

    def __init__(self, level, gear=0):
        st = 19 if level >= 4 else 17
        super().__init__("Paladin (retribution)", level, {"str": st, "agi": 12, "sta": 13, "int": 10, "spi": 15, "pre": 8}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["spi"] += self.pb; self.saves["pre"] += self.pb
        self.r = spell_rank(level)
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.imp_might = pts >= 1
        self.benediction = 1 if pts >= 2 else 0
        self.imp_judge = pts >= 3
        self.conviction = pts >= 4
        self.ac = 16
        self.atk = self.m("str") + self.pb + self.gear
        self.max_mana = 6 + level + self.m("spi")
        self.mana = self.max_mana
        self.spell_atk = self.m("spi") + self.pb
        self.dc = 8 + self.m("spi") + self.pb
        self.hoj_ready = self.dp_ready = True
        self.loh_ready = level >= 4
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.seal = False
        self.judge_cd = 0

    def short_rest(self, dice):
        super().short_rest(dice)
        self.mana = self.max_mana
        self.hoj_ready = self.dp_ready = True

    def start_of_turn(self, battle):
        self.judge_cd = max(0, self.judge_cd - 1)
        if not getattr(self, "_spent", False):
            self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
        self._spent = False

    def spend(self, n):
        self.mana -= n
        self._spent = True

    def take_turn(self, battle):
        d = battle.dice
        foes = battle.enemies_of(self)
        if not foes:
            return
        casting = [f for f in foes if f.casting and not getattr(f, "casting_unstoppable", False)]
        pats = [p for p in battle.pcs if not p.dead and not getattr(p, "is_pet", False)]
        pct = lambda p: 0 if p.down else p.hp / p.max_hp
        worst = min(pats, key=pct)
        # Bonus action
        if self.level >= 3 and self.hoj_ready and casting and self.mana >= 2:
            self.hoj_ready = False
            self.spend(2)
            f = casting[0]
            f.casting = None
            self.stats["interrupts"] += 1
            if not battle.save(f, "sta", self.dc):
                f.cond["stunned"] = NEXT_TURN
        elif self.level >= 2 and self.dp_ready and self.hp < self.max_hp * 0.3 and self.mana >= 3:
            self.dp_ready = False
            self.spend(3)
            self.cond["resist_all"] = NEXT_TURN
        elif not self.seal and self.mana >= 1 + self.r - self.benediction:
            self.spend(1 + self.r - self.benediction)
            self.seal = True
        elif self.seal and self.level >= 2 and self.judge_cd == 0 and self.mana >= 1:
            self.spend(max(0, 1 - self.benediction))
            self.seal = False
            self.judge_cd = 0 if self.imp_judge else 2
            tgt = self.focus_target(battle)
            battle.deal(self, tgt, d.d(6, 2 * self.r))
        else:
            self.maybe_potion(battle)
        # Action
        if self.loh_ready and worst.down:
            self.loh_ready = False
            self.mana = 0
            battle.heal(self, worst, self.max_hp)
            return
        if pct(worst) < 0.3 and self.mana >= 1 + 2 * self.r:
            self.spend(1 + 2 * self.r)
            battle.heal(self, worst, d.d(8, 2 * self.r) + self.m("spi"))
            return
        for _ in range(2 if self.level >= 5 else 1):
            tgt = self.focus_target(battle)
            if tgt is None:
                return
            hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, True, 19 if self.conviction else 20)
            if hit:
                dmg = d.d(6, 4 if crit else 2) + self.m("str") + self.gear + battle_shout_bonus(self, battle)
                if self.seal:
                    dmg += d.d(4 + 2 * (self.r - 1))
                battle.deal(self, tgt, dmg)
            else:
                battle.deal(self, tgt, self.m("str"))                 # Graze

    def on_damaged(self, battle, amount, source):
        if "resist_all" in self.cond:
            self.hp = min(self.max_hp, self.hp + amount // 2)


# =========================================================================== Shaman

class Shaman(PC):
    hit_die = 8
    role = "healer"
    melee = True

    def __init__(self, level, gear=0):
        sp = 19 if level >= 4 else 17
        super().__init__("Shaman (restoration)", level, {"str": 13, "agi": 12, "sta": 15, "int": 10, "spi": sp, "pre": 8}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["sta"] += self.pb; self.saves["spi"] += self.pb
        self.r = spell_rank(level)
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.ihw = min(2, pts) * 2
        self.tidal = 1 if pts >= 3 else 0
        self.totemic = 1 if pts >= 4 else 0
        self.ac = (13 if level >= 3 else 11) + mod(12) + 2          # leather, then chain shirt; shield
        self.max_mana = 8 + 2 * level + self.m("spi")
        self.mana = self.max_mana
        self.spell_atk = self.m("spi") + self.pb
        self.dc = 8 + self.m("spi") + self.pb
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.totems = False
        self.shock_cd = 0
        self.lshield = 3 if self.level >= 3 else 0
        self.searing = False

    def short_rest(self, dice):
        super().short_rest(dice)
        self.mana = self.max_mana

    def start_of_turn(self, battle):
        self.shock_cd = max(0, self.shock_cd - 1)
        if not getattr(self, "_spent", False):
            self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
        self._spent = False
        if self.searing:                                             # Searing Totem attacks
            foes = battle.enemies_of(self)
            if foes:
                hit, crit, _ = battle.attack_roll(self, foes[0], self.spell_atk, 0, False)
                if hit:
                    battle.deal(self, foes[0], battle.dice.d(6, self.r * (2 if crit else 1)))

    def spend(self, n):
        self.mana -= n
        self._spent = True

    def on_enemy_cast(self, battle, caster):
        if self.level >= 2 and not self.reaction_used and self.shock_cd == 0 and self.mana >= 1 + self.r and self.alive:
            self.reaction_used = True
            self.spend(1 + self.r)
            self.shock_cd = 2
            hit, crit, _ = battle.attack_roll(self, caster, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, caster, battle.dice.d(8, self.r))
                return True
        return False

    def on_damaged(self, battle, amount, source):
        if self.lshield and source is not None and source.side == "monster":
            self.lshield -= 1
            battle.deal(self, source, battle.dice.d(6, self.r), dot=True)

    def take_turn(self, battle):
        d = battle.dice
        pats = [p for p in battle.pcs if not p.dead and not getattr(p, "is_pet", False)]
        pct = lambda p: 0 if p.down else p.hp / p.max_hp
        worst = min(pats, key=pct)
        # Bonus action: totems on round 1, else potion
        if not self.totems and self.level >= 2:
            self.totems = True
            cost = max(1, self.r - self.totemic)
            self.spend(cost)
            for p in pats:
                p.flat_reduction = self.r
            if self.level >= 5:                                      # Totem Call (2): Strength of Earth too
                self.spend(max(1, 2 - self.totemic))
                for p in pats:
                    p.cond["strength_earth"] = 99
            elif self.level >= 4:
                pass
        else:
            self.maybe_potion(battle)
        foes = battle.enemies_of(self)
        if not foes:
            return
        heal_cost = max(1, 1 + 2 * self.r - self.tidal)
        if (worst.down or pct(worst) < 0.55) and self.mana >= heal_cost:
            self.spend(heal_cost)
            battle.heal(self, worst, d.d(8, 2 * self.r) + self.m("spi") + self.ihw)
            return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        if self.mana >= max(1 + 2 * self.r + 6, self.max_mana * 0.6):
            self.spend(1 + 2 * self.r)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(8, 2 * self.r * (2 if crit else 1)))
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.m("str") + self.pb, 0, True)
        if hit:                                                      # mace with Rockbiter
            battle.deal(self, tgt, d.d(6, 2 if crit else 1) + self.m("str") + d.d(4 + 2 * (self.r - 1))
                        + battle_shout_bonus(self, battle))


# =========================================================================== Druid

class Druid(PC):
    hit_die = 8

    def __init__(self, level, gear=0):
        agi = 19 if level >= 4 else 17
        super().__init__("Druid (feral)", level, {"str": 12, "agi": agi, "sta": 13, "int": 10, "spi": 15, "pre": 8}, gear)
        self.saves = {k: self.m(k) for k in self.scores}
        self.saves["int"] += self.pb; self.saves["spi"] += self.pb
        self.r = spell_rank(level)
        pts = {1: 0, 3: 2, 5: 4}.get(level, 0)
        self.thick_hide = 1 if pts >= 4 else 0
        self.bear = level >= 4
        self.role = "tank" if self.bear else "dps"
        self.melee = self.bear
        self.base_ac = 11 + self.m("agi")
        self.ac = self.base_ac
        self.max_mana = 8 + 2 * level + self.m("spi")
        self.mana = self.max_mana
        self.spell_atk = self.m("spi") + self.pb
        self.atk = self.m("agi") + self.pb + self.gear
        self.dc = 8 + self.m("agi") + self.pb
        self.normal_max = self.max_hp
        self.enrage_ready = self.bash_ready = True
        self.reset_fight()

    def reset_fight(self):
        super().reset_fight()
        self.shifted = False
        self.rage = 0
        self.max_hp = self.normal_max + getattr(self, "_buff_hp", 0)
        self.hp = min(self.hp, self.max_hp)
        self.ac = self.base_ac + getattr(self, "_buff_ac", 0)
        self.rage_events = {}

    def short_rest(self, dice):
        super().short_rest(dice)
        self.mana = self.max_mana
        self.enrage_ready = self.bash_ready = True

    def start_of_turn(self, battle):
        if not getattr(self, "_spent", False):
            self.mana = min(self.max_mana, self.mana + max(1, self.m("spi")))
        self._spent = False

    def spend(self, n):
        self.mana -= n
        self._spent = True

    def on_damaged(self, battle, amount, source):
        if self.shifted and source is not None:
            key = (battle.round, id(source))
            if self.rage_events.get(key, 0) < 1:
                self.rage_events[key] = 1
                self.rage = min(10, self.rage + 1)

    def on_enemy_cast(self, battle, caster):
        return False

    def take_turn(self, battle):
        d = battle.dice
        foes = battle.enemies_of(self)
        if not foes:
            return
        if self.bear:
            return self.bear_turn(battle, foes)
        pats = [p for p in battle.pcs if not p.dead and not getattr(p, "is_pet", False)]
        pct = lambda p: 0 if p.down else p.hp / p.max_hp
        worst = min(pats, key=pct)
        tgt = self.focus_target(battle)
        # Bonus action: Rejuvenation on a hurt ally, else Moonfire
        if not self.maybe_potion(battle) and self.level >= 2:
            hurt = [p for p in pats if not p.down and pct(p) < 0.7 and not any(h["name"] == "rejuv" for h in p.hots)]
            if hurt and self.mana >= 2 + self.r:
                p = min(hurt, key=pct)
                self.spend(2 + self.r)
                r = self.r
                p.hots.append({"name": "rejuv", "rounds": 4, "src": self, "amt": lambda: d.d(4, r)})
            elif tgt and self.mana >= 1 + self.r + 3:
                self.spend(1 + self.r)
                hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
                if hit:
                    battle.deal(self, tgt, d.d(6, self.r * (2 if crit else 1)))
                    r = self.r
                    tgt.dots = [x for x in tgt.dots if x["name"] != "moonfire"]
                    tgt.dots.append({"name": "moonfire", "rounds": 3, "src": self, "dmg": lambda: d.d(4, r)})
        if worst.down or pct(worst) < 0.4:
            if self.mana >= 1 + 2 * self.r:
                self.spend(1 + 2 * self.r)
                battle.heal(self, worst, d.d(8, 2 * self.r) + self.m("spi"))
                return
        tgt = self.focus_target(battle)
        if tgt is None:
            return
        if self.mana >= 1 + 2 * self.r:
            self.spend(1 + 2 * self.r)
            hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)
            if hit:
                battle.deal(self, tgt, d.d(6, 2 * self.r * (2 if crit else 1)))
            return
        hit, crit, _ = battle.attack_roll(self, tgt, self.spell_atk, 0, False)        # wand
        if hit:
            battle.deal(self, tgt, d.d(6, 2 if crit else 1))

    def bear_turn(self, battle, foes):
        d = battle.dice
        if not self.shifted:                                          # shift: bonus action, 2 Mana
            self.shifted = True
            self.spend(2)
            self.ac = self.base_ac + getattr(self, "_buff_ac", 0) + 3 + self.thick_hide
            self.max_hp += self.level
            self.hp += self.level
            self.rage = 1
        else:
            loose = [f for f in foes if f.taunted_by is not self]
            if loose:
                f = loose[0]
                if not battle.save(f, "spi", self.dc):
                    f.taunted_by, f.taunt_turns = self, NEXT_TURN
            elif self.enrage_ready and self.rage <= 2:
                self.enrage_ready = False
                self.rage = min(10, self.rage + 3)
        n = 2 if self.level >= 6 else 1
        for i in range(n):
            tgt = next((f for f in foes if f.alive and f.taunted_by is self), None) or self.focus_target(battle)
            if tgt is None:
                return
            casting = tgt.casting and not getattr(tgt, "casting_unstoppable", False)
            if self.level >= 5 and self.bash_ready and self.rage >= 2 and (casting or tgt.boss):
                self.bash_ready = False
                self.rage -= 2
                hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, True)
                if hit:
                    battle.deal(self, tgt, d.d(8) + self.m("agi"))
                    if casting:
                        tgt.casting = None
                        self.stats["interrupts"] += 1
                    if not battle.save(tgt, "sta", self.dc):
                        tgt.cond["stunned"] = NEXT_TURN
                continue
            hit, crit, _ = battle.attack_roll(self, tgt, self.atk, 0, True)
            if hit:
                self.rage = min(10, self.rage + 1)
                dmg = d.d(8, 2 if crit else 1) + self.m("agi") + self.gear + battle_shout_bonus(self, battle)
                if self.rage >= 3:                                   # Maul with spare Rage
                    self.rage -= 1
                    dmg += d.d(8, 2 if crit else 1)
                battle.deal(self, tgt, dmg)
