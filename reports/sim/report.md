# Balance Simulation Report: Levels 1, 3 and 5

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
