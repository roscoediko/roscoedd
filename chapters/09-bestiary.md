# Chapter 9: Bestiary

Azeroth's monsters are built **by level**, not by challenge rating. A monster's level works like a character's: a level 5 gnoll is a fair fight for one level 5 character, and an **elite** level 5 gnoll is a job for a group. This chapter gives the GM a single table for building any monster, the grades that make a monster tougher, guidance on how many monsters to put in a fight, a boss template, and a method for converting SRD monsters.

> **Where these numbers come from.** The table was fitted with a balance simulator that plays out thousands of fights between monsters and parties of all nine classes (and the 5.5E reference classes) at every level from 1 to 20.

<!-- Simulator: tools/sim/, report in reports/sim/report.md. -->

---

## Why Levels Instead of CR

Simulations showed three problems with using 5.5E challenge rating directly:

- **Azeroth groups outgrow CR budgets.** Mana refills every rest, and Taunt, interrupts, crowd control and buffs stack up. An Azeroth party completes far more of a day than a 5.5E party against the same monsters.
- **No single "CR = some part of your level" rule works at every level.** SRD monsters jump in damage around CR 2–3, and characters jump in power at 5th level.
- **Classic already thinks in levels.** Players read a monster's level and color, not a CR.

You can still use any SRD monster: convert it with the method at the end of this chapter.

---

## Monster Difficulty Colors

Compare a monster's level with the character's level, the way Classic colored a monster's name:

| Color | Monster level vs. yours | What it means |
|---|---|---|
| **Grey** | 5 or more below | Trivial. No experience, no real danger. |
| **Green** | 2–4 below | Easy. |
| **Yellow** | Within 1 | A fair fight. A Normal yellow monster is the standard solo encounter. |
| **Orange** | 2–3 above | Dangerous alone. |
| **Red** | 4 or more above | Deadly alone. Bring friends. |
| **Skull** | Boss, or 10+ above | Don't fight it without a full group and a plan. |

A monster of a different level simply uses its own row of the table: a red monster is stronger because its row is.

---

## The Monster Table

| Level | HP | AC | Attack | Attacks × damage | Saves | Save DC | Elite HP | Elite AC | Elite attack | Elite saves | Elite DC |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 16 | 12 | +4 | 1 × 6 | +1 | 12 | 32 | 14 | +6 | +3 | 14 |
| 2 | 26 | 12 | +4 | 1 × 9 | +1 | 12 | 52 | 14 | +6 | +3 | 14 |
| 3 | 34 | 12 | +4 | 1 × 11 | +2 | 12 | 68 | 14 | +6 | +4 | 14 |
| 4 | 43 | 13 | +4 | 1 × 14 | +2 | 12 | 86 | 15 | +6 | +4 | 14 |
| 5 | 78 | 13 | +5 | 2 × 11 | +2 | 13 | 156 | 15 | +7 | +4 | 15 |
| 6 | 91 | 13 | +5 | 2 × 13 | +3 | 13 | 182 | 15 | +7 | +5 | 15 |
| 7 | 104 | 13 | +5 | 2 × 15 | +3 | 13 | 208 | 15 | +7 | +5 | 15 |
| 8 | 118 | 14 | +5 | 2 × 17 | +3 | 13 | 236 | 16 | +7 | +5 | 15 |
| 9 | 143 | 14 | +6 | 2 × 22 | +4 | 14 | 286 | 16 | +8 | +6 | 16 |
| 10 | 158 | 14 | +6 | 2 × 24 | +4 | 14 | 316 | 16 | +8 | +6 | 16 |
| 11 | 183 | 14 | +6 | 3 × 18 | +4 | 14 | 366 | 16 | +8 | +6 | 16 |
| 12 | 200 | 15 | +6 | 3 × 20 | +5 | 14 | 400 | 17 | +8 | +7 | 16 |
| 13 | 210 | 15 | +7 | 3 × 21 | +5 | 15 | 420 | 17 | +9 | +7 | 17 |
| 14 | 233 | 15 | +7 | 3 × 23 | +5 | 15 | 466 | 17 | +9 | +7 | 17 |
| 15 | 250 | 15 | +7 | 3 × 25 | +6 | 15 | 500 | 17 | +9 | +8 | 17 |
| 16 | 271 | 16 | +7 | 3 × 28 | +6 | 15 | 542 | 18 | +9 | +8 | 17 |
| 17 | 277 | 16 | +8 | 3 × 28 | +6 | 16 | 554 | 18 | +10 | +8 | 18 |
| 18 | 294 | 16 | +8 | 3 × 30 | +7 | 16 | 588 | 18 | +10 | +9 | 18 |
| 19 | 301 | 16 | +8 | 3 × 31 | +7 | 16 | 602 | 18 | +10 | +9 | 18 |
| 20 | 326 | 17 | +8 | 3 × 33 | +7 | 16 | 652 | 19 | +10 | +9 | 18 |

Every level was simulated with five-person parties of all class combinations (Chapter 4 rules, levels 1–20). The table is tuned so that a day of three fights against **six elites** plus a boss succeeds about three times in four at every level from 2nd up (1st level is gentler).

**Formulas** (for any level):

| Stat | Normal |
|---|---|
| Hit points | 8 + 8 × level (levels 1–4); 10 + 12 × level (5–8); 12 + 13 × level (9–10); 15 × level (11–15); 16 × level (16–20); then the tuning factor |
| AC | 12 + level ÷ 4 |
| Attack bonus | 2 + proficiency bonus |
| Attacks per turn | 1 (levels 1–4), 2 (5–10), 3 (11+) |
| Damage per round | 3 + 2.5 × level (1–4); 3 + 3.5 × level (5–8); 3 + 4 × level (9–10); 4.5 × level (11–15); 4.9 × level (16–20); then the tuning factor, split across the attacks |
| Tuning factor | × 1.07 (levels 2–4), × 1.11 (5–15), × 1.06 (16), × 1.02 (17–20), applied to hit points and damage; levels 13 and 19 are a further × 0.97 |
| Saving throws | +1 + level ÷ 3 (all six) |
| Save DC for its abilities | 10 + proficiency bonus |

The steps at 5th, 9th, 11th and 16th follow the characters: Extra Attack and Rank II spells at 5th, Rare gear and Rank II techniques at 9th, Rank III spells at 11th, Epic gear at 16th. When in doubt, use the table rather than the formulas.

**Damage dice.** Turn the average into dice the way the SRD does: for example 6 = 1d6 + 2, 8 = 1d10 + 3, 13 = 2d8 + 4, 15 = 2d10 + 4, 19 = 3d8 + 5.

**Shaping a monster.** Trade between stats to give it character, keeping the total about the same: +2 AC for −15% HP (an armored knight), +25% HP for −1 AC (a big beast), or one big attack instead of two smaller ones.

---

## Grades

| Grade | Marker | Changes from Normal | Use for |
|---|---|---|---|
| **Normal** | — | — | Everyday enemies. A fair solo fight at the same level. |
| **Elite** | Gold dragon | ×2 HP; +2 AC, attack, saves and DC | Dungeon and group-quest enemies. |
| **Rare elite** | Silver dragon | As Elite, plus ×1.5 damage and one extra attack; one Legendary Resistance; a guaranteed Uncommon or better drop | Named wanderers worth hunting. |
| **Boss** | Skull | See the Boss Template | The end of a dungeon wing. |

---

## Building Encounters

These guidelines come from the simulations. A **day** means three fights and a boss, with a short rest and a drink between fights. This section plans a **dungeon day**; to rate a **single fight** (Easy, Medium, Hard or Deadly), use the encounter budget in Chapter 10.

**Solo (quests and leveling).**
- One Normal monster of your level is a fair fight. Melee characters win about 90–95% of the time, and casters and healers 60–85%.
- Two at once is hard. An orange or red monster alone is the same as two or more.

**A party of five, in a dungeon.**

| Party level | Normal "pull" | Hard pull | Too much |
|---|---|---|---|
| 1–2 | 3–4 elites | 5 elites | 10 Normals at once |
| 3–4 | 2–3 elites | 4 elites | 5 elites, or 10 Normals |
| 5+ | 4 elites | 5 elites | 10–15 Normals |

- **Normals in groups:** about one per character is easy, and about one and two-thirds per character is hard. Two per character is more than most parties survive (Chapter 10).
- **Composition changes everything.** Groups with pets (hunters, warlocks), strong healing and crowd control (Polymorph, Fear, Sap) handle about one more elite per pull than the table says. Start from the table and add an elite if the party is clearing pulls without spending resources.
- **Level 3–4 is the hardest point** for groups facing elites. Be gentle there.
- **Parties of 3–4:** use one fewer elite per pull than for five.

**Mixing it up.** A Classic pull is rarely four identical monsters. Mix one or two **casters** (who use Slow Casts the party can interrupt), a **healer**, and melee brutes. Casters and healers make interrupts and crowd control matter.

**Ready-made monsters.** Chapter 10 has 34 monster families sorted by location, each with brutes, casters, healers and leaders built on this table, and a step-by-step encounter builder based on these numbers.

---

## The Boss Template

Build a boss from the Elite row of its level:

| Feature | Boss rule |
|---|---|
| Hit points | Elite HP × the number of characters (minimum ×1.5) |
| AC, attack, saves, DC | Elite +1 |
| Attacks | One attack per character (minimum 2), each about 80% of an Elite attack |
| Signature spell | Every third turn the boss begins a **Slow Cast** area spell: each character makes an Agility save, taking about 1.5× one attack's damage on a failure, half on a success. It goes off at the start of the boss's next turn. |
| **Unstoppable** | Every other signature cast is **Unstoppable** and can't be interrupted. From 4th level, parties interrupt nearly every cast that can be stopped, so this keeps the threat real. |
| Bloodied | +1 attack per turn. Add a phase change here: new ability, adds or a terrain shift. |
| Enrage | At round 12, its damage doubles. |
| Crowd control | Immune to Polymorph, Sap, Fear, Seduction and similar effects. Stuns last no longer than the start of its next turn. |
| Legendary Resistance (optional) | 1 per 5 character levels, for raid bosses |

---

## Creature Types

| Type | Notes |
|---|---|
| **Beast** | Can be tamed (Chapter 4, Hunter), polymorphed, Hibernated, skinned. |
| **Humanoid** | Can be polymorphed, sapped, Seduced, Mind Controlled. Drops cloth (Chapter 5). |
| **Undead** | Shackle Undead, Turn Undead, Exorcism. Most are immune to bleeding. |
| **Demon** | Banish, Enslave Demon, Exorcism. Skinning needs Journeyman. |
| **Elemental** | Banish. Immune to bleeding and poison. Drops elemental essences. |
| **Dragonkin** | Hibernate. Skinning needs Artisan. Often bosses. |
| **Giant** | Sometimes elite even at low level. |
| **Mechanical** | Immune to poison, bleeding, Fear and charm. Engineering drops. |

---

## Converting SRD Monsters

1. **Pick a level.** Use the story, or start from **level ≈ 2 × CR + 1** for CR 1/4 to 4 (a CR 1 monster becomes about level 3), and adjust.
2. **Pick a grade.** Was it a lone threat (Normal), a dungeon guardian (Elite) or a named monster (Rare elite)?
3. **Replace the numbers** with the table's row: HP, AC, attack bonus, number of attacks, damage per attack, saves and DC. Keep the monster's ±1 or 2 AC if its armor or hide is part of its identity, and adjust HP to match (see Shaping a monster).
4. **Rescale its damage dice** so each attack averages the table's value. Keep the original damage type, converted to its school (Chapter 2).
5. **Keep its abilities.** Turn "Recharge 5–6" into "once per short rest" or Cooldown. Turn big spells into **Slow Casts**, so the party can interrupt them.
6. **Mana (optional).** If your table uses Drain Mana or Viper Sting, a caster has Mana equal to 3 × its level + 5.

### Examples

**Kobold Laborer** *(from the SRD Kobold; level 1 Normal Humanoid)*
HP 16 · AC 12 · Speed 30 ft · Saves +1
- *Pickaxe.* +4 to hit, 1d6 + 2 bludgeoning.
- *Candle on the Head.* Darkvision 60 ft. When reduced to half HP, it shouts, and the nearest other kobold comes to help.

**Defias Wizard** *(from the SRD Mage, rebuilt; level 3 Normal Humanoid caster)*
HP 34 · AC 12 · Saves +2 · Save DC 12
- *Staff.* +4 to hit, 1d6 + 1 bludgeoning.
- *Fireball (Slow Cast).* Begins casting; at the start of its next turn, one creature within 60 ft makes an Agility save, taking 3d6 Fire damage (half on a success). Interruptible.
- *Frost Armor.* Melee attackers that hit it have their speed reduced by 10 ft until the end of their turn.

**Gnoll Brute** *(from the SRD Gnoll Pack Lord; level 5 Elite Humanoid)*
HP 156 · AC 15 · Saves +4 · Save DC 15
- *Multiattack.* Two flail attacks.
- *Flail.* +7 to hit, 2d8 + 2 bludgeoning.
- *Rampage (once per short rest).* When it reduces a creature to 0 HP, it moves up to half its speed and makes one flail attack.

**Hogger** *(Rare elite boss for a party of three; level 4)*
HP 258 (Elite 86 × 3) · AC 16 · Saves +5 · Save DC 15
- *Attacks.* Three bites per turn: +7 to hit, 2d6 + 3 piercing.
- *Rally the Pack (Slow Cast, every third turn).* Alternately interruptible and Unstoppable. Two level 3 Normal gnolls join the fight.
- *Bloodied.* One more bite per turn, and he tries to flee toward Lakeshire.
