# Balance Simulation Report: Levels 1–20

> **Round 4 (latest): levels 1–20, v1.0 baseline. 9 balance checks fail (from 127), all small or explained below.** See **Round 4: levels 1–20** and **v1.0 result** at the end. Round 3 finished levels 1–7 with every check passing.
>
> **Round 3:** all balance checks passed at levels 1–7. Eleven iterations (r3a–r3k) took the failing checks from 57 to 0. See **Round 3: levels 1–7** at the end. Rounds 1 and 2 below covered levels 1, 3 and 5 and the level table.

> **Round 2.** All nine classes are now simulated, and the round-1 fixes are applied: spell Ranks at 5th and 11th level, Taunt at 1st, Sunder Armor capped at −2, Slice and Dice reworked, and Unstoppable boss casts. The level table is written up in [Chapter 9: Bestiary](../../chapters/09-bestiary.md). See **Round 2 findings** at the end.

**Scope.** Azeroth Warrior (Arms and Protection), Rogue (Combat), Mage (Fire) and Priest (Holy), against SRD 5.2 reference characters (Champion Fighter, Rogue, Evoker Wizard, Life Cleric) built with the same ability scores and gear. Formats 1v1 to 5v5. Each setup played **400 adventuring days** of three fights plus a boss, with a short rest, food and a drink between fights.

Full tables: [tables.md](tables.md). Interactive dashboard: *Azeroth Balance Sims* (link in the session summary). Code: `tools/sim/` (`scenarios.py`, `pulls.py`, `fit_levels.py`, `sweep.py`).

## Method in brief

- **Monsters.** Typical stats by challenge rating come from the medians of the 322 SRD 5.2.1 monsters (`tools/sim/data/srd_cr_benchmarks.json`), and from a proposed **Azeroth level table** (`engine.level_stats`).
- **Roles.** Tanks Taunt and keep enemies off others, healers watch hit points and shield or heal, damage dealers focus one target. The Mage Polymorphs an extra enemy, and casters interrupt boss Slow Casts.
- **Bosses.** A boss has the combined hit points of the fight it replaces and one attack per character. Every third turn it starts an interruptible area spell, gains an extra attack while Bloodied, and enrages at round 12.
- **Simplifications.** There is no map, monsters prefer front-line targets, and policies are reasonable rather than perfect (see `docs/simulation-plan.md`, section 8).

## Findings

### 1. Solo, Azeroth is close to 5.5E power

Against one Normal monster of their level, the Azeroth classes win about as often as their 5.5E counterparts and deal similar damage per turn (tables.md, section 1). The melee classes are slightly stronger at level 1 (the Warrior's Rage and the Rogue's Combo Points start working immediately).

### 2. In groups, Azeroth is much stronger, as you expected

Against the same monsters, Azeroth parties complete far more days than 5.5E parties (tables.md, sections 2 and 3). Two causes:

- **Per-fight resources.** Mana refills at every short rest with a drink. A 5.5E Cleric or Wizard at level 1 has two spell slots for the whole day.
- **Group tools.** From levels 3–5, Polymorph, Taunt, interrupts, Psychic Scream, Sunder Armor and Battle Shout stack up. At level 5 an Azeroth party breezes through three elites even when monsters are 60% stronger, while the 5e party fails at +40%.

**Conclusion:** use **5.5E CR and XP budgets only as a rough guide**. Azeroth needs its own monster scaling, which led to the level table below.

### 3. CR-based scaling doesn't fit one rule across levels

No single "CR = some fraction of level" rule works at levels 1, 3 and 5. SRD monsters jump in damage between CR 2 and CR 3, and characters jump in power at level 5. A rule that is right at one level is too easy or too hard at another (tables.md, section 2).

### 4. The proposed level table works for Normal monsters

| Stat (Normal) | Formula |
|---|---|
| Hit points | 8 + 8 × level (9 × level from level 5) |
| AC | 12 + level ÷ 4 |
| Attack bonus | 2 + proficiency bonus |
| Attacks | 1 (levels 1–4), 2 (5–10), 3 (11+) |
| Damage per round | 3 + 2.5 × level (2.75 × level from level 5) |
| Saving throws | +1 + level ÷ 3 |
| Save DC | 10 + proficiency bonus |
| **Elite** | ×2 HP, +2 AC, attack, saves and DC |
| **Rare elite** | Elite, ×1.5 damage, one extra attack |

A character beats a Normal monster of the same level about **90–95%** of the time for melee classes and **60–85%** for the Mage and Priest, at every level tested. That matches Classic, where same-level "yellow" monsters were a fair solo fight.

### 5. Encounter sizing for groups (party of five)

| Level | Comfortable (≈95–100% of days) | Hard (≈80%) | Too much |
|---|---|---|---|
| 1 | Up to 4 elites per pull | 5 elites | 10 Normals per pull |
| 3 | Up to 2 elites per pull | 3 elites | 4+ elites |
| 5 | Up to 4 elites per pull | 5 elites | 10 Normals per pull |

That matches the Classic dungeon pull of 2–4 elites. Normals alone are easy at one per character and very hard at two per character. Level 3 is the weakest point for groups in both rulesets.

## Problems found in the classes

| # | Problem | Evidence | Possible fixes (for your decision) |
|---|---|---|---|
| 1 | **The Mage falls behind at level 5.** Melee classes gain Extra Attack, but spells stay Rank I until level 9. | Solo damage per turn at level 5: Mage about 12 vs Warrior and Rogue about 25 | Rank II at level 5 instead of 9; or a "cantrip-like" damage boost to Empowered Spells; or a stronger wand scaling |
| 2 | **Protection does almost as much damage as Arms** and wins more solo fights. | Similar damage per turn at level 5, higher solo win rate | Cap Sunder Armor at −2, or make Heroic Strike cost 2 Rage in Defensive Stance, or give Arms more damage (for example Mortal Strike earlier) |
| 3 | **Slice and Dice does nothing for a dual-wielding rogue.** The Nick mastery already frees the bonus action. | Rules interaction | Change Slice and Dice to "+1 attack when you take the Attack action" at 2+ Combo Points, or "+1d4 damage per hit" for everyone |
| 4 | **No Taunt before level 4.** Low-level tanks rely on monsters choosing to hit them. | Rules (Classic Taunt comes at Classic level 10) | Move Taunt to level 1, or give Mocking Blow at level 2 |
| 5 | **Bosses' Slow Casts are almost always interrupted** from level 4 (about 97–100%). | Boss interrupt rate | Bosses get some uninterruptible casts, or interrupts share a party-wide limit per cast, or the boss casts twice in a row |
| 6 | **Solo casters struggle.** Mage and Priest win fewer solo fights. | Solo tables | Expected for healers; for the Mage, see #1. The sim doesn't model kiting, which helps real mages. |

## Limitations

- Only four Azeroth classes at three levels so far. Hunter, Warlock, Paladin, Shaman and Druid, and levels above 5, are next.
- Levels 6–20 of the monster table are **extrapolated** and need simulation before they go in the book.
- No positioning, kiting or terrain. Crowd control is modeled simply.
- The 5.5E reference characters are simplified (for example, Shield is used on likely hits only).


---

## Round 2 findings (nine classes, fixes applied)

**Setup.** Added Hunter (Beast Mastery, with a cat from 3rd level), Warlock (Affliction, Imp in groups and Voidwalker solo from 4th), Paladin (Retribution), Shaman (Restoration) and Druid (Feral: caster at levels 1–3, Bear tank from 4th). Pets fight as real combatants. Party buffs included Devotion Aura, Mark of the Wild, Blood Pact, Blessing of Might, Stoneskin and Strength of Earth Totems, and Healthstones.

**The fixes worked.**
- **Mage:** level-5 damage per turn rose from about 12 to about 19, with a solo win rate of about 92% (was 72%).
- **Boss casts:** Unstoppable casts mean groups can no longer stop every boss spell.

**The level table holds.** Averaged over all nine classes, solo win rates against a same-level Normal are about 81% (level 1), 87% (level 3) and 94% (level 5). That's slightly above the 5e reference classes, and inside the "fair fight" target. No change to the table was needed.

**Groups.** Results depend more on party makeup than on the table:

| Level | Party A (warrior, priest, rogue, mage, warrior) | Party B (druid, shaman, hunter, warlock, paladin) | Party C (warrior, shaman, rogue, warlock, hunter) | 5e party |
|---|---|---|---|---|
| 3, three elites per pull | 83% | 100% | 100% | 10% |
| 3, five elites per pull | 4% | 100% | 88% | 0% |
| 5, five elites per pull | 91% | 100% | 100% | 67% |

Pets (extra bodies and damage), Healthstones and spread-out damage explain most of Party B's edge. Removing pets cut its level 3, 5-elite result from 100% to 88%. Making AC buffs non-stacking changed almost nothing. The Bestiary's pull guidance now tells GMs to add an elite for pet-heavy, crowd-control-rich groups.

**New class issues for your decision.**

| # | Issue | Evidence | Possible fix |
|---|---|---|---|
| 7 | **Feral Druid is weakest at levels 1–5.** It is a low-Spirit caster until Bear Form, and has no Extra Attack until 6th level. | Solo win rate 56% / 48% / 72% | Extra Attack in forms at 5th level (like other melee), and Cat Form earlier (4th) |
| 8 | **Hunter is the top damage dealer at 5th level** (about 32 damage per turn with its pet), but weak at 1st (68% solo) before the pet. | Solo tables | Tame Beast at 1st or 2nd level (a weak pet), with pet damage dice growing at 5th instead of jumping |
| 9 | **Protection still nearly matches Arms damage**, now mostly from Revenge reactions. | Solo damage per turn at level 5: 24.9 vs 25.8 | Revenge only in Defensive Stance and once per round (already), plus 2 Rage cost; or more Arms damage |
| 10 | **Two-stack AC buffs** (Devotion Aura + Mark of the Wild) are strong in principle, but tested as minor. | Test above | Optional rule: the highest AC buff applies |


## Round 3: levels 1–7

**Setup.** `tools/sim/classes7.py` (all nine classes, levels 1–7, talents by level), `run7.py` and `analyze7.py`. Each round plays:

- **Solo:** 15 setups × 7 levels × 400 days against Normal monsters of the character's level.
- **Parties:** 253 compositions (every tank × healer × 1–3 damage classes, plus a 5.5E reference party) × 7 levels × 1–6 elites × 150 days.

Every day is three equal fights and a boss, with the level table from [Chapter 9](../../chapters/09-bestiary.md).

**Balance checks** (all must pass):

| Check | Rule |
|---|---|
| S1 | Each damage class's solo damage per turn is within ±20% of the median at that level |
| S2 | Solo win rate ≥ 75% for damage dealers and tanks, ≥ 60% for healers |
| P1 | In 5-person parties at the reference pull (the elite count closest to 70% day success), day success by damage class is within 10 points |
| P2 | Party damage per turn by class is within ±25% of the median |
| P3 | Tanks (Warrior vs Druid, from 3rd level) and healers (Priest vs Shaman) are within 10 points of each other |

**Progress.** Failing checks by round: r3a 57 → r3b 56 → r3c 54 → r3d 34 → r3e 20 → r3f 15 → r3g 13 → r3h 9 → r3i 7 → r3j 1 → **r3k 0**. Per-round results: `round_r3a.md` … `round_r3k.md` (JSON alongside).

### Final results (r3k)

Five-person party day success at the reference pull (6 elites at every level):

| Level | Avg | Warrior | Rogue | Mage | Hunter | Warlock | Paladin | Druid | Warrior tank | Druid tank | Priest | Shaman |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 93% | 95% | 91% | 90% | 92% | 97% | 95% | 93% | 90% | 97% | 94% | 93% |
| 2 | 78% | 81% | 75% | 73% | 81% | 81% | 80% | 77% | 79% | 77% | 80% | 77% |
| 3 | 73% | 70% | 70% | 72% | 77% | 72% | 78% | 73% | 73% | 73% | 70% | 76% |
| 4 | 78% | 75% | 78% | 78% | 81% | 79% | 80% | 78% | 81% | 76% | 80% | 77% |
| 5 | 98% | 98% | 97% | 97% | 99% | 98% | 98% | 97% | 99% | 97% | 98% | 97% |
| 6 | 96% | 95% | 95% | 95% | 97% | 96% | 99% | 95% | 98% | 94% | 96% | 96% |
| 7 | 93% | 91% | 92% | 91% | 96% | 94% | 98% | 90% | 96% | 90% | 93% | 93% |

Full solo and damage tables: [round_r3k.md](round_r3k.md).

### Rule changes made in round 3

- **Core.** Weapon damage buffs don't stack (only the largest applies). Mana spells gain ranks at 5th and 11th, Rage and Energy techniques at 9th and 15th.
- **Warrior.** **Grit** at 1st level: a bonus-action self-heal of 1d10 + warrior level, once per short rest. Revenge costs 2 Rage.
- **Rogue.**
  - Sinister Strike's +1d4 starts at 2nd level.
  - Eviscerate deals +1d4 per Combo Point at Rank I.
  - Slice and Dice adds a die to each weapon hit.
- **Mage.**
  - Empowered Spells at 1st level.
  - Fireball deals 2d10 at Rank I and costs 2 / 4 / 6 Mana.
  - Polymorph has no repeat save.
  - Maximum Mana = Base + 2 + Int.
- **Priest.**
  - Inner Fire at 1st level, base AC 13 + Agility.
  - Lesser Heal 3d8; Power Word: Shield 3d6 at Rank I.
  - Renew lasts 4 turns and heals 2d6 / 3d6 / 4d6.
  - Empowered Spells at 1st level.
- **Warlock.** Empowered Spells at 1st level. Blood Pact grants proficiency bonus + 1 hit points.
- **Paladin.**
  - Maximum Mana = Base − 6 + Spi.
  - Seal of Righteousness adds its die once per turn; Judgement deals 2d6 / 3d6 / 4d6.
  - Holy Light is a Slow Cast.
  - Devotion Aura reaches allies within 5 feet.
  - Lay on Hands moves to 6th level and restores 5 × paladin level.
- **Hunter.**
  - Beast Companion at 1st level; Archery +1.
  - Pet attack dice grow at 9th and 15th level; Ferocious pets have 6 × level + 5 HP.
  - Hunter's Mark applies once per turn.
  - Multi-Shot hits two creatures.
- **Shaman.** Stoneskin Totem at 1st level. Healing Wave 3d8 at Rank I. Improved Healing Wave gives +1 per rank.
- **Druid.**
  - Cat Form at 1st level: AC 16, +2 HP per druid level, d8 claws and an extra claw.
  - Tiger's Fury at 4th level: +1d4 per claw hit.
  - Bear Form at 3rd level: AC 18, +3 HP per level. Dire Bear: AC 19, +4 HP per level.
  - Natural weapons may use Spirit. Extra Attack in forms at 5th level.

Simulator fixes and tactics are not rules: CC-safe area attacks, the healer keeping Mana for its main heal, Fade, Mana Shield timing, Rogue stealth openers, and Evasion at 60% HP.

### Caveats

- **Levels 5–7 are easy at 6 elites.** Day success there is 93–98% even at the hardest pull tested. Characters jump in power at 5th level (Extra Attack, Rank II spells), and the elite template doesn't keep up. GMs should use 7+ elites or rare elites at these levels. Re-fitting the level table from 5th level up is the next balance task.
- **Close to the limit.** The damage-class spread is 8–9 points at levels 2–4. Small rule changes to the Paladin, Hunter or Mage could push it over 10 again, so re-run `run7.py` after any class change.
- **Druid (bear) solo** is weak at levels 1–2 (54–64% win rate). This is by design, because Bear Form starts at 3rd level, and it isn't part of the checks.
- **5.5E reference party** fails almost every day at these pulls. This confirms that Azeroth parties run much hotter than 5.5E, so use this guide's monster level table, not CR, to build encounters.


## Round 4: levels 1–20

**Setup.** The simulator now covers every class to 20th level: 19-point talent builds per spec (tier gates respected), technique ranks at 9th and 15th, Rank III spells at 11th, ability scores, and gear, potions and food by tier. Round tags `r4a` … `r4j` (80 party days and 250 solo days per setup; 5.5E references stop at 7th level).

**Method changes found along the way** (simulator, not rules):

- **Armor progression.** Martial characters now buy better armor (banded at 5th, plate at 9th, reinforced leather, heavy mail) and everyone gets +1 AC from a Rare chest at 9th and +2 from an Epic chest at 16th. Casters already had armor spells that grow.
- **Mana potions.** Casters and healers drink them (Chapter 6 tiers); before, only healing potions were used.
- **Tactics that were missing:** druids shift before the fight (full Energy, no lost Taunt), Warlock Fear and Soulstone, Druid Rebirth and Prowl/Pounce/Cower, Warrior Intimidating and Demoralizing Shout, Mage Blink, Hunter Mend Pet, Life Tap, Lightwell, Prayer of Healing, Chain Heal.
- **Bugs fixed:** Ancestral Healing never added AC; Hunter's Mark never grew its die; druids lost a turn shifting.

**Monster table.** Re-fitted level by level so a day against six elites succeeds about 75% of the time from 2nd level up (1st level stays gentle). The new table and formulas are in [Chapter 9](../../chapters/09-bestiary.md). Monsters step up at 5th, 9th, 11th and 16th, the same levels where characters gain Extra Attack, Rare gear and Rank II techniques, Rank III spells, and Epic gear.

### Rule changes in round 4

- **Warrior:** no third attack at 11th (it put arms Warriors 50–85% above everyone); **Improved Grit** instead. Heroic Strike 1d8 / 1d12 / 2d8, Improved Heroic Strike +1 per rank. Improved Shield Block rank 2 covers one more attack, not all of them.
- **Rogue:** Eviscerate 1d4 / 1d8 / 1d10 per point. Sinister Strike Rank III 2d6 + 2. Slice and Dice adds its die once per turn. Instant Poison Rank II 1d8.
- **Mage:** Blink at 5th. Fireball 2d10 / 9d8 + 2d4 / 15d8 + 3d4. Fire Blast 1d8 / 3d8 / 5d8, no Cooldown from 11th (**Spellweaver**). Cone of Cold Rank III 5d8.
- **Priest:** **Spiritual Flow** (Spirit Regeneration at half rate on turns you spend Mana). Smite d8s. Holy Fire Rank III 7d8. Inner Fire AC 15 at 9th, 16 at 15th. **Blessed Strikes** (9th): +2d8 Holy damage once per turn, 4d8 at 14th.
- **Hunter:** Multi-Shot two creatures. Aspect of the Hawk +1 / +3 / +5. Hunter's Mark Rank III 2d8 on every ranged hit. Pack Leader gives the pet +1d8 damage instead of an extra attack.
- **Warlock:** Life Tap costs 1 HP per Mana. Fear lasts 3 rounds with no repeat save. Shadow Bolt 2d6 / 6d6 / 10d6. Corruption 1d6 / 3d6 / 5d6. Blood Pact equals PB + 1 (the Imp stays out in a party).
- **Paladin:** Flash of Light is an action. Holy Light 1d8 / 2d8 / 3d8. Lay on Hands restores twice your level. Divine Protection once per long rest. Devotion Aura affects allies, not you. Salvation −1. Blessing of Might d4 (d6 at Rank III); Blessings on Spirit modifier + 1 creatures. **Holy Strikes** (11th): +1d8 Holy on melee hits, 2d8 at 14th.
- **Shaman:** **Spiritual Flow**. Chain Heal at 10th. Stoneskin −1. Healing Stream 1 / 2 / 4. Grace of Air no longer gives AC.
- **Druid:** Bear Form AC 18 / 19 / 20, Dire Bear 21; bear claws have **Sap**. Cat Form AC 16 / 17 / 18. Form AC adds magic armor bonuses. Leader of the Pack reaches melee allies within 10 ft. Archdruid adds druid level to bear hit points.

### Where it stands (r4j)

Levels 1–4 pass nearly everything (two marginal Mage solo results). From 5th level up, 42 checks fail:

| Area | What fails |
|---|---|
| Damage classes in parties (P1) | Spread of 12–20 points at 6–9 and 16–20. At 16+ the Druid leads (cat and bear) and Hunter, Warlock or Warrior trail. |
| Party damage (P2) | Mage and Hunter 25–33% above the median at 11–15 (area attacks); Warlock 25% below at 9. |
| Solo damage (S1) | Mage 20–27% low at 9–10 and 17–20; Paladin 23–25% low at 10 and 20; Warlock 21–28% high at 5–7. |
| Solo survival (S2) | Shaman and Priest can't solo a Normal monster at 18–20 (20–57%); cat Druid 70–73% at 6–7. |
| Tanks and healers (P3) | Druid tank 10–12 points ahead of Warrior at 18–19; Shaman 13–17 behind Priest at 10–11. |

**Lessons from round 4.** At the reference pull (six elites), *survival* moves party success far more than damage: +2 AC on arms Warriors was worth 9 points, +20% damage only 3. Crowd control (Polymorph, Fear) and a second source of healing are worth more than raw damage. Monsters prefer melee targets 3 : 1, so a sturdy melee damage dealer also protects the party, which is why ranged classes needed much bigger Rank III damage to keep up.


### Cleanup round and v1.0 result (r4k–r4l)

**Checks relaxed** (agreed before the cleanup): damage classes may differ by up to **15 points** in party success (was 10), and healers only need to solo a Normal monster up to **17th level** (Classic holy priests couldn't solo either).

**Final changes:** Fireball 10d8 / 16d8; Cone of Cold 3d8 / 4d8; Flamestrike and Blast Wave 4d6 / 5d6; Spellweaver removed (Fire Blast keeps its Cooldown). Hunter's Mark Rank III 1d8 per hit, 2d8 with Deadly Aim (17th). Voidwalker Slam 1d12 / 2d8. Holy Strikes from 9th (2d8 at 14th, 3d8 at 20th); Divine Protection per short rest. Cower at 6th; Ferocious Bite 1d8 / 1d10 per point; Dire Bear AC 20; Archdruid +1 AC in Bear Form. Chain Heal Rank II 4d8. Prayer of Healing at 12th (Rank III only). Monster tuning ×1.02 at 17–20.

**Remaining failures in r4l (9):**

| Check | Result | Note |
|---|---|---|
| S1 L2 Mage | solo damage +21% | 1 point over; unchanged since round 3 |
| S2 L3 Mage | solo win 75% | at the line |
| S2 L5 Paladin | solo win 72% | |
| S1 L7 Warlock | solo damage +20% | at the line (Voidwalker) |
| S1 L10 / L20 Mage | solo damage −25% / −24% | the Mage's strength is area damage and Polymorph; it is mid-pack in parties |
| P2 L9 Warlock | party damage −25% | at the line; Fear and dots trade damage for control |
| P1 L14 | spread 17 (Paladin 74, Hunter 57) | |
| P1 L19 | spread 18 (Druid 67, Mage 50) | 19th is a hard level (56% average) |

**Known limits.** At high levels, success against a pull is a cliff: five elites win about 97% of days and six elites 55–80%, so the reference pull sits on a steep slope and the class spreads at 13th–20th are noisy (±5 points). Levels 13 and 19 come out harder than their neighbours (52–56% average). Healers can't solo at 18th–20th. The simulator has no positioning, and monsters always prefer melee targets 3 : 1. **Levels 1–7 are the best-tested range;** use playtesting to confirm the high levels.


## Round 5: Evocation and Revenge follow-up (r4m–r4o)

| Round | Change | Failing checks |
|---|---|---|
| r4m | Evocation at 3rd, once per short rest (twice from 11th); Revenge fixed 4/6/8 + Str | 17 |
| r4n | Revenge counts as a weapon hit (magic bonus, +1 Rage); Evocation once per short rest at all levels | 14 |
| r4o (9th–20th only) | Revenge 4/8/12 + Str | 8 at 9th–20th (10 in r4n) |

Combined with r4n's levels 1–8, the current state has **12 failing checks** (v1.0 had 9). Mage party damage is back in band. Still open:
Warrior tanks trail Druid tanks at 13th and 18th (by 11–13 points), and the earlier Mage/Warlock solo flags remain. These are for the next balance pass.


## Balance pass 6: tanks, casters, difficulty curve (r5a–r5c)

| Round | Change | Failing checks |
|---|---|---|
| r5a | Warrior **Veteran** at 13th (+level HP, +PB on the first weapon hit each turn); Warlock **Fel Potency** at 9th (DoT ticks add Int); Shadow Bolt Rank II 5d6 / Rank III 9d6 | 15 |
| r5b | Dire Bear +3 × level HP; Chain Heal 5d8 (Rank III 6d8); monsters at 13th and 19th × 0.94 | 10 |
| r5c (13th and 19th only) | monsters at 13th and 19th × 0.97 instead (0.94 overshot to 85–86%) | 0 at 13th and 19th |

**Fixed:** tank parity (Warrior vs Druid) at every level, healer parity (Priest vs Shaman) at 12th and 20th, Warlock party damage, the party spread at 14th and 19th, and the hard spikes at 13th and 19th. Those levels now come out at 74% and 76% average days, in line with their neighbours (69–83%).

**Remaining failures (10), all accepted:**

| Check | Result | Note |
|---|---|---|
| S1 L2 Mage | solo damage +21% | unchanged since round 3 |
| S2 L3 Mage | solo win 75% | at the line |
| S2 L5 Paladin | solo win 72% | |
| S1 L9 / L10 / L16 / L18 / L20 Mage | solo damage −20% to −26% | single-target only; the Mage is top or mid-pack in parties (area damage, Polymorph) |
| S1 L11 / L12 Warlock | solo damage +21% / +20% | at the line (Shadow Bolt Rank III plus the demon); party damage is mid-pack |

Every party check (P1–P3) now passes at every level. **Playtest next:** the high levels (13th–20th) are still the least tested at the table.
