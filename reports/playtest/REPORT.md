# Playtest report

Six simulated campaigns played through the real app in real browsers (a DM and four or five players at once), plus a full run of the planned campaign *The Defias Brotherhood* and the balance simulator's check of every fight in it. Each campaign builds a party in the character form, then:

1. Checks the sheets, and sets up the map.
2. Fights on the tabletop (players acting from their combat pages, the DM from the Battle screen).
3. Shares the loot, and has everyone equip it and shop for gear.
4. Levels everyone to 3rd, picks talents, and fights again.
5. Spends downtime and earns renown, then shows handouts and an NPC.

## The parties

| Campaigns | Party | Specs |
|---|---|---|
| 1–3 | Horde: orc Warrior, troll Hunter, tauren Shaman, undead Warlock | Each campaign uses a different talent tree for everyone |
| 4–6 | Alliance: night elf Druid, gnome Mage, human Paladin, dwarf Priest, night elf Rogue | Likewise, all three trees of each class |

## Bugs found and fixed along the way

These were found by the playtests and their follow-ups, and are all fixed:

- **Combat and classes:**
  - Throwing knives ignored Finesse.
  - Mage Mana was missing its +2.
  - Paladin Mana was missing its −6 (now Base Mana − 6, minimum 3).
  - Monster stat blocks dropped the number before "(Agility save for half)".
- **Loot and items:**
  - Loot names read "Robe or vestments".
  - Random weapons were named after their table entry ("Fist weapon (claws, knuckles)").
  - 170 items said "no special rules": kit gear, reagents, crafted goods and drop-only wands. All are described now, and every item everywhere can be clicked.
  - Gear saved without its catalog link showed a generic sack and couldn't be equipped. It's repaired when the server starts.
  - A waterskin counted as a drink.
  - The warlock's soul pouch wasn't a bag.
  - A split recipe made potions called "Fire" and "Frost".
- **Bags and shops:**
  - New campaigns started with an open Trading post.
  - The shop notice covered the Level up button on phones.
  - Once starting packs were opened into their contents, rogues' and priests' bags were full on day one, so shops refused to sell to them. The emptied pack is now worn as a bag.
- **Area spells:** area spells now place, roll and apply on the map; there's no friendly fire; and monster roars and stomps work like the other area abilities.

## Balance notes

- **Paladin Mana:** Base − 6 (minimum 3) + Spirit. The simulator confirmed the change: party days survived at level 2 went from 86.9% to 88.8%.
- **Campaign 1's level-3 fight** (five hyenas, rated "Medium") took the whole party down once. It's a reminder that a pack of fast skirmishers punishes a party without a tank in front. The rating is unchanged; worth watching if more groups hit it.
- ***The Defias Brotherhood* fights,** with four-hero parties in the simulator (60 fights each):
  - Chapter 1 is easy (about 5% of the party's health per fight).
  - Bosses bite: Mother Fang costs 37% and wins 87% of the time; Ragemaw costs 27%.
  - The finale against VanCleef wins 82% of the time, costs 42% and drops about one hero. It was retuned twice to get there, from 22% (built for five players at the wrong level) and from 100%.

## The Defias Brotherhood: a full run

A party of four played every chapter in the app. They took 64 quests each and fought every planned fight. They looted, shopped, put on upgrades and levelled from 1st to 10th. **44 of 44 checks passed** ([run report](../campaigns/defias-brotherhood-run.md)).

- Everyone ended Honored with Stormwind, wearing at least four magic items.
- Every boss dropped its named treasure, and the last quest (VanCleef's letter) closed the story.
- In the browser, the DM started a chapter from the Campaign page, and a player opened an NPC card with its portrait.

## Coverage

- **Characters and classes:** all nine classes in all three talent trees, eight races, character creation in the app's form, and levelling with talents.
- **Combat:** fights on the tabletop with initiative, turn order and both sides' attacks.
- **Gear and money:** loot and need rolls, equipping, shops, bags, and every item's description.
- **Between fights:** downtime and renown, handouts, NPC cards, quests and the quest library.
- **Campaigns:** the party roster, separate campaigns, and the planned campaign chapter by chapter.

<!-- campaigns -->

## Campaign 1: Arms Warrior, Beast Mastery Hunter, Elemental Shaman, Affliction Warlock

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Maya | Durgha Bloodfist | Orc Warrior | Arms |
| Jon | Zal'tik | Troll Hunter | Beast Mastery |
| Rosa | Halona Windtotem | Tauren Shaman | Elemental |
| Kai | Edric Vane | Undead Warlock | Affliction |

**237 of 237 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 5 | 5 |
| Checking each sheet against the rulebook (level 1) | 12 | 12 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 3 | 3 |
| Fight 1 (level 1) | 52 | 52 |
| Loot | 15 | 15 |
| Equipping the new gear | 6 | 6 |
| Shopping for new gear | 26 | 26 |
| Leveling up to 3, with talents in one spec | 16 | 16 |
| Fight 2 (level 3) | 57 | 57 |
| Downtime and renown | 30 | 30 |
| Handouts and an NPC | 12 | 12 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 1: Durgha Bloodfist (Orc Warrior, Arms), Zal'tik (Troll Hunter, Beast Mastery), Halona Windtotem (Tauren Shaman, Elemental), Edric Vane (Undead Warlock, Affliction).
- Maya builds Durgha Bloodfist: level 1 Orc Warrior · 12 HP · AC 18 · 6 Rage
- Jon builds Zal'tik: level 1 Troll Hunter · 10 HP · AC 14 · 7 Mana
- Rosa builds Halona Windtotem: level 1 Tauren Shaman · 12 HP · AC 14 · 12 Mana
- Kai builds Edric Vane: level 1 Undead (Forsaken) Warlock · 8 HP · AC 11 · 13 Mana

**Checking each sheet against the rulebook (level 1)**

- Durgha Bloodfist's limited features: Grit 1/1 · short rest Use Blood Fury 1/1 · short rest Use
- Zal'tik's limited features: Berserking 1/1 · short rest Use
- Halona Windtotem's limited features: War Stomp 1/1 · short rest Use
- Edric Vane's limited features: Will of the Forsaken 1/1 · short rest Use Cannibalize 1/1 · short rest Use

**Before the fight: pets, demons and buffs**

- Zal'tik tames Grrlok: Grrlok, Wolf Ferocious pet. Eats: Meat. 11 / 11 HP AC 15 Damage Heal Bite or Claw +5 · 1d8 + 1 slashing Show abilities Mend Pet (2 Mana) Dismiss Tame a different beast Beast family… Bat (Cunning) Bear
- Edric Vane summons the Imp: Imp Soul Shards 0/10 +1 −1 Tiny Demon. A cackling fire-spitter that stays at the back and complains. 5 / 5 HP AC 14 Damage Heal Firebolt +5 · 1d10 + 2 fire Show abilities Resummon Imp Dismiss

**Fight 1 (level 1)**

- Fight 1: the DM generates a fight in Durotar (1–3), rated Medium · 4.8 of 5.1: 5 monsters.
- Scorpid Worker 1: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 2: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 3: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 4: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 5: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Durgha Bloodfist rolls initiative: 3
- Zal'tik rolls initiative: 21
- Halona Windtotem rolls initiative: 7
- Edric Vane rolls initiative: 4
- Turn order: Zal'tik 21, Scorpid Worker 1 19, Scorpid Worker 2 19, Scorpid Worker 3 19, Scorpid Worker 4 19, Scorpid Worker 5 19, Halona Windtotem 7, Edric Vane 4, Durgha Bloodfist 3
- Zal'tik hits Scorpid Worker 1: 24 vs AC 14, 7 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Scorpid Worker 1: 16 vs AC 14, 3 damage (1d8 + 1).
- Scorpid Worker 1 hits Edric Vane: 13 to hit, 6 damage (8 → 2 HP).
- Scorpid Worker 2 attacks Durgha Bloodfist: 5, miss.
- Scorpid Worker 3 hits Zal'tik: 18 to hit, 9 damage (10 → 1 HP).
- Scorpid Worker 4 attacks Durgha Bloodfist: 8, miss.
- Scorpid Worker 5 attacks Durgha Bloodfist: 14, miss.
- Halona Windtotem casts Healing Wave on Zal'tik: +19 HP (1 → 10); Mana 12 → 9.
- Edric Vane attacks Scorpid Worker 1: 10 vs AC 14, miss.
- Edric Vane's Firebolt attacks Scorpid Worker 1: 6 vs AC 14, miss.
- Durgha Bloodfist attacks Scorpid Worker 1: 6 vs AC 14, miss.
- Zal'tik attacks Scorpid Worker 1: 13 vs AC 14, miss.
- Zal'tik's Bite or Claw attacks Scorpid Worker 1: 8 vs AC 14, miss.
- Scorpid Worker 1 hits Zal'tik: 21 to hit, 5 damage (10 → 5 HP).
- Scorpid Worker 2 attacks Durgha Bloodfist: 16, miss.
- Scorpid Worker 3 hits Halona Windtotem: 20 to hit, 4 damage (12 → 8 HP).
- Scorpid Worker 4 attacks Durgha Bloodfist: 7, miss.
- Scorpid Worker 5 attacks Durgha Bloodfist: 6, miss.
- Halona Windtotem casts Healing Wave on Edric Vane: +18 HP (2 → 11); Mana 10 → 7.
- Edric Vane hits Scorpid Worker 1: 24 vs AC 14, 13 damage (2d6 + 3).
- Scorpid Worker 1 is down.
- Edric Vane's Firebolt attacks Scorpid Worker 2: 11 vs AC 14, miss.
- Durgha Bloodfist hits Scorpid Worker 2: 17 vs AC 14, 11 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Zal'tik hits Scorpid Worker 2: 20 vs AC 14, 8 damage (1d6 + 3).
- Scorpid Worker 2 is down.
- Zal'tik's Bite or Claw hits Scorpid Worker 3: 15 vs AC 14, 4 damage (1d8 + 1).
- Scorpid Worker 3 attacks Durgha Bloodfist: 10, miss.
- Scorpid Worker 4 attacks Halona Windtotem: 13, miss.
- Scorpid Worker 5 attacks Durgha Bloodfist: 13, miss.
- Halona Windtotem hits Scorpid Worker 3: 16 vs AC 14, 9 damage (2d8).
- Edric Vane attacks Scorpid Worker 3: 12 vs AC 14, miss.
- Edric Vane's Firebolt attacks Scorpid Worker 3: 9 vs AC 14, miss.
- Durgha Bloodfist attacks Scorpid Worker 3: 8 vs AC 14, miss.
- Zal'tik hits Scorpid Worker 3: 14 vs AC 14, 8 damage (1d6 + 3).
- Scorpid Worker 3 is down.
- Zal'tik's Bite or Claw hits Scorpid Worker 4: 21 vs AC 14, 2 damage (1d8 + 1).
- Scorpid Worker 4 attacks Zal'tik: 12, miss.
- Scorpid Worker 5 attacks Durgha Bloodfist: 15, miss.
- Halona Windtotem attacks Scorpid Worker 4: 6 vs AC 14, miss.
- Edric Vane hits Scorpid Worker 4: 24 vs AC 14, 14 damage (2d6 + 3).
- Scorpid Worker 4 is down.
- Edric Vane's Firebolt hits Scorpid Worker 5: 23 vs AC 14, 11 damage (1d10 + 2).
- Durgha Bloodfist hits Scorpid Worker 5: 21 vs AC 14, 9 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Scorpid Worker 5 is down.
- All the monsters are down in round 5.

**Loot**

- The loot: Minor Healing Potion → Durgha Bloodfist; Torn hide scrap → Zal'tik; Cracked claw → Halona Windtotem; Torn hide scrap → Edric Vane; Scout's Amulet of the Tiger → Durgha Bloodfist; Polished Halberd of the Tiger → Zal'tik; Ridge Sash of the Owl → Halona Windtotem; Worn Ring of Spirit → Edric Vane; 5c in coins.

**Equipping the new gear**

- Minor Healing Potion isn't something to wear (not gear).
- Torn hide scrap isn't something to wear (no slot).
- Cracked claw isn't something to wear (no slot).
- Torn hide scrap isn't something to wear (no slot).
- Durgha Bloodfist wears Scout's Amulet of the Tiger (uncommon neck, +1 agi): AC 18 → 18.
- Zal'tik keeps the Polished Halberd of the Tiger in their bags to sell (they stick with their own weapon).
- Halona Windtotem wears Ridge Sash of the Owl (uncommon waist, +1 int): AC 14 → 14.
- Edric Vane wears Worn Ring of Spirit (uncommon ring, +1 spi): AC 11 → 11.

**Shopping for new gear**

- Durgha Bloodfist buys and puts on a Banded mail (200s).
- Zal'tik buys and puts on a Chain shirt (50s).
- Halona Windtotem buys and puts on a Chain shirt (50s).
- Edric Vane buys and puts on a Lesser magic wand (50s).

**Leveling up to 3, with talents in one spec**

- Durgha Bloodfist reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Hamstring New technique: Thunder Clap · 1d8 Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take
- Durgha Bloodfist takes Improved Heroic Strike in Arms.
- Zal'tik reaches level 2: What you gain Mana 7 → 8 Talent point +1 (spend it on the Talents tab) Aspects New technique: Arcane Shot · 1d6 New technique: Serpent Sting · 1d6 New technique: Hunter's Mark · 1d4 Hit points Roll 1d8 +2 (Stamina), or t
- Zal'tik takes Improved Aspect of the Hawk in Beast Mastery.
- Halona Windtotem reaches level 2: What you gain Mana 12 → 14 Talent point +1 (spend it on the Talents tab) Shocks New spell: Earth Shock · 1d8 New totem: Earthbind Totem Hostile creatures within 20 ft of the totem have their speed halved. Hit points Roll
- Halona Windtotem takes Convection in Elemental.
- Edric Vane reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Corruption · 1d6 New spell: Curse of Weakness · 1d4 New spell: Life Tap New spell: Immolate · 1d8 Hit points Roll 1d6 +2 (Stamina), or t
- Edric Vane takes Suppression in Affliction.
- Durgha Bloodfist reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Bloodrage New technique: Sunder Armor Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the a
- Durgha Bloodfist takes Improved Heroic Strike in Arms.
- Zal'tik reaches level 3: What you gain Mana 8 → 9 Talent point +1 (spend it on the Talents tab) New technique: Concussive Shot Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Zal'tik takes Improved Aspect of the Hawk in Beast Mastery.
- Halona Windtotem reaches level 3: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Lightning Shield · 1d6 New totem: Stoneclaw Totem The totem has 5 × your level hit points. At the start of each of your turns, each host
- Halona Windtotem takes Concussion in Elemental.
- Edric Vane reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) New spell: Curse of Agony · 1d4 New spell: Fear Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take
- Edric Vane takes Improved Corruption in Affliction.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Durotar (1–3), rated Medium · 4.2 of 5.1: 4 monsters.
- Razormane Thornweaver: level 3 normal, HP 27, AC 11, attacks Staff (only when it can't cast) +4 1d6 + 3 bludgeoning
- Razormane Hunter: level 3 normal, HP 29, AC 12, attacks Javelins (ranged 80/320 ft) +4 1d10 + 6 piercing
- Bristleback Boar: level 3 normal, HP 43, AC 11, attacks Tusks +4 1d10 + 6 piercing
- Razormane Quilboar: level 3 normal, HP 43, AC 11, attacks Spiked club +4 1d10 + 6 bludgeoning
- Durgha Bloodfist rolls initiative: 9
- Zal'tik rolls initiative: 8
- Halona Windtotem rolls initiative: 16
- Edric Vane rolls initiative: 3
- Turn order: Razormane Thornweaver 21, Halona Windtotem 16, Razormane Hunter 10, Durgha Bloodfist 9, Zal'tik 8, Bristleback Boar 6, Razormane Quilboar 4, Edric Vane 3
- Razormane Thornweaver attacks Durgha Bloodfist: 14, miss.
- Halona Windtotem hits Razormane Thornweaver: 14 vs AC 11, 1 damage (1d8).
- Razormane Hunter attacks Durgha Bloodfist: 10, miss.
- Durgha Bloodfist hits Razormane Thornweaver: 13 vs AC 11, 12 damage (1d8 + 3 + 1d8 + 2, with Heroic Strike).
- Zal'tik attacks Razormane Thornweaver: 9 vs AC 11, miss.
- Zal'tik's Bite or Claw attacks Razormane Thornweaver: 8 vs AC 11, miss.
- Bristleback Boar attacks Durgha Bloodfist: 17, miss.
- Razormane Quilboar hits Durgha Bloodfist: 20 to hit, 15 damage (28 → 13 HP).
- Edric Vane hits Razormane Thornweaver: 11 vs AC 11, 7 damage (1d8 + 3).
- Edric Vane's Firebolt hits Razormane Thornweaver: 12 vs AC 11, 8 damage (1d10 + 2).
- Razormane Thornweaver is down.
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +11 HP (13 → 24); Mana 15 → 12.
- Razormane Hunter attacks Durgha Bloodfist: 16, miss.
- Durgha Bloodfist hits Razormane Hunter: 19 vs AC 12, 16 damage (1d8 + 3 + 1d8 + 2, with Heroic Strike).
- Zal'tik hits Razormane Hunter: 15 vs AC 12, 8 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Razormane Hunter: 22 vs AC 12, 9 damage (1d8 + 1).
- Razormane Hunter is down.
- Bristleback Boar attacks Durgha Bloodfist: 17, miss.
- Razormane Quilboar attacks Durgha Bloodfist: 10, miss.
- Edric Vane hits Bristleback Boar: 23 vs AC 11, 5 damage (1d8 + 3).
- Edric Vane's Firebolt hits Bristleback Boar: 22 vs AC 11, 7 damage (1d10 + 2).
- Halona Windtotem hits Bristleback Boar: 24 (natural 20) vs AC 11, 13 damage (2d8 (critical)).
- Durgha Bloodfist attacks Bristleback Boar: 7 vs AC 11, miss.
- Zal'tik attacks Bristleback Boar: 10 vs AC 11, miss.
- Zal'tik's Bite or Claw attacks Bristleback Boar: 8 vs AC 11, miss.
- Bristleback Boar attacks Durgha Bloodfist: 16, miss.
- Razormane Quilboar attacks Durgha Bloodfist: 9, miss.
- Edric Vane hits Bristleback Boar: 16 vs AC 11, 5 damage (1d8 + 3).
- Edric Vane's Firebolt hits Bristleback Boar: 11 vs AC 11, 10 damage (1d10 + 2).
- Halona Windtotem attacks Bristleback Boar: 10 vs AC 11, miss.
- Durgha Bloodfist hits Bristleback Boar: 24 vs AC 11, 13 damage (1d8 + 3 + 1d8 + 2, with Heroic Strike).
- Bristleback Boar is down.
- Zal'tik attacks Razormane Quilboar: 8 vs AC 11, miss.
- Zal'tik's Bite or Claw hits Razormane Quilboar: 25 (natural 20) vs AC 11, 11 damage (2d8 + 1 (critical)).
- Razormane Quilboar hits Zal'tik: 24 to hit, 21 damage (24 → 3 HP).
- Edric Vane attacks Razormane Quilboar: 8 vs AC 11, miss.
- Edric Vane's Firebolt hits Razormane Quilboar: 22 vs AC 11, 12 damage (1d10 + 2).
- Halona Windtotem casts Healing Wave on Zal'tik: +15 HP (3 → 18); Mana 10 → 7.
- Durgha Bloodfist hits Razormane Quilboar: 12 vs AC 11, 10 damage (1d8 + 3 + 1d8 + 2, with Heroic Strike).
- Zal'tik hits Razormane Quilboar: 23 vs AC 11, 9 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Razormane Quilboar: 11 vs AC 11, 6 damage (1d8 + 1).
- Razormane Quilboar is down.
- All the monsters are down in round 5.

**Downtime and renown**

- Durgha Bloodfist, downtime: Work for pay (17 vs DC 12: success). A day's work: 15c.
- Durgha Bloodfist, downtime: Earn reputation (6 vs DC 12: setback). The errand goes badly: no marks, and Argent Dawn's quest-givers are cool to you until your next session ends.
- Durgha Bloodfist, downtime: Stay at an inn. A night at the inn: you're Rested.
- Zal'tik, downtime: Work for pay (20 vs DC 12: success). A day's work: 15c.
- Zal'tik, downtime: Earn reputation (19 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Zal'tik, downtime: Train your pet (9 vs DC 12: failure). No progress on Dash.
- Halona Windtotem, downtime: Work for pay (7 vs DC 12: setback). A bad day: no pay, and the GM can add a complication.
- Halona Windtotem, downtime: Earn reputation (6 vs DC 12: setback). The errand goes badly: no marks, and Argent Dawn's quest-givers are cool to you until your next session ends.
- Halona Windtotem, downtime: Commune (19 vs DC 12: success). The GM answers one yes-or-no question about the next few days.
- Edric Vane, downtime: Work for pay (10 vs DC 12: failure). A day's work: 6c.
- Edric Vane, downtime: Earn reputation (22 vs DC 12: great). 2 reputation marks with Argent Dawn.
- Edric Vane, downtime: Stay at an inn. A night at the inn: you're Rested.

</details>

<details><summary>Screenshots</summary>

![01-sheet-warrior.jpg](campaign-1/img/01-sheet-warrior.jpg)
![02-sheet-hunter.jpg](campaign-1/img/02-sheet-hunter.jpg)
![03-sheet-shaman.jpg](campaign-1/img/03-sheet-shaman.jpg)
![04-sheet-warlock.jpg](campaign-1/img/04-sheet-warlock.jpg)
![10-encounter-Fight 1.jpg](campaign-1/img/10-encounter-Fight%201.jpg)
![11-Fight1-round1.jpg](campaign-1/img/11-Fight1-round1.jpg)
![12-Fight1-end.jpg](campaign-1/img/12-Fight1-end.jpg)
![13-Fight1-dm-end.jpg](campaign-1/img/13-Fight1-dm-end.jpg)
![15-equip-warrior.jpg](campaign-1/img/15-equip-warrior.jpg)
![16-equip-shaman.jpg](campaign-1/img/16-equip-shaman.jpg)
![17-equip-warlock.jpg](campaign-1/img/17-equip-warlock.jpg)
![18-shops.jpg](campaign-1/img/18-shops.jpg)

</details>

## Campaign 2: Fury Warrior, Marksmanship Hunter, Enhancement Shaman, Demonology Warlock

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Maya | Durgha Bloodfist | Orc Warrior | Fury |
| Jon | Zal'tik | Troll Hunter | Marksmanship |
| Rosa | Halona Windtotem | Tauren Shaman | Enhancement |
| Kai | Edric Vane | Undead Warlock | Demonology |

**227 of 227 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 5 | 5 |
| Checking each sheet against the rulebook (level 1) | 12 | 12 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 3 | 3 |
| Fight 1 (level 1) | 33 | 33 |
| Loot | 13 | 13 |
| Equipping the new gear | 4 | 4 |
| Shopping for new gear | 26 | 26 |
| Leveling up to 3, with talents in one spec | 16 | 16 |
| Fight 2 (level 3) | 70 | 70 |
| Downtime and renown | 30 | 30 |
| Handouts and an NPC | 12 | 12 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 2: Durgha Bloodfist (Orc Warrior, Fury), Zal'tik (Troll Hunter, Marksmanship), Halona Windtotem (Tauren Shaman, Enhancement), Edric Vane (Undead Warlock, Demonology).
- Maya builds Durgha Bloodfist: level 1 Orc Warrior · 12 HP · AC 18 · 6 Rage
- Jon builds Zal'tik: level 1 Troll Hunter · 10 HP · AC 14 · 7 Mana
- Rosa builds Halona Windtotem: level 1 Tauren Shaman · 12 HP · AC 14 · 12 Mana
- Kai builds Edric Vane: level 1 Undead (Forsaken) Warlock · 8 HP · AC 11 · 13 Mana

**Checking each sheet against the rulebook (level 1)**

- Durgha Bloodfist's limited features: Grit 1/1 · short rest Use Blood Fury 1/1 · short rest Use
- Zal'tik's limited features: Berserking 1/1 · short rest Use
- Halona Windtotem's limited features: War Stomp 1/1 · short rest Use
- Edric Vane's limited features: Will of the Forsaken 1/1 · short rest Use Cannibalize 1/1 · short rest Use

**Before the fight: pets, demons and buffs**

- Zal'tik tames Grrlok: Grrlok, Wolf Ferocious pet. Eats: Meat. 11 / 11 HP AC 15 Damage Heal Bite or Claw +5 · 1d8 + 1 slashing Show abilities Mend Pet (2 Mana) Dismiss Tame a different beast Beast family… Bat (Cunning) Bear
- Edric Vane summons the Imp: Imp Soul Shards 0/10 +1 −1 Tiny Demon. A cackling fire-spitter that stays at the back and complains. 5 / 5 HP AC 14 Damage Heal Firebolt +5 · 1d10 + 2 fire Show abilities Resummon Imp Dismiss

**Fight 1 (level 1)**

- Fight 1: the DM generates a fight in Durotar (1–3), rated Medium · 4.8 of 5.1: 5 monsters.
- Scorpid Worker 1: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 2: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 3: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 4: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 5: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Durgha Bloodfist rolls initiative: 21
- Zal'tik rolls initiative: 23
- Halona Windtotem rolls initiative: 12
- Edric Vane rolls initiative: 14
- Turn order: Zal'tik 23, Durgha Bloodfist 21, Edric Vane 14, Scorpid Worker 1 14, Scorpid Worker 2 14, Scorpid Worker 3 14, Scorpid Worker 4 14, Scorpid Worker 5 14, Halona Windtotem 12
- Zal'tik hits Scorpid Worker 1: 20 vs AC 14, 4 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Scorpid Worker 1: 15 vs AC 14, 4 damage (1d8 + 1).
- Durgha Bloodfist attacks Scorpid Worker 1: 6 vs AC 14, miss.
- Edric Vane hits Scorpid Worker 1: 20 vs AC 14, 15 damage (2d6 + 3).
- Scorpid Worker 1 is down.
- Edric Vane's Firebolt attacks Scorpid Worker 2: 6 vs AC 14, miss.
- Scorpid Worker 2 attacks Zal'tik: 13, miss.
- Scorpid Worker 3 attacks Durgha Bloodfist: 5, miss.
- Scorpid Worker 4 attacks Halona Windtotem: 11, miss.
- Scorpid Worker 5 attacks Durgha Bloodfist: 12, miss.
- Halona Windtotem attacks Scorpid Worker 2: 12 vs AC 14, miss.
- Zal'tik hits Scorpid Worker 2: 18 vs AC 14, 6 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Scorpid Worker 2: 20 vs AC 14, 8 damage (1d8 + 1).
- Scorpid Worker 2 is down.
- Durgha Bloodfist hits Scorpid Worker 3: 23 vs AC 14, 16 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Scorpid Worker 3 is down.
- Edric Vane hits Scorpid Worker 4: 25 (natural 20) vs AC 14, 15 damage (4d6 + 3 (critical)).
- Scorpid Worker 4 is down.
- Edric Vane's Firebolt hits Scorpid Worker 5: 15 vs AC 14, 11 damage (1d10 + 2).
- Scorpid Worker 5 attacks Durgha Bloodfist: 5, miss.
- Halona Windtotem hits Scorpid Worker 5: 14 vs AC 14, 9 damage (2d8).
- Scorpid Worker 5 is down.
- All the monsters are down in round 3.

**Loot**

- The loot: Torn hide scrap → Durgha Bloodfist; Gnawed bone → Zal'tik; Scout's Circlet of the Eagle → Halona Windtotem; Ridge Pike of Healing → Edric Vane; Scout's Hood of Spirit → Durgha Bloodfist; Scout's War pick of Sorcery → Zal'tik; 4c in coins.

**Equipping the new gear**

- Torn hide scrap isn't something to wear (no slot).
- Gnawed bone isn't something to wear (no slot).
- Halona Windtotem wears Scout's Circlet of the Eagle (uncommon head, +1 int): AC 14 → 14.
- Edric Vane keeps the Ridge Pike of Healing in their bags to sell (they stick with their own weapon).
- Durgha Bloodfist wears Scout's Hood of Spirit (uncommon head, +1 spi): AC 18 → 18.
- Zal'tik keeps the Scout's War pick of Sorcery in their bags to sell (they stick with their own weapon).

**Shopping for new gear**

- Durgha Bloodfist buys and puts on a Banded mail (200s).
- Zal'tik buys and puts on a Chain shirt (50s).
- Halona Windtotem buys and puts on a Chain shirt (50s).
- Edric Vane buys and puts on a Lesser magic wand (50s).

**Leveling up to 3, with talents in one spec**

- Durgha Bloodfist reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Hamstring New technique: Thunder Clap · 1d8 Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take
- Durgha Bloodfist takes Booming Voice in Fury.
- Zal'tik reaches level 2: What you gain Mana 7 → 8 Talent point +1 (spend it on the Talents tab) Aspects New technique: Arcane Shot · 1d6 New technique: Serpent Sting · 1d6 New technique: Hunter's Mark · 1d4 Hit points Roll 1d8 +2 (Stamina), or t
- Zal'tik takes Improved Concussive Shot in Marksmanship.
- Halona Windtotem reaches level 2: What you gain Mana 12 → 14 Talent point +1 (spend it on the Talents tab) Shocks New spell: Earth Shock · 1d8 New totem: Earthbind Totem Hostile creatures within 20 ft of the totem have their speed halved. Hit points Roll
- Halona Windtotem takes Ancestral Knowledge in Enhancement.
- Edric Vane reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Corruption · 1d6 New spell: Curse of Weakness · 1d4 New spell: Life Tap New spell: Immolate · 1d8 Hit points Roll 1d6 +2 (Stamina), or t
- Edric Vane takes Improved Healthstone in Demonology.
- Durgha Bloodfist reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Bloodrage New technique: Sunder Armor Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the a
- Durgha Bloodfist takes Cruelty in Fury.
- Zal'tik reaches level 3: What you gain Mana 8 → 9 Talent point +1 (spend it on the Talents tab) New technique: Concussive Shot Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Zal'tik takes Efficiency in Marksmanship.
- Halona Windtotem reaches level 3: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Lightning Shield · 1d6 New totem: Stoneclaw Totem The totem has 5 × your level hit points. At the start of each of your turns, each host
- Halona Windtotem takes Ancestral Knowledge in Enhancement.
- Edric Vane reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) New spell: Curse of Agony · 1d4 New spell: Fear Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take
- Edric Vane takes Improved Healthstone in Demonology.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Durotar (1–3), rated Medium · 4.2 of 5.1: 4 monsters.
- Razormane Defender: level 3 normal, HP 29, AC 14, attacks Spear +4 1d10 + 6 piercing
- Bristleback Boar 1: level 3 normal, HP 43, AC 11, attacks Tusks +4 1d10 + 6 piercing
- Bristleback Boar 2: level 3 normal, HP 43, AC 11, attacks Tusks +4 1d10 + 6 piercing
- Bristleback Boar 3: level 3 normal, HP 43, AC 11, attacks Tusks +4 1d10 + 6 piercing
- Durgha Bloodfist rolls initiative: 14
- Zal'tik rolls initiative: 6
- Halona Windtotem rolls initiative: 13
- Edric Vane rolls initiative: 9
- Turn order: Razormane Defender 19, Durgha Bloodfist 14, Halona Windtotem 13, Edric Vane 9, Bristleback Boar 1 7, Bristleback Boar 2 7, Bristleback Boar 3 7, Zal'tik 6
- Razormane Defender attacks Durgha Bloodfist: 12, miss.
- Durgha Bloodfist hits Razormane Defender: 23 vs AC 14, 16 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Halona Windtotem attacks Razormane Defender: 7 vs AC 14, miss.
- Edric Vane hits Razormane Defender: 15 vs AC 14, 8 damage (1d8 + 3).
- Edric Vane's Firebolt attacks Razormane Defender: 7 vs AC 14, miss.
- Bristleback Boar 1 attacks Durgha Bloodfist: 12, miss.
- Bristleback Boar 2 hits Zal'tik: 16 to hit, 13 damage (24 → 11 HP).
- Bristleback Boar 3 hits Durgha Bloodfist: 23 to hit, 10 damage (28 → 18 HP).
- Zal'tik hits Razormane Defender: 24 vs AC 14, 11 damage (1d6 + 3 + 1d6).
- Razormane Defender is down.
- Zal'tik's Bite or Claw attacks Bristleback Boar 1: 10 vs AC 11, miss.
- Durgha Bloodfist hits Bristleback Boar 1: 23 vs AC 11, 15 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Halona Windtotem casts Healing Wave on Zal'tik: +15 HP (12 → 24); Mana 15 → 12.
- Edric Vane hits Bristleback Boar 1: 21 vs AC 11, 5 damage (1d8 + 3).
- Edric Vane's Firebolt hits Bristleback Boar 1: 12 vs AC 11, 6 damage (1d10 + 2).
- Bristleback Boar 1 hits Edric Vane: 15 to hit, 8 damage (23 → 15 HP).
- Bristleback Boar 2 hits Edric Vane: 20 to hit, 13 damage (15 → 2 HP).
- Bristleback Boar 3 hits Halona Windtotem: 23 to hit, 15 damage (30 → 15 HP).
- Zal'tik hits Bristleback Boar 1: 23 vs AC 11, 5 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Bristleback Boar 1: 21 vs AC 11, 6 damage (1d8 + 1).
- Durgha Bloodfist attacks Bristleback Boar 1: 6 vs AC 11, miss.
- Halona Windtotem casts Healing Wave on Edric Vane: +13 HP (2 → 15); Mana 13 → 10.
- Edric Vane hits Bristleback Boar 1: 12 vs AC 11, 4 damage (1d8 + 3).
- Edric Vane's Firebolt attacks Bristleback Boar 1: 8 vs AC 11, miss.
- Bristleback Boar 1 attacks Durgha Bloodfist: 6, miss.
- Bristleback Boar 2 attacks Edric Vane: 9, miss.
- Bristleback Boar 3 hits Durgha Bloodfist: 21 to hit, 7 damage (18 → 11 HP).
- Zal'tik hits Bristleback Boar 1: 24 vs AC 11, 10 damage (1d6 + 3 + 1d6).
- Bristleback Boar 1 is down.
- Zal'tik's Bite or Claw attacks Bristleback Boar 2: 10 vs AC 11, miss.
- Durgha Bloodfist hits Bristleback Boar 2: 22 vs AC 11, 13 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +19 HP (11 → 28); Mana 11 → 8.
- Edric Vane hits Bristleback Boar 2: 19 vs AC 11, 6 damage (1d8 + 3).
- Edric Vane's Firebolt hits Bristleback Boar 2: 22 vs AC 11, 9 damage (1d10 + 2).
- Bristleback Boar 2 hits Durgha Bloodfist: 20 to hit, 10 damage (28 → 18 HP).
- Bristleback Boar 3 attacks Durgha Bloodfist: 8, miss.
- Zal'tik hits Bristleback Boar 2: 17 vs AC 11, 6 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Bristleback Boar 2: 25 (natural 20) vs AC 11, 4 damage (2d8 + 1 (critical)).
- Durgha Bloodfist hits Bristleback Boar 2: 18 vs AC 11, 11 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Bristleback Boar 2 is down.
- Halona Windtotem casts Healing Wave on Halona Windtotem: +13 HP (15 → 28); Mana 9 → 6.
- Edric Vane hits Bristleback Boar 3: 15 vs AC 11, 10 damage (1d8 + 3).
- Edric Vane's Firebolt hits Bristleback Boar 3: 18 vs AC 11, 11 damage (1d10 + 2).
- Bristleback Boar 3 hits Edric Vane: 21 to hit, 7 damage (15 → 8 HP).
- Zal'tik hits Bristleback Boar 3: 13 vs AC 11, 9 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Bristleback Boar 3: 18 vs AC 11, 6 damage (1d8 + 1).
- The DM calls it after round 5; the rest flee.

**Downtime and renown**

- Durgha Bloodfist, downtime: Work for pay (9 vs DC 12: failure). A day's work: 6c.
- Durgha Bloodfist, downtime: Earn reputation (12 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Durgha Bloodfist, downtime: Stay at an inn. A night at the inn: you're Rested.
- Zal'tik, downtime: Work for pay (9 vs DC 12: failure). A day's work: 6c.
- Zal'tik, downtime: Earn reputation (25 vs DC 12: great). 2 reputation marks with Argent Dawn.
- Zal'tik, downtime: Train your pet (3 vs DC 12: setback). Your pet sulks: it's Unhappy (−2 damage) next session.
- Halona Windtotem, downtime: Work for pay (20 vs DC 12: success). A day's work: 15c.
- Halona Windtotem, downtime: Earn reputation (23 vs DC 12: great). 2 reputation marks with Argent Dawn.
- Halona Windtotem, downtime: Commune (9 vs DC 12: failure). Silence.
- Edric Vane, downtime: Work for pay (17 vs DC 12: success). A day's work: 15c.
- Edric Vane, downtime: Earn reputation (16 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Edric Vane, downtime: Stay at an inn. A night at the inn: you're Rested.

</details>

<details><summary>Screenshots</summary>

![01-sheet-warrior.jpg](campaign-2/img/01-sheet-warrior.jpg)
![02-sheet-hunter.jpg](campaign-2/img/02-sheet-hunter.jpg)
![03-sheet-shaman.jpg](campaign-2/img/03-sheet-shaman.jpg)
![04-sheet-warlock.jpg](campaign-2/img/04-sheet-warlock.jpg)
![10-encounter-Fight 1.jpg](campaign-2/img/10-encounter-Fight%201.jpg)
![11-Fight1-round1.jpg](campaign-2/img/11-Fight1-round1.jpg)
![12-Fight1-end.jpg](campaign-2/img/12-Fight1-end.jpg)
![13-Fight1-dm-end.jpg](campaign-2/img/13-Fight1-dm-end.jpg)
![15-equip-shaman.jpg](campaign-2/img/15-equip-shaman.jpg)
![16-equip-warrior.jpg](campaign-2/img/16-equip-warrior.jpg)
![17-shops.jpg](campaign-2/img/17-shops.jpg)
![18-shop-warrior.jpg](campaign-2/img/18-shop-warrior.jpg)

</details>

## Campaign 3: Protection Warrior, Survival Hunter, Restoration Shaman, Destruction Warlock

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Maya | Durgha Bloodfist | Orc Warrior | Protection |
| Jon | Zal'tik | Troll Hunter | Survival |
| Rosa | Halona Windtotem | Tauren Shaman | Restoration |
| Kai | Edric Vane | Undead Warlock | Destruction |

**233 of 233 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 5 | 5 |
| Checking each sheet against the rulebook (level 1) | 12 | 12 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 3 | 3 |
| Fight 1 (level 1) | 45 | 45 |
| Loot | 14 | 14 |
| Equipping the new gear | 6 | 6 |
| Shopping for new gear | 26 | 26 |
| Leveling up to 3, with talents in one spec | 16 | 16 |
| Fight 2 (level 3) | 61 | 61 |
| Downtime and renown | 30 | 30 |
| Handouts and an NPC | 12 | 12 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 3: Durgha Bloodfist (Orc Warrior, Protection), Zal'tik (Troll Hunter, Survival), Halona Windtotem (Tauren Shaman, Restoration), Edric Vane (Undead Warlock, Destruction).
- Maya builds Durgha Bloodfist: level 1 Orc Warrior · 12 HP · AC 18 · 6 Rage
- Jon builds Zal'tik: level 1 Troll Hunter · 10 HP · AC 14 · 7 Mana
- Rosa builds Halona Windtotem: level 1 Tauren Shaman · 12 HP · AC 14 · 12 Mana
- Kai builds Edric Vane: level 1 Undead (Forsaken) Warlock · 8 HP · AC 11 · 13 Mana

**Checking each sheet against the rulebook (level 1)**

- Durgha Bloodfist's limited features: Grit 1/1 · short rest Use Blood Fury 1/1 · short rest Use
- Zal'tik's limited features: Berserking 1/1 · short rest Use
- Halona Windtotem's limited features: War Stomp 1/1 · short rest Use
- Edric Vane's limited features: Will of the Forsaken 1/1 · short rest Use Cannibalize 1/1 · short rest Use

**Before the fight: pets, demons and buffs**

- Zal'tik tames Grrlok: Grrlok, Wolf Ferocious pet. Eats: Meat. 11 / 11 HP AC 15 Damage Heal Bite or Claw +5 · 1d8 + 1 slashing Show abilities Mend Pet (2 Mana) Dismiss Tame a different beast Beast family… Bat (Cunning) Bear
- Edric Vane summons the Imp: Imp Soul Shards 0/10 +1 −1 Tiny Demon. A cackling fire-spitter that stays at the back and complains. 5 / 5 HP AC 14 Damage Heal Firebolt +5 · 1d10 + 2 fire Show abilities Resummon Imp Dismiss

**Fight 1 (level 1)**

- Fight 1: the DM generates a fight in Durotar (1–3), rated Medium · 4.2 of 5.1: 4 monsters.
- Bristleback Boar 1: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Bristleback Boar 2: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Bristleback Boar 3: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Razormane Defender: level 1 normal, HP 14, AC 14, attacks Spear +4 1d6 + 3 piercing
- Durgha Bloodfist rolls initiative: 9
- Zal'tik rolls initiative: 5
- Halona Windtotem rolls initiative: 7
- Edric Vane rolls initiative: 3
- Turn order: Bristleback Boar 1 10, Bristleback Boar 2 10, Bristleback Boar 3 10, Durgha Bloodfist 9, Razormane Defender 8, Halona Windtotem 7, Zal'tik 5, Edric Vane 3
- Bristleback Boar 1 attacks Durgha Bloodfist: 11, miss.
- Bristleback Boar 2 attacks Halona Windtotem: 6, miss.
- Bristleback Boar 3 attacks Edric Vane: 6, miss.
- Durgha Bloodfist hits Bristleback Boar 1: 11 vs AC 11, 7 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Razormane Defender attacks Durgha Bloodfist: 15, miss.
- Halona Windtotem attacks Bristleback Boar 1: 8 vs AC 11, miss.
- Zal'tik hits Bristleback Boar 1: 12 vs AC 11, 6 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Bristleback Boar 1: 24 vs AC 11, 4 damage (1d8 + 1).
- Edric Vane hits Bristleback Boar 1: 15 vs AC 11, 10 damage (2d6 + 3).
- Bristleback Boar 1 is down.
- Edric Vane's Firebolt hits Bristleback Boar 2: 17 vs AC 11, 5 damage (1d10 + 2).
- Bristleback Boar 2 hits Durgha Bloodfist: 21 to hit, 7 damage (12 → 5 HP).
- Bristleback Boar 3 attacks Durgha Bloodfist: 17, miss.
- Durgha Bloodfist hits Bristleback Boar 2: 21 vs AC 11, 13 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Razormane Defender attacks Halona Windtotem: 12, miss.
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +10 HP (5 → 12); Mana 10 → 7.
- Zal'tik hits Bristleback Boar 2: 11 vs AC 11, 8 damage (1d6 + 3).
- Bristleback Boar 2 is down.
- Zal'tik's Bite or Claw hits Bristleback Boar 3: 23 vs AC 11, 4 damage (1d8 + 1).
- Edric Vane attacks Bristleback Boar 3: 8 vs AC 11, miss.
- Edric Vane's Firebolt attacks Bristleback Boar 3: 10 vs AC 11, miss.
- Bristleback Boar 3 attacks Durgha Bloodfist: 14, miss.
- Durgha Bloodfist hits Bristleback Boar 3: 21 vs AC 11, 18 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Bristleback Boar 3 is down.
- Razormane Defender hits Halona Windtotem: 17 to hit, 5 damage (12 → 7 HP).
- Halona Windtotem hits Razormane Defender: 22 vs AC 14, 6 damage (2d8).
- Zal'tik hits Razormane Defender: 18 vs AC 14, 6 damage (1d6 + 3).
- Zal'tik's Bite or Claw attacks Razormane Defender: 7 vs AC 14, miss.
- Edric Vane hits Razormane Defender: 19 vs AC 14, 12 damage (2d6 + 3).
- Razormane Defender is down.
- All the monsters are down in round 4.

**Loot**

- The loot: Gnawed bone → Durgha Bloodfist; Splintered tusk → Zal'tik; Cloth I → Halona Windtotem; Worn Cape of the Owl → Edric Vane; Sentry's Sandals of the Gorilla → Durgha Bloodfist; Bandit's Brigandine of the Gorilla → Zal'tik; Polished Fist weapon of the Owl → Halona Windtotem; 6c in coins.

**Equipping the new gear**

- Gnawed bone isn't something to wear (no slot).
- Splintered tusk isn't something to wear (no slot).
- Cloth I isn't something to wear (not gear).
- Edric Vane wears Worn Cape of the Owl (uncommon back, +1 int): AC 11 → 11.
- Durgha Bloodfist wears Sentry's Sandals of the Gorilla (uncommon feet, +1 int): AC 18 → 18.
- Zal'tik wears Bandit's Brigandine of the Gorilla (uncommon chest, +1 str): AC 14 → 16.
- Halona Windtotem keeps the Polished Fist weapon of the Owl in their bags to sell (they stick with their own weapon).

**Shopping for new gear**

- Durgha Bloodfist buys and puts on a Banded mail (200s).
- Zal'tik buys and puts on a Chain shirt (50s).
- Halona Windtotem buys and puts on a Chain shirt (50s).
- Edric Vane buys and puts on a Lesser magic wand (50s).

**Leveling up to 3, with talents in one spec**

- Durgha Bloodfist reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Hamstring New technique: Thunder Clap · 1d8 Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take
- Durgha Bloodfist takes Shield Specialization in Protection.
- Zal'tik reaches level 2: What you gain Mana 7 → 8 Talent point +1 (spend it on the Talents tab) Aspects New technique: Arcane Shot · 1d6 New technique: Serpent Sting · 1d6 New technique: Hunter's Mark · 1d4 Hit points Roll 1d8 +2 (Stamina), or t
- Zal'tik takes Monster Slaying in Survival.
- Halona Windtotem reaches level 2: What you gain Mana 12 → 14 Talent point +1 (spend it on the Talents tab) Shocks New spell: Earth Shock · 1d8 New totem: Earthbind Totem Hostile creatures within 20 ft of the totem have their speed halved. Hit points Roll
- Halona Windtotem takes Improved Healing Wave in Restoration.
- Edric Vane reaches level 2: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Corruption · 1d6 New spell: Curse of Weakness · 1d4 New spell: Life Tap New spell: Immolate · 1d8 Hit points Roll 1d6 +2 (Stamina), or t
- Edric Vane takes Improved Shadow Bolt in Destruction.
- Durgha Bloodfist reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Bloodrage New technique: Sunder Armor Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the a
- Durgha Bloodfist takes Shield Specialization in Protection.
- Zal'tik reaches level 3: What you gain Mana 8 → 9 Talent point +1 (spend it on the Talents tab) New technique: Concussive Shot Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Zal'tik takes Monster Slaying in Survival.
- Halona Windtotem reaches level 3: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Lightning Shield · 1d6 New totem: Stoneclaw Totem The totem has 5 × your level hit points. At the start of each of your turns, each host
- Halona Windtotem takes Improved Healing Wave in Restoration.
- Edric Vane reaches level 3: What you gain Mana 16 → 18 Talent point +1 (spend it on the Talents tab) New spell: Curse of Agony · 1d4 New spell: Fear Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take
- Edric Vane takes Improved Shadow Bolt in Destruction.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Durotar (1–3), rated Medium · 4.3 of 5.1: 4 monsters.
- Bristleback Boar 1: level 3 normal, HP 43, AC 11, attacks Tusks +4 1d10 + 6 piercing
- Bristleback Boar 2: level 3 normal, HP 43, AC 11, attacks Tusks +4 1d10 + 6 piercing
- Bristleback Boar 3: level 3 normal, HP 43, AC 11, attacks Tusks +4 1d10 + 6 piercing
- Razormane Hunter: level 3 normal, HP 29, AC 12, attacks Javelins (ranged 80/320 ft) +4 1d10 + 6 piercing
- Durgha Bloodfist rolls initiative: 8
- Zal'tik rolls initiative: 8
- Halona Windtotem rolls initiative: 14
- Edric Vane rolls initiative: 11
- Turn order: Halona Windtotem 14, Edric Vane 11, Bristleback Boar 1 8, Bristleback Boar 2 8, Bristleback Boar 3 8, Durgha Bloodfist 8, Zal'tik 8, Razormane Hunter 6
- Halona Windtotem attacks Bristleback Boar 1: 6 vs AC 11, miss.
- Edric Vane hits Bristleback Boar 1: 21 vs AC 11, 6 damage (1d8 + 4).
- Edric Vane's Firebolt hits Bristleback Boar 1: 23 vs AC 11, 6 damage (1d10 + 2).
- Bristleback Boar 1 attacks Halona Windtotem: 10, miss.
- Bristleback Boar 2 hits Durgha Bloodfist: 19 to hit, 9 damage (28 → 19 HP).
- Bristleback Boar 3 hits Durgha Bloodfist: 22 to hit, 10 damage (19 → 9 HP).
- Durgha Bloodfist hits Bristleback Boar 1: 17 vs AC 11, 14 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Zal'tik hits Bristleback Boar 1: 25 vs AC 11, 8 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Bristleback Boar 1: 25 (natural 20) vs AC 11, 4 damage (2d8 + 1 (critical)).
- Razormane Hunter attacks Durgha Bloodfist: 10, miss.
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +17 HP (9 → 26); Mana 15 → 12.
- Edric Vane hits Bristleback Boar 1: 15 vs AC 11, 7 damage (1d8 + 4).
- Bristleback Boar 1 is down.
- Edric Vane's Firebolt attacks Bristleback Boar 2: 7 vs AC 11, miss.
- Bristleback Boar 2 attacks Durgha Bloodfist: 8, miss.
- Bristleback Boar 3 attacks Durgha Bloodfist: 8, miss.
- Durgha Bloodfist hits Bristleback Boar 2: 14 vs AC 11, 10 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Zal'tik hits Bristleback Boar 2: 19 vs AC 11, 8 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Bristleback Boar 2: 20 vs AC 11, 4 damage (1d8 + 1).
- Razormane Hunter attacks Durgha Bloodfist: 6, miss.
- Halona Windtotem hits Bristleback Boar 2: 18 vs AC 11, 8 damage (1d8).
- Edric Vane hits Bristleback Boar 2: 15 vs AC 11, 10 damage (1d8 + 4).
- Edric Vane's Firebolt hits Bristleback Boar 2: 14 vs AC 11, 7 damage (1d10 + 2).
- Bristleback Boar 2 is down.
- Bristleback Boar 3 attacks Halona Windtotem: 5, miss.
- Durgha Bloodfist hits Bristleback Boar 3: 20 vs AC 11, 12 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Zal'tik hits Bristleback Boar 3: 23 vs AC 11, 11 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Bristleback Boar 3: 12 vs AC 11, 4 damage (1d8 + 1).
- Razormane Hunter attacks Durgha Bloodfist: 15, miss.
- Halona Windtotem hits Bristleback Boar 3: 21 vs AC 11, 3 damage (2d8).
- Edric Vane hits Bristleback Boar 3: 21 vs AC 11, 8 damage (1d8 + 4).
- Edric Vane's Firebolt hits Bristleback Boar 3: 24 vs AC 11, 10 damage (1d10 + 2).
- Bristleback Boar 3 is down.
- Durgha Bloodfist hits Razormane Hunter: 15 vs AC 12, 15 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Zal'tik hits Razormane Hunter: 16 vs AC 12, 7 damage (1d6 + 3).
- Zal'tik's Bite or Claw attacks Razormane Hunter: 11 vs AC 12, miss.
- Razormane Hunter hits Zal'tik: 15 to hit, 15 damage (24 → 9 HP).
- Halona Windtotem casts Healing Wave on Zal'tik: +15 HP (9 → 24); Mana 10 → 7.
- Edric Vane hits Razormane Hunter: 26 (natural 20) vs AC 12, 7 damage (2d8 + 4 (critical)).
- Razormane Hunter is down.
- All the monsters are down in round 5.

**Downtime and renown**

- Durgha Bloodfist, downtime: Work for pay (24 vs DC 12: great). A day's work: 30c.
- Durgha Bloodfist, downtime: Earn reputation (19 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Durgha Bloodfist, downtime: Stay at an inn. A night at the inn: you're Rested.
- Zal'tik, downtime: Work for pay (21 vs DC 12: success). A day's work: 15c.
- Zal'tik, downtime: Earn reputation (24 vs DC 12: great). 2 reputation marks with Argent Dawn.
- Zal'tik, downtime: Train your pet (7 vs DC 12: setback). Your pet sulks: it's Unhappy (−2 damage) next session.
- Halona Windtotem, downtime: Work for pay (10 vs DC 12: failure). A day's work: 6c.
- Halona Windtotem, downtime: Earn reputation (16 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Halona Windtotem, downtime: Commune (6 vs DC 12: setback). An ominous sign: something bad is coming (the GM says no more).
- Edric Vane, downtime: Work for pay (12 vs DC 12: success). A day's work: 15c.
- Edric Vane, downtime: Earn reputation (19 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Edric Vane, downtime: Stay at an inn. A night at the inn: you're Rested.

</details>

<details><summary>Screenshots</summary>

![01-sheet-warrior.jpg](campaign-3/img/01-sheet-warrior.jpg)
![02-sheet-hunter.jpg](campaign-3/img/02-sheet-hunter.jpg)
![03-sheet-shaman.jpg](campaign-3/img/03-sheet-shaman.jpg)
![04-sheet-warlock.jpg](campaign-3/img/04-sheet-warlock.jpg)
![10-encounter-Fight 1.jpg](campaign-3/img/10-encounter-Fight%201.jpg)
![11-Fight1-round1.jpg](campaign-3/img/11-Fight1-round1.jpg)
![12-Fight1-end.jpg](campaign-3/img/12-Fight1-end.jpg)
![13-Fight1-dm-end.jpg](campaign-3/img/13-Fight1-dm-end.jpg)
![15-equip-warlock.jpg](campaign-3/img/15-equip-warlock.jpg)
![16-equip-warrior.jpg](campaign-3/img/16-equip-warrior.jpg)
![17-equip-hunter.jpg](campaign-3/img/17-equip-hunter.jpg)
![18-shops.jpg](campaign-3/img/18-shops.jpg)

</details>

## Campaign 4: Balance Druid, Arcane Mage, Holy Paladin, Discipline Priest, Assassination Rogue

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Lena | Thalanir Moonsong | Night Elf Druid | Balance |
| Theo | Pip Sparkwhistle | Gnome Mage | Arcane |
| Sam | Aldric Brightwater | Human Paladin | Holy |
| Ivy | Brenna Coppervein | Dwarf Priest | Discipline |
| Noor | Sylvara Nightbloom | Night Elf Rogue | Assassination |

**287 of 287 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 6 | 6 |
| Checking each sheet against the rulebook (level 1) | 15 | 15 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 4 | 4 |
| Fight 1 (level 1) | 61 | 61 |
| Loot | 16 | 16 |
| Equipping the new gear | 7 | 7 |
| Shopping for new gear | 32 | 32 |
| Leveling up to 3, with talents in one spec | 20 | 20 |
| Fight 2 (level 3) | 71 | 71 |
| Downtime and renown | 38 | 38 |
| Handouts and an NPC | 14 | 14 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 4: Thalanir Moonsong (Night Elf Druid, Balance), Pip Sparkwhistle (Gnome Mage, Arcane), Aldric Brightwater (Human Paladin, Holy), Brenna Coppervein (Dwarf Priest, Discipline), Sylvara Nightbloom (Night Elf Rogue, Assassination).
- Lena builds Thalanir Moonsong: level 1 Night Elf Druid · 10 HP · AC 14 · 13 Mana
- Theo builds Pip Sparkwhistle: level 1 Gnome Mage · 8 HP · AC 12 · 17 Mana
- Sam builds Aldric Brightwater: level 1 Human Paladin · 12 HP · AC 18 · 4 Mana
- Ivy builds Brenna Coppervein: level 1 Dwarf Priest · 9 HP · AC 10 · 12 Mana
- Noor builds Sylvara Nightbloom: level 1 Night Elf Rogue · 10 HP · AC 15 · 10 Energy

**Checking each sheet against the rulebook (level 1)**

- Thalanir Moonsong's limited features: Shadowmeld 2/2 · long rest Use
- Pip Sparkwhistle's limited features: Escape Artist 2/2 · long rest Use
- Aldric Brightwater's limited features: Heroic Inspiration 1/1 · long rest Use Perception 1/1 · long rest Use
- Brenna Coppervein's limited features: Stoneform 1/1 · short rest Use Treasure Finding 1/1 · long rest Use
- Sylvara Nightbloom's limited features: Shadowmeld 2/2 · long rest Use

**Fight 1 (level 1)**

- Fight 1: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 6.3 of 6.7: 7 monsters.
- Timber Wolf 1: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 2: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 3: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 4: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 5: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 6: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Young Wolf: level 1 normal, HP 8, AC 11, attacks Bite +4 1d6 + 2 piercing
- Thalanir Moonsong rolls initiative: 9
- Pip Sparkwhistle rolls initiative: 17
- Aldric Brightwater rolls initiative: 19
- Brenna Coppervein rolls initiative: 19
- Sylvara Nightbloom rolls initiative: 22
- Turn order: Sylvara Nightbloom 22, Aldric Brightwater 19, Brenna Coppervein 19, Pip Sparkwhistle 17, Timber Wolf 1 15, Timber Wolf 2 15, Timber Wolf 3 15, Timber Wolf 4 15, Timber Wolf 5 15, Timber Wolf 6 15, Thalanir Moonsong 9, Young Wolf 2
- Sylvara Nightbloom hits Timber Wolf 1: 18 vs AC 12, 8 damage (1d6 + 3 + 1d4).
- Aldric Brightwater hits Timber Wolf 1: 17 vs AC 12, 4 damage (1d8 + 3).
- Brenna Coppervein hits Timber Wolf 1: 14 vs AC 12, 5 damage (2d8 + 2).
- Timber Wolf 1 is down.
- Pip Sparkwhistle hits Timber Wolf 2: 23 vs AC 12, 14 damage (2d10 + 3).
- Timber Wolf 2 is down.
- Timber Wolf 3 hits Thalanir Moonsong: 19 to hit, 6 damage (10 → 4 HP).
- Timber Wolf 4 attacks Aldric Brightwater: 7, miss.
- Timber Wolf 5 hits Aldric Brightwater: 19 to hit, 6 damage (12 → 6 HP).
- Timber Wolf 6 attacks Thalanir Moonsong: 5, miss.
- Thalanir Moonsong casts Healing Touch on Thalanir Moonsong: +11 HP (4 → 10); Mana 13 → 10.
- Young Wolf attacks Aldric Brightwater: 9, miss.
- Sylvara Nightbloom hits Timber Wolf 3: 21 vs AC 12, 12 damage (1d6 + 3 + 1d4).
- Aldric Brightwater casts Holy Light on Aldric Brightwater: +6 HP (6 → 12); Mana 4 → 1.
- Brenna Coppervein hits Timber Wolf 3: 23 vs AC 12, 12 damage (2d8 + 2).
- Timber Wolf 3 is down.
- Pip Sparkwhistle hits Timber Wolf 4: 24 vs AC 12, 15 damage (2d10 + 3).
- Timber Wolf 4 is down.
- Timber Wolf 5 hits Aldric Brightwater: 18 to hit, 7 damage (12 → 5 HP).
- Timber Wolf 6 hits Aldric Brightwater: 18 to hit, 7 damage (5 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +10 HP (0 → 10); Mana 10 → 7.
- Young Wolf hits Aldric Brightwater: 23 to hit, 4 damage (10 → 6 HP).
- Sylvara Nightbloom hits Timber Wolf 5: 24 vs AC 12, 7 damage (1d6 + 3 + 1d4).
- Aldric Brightwater would heal Aldric Brightwater, but can't cast Holy Light (1 / 4 Mana).
- Aldric Brightwater hits Timber Wolf 5: 14 vs AC 12, 10 damage (1d8 + 3).
- Timber Wolf 5 is down.
- Brenna Coppervein casts Lesser Heal on Aldric Brightwater: +17 HP (6 → 12); Mana 6 → 3.
- Pip Sparkwhistle attacks Timber Wolf 6: 10 vs AC 12, miss.
- Timber Wolf 6 attacks Aldric Brightwater: 8, miss.
- Thalanir Moonsong attacks Timber Wolf 6: 11 vs AC 12, miss.
- Young Wolf attacks Sylvara Nightbloom: 8, miss.
- Sylvara Nightbloom hits Timber Wolf 6: 13 vs AC 12, 5 damage (1d6 + 3 + 1d4).
- Aldric Brightwater hits Timber Wolf 6: 21 vs AC 12, 10 damage (1d8 + 3).
- Timber Wolf 6 is down.
- Brenna Coppervein hits Young Wolf: 22 vs AC 11, 11 damage (2d8 + 2).
- Young Wolf is down.
- All the monsters are down in round 4.

**Loot**

- The loot: Broken fang → Thalanir Moonsong; Broken fang → Pip Sparkwhistle; Splintered tusk → Aldric Brightwater; Cracked claw → Brenna Coppervein; Fine Chain shirt of Stamina → Sylvara Nightbloom; Sturdy Reinforced leather of Sorcery → Thalanir Moonsong; Sentry's Belt of the Eagle → Pip Sparkwhistle; Worn Scimitar of Command → Aldric Brightwater; Rough Sabatons of the Boar → Brenna Coppervein; 5c in coins.

**Equipping the new gear**

- Broken fang isn't something to wear (no slot).
- Broken fang isn't something to wear (no slot).
- Splintered tusk isn't something to wear (no slot).
- Cracked claw isn't something to wear (no slot).
- Sylvara Nightbloom wears Fine Chain shirt of Stamina (uncommon chest, +1 sta): AC 15 → 16.
- Thalanir Moonsong wears Sturdy Reinforced leather of Sorcery (uncommon chest): AC 14 → 15.
- Pip Sparkwhistle wears Sentry's Belt of the Eagle (uncommon waist, +1 int): AC 15 → 15.
- Aldric Brightwater keeps the Worn Scimitar of Command in their bags to sell (they stick with their own weapon).
- Brenna Coppervein wears Rough Sabatons of the Boar (uncommon feet, +1 spi): AC 13 → 13.

**Shopping for new gear**

- Thalanir Moonsong buys and puts on a Reinforced leather (45s).
- Pip Sparkwhistle buys and puts on a Lesser magic wand (50s).
- Aldric Brightwater buys and puts on a Banded mail (200s).
- Brenna Coppervein buys and puts on a Lesser magic wand (50s).
- Sylvara Nightbloom buys and puts on a Reinforced leather (45s).

**Leveling up to 3, with talents in one spec**

- Thalanir Moonsong reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Moonfire · 1d6 New spell: Rejuvenation · 1d4 New spell: Thorns · 1d4 Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8
- Thalanir Moonsong takes Improved Wrath in Balance.
- Pip Sparkwhistle reaches level 2: What you gain Mana 18 → 20 Talent point +1 (spend it on the Talents tab) Conjured Refreshment New spell: Conjure Food / Conjure Water New spell: Fire Blast · 1d8 New spell: Frostbolt · 2d6 Hit points Roll 1d6 +2 (Stamina
- Pip Sparkwhistle takes Arcane Subtlety in Arcane.
- Aldric Brightwater reaches level 2: What you gain Base Mana 7 → 8 Talent point +1 (spend it on the Talents tab) Blessings New technique: Judgement New spell: Divine Protection New seal: Seal of the Crusader +1 to your weapon attack rolls. New blessing: Ble
- Aldric Brightwater takes Divine Strength in Holy.
- Brenna Coppervein reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Power Word: Shield · 3d6 + 3 New spell: Shadow Word: Pain · 1d6 Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take
- Brenna Coppervein takes Unbreakable Will in Discipline.
- Sylvara Nightbloom reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Backstab · 2d6 New technique: Gouge New technique: Pick Pocket Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my 
- Sylvara Nightbloom takes Improved Eviscerate in Assassination.
- Thalanir Moonsong reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) Bear Form New technique: Demoralizing Roar New technique: Enrage New technique: Growl New technique: Maul · 1d8 New spell: Entangling Roots · 1d4 H
- Thalanir Moonsong takes Natural Weapons in Balance.
- Pip Sparkwhistle reaches level 3: What you gain Mana 20 → 22 Talent point +1 (spend it on the Talents tab) New spell: Arcane Missiles · 3 New spell: Evocation New spell: Polymorph Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4
- Pip Sparkwhistle takes Arcane Focus in Arcane.
- Aldric Brightwater reaches level 3: What you gain Base Mana 8 → 9 Talent point +1 (spend it on the Talents tab) New spell: Hammer of Justice Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the average f
- Aldric Brightwater takes Divine Intellect in Holy.
- Brenna Coppervein reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) New spell: Renew · 2d6 New spell: Fade Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take the aver
- Brenna Coppervein takes Wand Specialization in Discipline.
- Sylvara Nightbloom reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Evasion Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Sylvara Nightbloom takes Improved Eviscerate in Assassination.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 6.5 of 6.7: 6 monsters.
- Kobold Geomancer: level 3 normal, HP 27, AC 11, attacks Staff (only when it can't cast) +4 1d6 + 3 bludgeoning
- Kobold Laborer 1: level 3 normal, HP 43, AC 11, attacks Pickaxe +4 1d10 + 6 bludgeoning
- Kobold Laborer 2: level 3 normal, HP 43, AC 11, attacks Pickaxe +4 1d10 + 6 bludgeoning
- Kobold Laborer 3: level 3 normal, HP 43, AC 11, attacks Pickaxe +4 1d10 + 6 bludgeoning
- Kobold Laborer 4: level 3 normal, HP 43, AC 11, attacks Pickaxe +4 1d10 + 6 bludgeoning
- Kobold Laborer 5: level 3 normal, HP 43, AC 11, attacks Pickaxe +4 1d10 + 6 bludgeoning
- Thalanir Moonsong rolls initiative: 14
- Pip Sparkwhistle rolls initiative: 5
- Aldric Brightwater rolls initiative: 20
- Brenna Coppervein rolls initiative: 5
- Sylvara Nightbloom rolls initiative: 18
- Turn order: Kobold Geomancer 21, Aldric Brightwater 20, Sylvara Nightbloom 18, Kobold Laborer 1 14, Kobold Laborer 2 14, Kobold Laborer 3 14, Kobold Laborer 4 14, Kobold Laborer 5 14, Thalanir Moonsong 14, Brenna Coppervein 5, Pip Sparkwhistle 5
- Kobold Geomancer attacks Sylvara Nightbloom: 8, miss.
- Aldric Brightwater hits Kobold Geomancer: 17 vs AC 11, 6 damage (1d8 + 3).
- Sylvara Nightbloom hits Kobold Geomancer: 22 vs AC 11, 8 damage (1d6 + 3 + 1d4).
- Kobold Laborer 1 hits Aldric Brightwater: 24 to hit, 13 damage (28 → 15 HP).
- Kobold Laborer 2 attacks Aldric Brightwater: 6, miss.
- Kobold Laborer 3 attacks Aldric Brightwater: 16, miss.
- Kobold Laborer 4 attacks Thalanir Moonsong: 6, miss.
- Kobold Laborer 5 attacks Aldric Brightwater: 5, miss.
- Thalanir Moonsong hits Kobold Geomancer: 12 vs AC 11, 6 damage (1d6).
- Brenna Coppervein hits Kobold Geomancer: 17 vs AC 11, 9 damage (2d8 + 3).
- Kobold Geomancer is down.
- Pip Sparkwhistle hits Kobold Laborer 1: 20 vs AC 11, 9 damage (2d6 + 4).
- Aldric Brightwater hits Kobold Laborer 1: 12 vs AC 11, 11 damage (1d8 + 3).
- Sylvara Nightbloom hits Kobold Laborer 1: 21 vs AC 11, 9 damage (1d6 + 3 + 1d4).
- Kobold Laborer 1 attacks Aldric Brightwater: 15, miss.
- Kobold Laborer 2 hits Aldric Brightwater: 21 to hit, 14 damage (15 → 1 HP).
- Kobold Laborer 3 attacks Brenna Coppervein: 5, miss.
- Kobold Laborer 4 hits Aldric Brightwater: 20 to hit, 12 damage (1 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Kobold Laborer 5 attacks Sylvara Nightbloom: 15, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +6 HP (0 → 6); Mana 15 → 12.
- Brenna Coppervein casts Lesser Heal on Aldric Brightwater: +17 HP (6 → 23); Mana 15 → 12.
- Pip Sparkwhistle hits Kobold Laborer 1: 22 vs AC 11, 11 damage (2d6 + 4).
- Aldric Brightwater hits Kobold Laborer 1: 14 vs AC 11, 11 damage (1d8 + 3).
- Kobold Laborer 1 is down.
- Sylvara Nightbloom attacks Kobold Laborer 2: 10 vs AC 11, miss.
- Kobold Laborer 2 attacks Aldric Brightwater: 9, miss.
- Kobold Laborer 3 hits Aldric Brightwater: 20 to hit, 13 damage (23 → 10 HP).
- Kobold Laborer 4 attacks Aldric Brightwater: 6, miss.
- Kobold Laborer 5 attacks Aldric Brightwater: 5, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +16 HP (10 → 26); Mana 12 → 9.
- Brenna Coppervein hits Kobold Laborer 2: 15 vs AC 11, 14 damage (2d8 + 3).
- Pip Sparkwhistle hits Kobold Laborer 2: 17 vs AC 11, 12 damage (2d6 + 4).
- Aldric Brightwater hits Kobold Laborer 2: 11 vs AC 11, 6 damage (1d8 + 3).
- Sylvara Nightbloom hits Kobold Laborer 2: 25 (natural 20) vs AC 11, 11 damage (2d6 + 3 + 2d4 (critical)).
- Kobold Laborer 2 is down.
- Kobold Laborer 3 hits Thalanir Moonsong: 22 to hit, 15 damage (24 → 9 HP).
- Kobold Laborer 4 attacks Aldric Brightwater: 15, miss.
- Kobold Laborer 5 hits Aldric Brightwater: 22 to hit, 14 damage (26 → 12 HP).
- Thalanir Moonsong casts Healing Touch on Thalanir Moonsong: +12 HP (9 → 21); Mana 9 → 6.
- Brenna Coppervein casts Lesser Heal on Aldric Brightwater: +21 HP (12 → 28); Mana 11 → 8.
- Pip Sparkwhistle hits Kobold Laborer 3: 12 vs AC 11, 9 damage (2d6 + 4).
- Aldric Brightwater hits Kobold Laborer 3: 24 vs AC 11, 7 damage (1d8 + 3).
- Sylvara Nightbloom attacks Kobold Laborer 3: 8 vs AC 11, miss.
- Kobold Laborer 3 attacks Thalanir Moonsong: 8, miss.
- Kobold Laborer 4 hits Aldric Brightwater: 24 to hit, 18 damage (28 → 10 HP).
- Kobold Laborer 5 attacks Aldric Brightwater: 15, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +12 HP (10 → 22); Mana 6 → 3.
- Brenna Coppervein hits Kobold Laborer 3: 12 vs AC 11, 8 damage (2d8 + 3).
- Pip Sparkwhistle hits Kobold Laborer 3: 15 vs AC 11, 10 damage (2d6 + 4).
- The DM calls it after round 5; the rest flee.

**Downtime and renown**

- Thalanir Moonsong, downtime: Work for pay (8 vs DC 12: failure). A day's work: 6c.
- Thalanir Moonsong, downtime: Earn reputation (25 vs DC 12: great). 2 reputation marks with Argent Dawn.
- Thalanir Moonsong, downtime: Commune (4 vs DC 12: setback). An ominous sign: something bad is coming (the GM says no more).
- Pip Sparkwhistle, downtime: Work for pay (20 vs DC 12: success). A day's work: 15c.
- Pip Sparkwhistle, downtime: Earn reputation (11 vs DC 12: failure). No marks with Argent Dawn this time.
- Pip Sparkwhistle, downtime: Stay at an inn. A night at the inn: you're Rested.
- Aldric Brightwater, downtime: Work for pay (25 vs DC 12: great). A day's work: 30c.
- Aldric Brightwater, downtime: Earn reputation (13 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Aldric Brightwater, downtime: Commune (2 vs DC 12: setback). An ominous sign: something bad is coming (the GM says no more).
- Brenna Coppervein, downtime: Work for pay (21 vs DC 12: success). A day's work: 15c.
- Brenna Coppervein, downtime: Earn reputation (9 vs DC 12: failure). No marks with Argent Dawn this time.
- Brenna Coppervein, downtime: Commune (4 vs DC 12: setback). An ominous sign: something bad is coming (the GM says no more).
- Sylvara Nightbloom, downtime: Work for pay (20 vs DC 12: success). A day's work: 15c.
- Sylvara Nightbloom, downtime: Earn reputation (22 vs DC 12: great). 2 reputation marks with Argent Dawn.
- Sylvara Nightbloom, downtime: Stay at an inn. A night at the inn: you're Rested.

</details>

<details><summary>Screenshots</summary>

![01-sheet-druid.jpg](campaign-4/img/01-sheet-druid.jpg)
![02-sheet-mage.jpg](campaign-4/img/02-sheet-mage.jpg)
![03-sheet-paladin.jpg](campaign-4/img/03-sheet-paladin.jpg)
![04-sheet-priest.jpg](campaign-4/img/04-sheet-priest.jpg)
![05-sheet-rogue.jpg](campaign-4/img/05-sheet-rogue.jpg)
![12-encounter-Fight 1.jpg](campaign-4/img/12-encounter-Fight%201.jpg)
![13-Fight1-round1.jpg](campaign-4/img/13-Fight1-round1.jpg)
![14-Fight1-end.jpg](campaign-4/img/14-Fight1-end.jpg)
![15-Fight1-dm-end.jpg](campaign-4/img/15-Fight1-dm-end.jpg)
![17-equip-rogue.jpg](campaign-4/img/17-equip-rogue.jpg)
![18-equip-druid.jpg](campaign-4/img/18-equip-druid.jpg)
![19-equip-mage.jpg](campaign-4/img/19-equip-mage.jpg)

</details>

## Campaign 5: Feral Combat Druid, Fire Mage, Protection Paladin, Holy Priest, Combat Rogue

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Lena | Thalanir Moonsong | Night Elf Druid | Feral Combat |
| Theo | Pip Sparkwhistle | Gnome Mage | Fire |
| Sam | Aldric Brightwater | Human Paladin | Protection |
| Ivy | Brenna Coppervein | Dwarf Priest | Holy |
| Noor | Sylvara Nightbloom | Night Elf Rogue | Combat |

**298 of 298 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 6 | 6 |
| Checking each sheet against the rulebook (level 1) | 15 | 15 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 4 | 4 |
| Fight 1 (level 1) | 73 | 73 |
| Loot | 18 | 18 |
| Equipping the new gear | 10 | 10 |
| Shopping for new gear | 32 | 32 |
| Leveling up to 3, with talents in one spec | 20 | 20 |
| Fight 2 (level 3) | 65 | 65 |
| Downtime and renown | 38 | 38 |
| Handouts and an NPC | 14 | 14 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 5: Thalanir Moonsong (Night Elf Druid, Feral Combat), Pip Sparkwhistle (Gnome Mage, Fire), Aldric Brightwater (Human Paladin, Protection), Brenna Coppervein (Dwarf Priest, Holy), Sylvara Nightbloom (Night Elf Rogue, Combat).
- Lena builds Thalanir Moonsong: level 1 Night Elf Druid · 10 HP · AC 14 · 13 Mana
- Theo builds Pip Sparkwhistle: level 1 Gnome Mage · 8 HP · AC 12 · 17 Mana
- Sam builds Aldric Brightwater: level 1 Human Paladin · 12 HP · AC 18 · 4 Mana
- Ivy builds Brenna Coppervein: level 1 Dwarf Priest · 9 HP · AC 10 · 12 Mana
- Noor builds Sylvara Nightbloom: level 1 Night Elf Rogue · 10 HP · AC 15 · 10 Energy

**Checking each sheet against the rulebook (level 1)**

- Thalanir Moonsong's limited features: Shadowmeld 2/2 · long rest Use
- Pip Sparkwhistle's limited features: Escape Artist 2/2 · long rest Use
- Aldric Brightwater's limited features: Heroic Inspiration 1/1 · long rest Use Perception 1/1 · long rest Use
- Brenna Coppervein's limited features: Stoneform 1/1 · short rest Use Treasure Finding 1/1 · long rest Use
- Sylvara Nightbloom's limited features: Shadowmeld 2/2 · long rest Use

**Fight 1 (level 1)**

- Fight 1: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 6.3 of 6.7: 7 monsters.
- Timber Wolf 1: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 2: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 3: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 4: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 5: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 6: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Young Wolf: level 1 normal, HP 8, AC 11, attacks Bite +4 1d6 + 2 piercing
- Thalanir Moonsong rolls initiative: 12
- Pip Sparkwhistle rolls initiative: 16
- Aldric Brightwater rolls initiative: 4
- Brenna Coppervein rolls initiative: 1
- Sylvara Nightbloom rolls initiative: 15
- Turn order: Timber Wolf 1 21, Timber Wolf 2 21, Timber Wolf 3 21, Timber Wolf 4 21, Timber Wolf 5 21, Timber Wolf 6 21, Pip Sparkwhistle 16, Sylvara Nightbloom 15, Thalanir Moonsong 12, Young Wolf 5, Aldric Brightwater 4, Brenna Coppervein 1
- Timber Wolf 1 hits Brenna Coppervein: 19 to hit, 6 damage (9 → 3 HP).
- Timber Wolf 2 hits Aldric Brightwater: 23 to hit, 8 damage (12 → 4 HP).
- Timber Wolf 3 hits Brenna Coppervein: 17 to hit, 7 damage (3 → 0 HP).
- Brenna Coppervein drops to 0 HP!
- Timber Wolf 4 hits Thalanir Moonsong: 17 to hit, 8 damage (10 → 2 HP).
- Timber Wolf 5 attacks Pip Sparkwhistle: 13, miss.
- Timber Wolf 6 attacks Aldric Brightwater: 10, miss.
- Pip Sparkwhistle hits Timber Wolf 1: 24 vs AC 12, 13 damage (2d10 + 3).
- Sylvara Nightbloom attacks Timber Wolf 1: 6 vs AC 12, miss.
- Thalanir Moonsong casts Healing Touch on Brenna Coppervein: +10 HP (0 → 9); Mana 13 → 10.
- Young Wolf hits Pip Sparkwhistle: 22 to hit, 4 damage (8 → 4 HP).
- Aldric Brightwater casts Holy Light on Thalanir Moonsong: +7 HP (2 → 9); Mana 4 → 1.
- Brenna Coppervein casts Lesser Heal on Pip Sparkwhistle: +18 HP (4 → 8); Mana 10 → 7.
- Timber Wolf 1 attacks Aldric Brightwater: 12, miss.
- Timber Wolf 2 attacks Aldric Brightwater: 6, miss.
- Timber Wolf 3 hits Brenna Coppervein: 24 to hit, 8 damage (9 → 1 HP).
- Timber Wolf 4 attacks Aldric Brightwater: 13, miss.
- Timber Wolf 5 hits Aldric Brightwater: 19 to hit, 5 damage (4 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Timber Wolf 6 attacks Sylvara Nightbloom: 14, miss.
- Pip Sparkwhistle attacks Timber Wolf 1: 8 vs AC 12, miss.
- Sylvara Nightbloom attacks Timber Wolf 1: 10 vs AC 12, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +17 HP (0 → 12); Mana 10 → 7.
- Young Wolf attacks Aldric Brightwater: 9, miss.
- Aldric Brightwater would heal Brenna Coppervein, but can't cast Holy Light (1 / 4 Mana).
- Aldric Brightwater attacks Timber Wolf 1: 10 vs AC 12, miss.
- Brenna Coppervein casts Lesser Heal on Brenna Coppervein: +14 HP (1 → 9); Mana 8 → 5.
- Timber Wolf 1 hits Pip Sparkwhistle: 22 to hit, 9 damage (8 → 0 HP).
- Pip Sparkwhistle drops to 0 HP!
- Timber Wolf 2 attacks Aldric Brightwater: 14, miss.
- Timber Wolf 3 attacks Aldric Brightwater: 6, miss.
- Timber Wolf 4 attacks Aldric Brightwater: 13, miss.
- Timber Wolf 5 attacks Aldric Brightwater: 14, miss.
- Timber Wolf 6 hits Brenna Coppervein: 21 to hit, 5 damage (9 → 4 HP).
- Pip Sparkwhistle is down and rolls a death save: 1.
- Sylvara Nightbloom attacks Timber Wolf 1: 10 vs AC 12, miss.
- Thalanir Moonsong casts Healing Touch on Pip Sparkwhistle: +8 HP (0 → 8); Mana 7 → 4.
- Young Wolf attacks Aldric Brightwater: 16, miss.
- Aldric Brightwater would heal Brenna Coppervein, but can't cast Holy Light (2 / 4 Mana).
- Aldric Brightwater hits Timber Wolf 1: 13 vs AC 12, 6 damage (1d8 + 3).
- Timber Wolf 1 is down.
- Brenna Coppervein casts Lesser Heal on Brenna Coppervein: +26 HP (4 → 9); Mana 6 → 3.
- Timber Wolf 2 attacks Aldric Brightwater: 6, miss.
- Timber Wolf 3 attacks Aldric Brightwater: 8, miss.
- Timber Wolf 4 hits Aldric Brightwater: 23 to hit, 6 damage (12 → 6 HP).
- Timber Wolf 5 hits Aldric Brightwater: 23 to hit, 5 damage (6 → 1 HP).
- Timber Wolf 6 attacks Aldric Brightwater: 12, miss.
- Pip Sparkwhistle attacks Timber Wolf 2: 6 vs AC 12, miss.
- Sylvara Nightbloom attacks Timber Wolf 2: 8 vs AC 12, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +10 HP (1 → 11); Mana 4 → 1.
- Young Wolf hits Aldric Brightwater: 18 to hit, 6 damage (11 → 5 HP).
- Aldric Brightwater casts Holy Light on Aldric Brightwater: +7 HP (5 → 12); Mana 3 → 0.
- Brenna Coppervein hits Timber Wolf 2: 17 vs AC 12, 17 damage (2d8 + 2).
- Timber Wolf 2 is down.
- Timber Wolf 3 hits Pip Sparkwhistle: 21 to hit, 8 damage (8 → 0 HP).
- Pip Sparkwhistle drops to 0 HP!
- Timber Wolf 4 attacks Sylvara Nightbloom: 8, miss.
- Timber Wolf 5 attacks Aldric Brightwater: 17, miss.
- Timber Wolf 6 attacks Aldric Brightwater: 11, miss.
- Pip Sparkwhistle is down and rolls a death save: 20.
- Sylvara Nightbloom hits Timber Wolf 3: 24 vs AC 12, 9 damage (1d6 + 3 + 1d4).
- Thalanir Moonsong would heal Pip Sparkwhistle, but can't cast Healing Touch (1 / 13 Mana).
- Thalanir Moonsong hits Timber Wolf 3: 13 vs AC 12, 1 damage (1d6).
- Young Wolf attacks Aldric Brightwater: 6, miss.
- Aldric Brightwater would heal Pip Sparkwhistle, but can't cast Holy Light (0 / 4 Mana).
- Aldric Brightwater hits Timber Wolf 3: 19 vs AC 12, 9 damage (1d8 + 3).
- Timber Wolf 3 is down.
- Brenna Coppervein would heal Pip Sparkwhistle, but can't cast Lesser Heal (2 / 12 Mana).
- Brenna Coppervein attacks Timber Wolf 4: 6 vs AC 12, miss.
- The DM calls it after round 5; the rest flee.

**Loot**

- The loot: Cracked claw → Thalanir Moonsong; Torn hide scrap → Pip Sparkwhistle; Leather armor → Aldric Brightwater; Matted fur → Brenna Coppervein; Splintered tusk → Sylvara Nightbloom; Gnawed bone → Thalanir Moonsong; Polished Belt of the Owl → Pip Sparkwhistle; Worn Charm of Strength → Aldric Brightwater; Polished Shoulderpads of the Gorilla → Brenna Coppervein; Ridge Helm of the Owl → Sylvara Nightbloom; Rough Gloves of the Monkey → Thalanir Moonsong; 5c in coins.

**Equipping the new gear**

- Cracked claw isn't something to wear (no slot).
- Torn hide scrap isn't something to wear (no slot).
- Leather armor isn't something to wear (not gear).
- Matted fur isn't something to wear (no slot).
- Splintered tusk isn't something to wear (no slot).
- Gnawed bone isn't something to wear (no slot).
- Pip Sparkwhistle wears Polished Belt of the Owl (uncommon waist, +1 spi): AC 15 → 15.
- Aldric Brightwater wears Worn Charm of Strength (uncommon trinket, +1 str): AC 18 → 18.
- Brenna Coppervein wears Polished Shoulderpads of the Gorilla (uncommon shoulders, +1 int): AC 13 → 13.
- Sylvara Nightbloom wears Ridge Helm of the Owl (uncommon head, +1 int): AC 15 → 15.
- Thalanir Moonsong wears Rough Gloves of the Monkey (uncommon hands, +1 sta): AC 14 → 14.

**Shopping for new gear**

- Thalanir Moonsong buys and puts on a Reinforced leather (45s).
- Pip Sparkwhistle buys and puts on a Lesser magic wand (50s).
- Aldric Brightwater buys and puts on a Banded mail (200s).
- Brenna Coppervein buys and puts on a Lesser magic wand (50s).
- Sylvara Nightbloom buys and puts on a Reinforced leather (45s).

**Leveling up to 3, with talents in one spec**

- Thalanir Moonsong reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Moonfire · 1d6 New spell: Rejuvenation · 1d4 New spell: Thorns · 1d4 Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8
- Thalanir Moonsong takes Ferocity in Feral Combat.
- Pip Sparkwhistle reaches level 2: What you gain Mana 17 → 19 Talent point +1 (spend it on the Talents tab) Conjured Refreshment New spell: Conjure Food / Conjure Water New spell: Fire Blast · 1d8 New spell: Frostbolt · 2d6 Hit points Roll 1d6 +2 (Stamina
- Pip Sparkwhistle takes Improved Fireball in Fire.
- Aldric Brightwater reaches level 2: What you gain Base Mana 7 → 8 Talent point +1 (spend it on the Talents tab) Blessings New technique: Judgement New spell: Divine Protection New seal: Seal of the Crusader +1 to your weapon attack rolls. New blessing: Ble
- Aldric Brightwater takes Improved Devotion Aura in Protection.
- Brenna Coppervein reaches level 2: What you gain Mana 12 → 14 Talent point +1 (spend it on the Talents tab) New spell: Power Word: Shield · 3d6 + 2 New spell: Shadow Word: Pain · 1d6 Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take
- Brenna Coppervein takes Healing Focus in Holy.
- Sylvara Nightbloom reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Backstab · 2d6 New technique: Gouge New technique: Pick Pocket Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my 
- Sylvara Nightbloom takes Improved Gouge in Combat.
- Thalanir Moonsong reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) Bear Form New technique: Demoralizing Roar New technique: Enrage New technique: Growl New technique: Maul · 1d8 New spell: Entangling Roots · 1d4 H
- Thalanir Moonsong takes Feral Aggression in Feral Combat.
- Pip Sparkwhistle reaches level 3: What you gain Mana 19 → 21 Talent point +1 (spend it on the Talents tab) New spell: Arcane Missiles · 3 New spell: Evocation New spell: Polymorph Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4
- Pip Sparkwhistle takes Improved Fireball in Fire.
- Aldric Brightwater reaches level 3: What you gain Base Mana 8 → 9 Talent point +1 (spend it on the Talents tab) New spell: Hammer of Justice Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the average f
- Aldric Brightwater takes Redoubt in Protection.
- Brenna Coppervein reaches level 3: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Renew · 2d6 New spell: Fade Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take the aver
- Brenna Coppervein takes Improved Renew in Holy.
- Sylvara Nightbloom reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Evasion Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Sylvara Nightbloom takes Improved Sinister Strike in Combat.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 6.3 of 6.7: 7 monsters.
- Young Wolf: level 3 normal, HP 17, AC 11, attacks Bite +4 2d6 + 1 piercing
- Timber Wolf 1: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Timber Wolf 2: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Timber Wolf 3: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Timber Wolf 4: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Timber Wolf 5: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Timber Wolf 6: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Thalanir Moonsong rolls initiative: 17
- Pip Sparkwhistle rolls initiative: 18
- Aldric Brightwater rolls initiative: 7
- Brenna Coppervein rolls initiative: 7
- Sylvara Nightbloom rolls initiative: 4
- Turn order: Pip Sparkwhistle 18, Thalanir Moonsong 17, Young Wolf 11, Timber Wolf 1 9, Timber Wolf 2 9, Timber Wolf 3 9, Timber Wolf 4 9, Timber Wolf 5 9, Timber Wolf 6 9, Aldric Brightwater 7, Brenna Coppervein 7, Sylvara Nightbloom 4
- Pip Sparkwhistle hits Young Wolf: 18 vs AC 11, 12 damage (2d6 + 3).
- Thalanir Moonsong attacks Young Wolf: 9 vs AC 11, miss.
- Young Wolf hits Brenna Coppervein: 15 to hit, 6 damage (23 → 17 HP).
- Timber Wolf 1 attacks Aldric Brightwater: 18, miss.
- Timber Wolf 2 attacks Aldric Brightwater: 12, miss.
- Timber Wolf 3 hits Thalanir Moonsong: 15 to hit, 15 damage (24 → 9 HP).
- Timber Wolf 4 attacks Aldric Brightwater: 14, miss.
- Timber Wolf 5 attacks Sylvara Nightbloom: 9, miss.
- Timber Wolf 6 attacks Aldric Brightwater: 18, miss.
- Aldric Brightwater casts Holy Light on Thalanir Moonsong: +7 HP (9 → 16); Mana 4 → 1.
- Brenna Coppervein attacks Young Wolf: 10 vs AC 11, miss.
- Sylvara Nightbloom hits Young Wolf: 15 vs AC 11, 13 damage (1d6 + 3 + 1d4).
- Young Wolf is down.
- Pip Sparkwhistle hits Timber Wolf 1: 22 vs AC 12, 13 damage (2d6 + 3).
- Thalanir Moonsong attacks Timber Wolf 1: 11 vs AC 12, miss.
- Timber Wolf 1 hits Aldric Brightwater: 24 to hit, 16 damage (28 → 12 HP).
- Timber Wolf 2 hits Brenna Coppervein: 19 to hit, 7 damage (17 → 10 HP).
- Timber Wolf 3 hits Aldric Brightwater: 23 to hit, 13 damage (12 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Timber Wolf 4 hits Sylvara Nightbloom: 24 to hit, 15 damage (24 → 9 HP).
- Timber Wolf 5 hits Brenna Coppervein: 10 to hit, 16 damage (10 → 0 HP).
- Brenna Coppervein drops to 0 HP!
- Timber Wolf 6 hits Sylvara Nightbloom: 22 to hit, 9 damage (9 → 0 HP).
- Sylvara Nightbloom drops to 0 HP!
- Aldric Brightwater is down and rolls a death save: 12.
- Brenna Coppervein is down and rolls a death save: 19.
- Sylvara Nightbloom is down and rolls a death save: 11.
- Pip Sparkwhistle hits Timber Wolf 1: 18 vs AC 12, 11 damage (2d6 + 3).
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +17 HP (0 → 17); Mana 13 → 10.
- Timber Wolf 1 hits Pip Sparkwhistle: 24 to hit, 15 damage (20 → 5 HP).
- Timber Wolf 2 attacks Aldric Brightwater: 7, miss.
- Timber Wolf 3 hits Aldric Brightwater: 21 to hit, 8 damage (17 → 9 HP).
- Timber Wolf 4 attacks Aldric Brightwater: 10, miss.
- Timber Wolf 5 attacks Aldric Brightwater: 10, miss.
- Timber Wolf 6 attacks Pip Sparkwhistle: 10, miss.
- Aldric Brightwater would heal Brenna Coppervein, but can't cast Holy Light (2 / 4 Mana).
- Aldric Brightwater hits Timber Wolf 1: 18 vs AC 12, 5 damage (1d8 + 4).
- Brenna Coppervein is down and rolls a death save: 3.
- Sylvara Nightbloom is down and rolls a death save: 10.
- Pip Sparkwhistle hits Timber Wolf 1: 20 vs AC 12, 5 damage (2d6 + 3).
- Timber Wolf 1 is down.
- Thalanir Moonsong casts Healing Touch on Brenna Coppervein: +15 HP (0 → 15); Mana 10 → 7.
- Timber Wolf 2 attacks Aldric Brightwater: 15, miss.
- Timber Wolf 3 hits Brenna Coppervein: 17 to hit, 9 damage (15 → 6 HP).
- Timber Wolf 4 attacks Aldric Brightwater: 7, miss.
- Timber Wolf 5 hits Pip Sparkwhistle: 23 to hit, 10 damage (5 → 0 HP).
- Pip Sparkwhistle drops to 0 HP!
- Timber Wolf 6 hits Aldric Brightwater: 22 to hit, 16 damage (9 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Aldric Brightwater is down and rolls a death save: 17.
- Brenna Coppervein casts Lesser Heal on Pip Sparkwhistle: +15 HP (0 → 15); Mana 16 → 13.
- Sylvara Nightbloom is down and rolls a death save: 19.
- Pip Sparkwhistle attacks Timber Wolf 2: 11 vs AC 12, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +8 HP (0 → 8); Mana 7 → 4.
- Timber Wolf 2 attacks Aldric Brightwater: 5, miss.
- Timber Wolf 3 attacks Aldric Brightwater: 15, miss.
- Timber Wolf 4 attacks Aldric Brightwater: 14, miss.
- Timber Wolf 5 attacks Pip Sparkwhistle: 8, miss.
- Timber Wolf 6 hits Thalanir Moonsong: 17 to hit, 10 damage (16 → 6 HP).
- Aldric Brightwater casts Holy Light on Sylvara Nightbloom: +3 HP (0 → 3); Mana 4 → 1.
- Brenna Coppervein casts Lesser Heal on Sylvara Nightbloom: +16 HP (3 → 19); Mana 14 → 11.
- Sylvara Nightbloom hits Timber Wolf 2: 12 vs AC 12, 9 damage (1d6 + 3 + 1d4).
- The DM calls it after round 5; the rest flee.

**Downtime and renown**

- Thalanir Moonsong, downtime: Work for pay (7 vs DC 12: setback). A bad day: no pay, and the GM can add a complication.
- Thalanir Moonsong, downtime: Earn reputation (10 vs DC 12: failure). No marks with Argent Dawn this time.
- Thalanir Moonsong, downtime: Commune (11 vs DC 12: failure). Silence.
- Pip Sparkwhistle, downtime: Work for pay (8 vs DC 12: failure). A day's work: 6c.
- Pip Sparkwhistle, downtime: Earn reputation (9 vs DC 12: failure). No marks with Argent Dawn this time.
- Pip Sparkwhistle, downtime: Stay at an inn. A night at the inn: you're Rested.
- Aldric Brightwater, downtime: Work for pay (21 vs DC 12: success). A day's work: 15c.
- Aldric Brightwater, downtime: Earn reputation (15 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Aldric Brightwater, downtime: Commune (11 vs DC 12: failure). Silence.
- Brenna Coppervein, downtime: Work for pay (20 vs DC 12: success). A day's work: 15c.
- Brenna Coppervein, downtime: Earn reputation (14 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Brenna Coppervein, downtime: Commune (9 vs DC 12: failure). Silence.
- Sylvara Nightbloom, downtime: Work for pay (24 vs DC 12: great). A day's work: 30c.
- Sylvara Nightbloom, downtime: Earn reputation (10 vs DC 12: failure). No marks with Argent Dawn this time.
- Sylvara Nightbloom, downtime: Stay at an inn. A night at the inn: you're Rested.

</details>

<details><summary>Screenshots</summary>

![01-sheet-druid.jpg](campaign-5/img/01-sheet-druid.jpg)
![02-sheet-mage.jpg](campaign-5/img/02-sheet-mage.jpg)
![03-sheet-paladin.jpg](campaign-5/img/03-sheet-paladin.jpg)
![04-sheet-priest.jpg](campaign-5/img/04-sheet-priest.jpg)
![05-sheet-rogue.jpg](campaign-5/img/05-sheet-rogue.jpg)
![12-encounter-Fight 1.jpg](campaign-5/img/12-encounter-Fight%201.jpg)
![13-Fight1-round1.jpg](campaign-5/img/13-Fight1-round1.jpg)
![14-Fight1-end.jpg](campaign-5/img/14-Fight1-end.jpg)
![15-Fight1-dm-end.jpg](campaign-5/img/15-Fight1-dm-end.jpg)
![17-equip-mage.jpg](campaign-5/img/17-equip-mage.jpg)
![18-equip-paladin.jpg](campaign-5/img/18-equip-paladin.jpg)
![19-equip-priest.jpg](campaign-5/img/19-equip-priest.jpg)

</details>

## Campaign 6: Restoration Druid, Frost Mage, Retribution Paladin, Shadow Priest, Subtlety Rogue

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Lena | Thalanir Moonsong | Night Elf Druid | Restoration |
| Theo | Pip Sparkwhistle | Gnome Mage | Frost |
| Sam | Aldric Brightwater | Human Paladin | Retribution |
| Ivy | Brenna Coppervein | Dwarf Priest | Shadow |
| Noor | Sylvara Nightbloom | Night Elf Rogue | Subtlety |

**302 of 302 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 6 | 6 |
| Checking each sheet against the rulebook (level 1) | 15 | 15 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 4 | 4 |
| Fight 1 (level 1) | 79 | 79 |
| Loot | 15 | 15 |
| Equipping the new gear | 11 | 11 |
| Shopping for new gear | 32 | 32 |
| Leveling up to 3, with talents in one spec | 20 | 20 |
| Fight 2 (level 3) | 65 | 65 |
| Downtime and renown | 38 | 38 |
| Handouts and an NPC | 14 | 14 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 6: Thalanir Moonsong (Night Elf Druid, Restoration), Pip Sparkwhistle (Gnome Mage, Frost), Aldric Brightwater (Human Paladin, Retribution), Brenna Coppervein (Dwarf Priest, Shadow), Sylvara Nightbloom (Night Elf Rogue, Subtlety).
- Lena builds Thalanir Moonsong: level 1 Night Elf Druid · 10 HP · AC 14 · 13 Mana
- Theo builds Pip Sparkwhistle: level 1 Gnome Mage · 8 HP · AC 12 · 17 Mana
- Sam builds Aldric Brightwater: level 1 Human Paladin · 12 HP · AC 18 · 4 Mana
- Ivy builds Brenna Coppervein: level 1 Dwarf Priest · 9 HP · AC 10 · 12 Mana
- Noor builds Sylvara Nightbloom: level 1 Night Elf Rogue · 10 HP · AC 15 · 10 Energy

**Checking each sheet against the rulebook (level 1)**

- Thalanir Moonsong's limited features: Shadowmeld 2/2 · long rest Use
- Pip Sparkwhistle's limited features: Escape Artist 2/2 · long rest Use
- Aldric Brightwater's limited features: Heroic Inspiration 1/1 · long rest Use Perception 1/1 · long rest Use
- Brenna Coppervein's limited features: Stoneform 1/1 · short rest Use Treasure Finding 1/1 · long rest Use
- Sylvara Nightbloom's limited features: Shadowmeld 2/2 · long rest Use

**Fight 1 (level 1)**

- Fight 1: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 6.5 of 6.7: 6 monsters.
- Bristleback Boar 1: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Bristleback Boar 2: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Bristleback Boar 3: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Bristleback Boar 4: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Bristleback Boar 5: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Bristleback Boar 6: level 1 normal, HP 20, AC 11, attacks Tusks +4 1d6 + 3 piercing
- Thalanir Moonsong rolls initiative: 18
- Pip Sparkwhistle rolls initiative: 7
- Aldric Brightwater rolls initiative: 20
- Brenna Coppervein rolls initiative: 10
- Sylvara Nightbloom rolls initiative: 15
- Turn order: Aldric Brightwater 20, Bristleback Boar 1 18, Bristleback Boar 2 18, Bristleback Boar 3 18, Bristleback Boar 4 18, Bristleback Boar 5 18, Bristleback Boar 6 18, Thalanir Moonsong 18, Sylvara Nightbloom 15, Brenna Coppervein 10, Pip Sparkwhistle 7
- Aldric Brightwater attacks Bristleback Boar 1: 10 vs AC 11, miss.
- Bristleback Boar 1 attacks Aldric Brightwater: 10, miss.
- Bristleback Boar 2 hits Sylvara Nightbloom: 18 to hit, 9 damage (10 → 1 HP).
- Bristleback Boar 3 hits Brenna Coppervein: 14 to hit, 8 damage (9 → 1 HP).
- Bristleback Boar 4 attacks Aldric Brightwater: 15, miss.
- Bristleback Boar 5 attacks Aldric Brightwater: 5, miss.
- Bristleback Boar 6 hits Aldric Brightwater: 24 to hit, 12 damage (12 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +11 HP (0 → 11); Mana 13 → 10.
- Sylvara Nightbloom hits Bristleback Boar 1: 23 vs AC 11, 10 damage (1d6 + 3 + 1d4).
- Brenna Coppervein casts Lesser Heal on Brenna Coppervein: +12 HP (1 → 9); Mana 10 → 7.
- Pip Sparkwhistle hits Bristleback Boar 1: 23 vs AC 11, 8 damage (2d10 + 3).
- Aldric Brightwater casts Holy Light on Sylvara Nightbloom: +3 HP (1 → 4); Mana 4 → 1.
- Bristleback Boar 1 attacks Aldric Brightwater: 9, miss.
- Bristleback Boar 2 hits Aldric Brightwater: 21 to hit, 7 damage (11 → 4 HP).
- Bristleback Boar 3 attacks Aldric Brightwater: 8, miss.
- Bristleback Boar 4 attacks Thalanir Moonsong: 6, miss.
- Bristleback Boar 5 hits Pip Sparkwhistle: 16 to hit, 6 damage (8 → 2 HP).
- Bristleback Boar 6 attacks Aldric Brightwater: 5, miss.
- Thalanir Moonsong casts Healing Touch on Pip Sparkwhistle: +10 HP (2 → 8); Mana 10 → 7.
- Sylvara Nightbloom hits Bristleback Boar 1: 17 vs AC 11, 10 damage (1d6 + 3 + 1d4).
- Bristleback Boar 1 is down.
- Brenna Coppervein casts Lesser Heal on Aldric Brightwater: +14 HP (4 → 12); Mana 8 → 5.
- Pip Sparkwhistle hits Bristleback Boar 2: 16 vs AC 11, 22 damage (2d10 + 3).
- Bristleback Boar 2 is down.
- Aldric Brightwater would heal Sylvara Nightbloom, but can't cast Holy Light (1 / 4 Mana).
- Aldric Brightwater hits Bristleback Boar 3: 24 vs AC 11, 11 damage (1d8 + 3).
- Bristleback Boar 3 attacks Aldric Brightwater: 15, miss.
- Bristleback Boar 4 attacks Pip Sparkwhistle: 9, miss.
- Bristleback Boar 5 hits Aldric Brightwater: 21 to hit, 7 damage (12 → 5 HP).
- Bristleback Boar 6 hits Thalanir Moonsong: 19 to hit, 5 damage (10 → 5 HP).
- Thalanir Moonsong casts Healing Touch on Sylvara Nightbloom: +19 HP (4 → 10); Mana 7 → 4.
- Sylvara Nightbloom hits Bristleback Boar 3: 22 vs AC 11, 10 damage (1d6 + 3 + 1d4).
- Bristleback Boar 3 is down.
- Brenna Coppervein casts Lesser Heal on Thalanir Moonsong: +16 HP (5 → 10); Mana 6 → 3.
- Pip Sparkwhistle attacks Bristleback Boar 4: 10 vs AC 11, miss.
- Aldric Brightwater would heal Aldric Brightwater, but can't cast Holy Light (2 / 4 Mana).
- Aldric Brightwater hits Bristleback Boar 4: 16 vs AC 11, 8 damage (1d8 + 3).
- Bristleback Boar 4 attacks Aldric Brightwater: 8, miss.
- Bristleback Boar 5 hits Aldric Brightwater: 22 to hit, 7 damage (5 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Bristleback Boar 6 hits Sylvara Nightbloom: 15 to hit, 9 damage (10 → 1 HP).
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +7 HP (0 → 7); Mana 4 → 1.
- Sylvara Nightbloom hits Bristleback Boar 4: 18 vs AC 11, 11 damage (1d6 + 3 + 1d4).
- Brenna Coppervein casts Lesser Heal on Sylvara Nightbloom: +13 HP (1 → 10); Mana 4 → 1.
- Pip Sparkwhistle hits Bristleback Boar 4: 18 vs AC 11, 9 damage (2d10 + 3).
- Bristleback Boar 4 is down.
- Aldric Brightwater hits Bristleback Boar 5: 14 vs AC 11, 7 damage (1d8 + 3).
- Bristleback Boar 5 attacks Aldric Brightwater: 8, miss.
- Bristleback Boar 6 attacks Pip Sparkwhistle: 13, miss.
- Thalanir Moonsong attacks Bristleback Boar 5: 3 vs AC 11, miss.
- Sylvara Nightbloom hits Bristleback Boar 5: 21 vs AC 11, 8 damage (1d6 + 3 + 1d4).
- Brenna Coppervein hits Bristleback Boar 5: 17 vs AC 11, 1 damage (1d6).
- Pip Sparkwhistle hits Bristleback Boar 5: 17 vs AC 11, 11 damage (2d10 + 3).
- Bristleback Boar 5 is down.
- Aldric Brightwater hits Bristleback Boar 6: 11 vs AC 11, 7 damage (1d8 + 3).
- The DM calls it after round 5; the rest flee.

**Loot**

- The loot: Splintered tusk → Thalanir Moonsong; Splintered tusk → Pip Sparkwhistle; Matted fur → Aldric Brightwater; Polished Ring of Command → Brenna Coppervein; Rough Robe of the Bear → Sylvara Nightbloom; Rough Chain shirt of Healing → Thalanir Moonsong; Fine Shield of the Owl → Pip Sparkwhistle; Rough Cloak of the Tiger → Aldric Brightwater; 6c in coins.

**Equipping the new gear**

- Splintered tusk isn't something to wear (no slot).
- Splintered tusk isn't something to wear (no slot).
- Matted fur isn't something to wear (no slot).
- Brenna Coppervein wears Polished Ring of Command (uncommon ring, +1 pre): AC 13 → 13.
- Sylvara Nightbloom wears Rough Robe of the Bear (uncommon chest, +1 str): AC 15 → 14.
- Rough Robe of the Bear is worse than Sylvara Nightbloom's Leather armor (AC 15 → 14), so they swap back.
- Thalanir Moonsong wears Rough Chain shirt of Healing (uncommon chest): AC 14 → 16.
- Pip Sparkwhistle wears Fine Shield of the Owl (uncommon shield, +1 spi): AC 15 → 17.
- Aldric Brightwater wears Rough Cloak of the Tiger (uncommon back, +1 agi): AC 18 → 18.

**Shopping for new gear**

- Thalanir Moonsong buys and puts on a Reinforced leather (45s).
- Pip Sparkwhistle buys and puts on a Lesser magic wand (50s).
- Aldric Brightwater buys and puts on a Banded mail (200s).
- Brenna Coppervein buys and puts on a Lesser magic wand (50s).
- Sylvara Nightbloom buys and puts on a Reinforced leather (45s).

**Leveling up to 3, with talents in one spec**

- Thalanir Moonsong reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Moonfire · 1d6 New spell: Rejuvenation · 1d4 New spell: Thorns · 1d4 Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8
- Thalanir Moonsong takes Improved Mark of the Wild in Restoration.
- Pip Sparkwhistle reaches level 2: What you gain Mana 17 → 19 Talent point +1 (spend it on the Talents tab) Conjured Refreshment New spell: Conjure Food / Conjure Water New spell: Fire Blast · 1d8 New spell: Frostbolt · 2d6 Hit points Roll 1d6 +2 (Stamina
- Pip Sparkwhistle takes Frost Warding in Frost.
- Aldric Brightwater reaches level 2: What you gain Base Mana 7 → 8 Talent point +1 (spend it on the Talents tab) Blessings New technique: Judgement New spell: Divine Protection New seal: Seal of the Crusader +1 to your weapon attack rolls. New blessing: Ble
- Aldric Brightwater takes Improved Blessing of Might in Retribution.
- Brenna Coppervein reaches level 2: What you gain Mana 12 → 14 Talent point +1 (spend it on the Talents tab) New spell: Power Word: Shield · 3d6 + 2 New spell: Shadow Word: Pain · 1d6 Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take
- Brenna Coppervein takes Spirit Tap in Shadow.
- Sylvara Nightbloom reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Backstab · 2d6 New technique: Gouge New technique: Pick Pocket Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my 
- Sylvara Nightbloom takes Master of Deception in Subtlety.
- Thalanir Moonsong reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) Bear Form New technique: Demoralizing Roar New technique: Enrage New technique: Growl New technique: Maul · 1d8 New spell: Entangling Roots · 1d4 H
- Thalanir Moonsong takes Furor in Restoration.
- Pip Sparkwhistle reaches level 3: What you gain Mana 19 → 21 Talent point +1 (spend it on the Talents tab) New spell: Arcane Missiles · 3 New spell: Evocation New spell: Polymorph Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4
- Pip Sparkwhistle takes Improved Frostbolt in Frost.
- Aldric Brightwater reaches level 3: What you gain Base Mana 8 → 9 Talent point +1 (spend it on the Talents tab) New spell: Hammer of Justice Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the average f
- Aldric Brightwater takes Benediction in Retribution.
- Brenna Coppervein reaches level 3: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Renew · 2d6 New spell: Fade Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take the aver
- Brenna Coppervein takes Spirit Tap in Shadow.
- Sylvara Nightbloom reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Evasion Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Sylvara Nightbloom takes Master of Deception in Subtlety.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 6.0 of 6.7: 6 monsters.
- Defias Highwayman: level 3 normal, HP 29, AC 12, attacks Light crossbow (ranged 80/320 ft) +4 1d10 + 6 piercing
- Defias Wizard: level 3 normal, HP 27, AC 11, attacks Staff (only when it can't cast) +4 1d6 + 3 bludgeoning
- Defias Footpad 1: level 3 normal, HP 31, AC 12, attacks Dagger +4 1d10 + 6 piercing
- Defias Footpad 2: level 3 normal, HP 31, AC 12, attacks Dagger +4 1d10 + 6 piercing
- Defias Footpad 3: level 3 normal, HP 31, AC 12, attacks Dagger +4 1d10 + 6 piercing
- Defias Thug: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Thalanir Moonsong rolls initiative: 5
- Pip Sparkwhistle rolls initiative: 20
- Aldric Brightwater rolls initiative: 1
- Brenna Coppervein rolls initiative: 7
- Sylvara Nightbloom rolls initiative: 18
- Turn order: Pip Sparkwhistle 20, Sylvara Nightbloom 18, Defias Highwayman 14, Defias Wizard 13, Defias Footpad 1 8, Defias Footpad 2 8, Defias Footpad 3 8, Brenna Coppervein 7, Defias Thug 7, Thalanir Moonsong 5, Aldric Brightwater 1
- Pip Sparkwhistle attacks Defias Highwayman: 8 vs AC 12, miss.
- Sylvara Nightbloom hits Defias Highwayman: 20 vs AC 12, 10 damage (1d6 + 3 + 1d4).
- Defias Highwayman attacks Aldric Brightwater: 12, miss.
- Defias Wizard attacks Aldric Brightwater: 14, miss.
- Defias Footpad 1 attacks Thalanir Moonsong: 11, miss.
- Defias Footpad 2 attacks Aldric Brightwater: 14, miss.
- Defias Footpad 3 hits Pip Sparkwhistle: 18 to hit, 14 damage (20 → 6 HP).
- Brenna Coppervein casts Lesser Heal on Pip Sparkwhistle: +5 HP (6 → 11); Mana 16 → 13.
- Defias Thug attacks Aldric Brightwater: 6, miss.
- Thalanir Moonsong hits Defias Highwayman: 17 vs AC 12, 2 damage (1d6).
- Aldric Brightwater attacks Defias Highwayman: 9 vs AC 12, miss.
- Pip Sparkwhistle hits Defias Highwayman: 24 vs AC 12, 13 damage (2d6 + 3).
- Sylvara Nightbloom attacks Defias Highwayman: 11 vs AC 12, miss.
- Defias Highwayman attacks Aldric Brightwater: 5, miss.
- Defias Wizard attacks Aldric Brightwater: 12, miss.
- Defias Footpad 1 attacks Aldric Brightwater: 14, miss.
- Defias Footpad 2 hits Aldric Brightwater: 21 to hit, 16 damage (28 → 12 HP).
- Defias Footpad 3 attacks Thalanir Moonsong: 12, miss.
- Brenna Coppervein casts Lesser Heal on Aldric Brightwater: +19 HP (12 → 28); Mana 14 → 11.
- Defias Thug attacks Sylvara Nightbloom: 5, miss.
- Thalanir Moonsong hits Defias Highwayman: 18 vs AC 12, 2 damage (1d6).
- Aldric Brightwater attacks Defias Highwayman: 11 vs AC 12, miss.
- Pip Sparkwhistle attacks Defias Highwayman: 8 vs AC 12, miss.
- Sylvara Nightbloom hits Defias Highwayman: 23 vs AC 12, 8 damage (1d6 + 3 + 1d4).
- Defias Highwayman is down.
- Defias Wizard attacks Aldric Brightwater: 5, miss.
- Defias Footpad 1 hits Thalanir Moonsong: 17 to hit, 16 damage (24 → 8 HP).
- Defias Footpad 2 hits Sylvara Nightbloom: 18 to hit, 7 damage (24 → 17 HP).
- Defias Footpad 3 attacks Brenna Coppervein: 6, miss.
- Brenna Coppervein casts Lesser Heal on Thalanir Moonsong: +20 HP (8 → 24); Mana 12 → 9.
- Defias Thug attacks Aldric Brightwater: 15, miss.
- Thalanir Moonsong hits Defias Wizard: 18 vs AC 11, 5 damage (1d6).
- Aldric Brightwater hits Defias Wizard: 15 vs AC 11, 10 damage (1d8 + 3).
- Pip Sparkwhistle hits Defias Wizard: 24 vs AC 11, 10 damage (2d6 + 3).
- Sylvara Nightbloom attacks Defias Wizard: 7 vs AC 11, miss.
- Defias Wizard hits Aldric Brightwater: 22 to hit, 8 damage (28 → 20 HP).
- Defias Footpad 1 attacks Aldric Brightwater: 7, miss.
- Defias Footpad 2 attacks Thalanir Moonsong: 14, miss.
- Defias Footpad 3 attacks Thalanir Moonsong: 7, miss.
- Brenna Coppervein hits Defias Wizard: 19 vs AC 11, 13 damage (2d8 + 2).
- Defias Wizard is down.
- Defias Thug hits Brenna Coppervein: 10 to hit, 12 damage (23 → 11 HP).
- Thalanir Moonsong casts Healing Touch on Brenna Coppervein: +19 HP (11 → 23); Mana 11 → 8.
- Aldric Brightwater attacks Defias Footpad 1: 7 vs AC 12, miss.
- Pip Sparkwhistle hits Defias Footpad 1: 25 (natural 20) vs AC 12, 17 damage (4d6 + 3 (critical)).
- Sylvara Nightbloom attacks Defias Footpad 1: 10 vs AC 12, miss.
- Defias Footpad 1 attacks Aldric Brightwater: 8, miss.
- Defias Footpad 2 attacks Aldric Brightwater: 16, miss.
- Defias Footpad 3 attacks Sylvara Nightbloom: 12, miss.
- Brenna Coppervein attacks Defias Footpad 1: 6 vs AC 12, miss.
- Defias Thug attacks Aldric Brightwater: 6, miss.
- Thalanir Moonsong hits Defias Footpad 1: 24 vs AC 12, 5 damage (1d6).
- Aldric Brightwater hits Defias Footpad 1: 17 vs AC 12, 7 damage (1d8 + 3).
- The DM calls it after round 5; the rest flee.

**Downtime and renown**

- Thalanir Moonsong, downtime: Work for pay (15 vs DC 12: success). A day's work: 15c.
- Thalanir Moonsong, downtime: Earn reputation (8 vs DC 12: failure). No marks with Argent Dawn this time.
- Thalanir Moonsong, downtime: Commune (21 vs DC 12: success). The GM answers one yes-or-no question about the next few days.
- Pip Sparkwhistle, downtime: Work for pay (20 vs DC 12: success). A day's work: 15c.
- Pip Sparkwhistle, downtime: Earn reputation (11 vs DC 12: failure). No marks with Argent Dawn this time.
- Pip Sparkwhistle, downtime: Stay at an inn. A night at the inn: you're Rested.
- Aldric Brightwater, downtime: Work for pay (20 vs DC 12: success). A day's work: 15c.
- Aldric Brightwater, downtime: Earn reputation (12 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Aldric Brightwater, downtime: Commune (7 vs DC 12: setback). An ominous sign: something bad is coming (the GM says no more).
- Brenna Coppervein, downtime: Work for pay (16 vs DC 12: success). A day's work: 15c.
- Brenna Coppervein, downtime: Earn reputation (11 vs DC 12: failure). No marks with Argent Dawn this time.
- Brenna Coppervein, downtime: Commune (17 vs DC 12: success). The GM answers one yes-or-no question about the next few days.
- Sylvara Nightbloom, downtime: Work for pay (24 vs DC 12: great). A day's work: 30c.
- Sylvara Nightbloom, downtime: Earn reputation (20 vs DC 12: success). 1 reputation mark with Argent Dawn.
- Sylvara Nightbloom, downtime: Stay at an inn. A night at the inn: you're Rested.

</details>

<details><summary>Screenshots</summary>

![01-sheet-druid.jpg](campaign-6/img/01-sheet-druid.jpg)
![02-sheet-mage.jpg](campaign-6/img/02-sheet-mage.jpg)
![03-sheet-paladin.jpg](campaign-6/img/03-sheet-paladin.jpg)
![04-sheet-priest.jpg](campaign-6/img/04-sheet-priest.jpg)
![05-sheet-rogue.jpg](campaign-6/img/05-sheet-rogue.jpg)
![12-encounter-Fight 1.jpg](campaign-6/img/12-encounter-Fight%201.jpg)
![13-Fight1-round1.jpg](campaign-6/img/13-Fight1-round1.jpg)
![14-Fight1-end.jpg](campaign-6/img/14-Fight1-end.jpg)
![15-Fight1-dm-end.jpg](campaign-6/img/15-Fight1-dm-end.jpg)
![17-equip-priest.jpg](campaign-6/img/17-equip-priest.jpg)
![18-equip-rogue.jpg](campaign-6/img/18-equip-rogue.jpg)
![19-equip-druid.jpg](campaign-6/img/19-equip-druid.jpg)

</details>

*Generated from the campaigns' results files: 1584 checks in all, 0 failed.*
