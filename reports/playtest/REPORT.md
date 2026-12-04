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

**203 of 205 checks passed.**

Failed checks:

- Equipping the new gear › Zal'tik can put on the Rough Mantle of Command (Rough arrow ×57
✕

Arrows, Tier 1: +0 damage to ranged hits. Half your arrows come back after a fight.

Move
Drop 1
Drop all

Merchants buy at a quarter of the listed price.)
- Fight 2 (level 3) › Fight 2: Edric Vane's Mana at the start of the turn (spent Mana last turn) (app 10, rules 8)

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 5 | 5 |
| Checking each sheet against the rulebook (level 1) | 12 | 12 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 3 | 3 |
| Fight 1 (level 1) | 64 | 64 |
| Loot | 15 | 15 |
| Equipping the new gear | 3 | 2 |
| Shopping for new gear | 26 | 26 |
| Leveling up to 3, with talents in one spec | 16 | 16 |
| Fight 2 (level 3) | 46 | 45 |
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

- Fight 1: the DM generates a fight in Durotar (1–3): 
- Scorpid Worker 1: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 2: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 3: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 4: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 5: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Durgha Bloodfist rolls initiative: 15
- Zal'tik rolls initiative: 4
- Halona Windtotem rolls initiative: 7
- Edric Vane rolls initiative: 10
- Turn order: Durgha Bloodfist 15, Scorpid Worker 1 12, Scorpid Worker 2 12, Scorpid Worker 3 12, Scorpid Worker 4 12, Scorpid Worker 5 12, Edric Vane 10, Halona Windtotem 7, Zal'tik 4
- Durgha Bloodfist hits Scorpid Worker 1: 17 vs AC 14, 12 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Scorpid Worker 1 attacks Durgha Bloodfist: 15, miss.
- Scorpid Worker 2 attacks Edric Vane: 10, miss.
- Scorpid Worker 3 hits Durgha Bloodfist: 22 to hit, 6 damage (12 → 6 HP).
- Scorpid Worker 4 attacks Halona Windtotem: 8, miss.
- Scorpid Worker 5 hits Durgha Bloodfist: 19 to hit, 9 damage (6 → 0 HP).
- Durgha Bloodfist drops to 0 HP!
- Edric Vane hits Scorpid Worker 1: 17 vs AC 14, 7 damage (2d6 + 3).
- Scorpid Worker 1 is down.
- Edric Vane's Firebolt attacks Scorpid Worker 2: 7 vs AC 14, miss.
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +12 HP (0 → 12); Mana 12 → 9.
- Zal'tik hits Scorpid Worker 2: 20 vs AC 14, 6 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Scorpid Worker 2: 16 vs AC 14, 5 damage (1d8 + 1).
- Durgha Bloodfist hits Scorpid Worker 2: 19 vs AC 14, 14 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Scorpid Worker 2 is down.
- Scorpid Worker 3 hits Edric Vane: 21 to hit, 4 damage (8 → 4 HP).
- Scorpid Worker 4 hits Durgha Bloodfist: 22 to hit, 9 damage (12 → 3 HP).
- Scorpid Worker 5 attacks Durgha Bloodfist: 6, miss.
- Edric Vane attacks Scorpid Worker 3: 13 vs AC 14, miss.
- Edric Vane's Firebolt attacks Scorpid Worker 3: 7 vs AC 14, miss.
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +16 HP (3 → 12); Mana 10 → 7.
- Zal'tik hits Scorpid Worker 3: 20 vs AC 14, 4 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Scorpid Worker 3: 24 vs AC 14, 8 damage (1d8 + 1).
- Durgha Bloodfist attacks Scorpid Worker 3: 6 vs AC 14, miss.
- Scorpid Worker 3 attacks Durgha Bloodfist: 11, miss.
- Scorpid Worker 4 attacks Halona Windtotem: 6, miss.
- Scorpid Worker 5 hits Durgha Bloodfist: 24 to hit, 14 damage (12 → 0 HP).
- Durgha Bloodfist drops to 0 HP!
- Edric Vane attacks Scorpid Worker 3: 12 vs AC 14, miss.
- Edric Vane's Firebolt attacks Scorpid Worker 3: 7 vs AC 14, miss.
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +18 HP (0 → 12); Mana 8 → 5.
- Zal'tik hits Scorpid Worker 3: 24 vs AC 14, 4 damage (1d6 + 3).
- Scorpid Worker 3 is down.
- Zal'tik's Bite or Claw attacks Scorpid Worker 4: 8 vs AC 14, miss.
- Durgha Bloodfist attacks Scorpid Worker 4: 12 vs AC 14, miss.
- Scorpid Worker 4 attacks Durgha Bloodfist: 16, miss.
- Scorpid Worker 5 attacks Durgha Bloodfist: 17, miss.
- Edric Vane hits Scorpid Worker 4: 19 vs AC 14, 8 damage (2d6 + 3).
- Edric Vane's Firebolt attacks Scorpid Worker 4: 11 vs AC 14, miss.
- Halona Windtotem casts Healing Wave on Edric Vane: +16 HP (4 → 11); Mana 6 → 3.
- Zal'tik attacks Scorpid Worker 4: 13 vs AC 14, miss.
- Zal'tik's Bite or Claw hits Scorpid Worker 4: 19 vs AC 14, 3 damage (1d8 + 1).
- Durgha Bloodfist hits Scorpid Worker 4: 23 vs AC 14, 10 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Scorpid Worker 4 is down.
- Scorpid Worker 5 hits Halona Windtotem: 24 to hit, 10 damage (12 → 2 HP).
- Edric Vane attacks Scorpid Worker 5: 13 vs AC 14, miss.
- Edric Vane's Firebolt hits Scorpid Worker 5: 25 (natural 20) vs AC 14, 9 damage (2d10 + 2 (critical)).
- Halona Windtotem casts Healing Wave on Halona Windtotem: +17 HP (2 → 12); Mana 4 → 1.
- Zal'tik hits Scorpid Worker 5: 20 vs AC 14, 8 damage (1d6 + 3).
- Scorpid Worker 5 is down.
- All the monsters are down in round 6.

**Loot**

- The loot: Broken fang → Durgha Bloodfist; Torn hide scrap → Zal'tik; Cracked claw → Halona Windtotem; Broken fang → Edric Vane; Sentry's Longsword → Durgha Bloodfist; Rough Mantle of Command → Zal'tik; Sturdy Greataxe → Halona Windtotem; Sturdy Cloak of the Whale → Edric Vane; 5c in coins.

**Equipping the new gear**

- Broken fang isn't something to wear (no slot).
- Torn hide scrap isn't something to wear (no slot).
- Cracked claw isn't something to wear (no slot).
- Broken fang isn't something to wear (no slot).
- Durgha Bloodfist keeps the Sentry's Longsword in their bags to sell (they stick with their own weapon).
- Halona Windtotem keeps the Sturdy Greataxe in their bags to sell (they stick with their own weapon).
- Edric Vane wears Sturdy Cloak of the Whale (uncommon back, +1 sta): AC 11 → 11.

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

- Fight 2: the DM generates a fight in The Barrens (4–7): 
- Hyena 1: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Hyena 2: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Hyena 3: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Hyena 4: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Hyena 5: level 3 normal, HP 31, AC 12, attacks Bite +4 1d10 + 6 piercing
- Durgha Bloodfist rolls initiative: 7
- Zal'tik rolls initiative: 13
- Halona Windtotem rolls initiative: 4
- Edric Vane rolls initiative: 2
- Turn order: Hyena 1 22, Hyena 2 22, Hyena 3 22, Hyena 4 22, Hyena 5 22, Zal'tik 13, Durgha Bloodfist 7, Halona Windtotem 4, Edric Vane 2
- Hyena 1 attacks Durgha Bloodfist: 5, miss.
- Hyena 2 hits Halona Windtotem: 24 to hit, 21 damage (30 → 9 HP).
- Hyena 3 hits Halona Windtotem: 19 to hit, 10 damage (9 → 0 HP).
- Halona Windtotem drops to 0 HP!
- Hyena 4 attacks Durgha Bloodfist: 18, miss.
- Hyena 5 attacks Durgha Bloodfist: 12, miss.
- Zal'tik hits Hyena 1: 20 vs AC 12, 8 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Hyena 1: 18 vs AC 12, 8 damage (1d8 + 1).
- Durgha Bloodfist attacks Hyena 1: 8 vs AC 12, miss.
- Halona Windtotem is down and rolls a death save: 2.
- Edric Vane attacks Hyena 1: 9 vs AC 12, miss.
- Edric Vane's Firebolt attacks Hyena 1: 11 vs AC 12, miss.
- Hyena 1 hits Durgha Bloodfist: 24 to hit, 16 damage (28 → 12 HP).
- Hyena 2 attacks Durgha Bloodfist: 16, miss.
- Hyena 3 attacks Durgha Bloodfist: 18, miss.
- Hyena 4 hits Durgha Bloodfist: 23 to hit, 7 damage (12 → 5 HP).
- Hyena 5 attacks Durgha Bloodfist: 15, miss.
- Zal'tik hits Hyena 1: 26 (natural 20) vs AC 12, 11 damage (2d6 + 3 (critical)).
- Zal'tik's Bite or Claw hits Hyena 1: 18 vs AC 12, 2 damage (1d8 + 1).
- Durgha Bloodfist hits Hyena 1: 17 vs AC 12, 15 damage (1d8 + 3 + 1d8 + 2, with Heroic Strike).
- Hyena 1 is down.
- Halona Windtotem is down and rolls a death save: 4.
- Edric Vane attacks Hyena 2: 9 vs AC 12, miss.
- Edric Vane's Firebolt hits Hyena 2: 14 vs AC 12, 3 damage (1d10 + 2).
- Hyena 2 hits Edric Vane: 14 to hit, 13 damage (23 → 10 HP).
- Hyena 3 attacks Durgha Bloodfist: 18, miss.
- Hyena 4 hits Durgha Bloodfist: 19 to hit, 10 damage (5 → 0 HP).
- Durgha Bloodfist drops to 0 HP!
- Hyena 5 attacks Edric Vane: 9, miss.
- Zal'tik hits Hyena 2: 13 vs AC 12, 9 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw attacks Hyena 2: 7 vs AC 12, miss.
- Durgha Bloodfist is down and rolls a death save: 12.
- Halona Windtotem is down and rolls a death save: 18.
- Edric Vane hits Hyena 2: 20 vs AC 12, 8 damage (1d8 + 3).
- Edric Vane's Firebolt hits Hyena 2: 15 vs AC 12, 3 damage (1d10 + 2).
- Hyena 2 hits Edric Vane: 22 to hit, 16 damage (10 → 0 HP).
- Edric Vane drops to 0 HP!
- Hyena 3 attacks Zal'tik: 7, miss.
- Hyena 4 attacks Zal'tik: 10, miss.
- Hyena 5 attacks Zal'tik: 5, miss.
- Zal'tik hits Hyena 2: 26 (natural 20) vs AC 12, 7 damage (2d6 + 3 (critical)).
- Zal'tik's Bite or Claw hits Hyena 2: 22 vs AC 12, 6 damage (1d8 + 1).
- Hyena 2 is down.
- Durgha Bloodfist is down and rolls a death save: 19.
- Halona Windtotem is down and rolls a death save: 9.
- Edric Vane is down and rolls a death save: 12.
- Hyena 3 hits Zal'tik: 21 to hit, 11 damage (24 → 13 HP).
- Hyena 4 hits Zal'tik: 24 to hit, 17 damage (13 → 0 HP).
- Zal'tik drops to 0 HP!
- Zal'tik is down and rolls a death save: 15.
- Durgha Bloodfist is down and rolls a death save: 13.
- Halona Windtotem is down and rolls a death save: 13.
- Edric Vane is down and rolls a death save: 4.
- The DM calls it after round 5; the rest flee.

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
![15-equip-warlock.jpg](campaign-1/img/15-equip-warlock.jpg)
![16-shops.jpg](campaign-1/img/16-shops.jpg)
![17-shop-warrior.jpg](campaign-1/img/17-shop-warrior.jpg)
![18-shop-hunter.jpg](campaign-1/img/18-shop-hunter.jpg)

</details>

## Campaign 2: Fury Warrior, Marksmanship Hunter, Enhancement Shaman, Demonology Warlock

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Maya | Durgha Bloodfist | Orc Warrior | Fury |
| Jon | Zal'tik | Troll Hunter | Marksmanship |
| Rosa | Halona Windtotem | Tauren Shaman | Enhancement |
| Kai | Edric Vane | Undead Warlock | Demonology |

**197 of 198 checks passed.**

Failed checks:

- Equipping the new gear › Durgha Bloodfist's Stamina goes up by 1 from the Bandit's Robe or vestments of Stamina (app 0, rules 1)

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 5 | 5 |
| Checking each sheet against the rulebook (level 1) | 12 | 12 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 3 | 3 |
| Fight 1 (level 1) | 44 | 44 |
| Loot | 16 | 16 |
| Equipping the new gear | 6 | 5 |
| Shopping for new gear | 26 | 26 |
| Leveling up to 3, with talents in one spec | 16 | 16 |
| Fight 2 (level 3) | 55 | 55 |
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

- Fight 1: the DM generates a fight in Durotar (1–3): 
- Razormane Quilboar: level 1 normal, HP 20, AC 11, attacks Spiked club +4 1d6 + 3 bludgeoning
- Durgha Bloodfist rolls initiative: 6
- Zal'tik rolls initiative: 13
- Halona Windtotem rolls initiative: 21
- Edric Vane rolls initiative: 10
- Turn order: Halona Windtotem 21, Razormane Defender 21, Razormane Quilboar 17, Zal'tik 13, Edric Vane 10, Durgha Bloodfist 6, Bristleback Boar 1 2, Bristleback Boar 2 2
- Halona Windtotem attacks Razormane Defender: 12 vs AC 14, miss.
- Razormane Defender hits Durgha Bloodfist: 22 to hit, 5 damage (12 → 7 HP).
- Razormane Quilboar hits Durgha Bloodfist: 22 to hit, 7 damage (7 → 0 HP).
- Durgha Bloodfist drops to 0 HP!
- Zal'tik hits Razormane Defender: 14 vs AC 14, 5 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Razormane Defender: 19 vs AC 14, 5 damage (1d8 + 1).
- Edric Vane attacks Razormane Defender: 9 vs AC 14, miss.
- Edric Vane's Firebolt attacks Razormane Defender: 12 vs AC 14, miss.
- Durgha Bloodfist is down and rolls a death save: 9.
- Bristleback Boar 1 attacks Halona Windtotem: 10, miss.
- Bristleback Boar 2 hits Edric Vane: 19 to hit, 5 damage (8 → 3 HP).
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +19 HP (0 → 12); Mana 10 → 7.
- Razormane Defender attacks Zal'tik: 9, miss.
- Razormane Quilboar hits Durgha Bloodfist: 23 to hit, 6 damage (12 → 6 HP).
- Zal'tik attacks Razormane Defender: 8 vs AC 14, miss.
- Zal'tik's Bite or Claw hits Razormane Defender: 15 vs AC 14, 6 damage (1d8 + 1).
- Razormane Defender is down.
- Edric Vane attacks Razormane Quilboar: 7 vs AC 11, miss.
- Edric Vane's Firebolt hits Razormane Quilboar: 11 vs AC 11, 12 damage (1d10 + 2).
- Durgha Bloodfist hits Razormane Quilboar: 17 vs AC 11, 14 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Razormane Quilboar is down.
- Bristleback Boar 1 attacks Halona Windtotem: 9, miss.
- Bristleback Boar 2 attacks Durgha Bloodfist: 8, miss.
- Halona Windtotem casts Healing Wave on Edric Vane: +20 HP (3 → 11); Mana 8 → 5.
- Zal'tik hits Bristleback Boar 1: 15 vs AC 11, 9 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Bristleback Boar 1: 20 vs AC 11, 4 damage (1d8 + 1).
- Edric Vane hits Bristleback Boar 1: 12 vs AC 11, 13 damage (2d6 + 3).
- Bristleback Boar 1 is down.
- Edric Vane's Firebolt hits Bristleback Boar 2: 25 (natural 20) vs AC 11, 5 damage (2d10 + 2 (critical)).
- Durgha Bloodfist hits Bristleback Boar 2: 19 vs AC 11, 17 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Bristleback Boar 2 is down.
- All the monsters are down in round 3.

**Loot**

- The loot: Torn pouch → Durgha Bloodfist; Torn pouch → Zal'tik; Broken fang → Halona Windtotem; Gnawed bone → Edric Vane; Cloth I → Durgha Bloodfist; Bandit's Morningstar → Zal'tik; Ridge Quarterstaff → Halona Windtotem; Bandit's Cuffs of the Gorilla → Edric Vane; Bandit's Robe or vestments of Stamina → Durgha Bloodfist; 7c in coins.

**Equipping the new gear**

- Torn pouch isn't something to wear (no slot).
- Torn pouch isn't something to wear (no slot).
- Broken fang isn't something to wear (no slot).
- Gnawed bone isn't something to wear (no slot).
- Cloth I isn't something to wear (not gear).
- Zal'tik keeps the Bandit's Morningstar in their bags to sell (they stick with their own weapon).
- Halona Windtotem keeps the Ridge Quarterstaff in their bags to sell (they stick with their own weapon).
- Edric Vane wears Bandit's Cuffs of the Gorilla (uncommon wrists, +1 str): AC 11 → 11.
- Durgha Bloodfist wears Bandit's Robe or vestments of Stamina (uncommon chest, +1 sta): AC 18 → 13.
- Bandit's Robe or vestments of Stamina is worse than Durgha Bloodfist's Chain mail (AC 18 → 13), so they swap back.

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

- Fight 2: the DM generates a fight in The Barrens (4–7): 
- Razormane Defender: level 3 normal, HP 29, AC 14, attacks Spear +4 1d10 + 6 piercing
- Durgha Bloodfist rolls initiative: 19
- Zal'tik rolls initiative: 9
- Halona Windtotem rolls initiative: 17
- Edric Vane rolls initiative: 6
- Turn order: Razormane Defender 20, Durgha Bloodfist 19, Halona Windtotem 17, Bristleback Boar 1 14, Bristleback Boar 2 14, Bristleback Boar 3 14, Zal'tik 9, Edric Vane 6
- Razormane Defender hits Halona Windtotem: 16 to hit, 11 damage (30 → 19 HP).
- Durgha Bloodfist hits Razormane Defender: 17 vs AC 14, 11 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Halona Windtotem attacks Razormane Defender: 5 vs AC 14, miss.
- Bristleback Boar 1 attacks Durgha Bloodfist: 9, miss.
- Bristleback Boar 2 attacks Durgha Bloodfist: 7, miss.
- Bristleback Boar 3 attacks Durgha Bloodfist: 11, miss.
- Zal'tik hits Razormane Defender: 24 vs AC 14, 13 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Razormane Defender: 20 vs AC 14, 5 damage (1d8 + 1).
- Razormane Defender is down.
- Edric Vane attacks Bristleback Boar 1: 8 vs AC 11, miss.
- Edric Vane's Firebolt hits Bristleback Boar 1: 11 vs AC 11, 10 damage (1d10 + 2).
- Durgha Bloodfist attacks Bristleback Boar 1: 8 vs AC 11, miss.
- Halona Windtotem hits Bristleback Boar 1: 24 (natural 20) vs AC 11, 10 damage (4d8 (critical)).
- Bristleback Boar 1 attacks Durgha Bloodfist: 6, miss.
- Bristleback Boar 2 attacks Durgha Bloodfist: 16, miss.
- Bristleback Boar 3 attacks Durgha Bloodfist: 13, miss.
- Zal'tik hits Bristleback Boar 1: 13 vs AC 11, 9 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Bristleback Boar 1: 20 vs AC 11, 9 damage (1d8 + 1).
- Edric Vane hits Bristleback Boar 1: 25 (natural 20) vs AC 11, 14 damage (2d8 + 3 (critical)).
- Bristleback Boar 1 is down.
- Edric Vane's Firebolt hits Bristleback Boar 2: 15 vs AC 11, 5 damage (1d10 + 2).
- Durgha Bloodfist attacks Bristleback Boar 2: 7 vs AC 11, miss.
- Halona Windtotem hits Bristleback Boar 2: 16 vs AC 11, 3 damage (1d8).
- Bristleback Boar 2 hits Zal'tik: 16 to hit, 10 damage (24 → 14 HP).
- Bristleback Boar 3 attacks Durgha Bloodfist: 14, miss.
- Zal'tik hits Bristleback Boar 2: 16 vs AC 11, 9 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Bristleback Boar 2: 11 vs AC 11, 8 damage (1d8 + 1).
- Edric Vane attacks Bristleback Boar 2: 7 vs AC 11, miss.
- Edric Vane's Firebolt hits Bristleback Boar 2: 17 vs AC 11, 6 damage (1d10 + 2).
- Durgha Bloodfist hits Bristleback Boar 2: 21 vs AC 11, 14 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Bristleback Boar 2 is down.
- Halona Windtotem attacks Bristleback Boar 3: 7 vs AC 11, miss.
- Bristleback Boar 3 attacks Durgha Bloodfist: 14, miss.
- Zal'tik attacks Bristleback Boar 3: 7 vs AC 11, miss.
- Zal'tik's Bite or Claw hits Bristleback Boar 3: 22 vs AC 11, 7 damage (1d8 + 1).
- Edric Vane hits Bristleback Boar 3: 11 vs AC 11, 9 damage (1d8 + 3).
- Edric Vane's Firebolt hits Bristleback Boar 3: 21 vs AC 11, 8 damage (1d10 + 2).
- Durgha Bloodfist hits Bristleback Boar 3: 20 vs AC 11, 13 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Halona Windtotem hits Bristleback Boar 3: 19 vs AC 11, 7 damage (1d8).
- Bristleback Boar 3 is down.
- All the monsters are down in round 5.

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
![15-equip-warlock.jpg](campaign-2/img/15-equip-warlock.jpg)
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

**193 of 193 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 5 | 5 |
| Checking each sheet against the rulebook (level 1) | 12 | 12 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 3 | 3 |
| Fight 1 (level 1) | 35 | 35 |
| Loot | 13 | 13 |
| Equipping the new gear | 6 | 6 |
| Shopping for new gear | 26 | 26 |
| Leveling up to 3, with talents in one spec | 16 | 16 |
| Fight 2 (level 3) | 62 | 62 |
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

- Fight 1: the DM generates a fight in Durotar (1–3): 
- Scorpid Worker 1: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 2: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 3: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 4: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Scorpid Worker 5: level 1 normal, HP 14, AC 14, attacks Pincer +4 1d6 + 3 slashing
- Durgha Bloodfist rolls initiative: 21
- Zal'tik rolls initiative: 9
- Halona Windtotem rolls initiative: 9
- Edric Vane rolls initiative: 4
- Turn order: Durgha Bloodfist 21, Halona Windtotem 9, Zal'tik 9, Scorpid Worker 1 6, Scorpid Worker 2 6, Scorpid Worker 3 6, Scorpid Worker 4 6, Scorpid Worker 5 6, Edric Vane 4
- Durgha Bloodfist hits Scorpid Worker 1: 18 vs AC 14, 14 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Scorpid Worker 1 is down.
- Halona Windtotem hits Scorpid Worker 2: 19 vs AC 14, 10 damage (2d8).
- Zal'tik hits Scorpid Worker 2: 22 vs AC 14, 6 damage (1d6 + 3).
- Scorpid Worker 2 is down.
- Zal'tik's Bite or Claw hits Scorpid Worker 3: 21 vs AC 14, 7 damage (1d8 + 1).
- Scorpid Worker 3 hits Zal'tik: 19 to hit, 8 damage (10 → 2 HP).
- Scorpid Worker 4 attacks Durgha Bloodfist: 11, miss.
- Scorpid Worker 5 attacks Durgha Bloodfist: 6, miss.
- Edric Vane hits Scorpid Worker 3: 25 (natural 20) vs AC 14, 21 damage (4d6 + 3 (critical)).
- Scorpid Worker 3 is down.
- Edric Vane's Firebolt hits Scorpid Worker 4: 20 vs AC 14, 12 damage (1d10 + 2).
- Durgha Bloodfist hits Scorpid Worker 4: 16 vs AC 14, 5 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Scorpid Worker 4 is down.
- Halona Windtotem casts Healing Wave on Zal'tik: +26 HP (2 → 10); Mana 10 → 7.
- Zal'tik hits Scorpid Worker 5: 19 vs AC 14, 6 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Scorpid Worker 5: 19 vs AC 14, 7 damage (1d8 + 1).
- Scorpid Worker 5 attacks Durgha Bloodfist: 16, miss.
- Edric Vane hits Scorpid Worker 5: 24 vs AC 14, 6 damage (2d6 + 3).
- Scorpid Worker 5 is down.
- All the monsters are down in round 3.

**Loot**

- The loot: Splintered tusk → Durgha Bloodfist; Gnawed bone → Zal'tik; Ridge Circlet of the Eagle → Halona Windtotem; Bandit's Rapier → Edric Vane; Scout's Drape of Spirit → Durgha Bloodfist; Rough Boots of Intellect → Zal'tik; 3c in coins.

**Equipping the new gear**

- Splintered tusk isn't something to wear (no slot).
- Gnawed bone isn't something to wear (no slot).
- Halona Windtotem wears Ridge Circlet of the Eagle (uncommon head, +1 int): AC 14 → 14.
- Edric Vane keeps the Bandit's Rapier in their bags to sell (they stick with their own weapon).
- Durgha Bloodfist wears Scout's Drape of Spirit (uncommon back, +1 spi): AC 18 → 18.
- Zal'tik wears Rough Boots of Intellect (uncommon feet, +1 int): AC 14 → 14.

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
- Edric Vane reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Corruption · 1d6 New spell: Curse of Weakness · 1d4 New spell: Life Tap New spell: Immolate · 1d8 Hit points Roll 1d6 +2 (Stamina), or t
- Edric Vane takes Improved Shadow Bolt in Destruction.
- Durgha Bloodfist reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Bloodrage New technique: Sunder Armor Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the a
- Durgha Bloodfist takes Shield Specialization in Protection.
- Zal'tik reaches level 3: What you gain Mana 8 → 9 Talent point +1 (spend it on the Talents tab) New technique: Concussive Shot Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Zal'tik takes Monster Slaying in Survival.
- Halona Windtotem reaches level 3: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Lightning Shield · 1d6 New totem: Stoneclaw Totem The totem has 5 × your level hit points. At the start of each of your turns, each host
- Halona Windtotem takes Improved Healing Wave in Restoration.
- Edric Vane reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) New spell: Curse of Agony · 1d4 New spell: Fear Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take
- Edric Vane takes Improved Shadow Bolt in Destruction.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in The Barrens (4–7): 
- Razormane Quilboar: level 3 normal, HP 43, AC 11, attacks Spiked club +4 1d10 + 6 bludgeoning
- Durgha Bloodfist rolls initiative: 21
- Zal'tik rolls initiative: 23
- Halona Windtotem rolls initiative: 6
- Edric Vane rolls initiative: 6
- Turn order: Zal'tik 23, Durgha Bloodfist 21, Razormane Quilboar 20, Bristleback Boar 1 13, Bristleback Boar 2 13, Razormane Defender 8, Edric Vane 6, Halona Windtotem 6
- Zal'tik attacks Razormane Quilboar: 10 vs AC 11, miss.
- Zal'tik's Bite or Claw hits Razormane Quilboar: 12 vs AC 11, 7 damage (1d8 + 1).
- Durgha Bloodfist hits Razormane Quilboar: 24 vs AC 11, 13 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Razormane Quilboar attacks Durgha Bloodfist: 15, miss.
- Bristleback Boar 1 hits Durgha Bloodfist: 23 to hit, 15 damage (28 → 13 HP).
- Bristleback Boar 2 attacks Durgha Bloodfist: 15, miss.
- Razormane Defender attacks Durgha Bloodfist: 15, miss.
- Edric Vane hits Razormane Quilboar: 16 vs AC 11, 4 damage (1d8 + 3).
- Edric Vane's Firebolt hits Razormane Quilboar: 22 vs AC 11, 9 damage (1d10 + 2).
- Halona Windtotem casts Healing Wave on Durgha Bloodfist: +17 HP (13 → 28); Mana 16 → 13.
- Zal'tik attacks Razormane Quilboar: 9 vs AC 11, miss.
- Zal'tik's Bite or Claw hits Razormane Quilboar: 23 vs AC 11, 8 damage (1d8 + 1).
- Durgha Bloodfist hits Razormane Quilboar: 14 vs AC 11, 11 damage (1d8 + 3 + 1d8, with Heroic Strike).
- Razormane Quilboar is down.
- Bristleback Boar 1 attacks Halona Windtotem: 6, miss.
- Bristleback Boar 2 attacks Durgha Bloodfist: 16, miss.
- Razormane Defender attacks Durgha Bloodfist: 5, miss.
- Edric Vane hits Bristleback Boar 1: 23 vs AC 11, 11 damage (1d8 + 3).
- Edric Vane's Firebolt hits Bristleback Boar 1: 17 vs AC 11, 10 damage (1d10 + 2).
- Halona Windtotem hits Bristleback Boar 1: 19 vs AC 11, 2 damage (1d8).
- Zal'tik hits Bristleback Boar 1: 22 vs AC 11, 13 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Bristleback Boar 1: 21 vs AC 11, 7 damage (1d8 + 1).
- Bristleback Boar 1 is down.
- Durgha Bloodfist attacks Bristleback Boar 2: 7 vs AC 11, miss.
- Bristleback Boar 2 attacks Durgha Bloodfist: 13, miss.
- Razormane Defender attacks Durgha Bloodfist: 15, miss.
- Edric Vane hits Bristleback Boar 2: 11 vs AC 11, 7 damage (1d8 + 3).
- Edric Vane's Firebolt attacks Bristleback Boar 2: 6 vs AC 11, miss.
- Halona Windtotem hits Bristleback Boar 2: 21 vs AC 11, 13 damage (2d8).
- Zal'tik hits Bristleback Boar 2: 21 vs AC 11, 6 damage (1d6 + 3).
- Zal'tik's Bite or Claw hits Bristleback Boar 2: 18 vs AC 11, 3 damage (1d8 + 1).
- Durgha Bloodfist attacks Bristleback Boar 2: 10 vs AC 11, miss.
- Bristleback Boar 2 attacks Durgha Bloodfist: 12, miss.
- Razormane Defender hits Durgha Bloodfist: 20 to hit, 8 damage (28 → 20 HP).
- Edric Vane attacks Bristleback Boar 2: 8 vs AC 11, miss.
- Edric Vane's Firebolt hits Bristleback Boar 2: 16 vs AC 11, 8 damage (1d10 + 2).
- Halona Windtotem hits Bristleback Boar 2: 13 vs AC 11, 8 damage (1d8).
- Bristleback Boar 2 is down.
- Zal'tik hits Razormane Defender: 21 vs AC 14, 9 damage (1d6 + 3 + 1d6).
- Zal'tik's Bite or Claw hits Razormane Defender: 14 vs AC 14, 9 damage (1d8 + 1).
- Durgha Bloodfist attacks Razormane Defender: 11 vs AC 14, miss.
- Razormane Defender hits Durgha Bloodfist: 22 to hit, 15 damage (20 → 5 HP).
- Edric Vane attacks Razormane Defender: 12 vs AC 14, miss.
- Edric Vane's Firebolt hits Razormane Defender: 19 vs AC 14, 12 damage (1d10 + 2).
- Razormane Defender is down.
- All the monsters are down in round 5.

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
![15-equip-shaman.jpg](campaign-3/img/15-equip-shaman.jpg)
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

**246 of 246 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 6 | 6 |
| Checking each sheet against the rulebook (level 1) | 15 | 15 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 4 | 4 |
| Fight 1 (level 1) | 63 | 63 |
| Loot | 15 | 15 |
| Equipping the new gear | 5 | 5 |
| Shopping for new gear | 32 | 32 |
| Leveling up to 3, with talents in one spec | 20 | 20 |
| Fight 2 (level 3) | 69 | 69 |
| Handouts and an NPC | 14 | 14 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 4: Thalanir Moonsong (Night Elf Druid, Balance), Pip Sparkwhistle (Gnome Mage, Arcane), Aldric Brightwater (Human Paladin, Holy), Brenna Coppervein (Dwarf Priest, Discipline), Sylvara Nightbloom (Night Elf Rogue, Assassination).
- Lena builds Thalanir Moonsong: level 1 Night Elf Druid · 10 HP · AC 14 · 13 Mana
- Theo builds Pip Sparkwhistle: level 1 Gnome Mage · 8 HP · AC 12 · 17 Mana
- Sam builds Aldric Brightwater: level 1 Human Paladin · 12 HP · AC 18 · 2 Mana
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
- Kobold Laborer 1: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 2: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 3: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 4: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 5: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 6: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Thalanir Moonsong rolls initiative: 19
- Pip Sparkwhistle rolls initiative: 21
- Aldric Brightwater rolls initiative: 8
- Brenna Coppervein rolls initiative: 16
- Sylvara Nightbloom rolls initiative: 17
- Turn order: Pip Sparkwhistle 21, Kobold Laborer 1 20, Kobold Laborer 2 20, Kobold Laborer 3 20, Kobold Laborer 4 20, Kobold Laborer 5 20, Kobold Laborer 6 20, Thalanir Moonsong 19, Sylvara Nightbloom 17, Brenna Coppervein 16, Aldric Brightwater 8
- Pip Sparkwhistle hits Kobold Laborer 1: 22 vs AC 11, 12 damage (2d10 + 3).
- Kobold Laborer 1 hits Aldric Brightwater: 23 to hit, 8 damage (12 → 4 HP).
- Kobold Laborer 2 hits Aldric Brightwater: 20 to hit, 7 damage (4 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Kobold Laborer 3 attacks Sylvara Nightbloom: 12, miss.
- Kobold Laborer 4 attacks Sylvara Nightbloom: 6, miss.
- Kobold Laborer 5 attacks Sylvara Nightbloom: 8, miss.
- Kobold Laborer 6 hits Brenna Coppervein: 14 to hit, 8 damage (9 → 1 HP).
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +13 HP (0 → 12); Mana 13 → 10.
- Sylvara Nightbloom hits Kobold Laborer 1: 22 vs AC 11, 12 damage (1d6 + 3 + 1d4).
- Kobold Laborer 1 is down.
- Brenna Coppervein casts Lesser Heal on Brenna Coppervein: +20 HP (1 → 9); Mana 10 → 7.
- Aldric Brightwater hits Kobold Laborer 2: 20 vs AC 11, 9 damage (1d8 + 3).
- Pip Sparkwhistle hits Kobold Laborer 2: 13 vs AC 11, 12 damage (2d10 + 3).
- Kobold Laborer 2 is down.
- Kobold Laborer 3 attacks Aldric Brightwater: 14, miss.
- Kobold Laborer 4 attacks Aldric Brightwater: 13, miss.
- Kobold Laborer 5 attacks Brenna Coppervein: 7, miss.
- Kobold Laborer 6 attacks Aldric Brightwater: 13, miss.
- Thalanir Moonsong hits Kobold Laborer 3: 11 vs AC 11, 10 damage (2d6).
- Sylvara Nightbloom hits Kobold Laborer 3: 23 vs AC 11, 7 damage (1d6 + 3 + 1d4).
- Brenna Coppervein hits Kobold Laborer 3: 14 vs AC 11, 5 damage (2d8 + 2).
- Kobold Laborer 3 is down.
- Aldric Brightwater hits Kobold Laborer 4: 12 vs AC 11, 10 damage (1d8 + 3).
- Pip Sparkwhistle hits Kobold Laborer 4: 11 vs AC 11, 11 damage (2d10 + 3).
- Kobold Laborer 4 is down.
- Kobold Laborer 5 attacks Sylvara Nightbloom: 6, miss.
- Kobold Laborer 6 hits Thalanir Moonsong: 19 to hit, 9 damage (10 → 1 HP).
- Thalanir Moonsong casts Healing Touch on Thalanir Moonsong: +17 HP (1 → 10); Mana 7 → 4.
- Sylvara Nightbloom hits Kobold Laborer 5: 23 vs AC 11, 6 damage (1d6 + 3 + 1d4).
- Brenna Coppervein hits Kobold Laborer 5: 17 vs AC 11, 18 damage (2d8 + 2).
- Kobold Laborer 5 is down.
- Aldric Brightwater hits Kobold Laborer 6: 15 vs AC 11, 5 damage (1d8 + 3).
- Pip Sparkwhistle hits Kobold Laborer 6: 24 vs AC 11, 11 damage (2d10 + 3).
- Kobold Laborer 6 hits Brenna Coppervein: 15 to hit, 5 damage (9 → 4 HP).
- Thalanir Moonsong casts Healing Touch on Brenna Coppervein: +18 HP (4 → 9); Mana 4 → 1.
- Sylvara Nightbloom hits Kobold Laborer 6: 14 vs AC 11, 10 damage (1d6 + 3 + 1d4).
- Kobold Laborer 6 is down.
- All the monsters are down in round 4.

**Loot**

- The loot: Dull whetstone → Thalanir Moonsong; Moth-eaten gloves → Pip Sparkwhistle; Cloth I → Aldric Brightwater; Ridge Scimitar of the Owl → Brenna Coppervein; Worn Gloves of the Owl → Sylvara Nightbloom; Sturdy Dart of Strength → Thalanir Moonsong; Rough Leggings of the Whale → Pip Sparkwhistle; Bandit's Shoulderpads of Sorcery → Aldric Brightwater; 16c in coins.

**Equipping the new gear**

- Dull whetstone isn't something to wear (no slot).
- Moth-eaten gloves isn't something to wear (no slot).
- Cloth I isn't something to wear (not gear).
- Brenna Coppervein keeps the Ridge Scimitar of the Owl in their bags to sell (they stick with their own weapon).
- Sylvara Nightbloom wears Worn Gloves of the Owl (uncommon hands, +1 spi): AC 15 → 15.
- Thalanir Moonsong keeps the Sturdy Dart of Strength in their bags to sell (they stick with their own weapon).
- Pip Sparkwhistle wears Rough Leggings of the Whale (uncommon legs, +1 sta): AC 15 → 15.
- Aldric Brightwater wears Bandit's Shoulderpads of Sorcery (uncommon shoulders): AC 18 → 18.

**Shopping for new gear**

- Thalanir Moonsong buys and puts on a Reinforced leather (45s).
- Pip Sparkwhistle buys and puts on a Lesser magic wand (50s).
- Aldric Brightwater buys and puts on a Banded mail (200s).
- Brenna Coppervein buys and puts on a Lesser magic wand (50s).
- Sylvara Nightbloom buys and puts on a Reinforced leather (45s).

**Leveling up to 3, with talents in one spec**

- Thalanir Moonsong reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Moonfire · 1d6 New spell: Rejuvenation · 1d4 New spell: Thorns · 1d4 Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8
- Thalanir Moonsong takes Improved Wrath in Balance.
- Pip Sparkwhistle reaches level 2: What you gain Mana 17 → 19 Talent point +1 (spend it on the Talents tab) Conjured Refreshment New spell: Conjure Food / Conjure Water New spell: Fire Blast · 1d8 New spell: Frostbolt · 2d6 Hit points Roll 1d6 +2 (Stamina
- Pip Sparkwhistle takes Arcane Subtlety in Arcane.
- Aldric Brightwater reaches level 2: What you gain Mana 2 → 3 Talent point +1 (spend it on the Talents tab) Blessings New technique: Judgement New spell: Divine Protection New seal: Seal of the Crusader +1 to your weapon attack rolls. New blessing: Blessing
- Aldric Brightwater takes Divine Strength in Holy.
- Brenna Coppervein reaches level 2: What you gain Mana 12 → 14 Talent point +1 (spend it on the Talents tab) New spell: Power Word: Shield · 3d6 + 2 New spell: Shadow Word: Pain · 1d6 Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take
- Brenna Coppervein takes Unbreakable Will in Discipline.
- Sylvara Nightbloom reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Backstab · 2d6 New technique: Gouge New technique: Pick Pocket Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my 
- Sylvara Nightbloom takes Improved Eviscerate in Assassination.
- Thalanir Moonsong reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) Bear Form New technique: Demoralizing Roar New technique: Enrage New technique: Growl New technique: Maul · 1d8 New spell: Entangling Roots · 1d4 H
- Thalanir Moonsong takes Natural Weapons in Balance.
- Pip Sparkwhistle reaches level 3: What you gain Mana 19 → 21 Talent point +1 (spend it on the Talents tab) New spell: Arcane Missiles · 3 New spell: Evocation New spell: Polymorph Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4
- Pip Sparkwhistle takes Arcane Focus in Arcane.
- Aldric Brightwater reaches level 3: What you gain Mana 3 → 4 Talent point +1 (spend it on the Talents tab) New spell: Hammer of Justice Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the average first
- Aldric Brightwater takes Divine Intellect in Holy.
- Brenna Coppervein reaches level 3: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Renew · 2d6 New spell: Fade Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take the aver
- Brenna Coppervein takes Wand Specialization in Discipline.
- Sylvara Nightbloom reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Evasion Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Sylvara Nightbloom takes Improved Eviscerate in Assassination.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 5.7 of 6.7: 5 monsters.
- Kobold Laborer 1: level 3 normal, HP 43, AC 11, attacks Pickaxe +4 1d10 + 6 bludgeoning
- Kobold Laborer 2: level 3 normal, HP 43, AC 11, attacks Pickaxe +4 1d10 + 6 bludgeoning
- Kobold Laborer 3: level 3 normal, HP 43, AC 11, attacks Pickaxe +4 1d10 + 6 bludgeoning
- Kobold Geomancer: level 3 normal, HP 27, AC 11, attacks Staff (only when it can't cast) +4 1d6 + 3 bludgeoning
- Kobold Taskmaster: level 4 normal, HP 43, AC 14, attacks Whip +4 2d8 + 5 slashing
- Thalanir Moonsong rolls initiative: 15
- Pip Sparkwhistle rolls initiative: 17
- Aldric Brightwater rolls initiative: 1
- Brenna Coppervein rolls initiative: 7
- Sylvara Nightbloom rolls initiative: 12
- Turn order: Kobold Laborer 1 20, Kobold Laborer 2 20, Kobold Laborer 3 20, Kobold Geomancer 18, Pip Sparkwhistle 17, Thalanir Moonsong 15, Sylvara Nightbloom 12, Brenna Coppervein 7, Kobold Taskmaster 6, Aldric Brightwater 1
- Kobold Laborer 1 hits Aldric Brightwater: 24 to hit, 14 damage (28 → 14 HP).
- Kobold Laborer 2 attacks Aldric Brightwater: 14, miss.
- Kobold Laborer 3 hits Aldric Brightwater: 24 to hit, 23 damage (14 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Kobold Geomancer attacks Sylvara Nightbloom: 14, miss.
- Pip Sparkwhistle hits Kobold Laborer 1: 13 vs AC 11, 12 damage (2d6 + 3).
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +16 HP (0 → 16); Mana 17 → 14.
- Sylvara Nightbloom hits Kobold Laborer 1: 19 vs AC 11, 9 damage (1d6 + 3 + 1d4).
- Brenna Coppervein hits Kobold Laborer 1: 15 vs AC 11, 10 damage (2d8 + 2).
- Kobold Taskmaster attacks Aldric Brightwater: 10, miss.
- Aldric Brightwater attacks Kobold Laborer 1: 6 vs AC 11, miss.
- Kobold Laborer 1 hits Pip Sparkwhistle: 21 to hit, 13 damage (20 → 7 HP).
- Kobold Laborer 2 attacks Aldric Brightwater: 11, miss.
- Kobold Laborer 3 hits Aldric Brightwater: 20 to hit, 13 damage (16 → 3 HP).
- Kobold Geomancer attacks Aldric Brightwater: 13, miss.
- Pip Sparkwhistle hits Kobold Laborer 1: 16 vs AC 11, 13 damage (2d6 + 3).
- Kobold Laborer 1 is down.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +9 HP (3 → 12); Mana 14 → 11.
- Sylvara Nightbloom attacks Kobold Laborer 2: 10 vs AC 11, miss.
- Brenna Coppervein casts Lesser Heal on Pip Sparkwhistle: +12 HP (7 → 19); Mana 14 → 11.
- Kobold Taskmaster attacks Aldric Brightwater: 18, miss.
- Aldric Brightwater casts Holy Light on Aldric Brightwater: +8 HP (12 → 20); Mana 4 → 1.
- Kobold Laborer 2 attacks Aldric Brightwater: 15, miss.
- Kobold Laborer 3 attacks Aldric Brightwater: 14, miss.
- Kobold Geomancer hits Brenna Coppervein: 18 to hit, 8 damage (23 → 15 HP).
- Pip Sparkwhistle hits Kobold Laborer 2: 14 vs AC 11, 6 damage (2d6 + 3).
- Thalanir Moonsong hits Kobold Laborer 2: 14 vs AC 11, 2 damage (1d6).
- Sylvara Nightbloom hits Kobold Laborer 2: 17 vs AC 11, 9 damage (1d6 + 3 + 1d4).
- Brenna Coppervein attacks Kobold Laborer 2: 9 vs AC 11, miss.
- Kobold Taskmaster attacks Sylvara Nightbloom: 15, miss.
- Aldric Brightwater attacks Kobold Laborer 2: 6 vs AC 11, miss.
- Kobold Laborer 2 hits Aldric Brightwater: 20 to hit, 14 damage (20 → 6 HP).
- Kobold Laborer 3 attacks Aldric Brightwater: 14, miss.
- Kobold Geomancer attacks Thalanir Moonsong: 12, miss.
- Pip Sparkwhistle hits Kobold Laborer 2: 14 vs AC 11, 8 damage (2d6 + 3).
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +12 HP (6 → 18); Mana 9 → 6.
- Sylvara Nightbloom hits Kobold Laborer 2: 22 vs AC 11, 10 damage (1d6 + 3 + 1d4).
- Brenna Coppervein attacks Kobold Laborer 2: 5 vs AC 11, miss.
- Kobold Taskmaster attacks Aldric Brightwater: 7, miss.
- Aldric Brightwater hits Kobold Laborer 2: 23 vs AC 11, 9 damage (1d8 + 3).
- Kobold Laborer 2 is down.
- Kobold Laborer 3 hits Aldric Brightwater: 24 to hit, 16 damage (18 → 2 HP).
- Kobold Geomancer hits Brenna Coppervein: 12 to hit, 5 damage (15 → 10 HP).
- Pip Sparkwhistle hits Kobold Laborer 3: 15 vs AC 11, 8 damage (2d6 + 3).
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +17 HP (2 → 19); Mana 6 → 3.
- Sylvara Nightbloom hits Kobold Laborer 3: 20 vs AC 11, 9 damage (1d6 + 3 + 1d4).
- Brenna Coppervein casts Lesser Heal on Brenna Coppervein: +7 HP (10 → 17); Mana 8 → 5.
- Kobold Taskmaster attacks Aldric Brightwater: 14, miss.
- Aldric Brightwater hits Kobold Laborer 3: 19 vs AC 11, 6 damage (1d8 + 3).
- The DM calls it after round 5; the rest flee.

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
![18-equip-mage.jpg](campaign-4/img/18-equip-mage.jpg)
![19-equip-paladin.jpg](campaign-4/img/19-equip-paladin.jpg)

</details>

## Campaign 5: Feral Combat Druid, Fire Mage, Protection Paladin, Holy Priest, Combat Rogue

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Lena | Thalanir Moonsong | Night Elf Druid | Feral Combat |
| Theo | Pip Sparkwhistle | Gnome Mage | Fire |
| Sam | Aldric Brightwater | Human Paladin | Protection |
| Ivy | Brenna Coppervein | Dwarf Priest | Holy |
| Noor | Sylvara Nightbloom | Night Elf Rogue | Combat |

**257 of 257 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 6 | 6 |
| Checking each sheet against the rulebook (level 1) | 15 | 15 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 4 | 4 |
| Fight 1 (level 1) | 69 | 69 |
| Loot | 20 | 20 |
| Equipping the new gear | 6 | 6 |
| Shopping for new gear | 32 | 32 |
| Leveling up to 3, with talents in one spec | 20 | 20 |
| Fight 2 (level 3) | 68 | 68 |
| Handouts and an NPC | 14 | 14 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 5: Thalanir Moonsong (Night Elf Druid, Feral Combat), Pip Sparkwhistle (Gnome Mage, Fire), Aldric Brightwater (Human Paladin, Protection), Brenna Coppervein (Dwarf Priest, Holy), Sylvara Nightbloom (Night Elf Rogue, Combat).
- Lena builds Thalanir Moonsong: level 1 Night Elf Druid · 10 HP · AC 14 · 13 Mana
- Theo builds Pip Sparkwhistle: level 1 Gnome Mage · 8 HP · AC 12 · 17 Mana
- Sam builds Aldric Brightwater: level 1 Human Paladin · 12 HP · AC 18 · 2 Mana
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
- Kobold Laborer 1: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 2: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 3: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 4: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 5: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Kobold Laborer 6: level 1 normal, HP 20, AC 11, attacks Pickaxe +4 1d6 + 3 bludgeoning
- Thalanir Moonsong rolls initiative: 17
- Pip Sparkwhistle rolls initiative: 17
- Aldric Brightwater rolls initiative: 15
- Brenna Coppervein rolls initiative: 7
- Sylvara Nightbloom rolls initiative: 8
- Turn order: Pip Sparkwhistle 17, Thalanir Moonsong 17, Aldric Brightwater 15, Sylvara Nightbloom 8, Brenna Coppervein 7, Kobold Laborer 1 4, Kobold Laborer 2 4, Kobold Laborer 3 4, Kobold Laborer 4 4, Kobold Laborer 5 4, Kobold Laborer 6 4
- Pip Sparkwhistle hits Kobold Laborer 1: 20 vs AC 11, 17 damage (2d10 + 3).
- Thalanir Moonsong hits Kobold Laborer 1: 22 vs AC 11, 9 damage (2d6).
- Kobold Laborer 1 is down.
- Aldric Brightwater attacks Kobold Laborer 2: 10 vs AC 11, miss.
- Sylvara Nightbloom hits Kobold Laborer 2: 14 vs AC 11, 8 damage (1d6 + 3 + 1d4).
- Brenna Coppervein hits Kobold Laborer 2: 18 vs AC 11, 7 damage (2d8 + 2).
- Kobold Laborer 2 hits Brenna Coppervein: 21 to hit, 7 damage (9 → 2 HP).
- Kobold Laborer 3 hits Brenna Coppervein: 20 to hit, 5 damage (2 → 0 HP).
- Brenna Coppervein drops to 0 HP!
- Kobold Laborer 4 hits Aldric Brightwater: 20 to hit, 7 damage (12 → 5 HP).
- Kobold Laborer 5 hits Aldric Brightwater: 19 to hit, 8 damage (5 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Kobold Laborer 6 attacks Thalanir Moonsong: 7, miss.
- Pip Sparkwhistle hits Kobold Laborer 2: 12 vs AC 11, 14 damage (2d10 + 3).
- Kobold Laborer 2 is down.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +13 HP (0 → 12); Mana 10 → 7.
- Aldric Brightwater would heal Brenna Coppervein, but can't cast Holy Light (2 / 2 Mana).
- Aldric Brightwater hits Kobold Laborer 3: 11 vs AC 11, 5 damage (1d8 + 3).
- Sylvara Nightbloom hits Kobold Laborer 3: 24 vs AC 11, 6 damage (1d6 + 3 + 1d4).
- Brenna Coppervein is down and rolls a death save: 15.
- Kobold Laborer 3 attacks Aldric Brightwater: 10, miss.
- Kobold Laborer 4 attacks Pip Sparkwhistle: 13, miss.
- Kobold Laborer 5 hits Aldric Brightwater: 23 to hit, 6 damage (12 → 6 HP).
- Kobold Laborer 6 attacks Aldric Brightwater: 7, miss.
- Pip Sparkwhistle hits Kobold Laborer 3: 11 vs AC 11, 18 damage (2d10 + 3).
- Kobold Laborer 3 is down.
- Thalanir Moonsong casts Healing Touch on Brenna Coppervein: +12 HP (0 → 9); Mana 7 → 4.
- Aldric Brightwater would heal Aldric Brightwater, but can't cast Holy Light (2 / 2 Mana).
- Aldric Brightwater hits Kobold Laborer 4: 24 vs AC 11, 10 damage (1d8 + 3).
- Sylvara Nightbloom hits Kobold Laborer 4: 19 vs AC 11, 10 damage (1d6 + 3 + 1d4).
- Kobold Laborer 4 is down.
- Brenna Coppervein casts Lesser Heal on Aldric Brightwater: +14 HP (6 → 12); Mana 10 → 7.
- Kobold Laborer 5 hits Aldric Brightwater: 18 to hit, 7 damage (12 → 5 HP).
- Kobold Laborer 6 attacks Aldric Brightwater: 17, miss.
- Pip Sparkwhistle hits Kobold Laborer 5: 15 vs AC 11, 12 damage (2d10 + 3).
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +12 HP (5 → 12); Mana 4 → 1.
- Aldric Brightwater hits Kobold Laborer 5: 25 (natural 20) vs AC 11, 9 damage (2d8 + 3 (critical)).
- Kobold Laborer 5 is down.
- Sylvara Nightbloom hits Kobold Laborer 6: 23 vs AC 11, 6 damage (1d6 + 3 + 1d4).
- Brenna Coppervein attacks Kobold Laborer 6: 9 vs AC 11, miss.
- Kobold Laborer 6 hits Aldric Brightwater: 22 to hit, 7 damage (12 → 5 HP).
- Pip Sparkwhistle hits Kobold Laborer 6: 19 vs AC 11, 20 damage (2d10 + 3).
- Kobold Laborer 6 is down.
- All the monsters are down in round 5.

**Loot**

- The loot: Chipped dagger → Thalanir Moonsong; Minor Healing Potion → Pip Sparkwhistle; Chipped dagger → Aldric Brightwater; Minor Healing Potion → Brenna Coppervein; Reinforced leather → Sylvara Nightbloom; Dull whetstone → Thalanir Moonsong; Bent spoon → Pip Sparkwhistle; Cloth I → Aldric Brightwater; Polished Band of Spirit → Brenna Coppervein; Scout's Club of Spirit → Sylvara Nightbloom; Polished Pauldrons of the Boar → Thalanir Moonsong; Polished Shield of the Boar → Pip Sparkwhistle; Fine Heavy crossbow → Aldric Brightwater; 16c in coins.

**Equipping the new gear**

- Chipped dagger isn't something to wear (no slot).
- Minor Healing Potion isn't something to wear (not gear).
- Chipped dagger isn't something to wear (no slot).
- Minor Healing Potion isn't something to wear (not gear).
- Reinforced leather isn't something to wear (not gear).
- Dull whetstone isn't something to wear (no slot).
- Bent spoon isn't something to wear (no slot).
- Cloth I isn't something to wear (not gear).
- Brenna Coppervein wears Polished Band of Spirit (uncommon ring, +1 spi): AC 13 → 13.
- Sylvara Nightbloom keeps the Scout's Club of Spirit in their bags to sell (they stick with their own weapon).
- Thalanir Moonsong wears Polished Pauldrons of the Boar (uncommon shoulders, +1 str): AC 14 → 14.
- Pip Sparkwhistle wears Polished Shield of the Boar (uncommon shield, +1 str): AC 15 → 17.
- Aldric Brightwater keeps the Fine Heavy crossbow in their bags to sell (they stick with their own weapon).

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
- Aldric Brightwater reaches level 2: What you gain Mana 2 → 3 Talent point +1 (spend it on the Talents tab) Blessings New technique: Judgement New spell: Divine Protection New seal: Seal of the Crusader +1 to your weapon attack rolls. New blessing: Blessing
- Aldric Brightwater takes Improved Devotion Aura in Protection.
- Brenna Coppervein reaches level 2: What you gain Mana 13 → 15 Talent point +1 (spend it on the Talents tab) New spell: Power Word: Shield · 3d6 + 3 New spell: Shadow Word: Pain · 1d6 Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take
- Brenna Coppervein takes Healing Focus in Holy.
- Sylvara Nightbloom reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Backstab · 2d6 New technique: Gouge New technique: Pick Pocket Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my 
- Sylvara Nightbloom takes Improved Gouge in Combat.
- Thalanir Moonsong reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) Bear Form New technique: Demoralizing Roar New technique: Enrage New technique: Growl New technique: Maul · 1d8 New spell: Entangling Roots · 1d4 H
- Thalanir Moonsong takes Feral Aggression in Feral Combat.
- Pip Sparkwhistle reaches level 3: What you gain Mana 19 → 21 Talent point +1 (spend it on the Talents tab) New spell: Arcane Missiles · 3 New spell: Evocation New spell: Polymorph Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4
- Pip Sparkwhistle takes Improved Fireball in Fire.
- Aldric Brightwater reaches level 3: What you gain Mana 3 → 4 Talent point +1 (spend it on the Talents tab) New spell: Hammer of Justice Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the average first
- Aldric Brightwater takes Redoubt in Protection.
- Brenna Coppervein reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) New spell: Renew · 2d6 New spell: Fade Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take the aver
- Brenna Coppervein takes Improved Renew in Holy.
- Sylvara Nightbloom reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Evasion Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Sylvara Nightbloom takes Improved Sinister Strike in Combat.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 6.4 of 6.7: 6 monsters.
- Defias Wizard: level 3 normal, HP 27, AC 11, attacks Staff (only when it can't cast) +4 1d6 + 3 bludgeoning
- Defias Thug 1: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Defias Thug 2: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Defias Thug 3: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Defias Thug 4: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Defias Highwayman: level 3 normal, HP 29, AC 12, attacks Light crossbow (ranged 80/320 ft) +4 1d10 + 6 piercing
- Thalanir Moonsong rolls initiative: 6
- Pip Sparkwhistle rolls initiative: 12
- Aldric Brightwater rolls initiative: 5
- Brenna Coppervein rolls initiative: 7
- Sylvara Nightbloom rolls initiative: 10
- Turn order: Pip Sparkwhistle 12, Defias Wizard 10, Sylvara Nightbloom 10, Brenna Coppervein 7, Defias Thug 1 6, Defias Thug 2 6, Defias Thug 3 6, Defias Thug 4 6, Thalanir Moonsong 6, Aldric Brightwater 5, Defias Highwayman 4
- Pip Sparkwhistle attacks Defias Wizard: 8 vs AC 11, miss.
- Defias Wizard attacks Thalanir Moonsong: 9, miss.
- Sylvara Nightbloom attacks Defias Wizard: 6 vs AC 11, miss.
- Brenna Coppervein hits Defias Wizard: 11 vs AC 11, 11 damage (2d8 + 3).
- Defias Thug 1 attacks Thalanir Moonsong: 9, miss.
- Defias Thug 2 hits Aldric Brightwater: 23 to hit, 7 damage (28 → 21 HP).
- Defias Thug 3 hits Aldric Brightwater: 22 to hit, 10 damage (21 → 11 HP).
- Defias Thug 4 hits Brenna Coppervein: 12 to hit, 9 damage (23 → 14 HP).
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +11 HP (11 → 22); Mana 17 → 14.
- Aldric Brightwater hits Defias Wizard: 24 vs AC 11, 9 damage (1d8 + 3).
- Defias Highwayman attacks Aldric Brightwater: 14, miss.
- Pip Sparkwhistle attacks Defias Wizard: 8 vs AC 11, miss.
- Defias Wizard attacks Aldric Brightwater: 9, miss.
- Sylvara Nightbloom attacks Defias Wizard: 7 vs AC 11, miss.
- Brenna Coppervein hits Defias Wizard: 25 (natural 20) vs AC 11, 20 damage (4d8 + 3 (critical)).
- Defias Wizard is down.
- Defias Thug 1 attacks Brenna Coppervein: 7, miss.
- Defias Thug 2 attacks Aldric Brightwater: 12, miss.
- Defias Thug 3 hits Sylvara Nightbloom: 20 to hit, 16 damage (24 → 8 HP).
- Defias Thug 4 attacks Aldric Brightwater: 6, miss.
- Thalanir Moonsong casts Healing Touch on Sylvara Nightbloom: +7 HP (8 → 15); Mana 14 → 11.
- Aldric Brightwater hits Defias Thug 1: 11 vs AC 11, 7 damage (1d8 + 3).
- Defias Highwayman attacks Pip Sparkwhistle: 8, miss.
- Pip Sparkwhistle attacks Defias Thug 1: 7 vs AC 11, miss.
- Sylvara Nightbloom hits Defias Thug 1: 21 vs AC 11, 9 damage (1d6 + 3 + 1d4).
- Brenna Coppervein hits Defias Thug 1: 13 vs AC 11, 10 damage (2d8 + 3).
- Defias Thug 1 hits Aldric Brightwater: 19 to hit, 12 damage (22 → 10 HP).
- Defias Thug 2 attacks Thalanir Moonsong: 14, miss.
- Defias Thug 3 hits Aldric Brightwater: 23 to hit, 12 damage (10 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- Defias Thug 4 attacks Sylvara Nightbloom: 7, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +11 HP (0 → 11); Mana 11 → 8.
- Aldric Brightwater casts Holy Light on Aldric Brightwater: +2 HP (11 → 13); Mana 4 → 1.
- Defias Highwayman hits Pip Sparkwhistle: 18 to hit, 15 damage (20 → 5 HP).
- Pip Sparkwhistle hits Defias Thug 1: 12 vs AC 11, 12 damage (2d6 + 3).
- Sylvara Nightbloom attacks Defias Thug 1: 6 vs AC 11, miss.
- Brenna Coppervein casts Lesser Heal on Pip Sparkwhistle: +14 HP (5 → 19); Mana 11 → 8.
- Defias Thug 1 attacks Aldric Brightwater: 13, miss.
- Defias Thug 2 attacks Pip Sparkwhistle: 7, miss.
- Defias Thug 3 attacks Aldric Brightwater: 17, miss.
- Defias Thug 4 attacks Aldric Brightwater: 13, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +14 HP (13 → 27); Mana 8 → 5.
- Aldric Brightwater hits Defias Thug 1: 16 vs AC 11, 5 damage (1d8 + 3).
- Defias Thug 1 is down.
- Defias Highwayman hits Aldric Brightwater: 22 to hit, 9 damage (27 → 18 HP).
- Pip Sparkwhistle hits Defias Thug 2: 18 vs AC 11, 15 damage (2d6 + 3).
- Sylvara Nightbloom attacks Defias Thug 2: 6 vs AC 11, miss.
- Brenna Coppervein attacks Defias Thug 2: 6 vs AC 11, miss.
- Defias Thug 2 attacks Aldric Brightwater: 9, miss.
- Defias Thug 3 attacks Aldric Brightwater: 18, miss.
- Defias Thug 4 attacks Aldric Brightwater: 9, miss.
- Thalanir Moonsong hits Defias Thug 2: 15 vs AC 11, 6 damage (1d6).
- Aldric Brightwater hits Defias Thug 2: 20 vs AC 11, 6 damage (1d8 + 3).
- Defias Highwayman hits Aldric Brightwater: 24 to hit, 22 damage (18 → 0 HP).
- Aldric Brightwater drops to 0 HP!
- The DM calls it after round 5; the rest flee.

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
![17-equip-priest.jpg](campaign-5/img/17-equip-priest.jpg)
![18-equip-druid.jpg](campaign-5/img/18-equip-druid.jpg)
![19-equip-mage.jpg](campaign-5/img/19-equip-mage.jpg)

</details>

## Campaign 6: Restoration Druid, Frost Mage, Retribution Paladin, Shadow Priest, Subtlety Rogue

| Player | Character | Race and class | Spec |
|---|---|---|---|
| Lena | Thalanir Moonsong | Night Elf Druid | Restoration |
| Theo | Pip Sparkwhistle | Gnome Mage | Frost |
| Sam | Aldric Brightwater | Human Paladin | Retribution |
| Ivy | Brenna Coppervein | Dwarf Priest | Shadow |
| Noor | Sylvara Nightbloom | Night Elf Rogue | Subtlety |

**256 of 256 checks passed.** Nothing failed.

| Part of the session | Checks | Passed |
|---|---|---|
| Making the characters | 6 | 6 |
| Checking each sheet against the rulebook (level 1) | 15 | 15 |
| Setting up the map | 2 | 2 |
| Before the fight: pets, demons and buffs | 4 | 4 |
| Fight 1 (level 1) | 72 | 72 |
| Loot | 18 | 18 |
| Equipping the new gear | 4 | 4 |
| Shopping for new gear | 32 | 32 |
| Leveling up to 3, with talents in one spec | 20 | 20 |
| Fight 2 (level 3) | 68 | 68 |
| Handouts and an NPC | 14 | 14 |
| Browser | 1 | 1 |

<details><summary>What happened at the table</summary>


**Making the characters**

- Campaign 6: Thalanir Moonsong (Night Elf Druid, Restoration), Pip Sparkwhistle (Gnome Mage, Frost), Aldric Brightwater (Human Paladin, Retribution), Brenna Coppervein (Dwarf Priest, Shadow), Sylvara Nightbloom (Night Elf Rogue, Subtlety).
- Lena builds Thalanir Moonsong: level 1 Night Elf Druid · 10 HP · AC 14 · 13 Mana
- Theo builds Pip Sparkwhistle: level 1 Gnome Mage · 8 HP · AC 12 · 17 Mana
- Sam builds Aldric Brightwater: level 1 Human Paladin · 12 HP · AC 18 · 2 Mana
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
- Young Wolf: level 1 normal, HP 8, AC 11, attacks Bite +4 1d6 + 2 piercing
- Timber Wolf 1: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 2: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 3: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 4: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 5: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Timber Wolf 6: level 1 normal, HP 14, AC 12, attacks Bite +4 1d6 + 3 piercing
- Thalanir Moonsong rolls initiative: 11
- Pip Sparkwhistle rolls initiative: 22
- Aldric Brightwater rolls initiative: 13
- Brenna Coppervein rolls initiative: 3
- Sylvara Nightbloom rolls initiative: 13
- Turn order: Pip Sparkwhistle 22, Young Wolf 16, Aldric Brightwater 13, Sylvara Nightbloom 13, Thalanir Moonsong 11, Timber Wolf 1 11, Timber Wolf 2 11, Timber Wolf 3 11, Timber Wolf 4 11, Timber Wolf 5 11, Timber Wolf 6 11, Brenna Coppervein 3
- Pip Sparkwhistle hits Young Wolf: 22 vs AC 11, 18 damage (2d10 + 3).
- Young Wolf is down.
- Aldric Brightwater attacks Timber Wolf 1: 11 vs AC 12, miss.
- Sylvara Nightbloom attacks Timber Wolf 1: 8 vs AC 12, miss.
- Thalanir Moonsong hits Timber Wolf 1: 13 vs AC 12, 7 damage (2d6).
- Timber Wolf 1 attacks Aldric Brightwater: 9, miss.
- Timber Wolf 2 attacks Aldric Brightwater: 6, miss.
- Timber Wolf 3 hits Aldric Brightwater: 20 to hit, 9 damage (12 → 3 HP).
- Timber Wolf 4 attacks Aldric Brightwater: 17, miss.
- Timber Wolf 5 attacks Aldric Brightwater: 14, miss.
- Timber Wolf 6 hits Brenna Coppervein: 24 to hit, 8 damage (9 → 1 HP).
- Brenna Coppervein casts Lesser Heal on Brenna Coppervein: +17 HP (1 → 9); Mana 10 → 7.
- Pip Sparkwhistle attacks Timber Wolf 1: 6 vs AC 12, miss.
- Aldric Brightwater would heal Aldric Brightwater, but can't cast Holy Light (2 / 2 Mana).
- Aldric Brightwater hits Timber Wolf 1: 16 vs AC 12, 6 damage (1d8 + 3).
- Sylvara Nightbloom hits Timber Wolf 1: 23 vs AC 12, 9 damage (1d6 + 3 + 1d4).
- Timber Wolf 1 is down.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +17 HP (3 → 12); Mana 10 → 7.
- Timber Wolf 2 attacks Aldric Brightwater: 13, miss.
- Timber Wolf 3 hits Pip Sparkwhistle: 24 to hit, 6 damage (8 → 2 HP).
- Timber Wolf 4 hits Aldric Brightwater: 22 to hit, 9 damage (12 → 3 HP).
- Timber Wolf 5 attacks Aldric Brightwater: 15, miss.
- Timber Wolf 6 hits Pip Sparkwhistle: 20 to hit, 7 damage (2 → 0 HP).
- Pip Sparkwhistle drops to 0 HP!
- Brenna Coppervein casts Lesser Heal on Pip Sparkwhistle: +19 HP (0 → 8); Mana 8 → 5.
- Pip Sparkwhistle hits Timber Wolf 2: 24 vs AC 12, 14 damage (2d10 + 3).
- Timber Wolf 2 is down.
- Aldric Brightwater would heal Aldric Brightwater, but can't cast Holy Light (2 / 2 Mana).
- Aldric Brightwater hits Timber Wolf 3: 18 vs AC 12, 4 damage (1d8 + 3).
- Sylvara Nightbloom hits Timber Wolf 3: 23 vs AC 12, 10 damage (1d6 + 3 + 1d4).
- Timber Wolf 3 is down.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +9 HP (3 → 12); Mana 7 → 4.
- Timber Wolf 4 attacks Pip Sparkwhistle: 5, miss.
- Timber Wolf 5 attacks Aldric Brightwater: 10, miss.
- Timber Wolf 6 hits Thalanir Moonsong: 20 to hit, 8 damage (10 → 2 HP).
- Brenna Coppervein casts Lesser Heal on Thalanir Moonsong: +10 HP (2 → 10); Mana 6 → 3.
- Pip Sparkwhistle hits Timber Wolf 4: 17 vs AC 12, 8 damage (2d10 + 3).
- Aldric Brightwater hits Timber Wolf 4: 18 vs AC 12, 9 damage (1d8 + 3).
- Timber Wolf 4 is down.
- Sylvara Nightbloom hits Timber Wolf 5: 24 vs AC 12, 8 damage (1d6 + 3 + 1d4).
- Thalanir Moonsong hits Timber Wolf 5: 19 vs AC 12, 8 damage (2d6).
- Timber Wolf 5 is down.
- Timber Wolf 6 attacks Aldric Brightwater: 7, miss.
- Brenna Coppervein attacks Timber Wolf 6: 6 vs AC 12, miss.
- Pip Sparkwhistle hits Timber Wolf 6: 23 vs AC 12, 6 damage (2d10 + 3).
- Aldric Brightwater hits Timber Wolf 6: 22 vs AC 12, 4 damage (1d8 + 3).
- Sylvara Nightbloom hits Timber Wolf 6: 23 vs AC 12, 13 damage (1d6 + 3 + 1d4).
- Timber Wolf 6 is down.
- All the monsters are down in round 5.

**Loot**

- The loot: Cracked claw → Thalanir Moonsong; Splintered tusk → Pip Sparkwhistle; Gnawed bone → Aldric Brightwater; Cracked claw → Brenna Coppervein; Minor Healing Potion → Sylvara Nightbloom; Splintered tusk → Thalanir Moonsong; Sentry's Pants of Strength → Pip Sparkwhistle; Fine Pauldrons of Strength → Aldric Brightwater; Bandit's Glaive → Brenna Coppervein; Sentry's Rapier of Strength → Sylvara Nightbloom; Rough Greatclub of Spirit → Thalanir Moonsong; 6c in coins.

**Equipping the new gear**

- Cracked claw isn't something to wear (no slot).
- Splintered tusk isn't something to wear (no slot).
- Gnawed bone isn't something to wear (no slot).
- Cracked claw isn't something to wear (no slot).
- Minor Healing Potion isn't something to wear (not gear).
- Splintered tusk isn't something to wear (no slot).
- Pip Sparkwhistle wears Sentry's Pants of Strength (uncommon legs, +1 str): AC 15 → 15.
- Aldric Brightwater wears Fine Pauldrons of Strength (uncommon shoulders, +1 str): AC 18 → 18.
- Brenna Coppervein keeps the Bandit's Glaive in their bags to sell (they stick with their own weapon).
- Sylvara Nightbloom keeps the Sentry's Rapier of Strength in their bags to sell (they stick with their own weapon).
- Thalanir Moonsong keeps the Rough Greatclub of Spirit in their bags to sell (they stick with their own weapon).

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
- Aldric Brightwater reaches level 2: What you gain Mana 2 → 3 Talent point +1 (spend it on the Talents tab) Blessings New technique: Judgement New spell: Divine Protection New seal: Seal of the Crusader +1 to your weapon attack rolls. New blessing: Blessing
- Aldric Brightwater takes Improved Blessing of Might in Retribution.
- Brenna Coppervein reaches level 2: What you gain Mana 12 → 14 Talent point +1 (spend it on the Talents tab) New spell: Power Word: Shield · 3d6 + 2 New spell: Shadow Word: Pain · 1d6 Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take
- Brenna Coppervein takes Spirit Tap in Shadow.
- Sylvara Nightbloom reaches level 2: What you gain Talent point +1 (spend it on the Talents tab) New technique: Backstab · 2d6 New technique: Gouge New technique: Pick Pocket Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my 
- Sylvara Nightbloom takes Master of Deception in Subtlety.
- Thalanir Moonsong reaches level 3: What you gain Mana 15 → 17 Talent point +1 (spend it on the Talents tab) Bear Form New technique: Demoralizing Roar New technique: Enrage New technique: Growl New technique: Maul · 1d8 New spell: Entangling Roots · 1d4 H
- Thalanir Moonsong takes Furor in Restoration.
- Pip Sparkwhistle reaches level 3: What you gain Mana 19 → 21 Talent point +1 (spend it on the Talents tab) New spell: Arcane Missiles · 3 New spell: Evocation New spell: Polymorph Hit points Roll 1d6 +2 (Stamina), or take the average (4). Roll 1d6 Take 4
- Pip Sparkwhistle takes Improved Frostbolt in Frost.
- Aldric Brightwater reaches level 3: What you gain Mana 3 → 4 Talent point +1 (spend it on the Talents tab) New spell: Hammer of Justice Hit points Roll 1d10 +2 (Stamina), or take the average (6). Roll 1d10 Take 6 Use my roll Roll or take the average first
- Aldric Brightwater takes Benediction in Retribution.
- Brenna Coppervein reaches level 3: What you gain Mana 14 → 16 Talent point +1 (spend it on the Talents tab) New spell: Renew · 2d6 New spell: Fade Hit points Roll 1d6 +3 (Stamina), or take the average (4). Roll 1d6 Take 4 Use my roll Roll or take the aver
- Brenna Coppervein takes Spirit Tap in Shadow.
- Sylvara Nightbloom reaches level 3: What you gain Talent point +1 (spend it on the Talents tab) New technique: Evasion Hit points Roll 1d8 +2 (Stamina), or take the average (5). Roll 1d8 Take 5 Use my roll Roll or take the average first
- Sylvara Nightbloom takes Master of Deception in Subtlety.

**Fight 2 (level 3)**

- Fight 2: the DM generates a fight in Elwynn Forest (1–3), rated Medium · 6.5 of 6.7: 6 monsters.
- Defias Wizard: level 3 normal, HP 27, AC 11, attacks Staff (only when it can't cast) +4 1d6 + 3 bludgeoning
- Defias Thug 1: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Defias Thug 2: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Defias Thug 3: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Defias Thug 4: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Defias Thug 5: level 3 normal, HP 43, AC 11, attacks Club +4 1d10 + 6 bludgeoning
- Thalanir Moonsong rolls initiative: 20
- Pip Sparkwhistle rolls initiative: 16
- Aldric Brightwater rolls initiative: 1
- Brenna Coppervein rolls initiative: 10
- Sylvara Nightbloom rolls initiative: 14
- Turn order: Thalanir Moonsong 20, Pip Sparkwhistle 16, Sylvara Nightbloom 14, Brenna Coppervein 10, Defias Wizard 4, Defias Thug 1 3, Defias Thug 2 3, Defias Thug 3 3, Defias Thug 4 3, Defias Thug 5 3, Aldric Brightwater 1
- Thalanir Moonsong attacks Defias Wizard: 6 vs AC 11, miss.
- Pip Sparkwhistle hits Defias Wizard: 12 vs AC 11, 7 damage (2d6 + 3).
- Sylvara Nightbloom attacks Defias Wizard: 7 vs AC 11, miss.
- Brenna Coppervein hits Defias Wizard: 13 vs AC 11, 12 damage (2d8 + 2).
- Defias Wizard attacks Aldric Brightwater: 9, miss.
- Defias Thug 1 attacks Aldric Brightwater: 16, miss.
- Defias Thug 2 hits Aldric Brightwater: 19 to hit, 9 damage (28 → 19 HP).
- Defias Thug 3 attacks Thalanir Moonsong: 5, miss.
- Defias Thug 4 attacks Aldric Brightwater: 9, miss.
- Defias Thug 5 hits Aldric Brightwater: 24 to hit, 16 damage (19 → 3 HP).
- Aldric Brightwater casts Holy Light on Aldric Brightwater: +3 HP (3 → 6); Mana 4 → 1.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +8 HP (6 → 14); Mana 15 → 12.
- Pip Sparkwhistle attacks Defias Wizard: 6 vs AC 11, miss.
- Sylvara Nightbloom hits Defias Wizard: 20 vs AC 11, 10 damage (1d6 + 3 + 1d4).
- Defias Wizard is down.
- Brenna Coppervein casts Lesser Heal on Aldric Brightwater: +18 HP (14 → 28); Mana 14 → 11.
- Defias Thug 1 attacks Aldric Brightwater: 5, miss.
- Defias Thug 2 attacks Aldric Brightwater: 7, miss.
- Defias Thug 3 attacks Thalanir Moonsong: 9, miss.
- Defias Thug 4 hits Aldric Brightwater: 23 to hit, 16 damage (28 → 12 HP).
- Defias Thug 5 attacks Aldric Brightwater: 10, miss.
- Aldric Brightwater would heal Aldric Brightwater, but can't cast Holy Light (1 / 4 Mana).
- Aldric Brightwater attacks Defias Thug 1: 9 vs AC 11, miss.
- Thalanir Moonsong casts Healing Touch on Aldric Brightwater: +9 HP (12 → 21); Mana 12 → 9.
- Pip Sparkwhistle hits Defias Thug 1: 22 vs AC 11, 11 damage (2d6 + 3).
- Sylvara Nightbloom hits Defias Thug 1: 20 vs AC 11, 7 damage (1d6 + 3 + 1d4).
- Brenna Coppervein hits Defias Thug 1: 12 vs AC 11, 12 damage (2d8 + 2).
- Defias Thug 1 attacks Aldric Brightwater: 16, miss.
- Defias Thug 2 hits Thalanir Moonsong: 18 to hit, 15 damage (24 → 9 HP).
- Defias Thug 3 hits Thalanir Moonsong: 16 to hit, 12 damage (9 → 0 HP).
- Thalanir Moonsong drops to 0 HP!
- Defias Thug 4 attacks Pip Sparkwhistle: 9, miss.
- Defias Thug 5 attacks Aldric Brightwater: 13, miss.
- Aldric Brightwater would heal Thalanir Moonsong, but can't cast Holy Light (2 / 4 Mana).
- Aldric Brightwater hits Defias Thug 1: 22 vs AC 11, 12 damage (1d8 + 4).
- Thalanir Moonsong is down and rolls a death save: 4.
- Pip Sparkwhistle hits Defias Thug 1: 12 vs AC 11, 7 damage (2d6 + 3).
- Defias Thug 1 is down.
- Sylvara Nightbloom hits Defias Thug 2: 12 vs AC 11, 9 damage (1d6 + 3 + 1d4).
- Brenna Coppervein casts Lesser Heal on Thalanir Moonsong: +19 HP (0 → 19); Mana 10 → 7.
- Defias Thug 2 hits Aldric Brightwater: 23 to hit, 14 damage (21 → 7 HP).
- Defias Thug 3 hits Sylvara Nightbloom: 18 to hit, 9 damage (24 → 15 HP).
- Defias Thug 4 attacks Aldric Brightwater: 18, miss.
- Defias Thug 5 attacks Aldric Brightwater: 17, miss.
- Aldric Brightwater casts Holy Light on Aldric Brightwater: +8 HP (7 → 15); Mana 3 → 0.
- Thalanir Moonsong attacks Defias Thug 2: 7 vs AC 11, miss.
- Pip Sparkwhistle hits Defias Thug 2: 20 vs AC 11, 15 damage (2d6 + 3).
- Sylvara Nightbloom hits Defias Thug 2: 18 vs AC 11, 9 damage (1d6 + 3 + 1d4).
- Brenna Coppervein hits Defias Thug 2: 13 vs AC 11, 8 damage (2d8 + 2).
- Defias Thug 2 attacks Aldric Brightwater: 8, miss.
- Defias Thug 3 attacks Aldric Brightwater: 8, miss.
- Defias Thug 4 attacks Sylvara Nightbloom: 8, miss.
- Defias Thug 5 attacks Aldric Brightwater: 12, miss.
- Aldric Brightwater hits Defias Thug 2: 12 vs AC 11, 8 damage (1d8 + 4).
- Defias Thug 2 is down.
- The DM calls it after round 5; the rest flee.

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
![17-equip-mage.jpg](campaign-6/img/17-equip-mage.jpg)
![18-equip-paladin.jpg](campaign-6/img/18-equip-paladin.jpg)
![19-shops.jpg](campaign-6/img/19-shops.jpg)

</details>

*Generated from the campaigns' results files: 1355 checks in all, 3 failed.*
