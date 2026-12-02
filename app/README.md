# Heroes of Azeroth companion app

Character sheets, a combat tracker and a shared dice log for the table. It runs on the DM's laptop; players join from phones, tablets or laptops over Wi-Fi. No internet needed once it's installed.

Phase 1 covers **Warrior, Rogue and Priest**. See `docs/app-plan.md` for the full plan.

## One-time setup (needs internet)

Install [Node.js](https://nodejs.org) 20 or newer, then in this folder:

```bash
npm install
```

```bash
npm run build
```

After that, everything works offline.

## At the table

1. Connect the laptop to the hotspot (or turn on the laptop's own hotspot).
2. Start the server:

   ```bash
   npm start
   ```

3. It prints the address (for example `http://192.168.43.12:3000`) and a QR code. Players scan it or type it into a browser.
4. **The first account created becomes the DM.** Make yours before the players join.
5. On a phone, "Add to Home Screen" makes it open like an app.

Campaign data is saved as JSON in `app/campaign/` (one file per character plus `accounts.json`). To back up, copy that folder. To use another folder: `npm start -- --campaign /path/to/folder`. Another port: `npm start -- --port 8080`.

**If players can't connect:** some phone hotspots block devices from reaching each other ("client isolation" or "AP isolation"). Try the laptop's own hotspot or a small travel router.

## What's in it

- **Accounts:** name + 4–8 digit PIN, stored hashed. Players see their own characters; the DM sees and can edit everyone's.
- **Creation:** race, class (with a guide you can skip), level 1–20, standard array / point buy / rolled scores, racial increases, Ability Score Improvements, background, skills, Rogue Expertise, gear.
- **Combat page:** HP, temp HP, damage and healing; Rage, Energy or Mana with the class rules; Combo Points; Warrior stances; Roll initiative, End turn (regeneration and cooldowns), End combat; short rest (Hit Dice, drink for Mana) and long rest; limited features (Grit, Desperate Measures, Indomitable Will…); every spell and technique with its cost, dice and full text; conditions; death saves.
- **Sheet:** scores, saves, skills, AC breakdown, attacks (tap to roll), background, notes.
- **Table log:** every action and roll, seen live by everyone.

## Developing

```bash
npm test
```

```bash
npm run dev
```

and, in a second terminal, `npm -w web run dev` (Vite on port 5173, talking to the server on 3000).

The rules data in `app/data/` is generated from the chapters. After changing a chapter:

```bash
npm run data
```

Rules live in `rules/` (shared by server and web): `derive.ts` computes the sheet, `actions.ts` applies combat and rest actions, `classes.ts` holds the per-class rules the chapters state in prose.
