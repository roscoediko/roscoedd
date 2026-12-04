# Heroes of Azeroth companion app

Character sheets, a combat tracker and a shared dice log for the table. It runs on the DM's laptop; players join from phones, tablets or laptops over Wi-Fi. No internet needed once it's installed.

**Game night? See [START-HERE.md](START-HERE.md).**

Phase 1 covers **Warrior, Rogue and Priest**. See `docs/app-plan.md` for the full plan.

## One-time setup (needs internet)

Install [Node.js](https://nodejs.org) 20 or newer, then in this folder:

```bash
npm install
```

After that, everything works offline. (`npm start` builds the app the first time.)

## Updating

`npm start` updates the app by itself: when the computer has internet, it checks GitHub, downloads any new version and rebuilds before starting. Offline, it skips the check and starts the version you have. Your campaign folder is never touched. `npm run update` only updates; `npm run serve` starts without checking.

This needs a copy made with git, not a ZIP download. To switch once:

1. Install Git from https://git-scm.com (Windows: keep the default options).
2. Open a terminal in the folder where you want the app and run:

   ```bash
   git clone -b claude/ecstatic-carson-ztapxl https://github.com/roscoediko/roscoedd.git
   ```

   Sign in to GitHub when it asks (only the first time).
3. Copy the `app/campaign` folder from your old ZIP copy into `roscoedd/app/`, so you keep your accounts and characters.
4. In `roscoedd/app`, run `npm install` once, then `npm start` from then on.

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

### Playing over Tailscale (the app on phones, offline too)

If your group is on your tailnet, give the table a real **https** address: phones can then install the app ("Add to Home Screen") and keep the rulebook and their sheets readable with no connection.

1. In the Tailscale admin console, under **DNS**, turn on **MagicDNS** and **HTTPS certificates** (once).
2. Start the server with `npm start -- --tailscale` (or run `tailscale serve --bg 3000` once yourself).
3. The startup screen prints `https://<your-laptop>.<tailnet>.ts.net` and a QR code. Players open that, sign in, and add it to their home screen.

Without https (a plain Wi-Fi address) everything works at the table, but phones can't keep the app offline; the rulebook's **Download ebook** button covers reading away from the table.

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

## Testing the map

`npm test` runs the rules and server tests. `npm run build && npm run e2e` runs a full end-to-end test of the Map page in real browsers. It uses its own server and a throwaway campaign, with a DM, two players (one on a phone) and a TV, and it prints PASS or FAIL for about 140 checks.
