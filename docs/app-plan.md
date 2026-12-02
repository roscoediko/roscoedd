# Heroes of Azeroth Companion App: Plan

A table-side companion for players and the DM. Play stays on the table with maps and minis; the app keeps every character sheet, resource, item and rule in one place and in sync.

## Goals

- **Works fully offline.** Runs on the DM's laptop. Players join over the laptop's or a phone's Wi-Fi hotspot; no internet needed (at sea, in a foreign port).
- **Optional remote access.** When the laptop is online, the same app can be reached through a secure tunnel (Tailscale or Cloudflare Tunnel). Nothing in the app changes.
- **Any device.** Phones, tablets and laptops use a web browser; "Add to Home Screen" makes it feel like an app. No app store.
- **Automatic.** Stats update from level, race, talents, equipment and active effects. Resources follow each class's rules.
- **One source of truth.** The rules in `chapters/` are parsed into the app's data, so the book and the app can't drift apart.

## How it runs

```
DM laptop ── runs the server (npm start) ── serves the web app and stores the data
   │
   └── Wi-Fi hotspot ── player phones / tablets / laptops open http://<laptop-ip>:3000
                        (the server prints the address and a QR code)
```

- **Storage:** plain JSON files in a `campaign/` folder (one per character, one per account). No database to install; backup = copy the folder.
- **Live sync:** WebSockets. When the DM gives an item or a player takes damage, every open screen updates.
- **Check first:** some phone hotspots stop connected devices from talking to each other ("client isolation"). Test once with the hotspot you'll use; a travel router or the laptop's own hotspot avoids it.

## Architecture

| Part | What it is |
|---|---|
| `app/data/` | JSON generated from the chapters by `app/tools/parse-chapters.ts`: races, backgrounds, classes (features by level, resource rules), spells and techniques (costs per rank, level learned, action type, cooldown, per-rest limits, full text), talents (trees, tiers, ranks), items |
| `app/rules/` | TypeScript rules engine, shared by server and web: derived stats (HP, AC, attack bonus, save DCs, Mana/Rage/Energy maximum, ranks), and actions (use ability, End Turn, short rest, long rest, take damage, heal, equip, use item). Unit-tested against the class chapters. |
| `app/server/` | Node server: accounts, characters, campaign, live sync, serves the web app |
| `app/web/` | React web app: login, creation wizard, character sheet, combat page, talents, inventory, professions, compendium, DM view |

**Parsing vs. hand-written rules.** Ability text, costs, ranks and levels come from the chapters. A small, hand-written layer per class covers what prose can't express precisely: Hit Point and Mana formulas, how Rage and Energy are gained, which abilities refresh on a short rest. Each parsed item keeps its full text, so a player always sees the actual rule.

## Screens

- **Login / character select.** Local accounts (name + PIN). One DM account per campaign.
- **Creation wizard.** Step by step: race → class (with "what it feels like" at 1st, 5th, 10th and 20th, and the build options from the chapter; **Skip** available) → ability scores → background → level → talents → equipment. Can create at any level.
- **Character sheet.** Abilities, saves, skills, AC, HP, resources, proficiencies, features, spells/techniques by rank, with full rule text on tap.
- **Combat page.** HP and temp HP, resource bar, Combo Points, cooldowns and per-rest uses, conditions; ability buttons that spend the resource; **End Turn** (regenerate per class rules, tick cooldowns), **Short Rest**, **Long Rest**; dice roller with a shared log.
- **Talents.** The three trees with tier gates and point counts; respec.
- **Inventory.** Equipped slots and bags (slot counts by bag); add, remove, equip, use; consumables apply their effects.
- **Professions.** Ranks, practice marks, known recipes, progress on gear projects (Chapter 5 rules).
- **Compendium.** Searchable rules, spells, items, bestiary.
- **DM view.** All characters live; adjust HP and conditions; give items, notes and XP; initiative tracker; monster cards from the Bestiary; encounter builder; loot with Need/Greed.

## Phases

1. **Foundation (Warrior, Rogue, Priest).** Chapter parser and data; rules engine; server; login, simple creation, character sheet, combat page. Playable at the table.
2. **Full character tools.** All nine classes; full creation wizard with previews and Skip; talents; inventory, bags and equipment with automatic stats; consumables.
3. **DM tools.** DM view, live editing, items and notes, initiative, dice log, monster cards, encounter builder.
4. **World.** Professions, reputation, quest log, compendium, loot rolls, XP and level-up flow, history and undo, export to printable sheet.
5. **Later.** A small virtual tabletop; remote access through a tunnel.

## Notes

- **Blizzard's IP:** fine for a private, non-commercial fan app at your table. No WoW art or icons; be careful with public distribution.
- **Rule changes:** characters store choices (race, class, level, talents, items), not derived numbers, so when a rule changes every character updates automatically.
