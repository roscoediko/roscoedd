# Starting the Heroes of Azeroth app

A quick card for game night. The app lives in the `roscoedd\app` folder inside Documents (wherever you cloned it).

## Start it

**Windows**
1. Open **File Explorer** and go to **Documents → roscoedd → app**.
2. Click the address bar at the top, type `cmd` and press **Enter**.
3. In the black window, type `npm start` and press **Enter**.

**Mac**
1. Open **Terminal** (Cmd + Space, type `Terminal`, Enter).
2. Type `cd ~/Documents/roscoedd/app` and press **Enter**.
3. Type `npm start` and press **Enter**.

If the laptop has internet, it updates itself first (lines starting with `[update]`). Then it shows the address and a QR code.

## Let players join

- Players connect to the **same Wi-Fi or hotspot** as the laptop.
- They scan the **QR code**, or type the `http://192.168…:3000` address shown under "On the Wi-Fi".
- On your own laptop you can use `http://localhost:3000`.
- Ignore any address marked **VPN (Tailscale)** unless the players are on Tailscale too. If they are, start with `npm start -- --tailscale`: it prints a secure **https** address that lets phones install the app and use it offline (see README, Playing over Tailscale).

## During the game

- **Keep the terminal window open.** You can minimize it, but closing it stops the app for everyone.
- **Don't let the laptop sleep.** Set it to never sleep while plugged in (Windows: Settings → System → Power; Mac: System Settings → Battery).
- If a phone says "Reconnecting…", check the terminal is still open, then refresh the page on the phone.

## Running a fight

1. **Players tap Roll initiative** on their combat page (digital dice or their own roll). They appear in the turn order on your screen.
2. **Open the Battle screen** (top bar). Add monsters: **Generate** a whole fight (see Generating an encounter below), pick from the **Bestiary** (every Chapter 10 monster family at any level, plus Chapter 9's examples), **Build from the table** (name, level, grade, how many: the app fills in HP, AC and attacks from Chapter 9), or load a **Premade encounter** you saved earlier. Tick **Add hidden** for ambushes; untick "Hidden from players" to reveal them.
   - Tap a monster to damage it, toggle conditions, or **Attack**: pick the player, roll (or enter your d20), and the app compares it to their AC and puts the damage on their sheet.
   - Players see monster names and "Bloodied" or "Down", never their HP.
   - Save the monsters in a fight as an encounter (Premade tab) to reuse it later.
3. **Whose turn it is** shows in green on your screen and as "Your turn!" on that player's phone. When a player taps **End turn**, it moves on. For monsters, tap **Next turn**.
4. **Damage:** use the box on each player's card, or tick several cards and use **Damage all** for area attacks.
5. **Heals and buffs:** the Priest taps **Cast on…**, picks who, rolls, and it lands on that player's sheet.
6. **End fight** takes everyone out of combat (Rage resets, Energy refills), then opens the **Loot** window.

## The map (tabletop)

Everyone has a **Map** button in the top bar. It works offline like the rest of the app: pictures are saved in the campaign folder.

**Setting up (DM)**
1. **New map**: give it a name and pick a picture (a dungeon, a field, any battle map), or leave the picture out for a plain grid.
2. **Map and grid**: line the grid up with the picture. The surest way is **📐 Mark a square on the map**: zoom in and drag a box from one corner of a square on the picture to the opposite corner, then press **Apply**. For even better accuracy, box several squares and say how many. You can also type the squares across and nudge the offsets (sizes can be fractions, such as 70.4 px). Hide the lines if the picture has its own.
3. **Move everyone here** puts that map on everyone's screen. You can prepare as many maps as you like while players are on another one.
   - **Maps and players** shows every map, who's on it, and a map for each player. Pick a different map for one player to split the party; their characters get a token there. **Move everyone here** brings the whole party together again.
4. **Add ▾** puts things on the map: the whole party, everyone in the turn order, a plain token, a picture token (a door, a chest), or an **overlay picture**.

**Overlays** are JPG or PNG pictures of any size: a room, a rug, a bridge, a spell effect, even a second map piece.
- **Placing:** pick the layer first. On the **Map** layer the grid draws over the overlay. On **Tokens** it sits above the grid, and on **GM only** only you see it.
- **Editing:** tap the overlay to select it.
  - Drag it to move it.
  - Drag the gold corner handle to resize it. It keeps its shape; hold Shift to change the shape.
  - Its panel sets an exact size in squares, how see-through it is, and turns it 90°.
  - **Bring to front** and **Send to back** change which overlay sits on top, and **Fill the map** stretches it over the whole map.
  - **Lock** it so it can't be moved by accident.
- **A whole map with a grid:** to put a grid over a full map picture, use **New map** with that picture instead, then **Map and grid**.

**Saved setups.** Prepare a map once (walls, doors, lighting and zones, lights, fog, props, monsters where you want them, the party's starting spot), then press **💾 Save setup**. In **Maps and players**, **▶ Start** makes a fresh copy, puts its monsters in the turn order (rolling initiative, at full health, hidden ones on the GM layer) and moves everyone there. **Set up** prepares the copy without moving anyone. The saved setup never changes, so you can run it again.

**Layers.** Pick a layer before you drag. You can only pick up things on the layer you're on, except that Tokens and GM only work together:
- **Map:** the background, and things fixed to it.
- **Tokens:** everything players see.
- **GM only:** hidden from players.

Monsters you add hidden on the Battle screen go on the GM only layer, and move to Tokens when you reveal them. Tap a token to change its size, layer, colour or picture, or to remove it.

**Fog of war (DM).** Pick **🌫 Fog**, choose **Reveal** or **Hide**, then pick how to draw it:
- **Whole squares:** drag across squares.
- **Rectangle (free):** a box that isn't tied to the grid.
- **Lasso:** draw around any shape by hand. It closes itself when you let go.
- **Brush:** paint along a path, with the brush width set in feet.
- **Hide all** covers the whole map. **Reveal all** uncovers it, and **Fog off** turns fog off for that map.
- You see through the fog, dimmed. Players see black.
- Monsters and objects completely under fog aren't sent to players at all, so nobody can peek. Players always see their own characters.

**Area templates (everyone).** Pick **🔥 Area**, choose a shape (circle, cone, line or cube), then drag from the point of origin. The distance you drag sets the size and the direction you drag sets the aim; a tap uses the size in the box.
- Circles and cubes start on a grid corner. Cones and lines can also start from the middle of a square's edge.
- A square counts when half of it or more is inside the shape.
- Tap an area to see who's caught. The DM can roll or type the damage, tick **saved (half)** for anyone who made their save, and press **Damage all** or **Heal all**. It goes straight onto character sheets and monster HP.
- Whoever placed an area can remove it. The DM can also **Clear areas**.

**Explored areas.** When sight matters (darkness, or walls with Vision on), places players have seen stay on their screen, dimmed, after they move on. Monsters there aren't shown until they're seen again. With shared vision the party shares one memory; without it, each player keeps their own. **Forget explored** in the 🌫 Fog tool wipes it, for example when the dungeon shifts or for a new visit. Your **👁 See as** preview shows the memory too.

**Walls, doors and vision (DM).** Pick **🧱 Walls**:
- **Drawing:** drag to draw a **Wall** or a **Door**, or pick **Erase** and tap one to remove it. Wall ends join up with nearby ends. **Snap** puts them on grid corners and half squares; untick it to draw freely.
- **✨ Auto-walls** traces walls from the map picture wherever open floor meets dark rock. It's made for caves and dungeons drawn on black.
  - Cyan lines preview the walls. Move **Rock is darker than** until they hug the cave edges; it starts at a value suited to the picture.
  - Choose **Detail** (fine, normal or smooth), and how small a bit of rubble to ignore.
  - **Add these walls** puts them on the map (replacing the old ones if ticked) and turns **Vision on**.
  - Add doors by hand afterwards, and erase any stray wall with **Erase**.
- **Vision on:** walls and closed doors now block what players see, and stop players dragging through them (you can always move anything).
- **Lighting** is set with the 💡 Light tool (below). In darkness players need a light or darkvision (dwarves, night elves, gnomes and undead: 60 ft). Any token can carry a light too (tap it, then **Light**).
- **Shared vision** (on by default): everyone sees what any party member sees. Untick it so each player sees only through their own characters.
- **👁 See as:** preview the map as the party or as one character.
- **What players get:** anything they can't see (behind walls, in the dark, or under fog) is never sent to their device.
- **Doors:** anyone can tap a door's button to open or close it. Shift-click one to **lock** it, and only you can open a locked door. Players only see the doors they can see.

**💡 Lighting (DM).** Pick **💡 Light**:
- **How the map is lit:** ☀ **Daylight** (no shading), 🌗 **Dim light** (shaded, everything visible) or 🌑 **Darkness**. In darkness, players see only what's lit or within their darkvision; everything else is black, and monsters out of the light aren't sent to them. Lighting works with or without walls; with **Vision on**, walls also stop light.
- **Placing lights:** pick one from the list and tap the map. The list has wall torches, braziers, campfires, bonfires, arcane glows, glowing crystals, glowing fungus, fel fire, lava and moonbeams. Each has its own colour, bright and dim reach, and flicker.
- **Changing a light:** on the Tokens layer with ✋ **Move**, tap its marker to change the kind, reach, colour or flicker, or remove it. Players never see the markers, only the light.
- **Glowing maps:** for lava or crystals painted on a map, drop a few matching lights on them so they really light the scene.
- **Lighting zones:** switch to **Zones** to give part of the map its own lighting. Pick ☀ daylight, 🌗 dim or 🌑 darkness, then draw the area as a lasso, rectangle or brush, for example a daylit forest with a pitch-dark cave mouth. You see dashed outlines while the Light tool is open. Later zones win where they overlap. **Erase zone** removes the top zone where you tap, and **Clear zones** removes them all.

**Players' lights.** Players light what they carry, from the 💡 menu on the map: a candle (5/5 ft), a torch (20/20 ft), or a lantern (30/30 ft, or hooded to dim 5 ft). The menu only offers what's in their bags. Torches are 1c, lanterns 50c and oil 1c at a general store (Chapter 6, Light Sources); the rules for bright light, dim light and darkness are in Chapter 2. Burn time isn't tracked: you call it when a torch gutters out.

**Drawing (everyone).** Pick **✏ Draw**, then a colour and a pen width, and draw. **🧽 Rub out** removes a line you tap.
- Players draw on the Tokens layer and can rub out their own lines.
- You draw on whichever layer is selected. Map layer drawings go under the grid, and GM only drawings are secret.
- **Clear all drawings** wipes the map (players get **Clear mine**).

**Movement.** The token whose turn it is shows how far it has moved this turn, such as "15 / 30 ft". Every move adds up, so going there and back counts both ways. It turns red past the creature's speed (fine if they Dashed). If a token is dragged out of an enemy's reach, everyone gets a warning ("opportunity attack?") in the map and the log.

**Big screen.** On a TV or projector, open **📺 Big screen** (or go to `…/#/screen`) and press **Full screen**. It shows the party's map exactly as players see it: fog is solid, there's no GM layer and no monster HP, plus the turn order and any pings and areas. Nothing on it can be clicked. It's safe to use your own DM sign-in on the TV.

**During a fight**
- Monsters added on the Battle screen appear on the map by themselves. So does a player's token when they roll initiative.
- The turn order runs along the top, and the token whose turn it is glows. Tap a name to find its token.
- Characters show live HP and Mana, Rage or Energy bars, and condition badges. Players see monsters only as Bloodied (red ring) or Down (✕). Only you see monster HP.
- Players drag their own token, and only their own. Tokens snap to the squares.
- **Double-tap your token** (or press **My combat page**) to open your combat page beside the map. **Tap an enemy** to target it; its name goes into the target box. The DM can double-tap a monster for its card.
- **Ruler:** drag to measure, and everyone sees your ruler. A square up, down or sideways is 5 feet; diagonals alternate 5 feet, then 10, then 5, then 10 (Chapter 2, Moving on a Grid). A token's "15 / 30 ft" keeps that count for its whole turn.
- **Ping:** long-press the map, or use the Ping tool, to flash a spot on everyone's screen.
- Drag the empty map to pan. Scroll or pinch to zoom, and press **Fit** to see the whole map.

**Turn clock and "up next".** Pick a limit from **⏱** next to Next turn (30 seconds to 3 minutes). The current turn's clock shows for everyone: gold in the last 10 seconds, red once time is up. Players get "You're up next" a turn ahead and "Your turn!" when it comes, each with a soft chime. Anyone can mute sounds on their own screen with **🔔** in the top bar.

**Height.** Flying, climbing or down in a pit: players use **↕ − / +** on the map bar for their own token; you set any token's height in its panel. Tokens show "↑30" or "↓10". The ruler counts height between two creatures, and a creature more than 5 ft above or below draws no opportunity attack.

**Auras.** Pick a size (5 to 60 ft), a colour and a name ("Devotion Aura") for any token in its panel; players set their own on the map bar. Everyone sees the ring reaching out from the token's edge.

**Status rings.** Conditions show as coloured rings round a token: green poisoned, yellow stunned, purple frightened, pink charmed, blue for buffs like Frost Armor. The short labels stay beside it.

**Monster pictures by family.** In a monster's panel, **Picture for every Ghoul** (or **Use it for every Ghoul** for the one it has) gives every Ghoul on every map that picture, unless one has its own.

**Moving several at once (DM).** Shift-click tokens, or Shift-drag a box round them, then drag one: they all move. Tick **Free placement** in a token's panel to place it off the squares.

**Undo (DM).** **↶ Undo** (or Ctrl+Z) takes back your last change to a map, and names it ("Undo: moving tokens"). It brings back a deleted map too. It won't undo a player's own moves.

**Keyboard.** M move, R ruler, P ping, A area, D draw; for you also F fog, W walls, L light. Arrow keys nudge the selected token (or a player's own), + and − zoom, 0 fits, Esc clears, Delete removes (DM).

**Weather.** Pick rain, a storm (with lightning), snow, a blizzard, mist, falling ash, embers, leaves, a sandstorm, fel motes or spores from **☀ Clear** in your map bar, light to heavy. It shows on every screen for that map, the big screen included.

**Torches burn down.** A lit torch or candle lasts 1 hour and a lantern 6 hours per flask of oil (Chapter 6). Players see the time left beside their light. Time passes with each combat round (6 seconds), a short rest (1 hour), a long rest (8 hours), or your **⏳ Time passes** menu. A burnt-out torch or candle is used up from the bags; a lantern takes another flask of oil if they carry one, or goes dark. A light put out part-burnt keeps what's left for next time.

## Music and sounds

Press **🎵** in the top bar. Add your own files (MP3, OGG, WAV or M4A; they stay on the laptop, no internet needed) as **Music** or **Effects**. Music loops on every screen until you stop it, and players who join late hear it from where it's up to. Effects (a door, thunder, a roar) play once. Each sound has a volume for everyone; players can turn the music down on their own screen by tapping its name in the corner, or mute everything with **🔔**. If a phone blocks sound until it's touched, it shows **Tap to hear the music**.

## Handouts

The **📜** button in the top bar holds handouts: letters, wanted posters, maps, riddles.
- **You** press **+ New handout**, give it a title, the text and (optionally) a picture, and choose **Everyone** or particular players. **Save and show** pops it up on their screens straight away. **Save for later** keeps it ready to show when the moment comes.
- **Players** get it as a pop-up. Tap the picture to enlarge it. They can reopen anything they've been shown from their own 📜 list.
- You can **Show again**, **Edit** or **Delete** any handout. Shown to everyone, it also pops up on the big screen.
- **Your notes** on a handout are never sent to players.

**NPCs (People).** In the 📜 window, the **👤 People** tab holds the people the party meets.
- **Making one:** **+ New NPC** takes a name, a title or role ("Marshal of Goldshire"), a portrait, what the players know, and your private notes. Players never see your notes.
- **💬 Talking now:** when the party talks to someone, this puts their portrait and name in a corner of every screen they're for, and large on the big screen. It also adds them to those players' People list. Tap the portrait to open their card, and **✕ End** stops it.
- **Players** can review everyone they've met in their own **People we've met** list. Each card has a **My notes** box that only that player sees, for example "Lying about the night watch."

## Character pictures

On a character's **Sheet** tab, the **Pictures** card takes two pictures (PNG or JPEG, up to 5 MB):
- **Portrait:** shows next to the character's name and on the party list.
- **Token picture:** used for their token on the map. Without one, the token uses the portrait.

Players set their own; the DM can set anyone's. The map token updates for everyone straight away. If the DM gives a token its own picture on the map, that one wins.

## Deleting a character

Open the character, tap **Edit**, and at the bottom tap **Delete…**, then type the character's name to confirm. Their tokens leave the map and they leave the turn order. Players can delete their own characters; the DM can delete anyone's. It can't be undone, except from a backup of the campaign folder.

## Generating an encounter

On the battle screen, the **Generate** tab builds a fight for you from Chapter 10's monster families:

1. Pick a **zone** (optional), which sets the location and only uses that zone's monsters, or just a **location**. Then set the **party level**, **party size** and **difficulty**. Level and size start from your characters.
2. Press **Generate encounter**. You get one family that lives there (kobolds never show up with goblins), a mix of brutes, casters, healers and a leader, and a scene hook to read out.
3. Adjust it if you like:
   - **Lock** the monsters you like, then **Reroll** for the rest.
   - **Swap** replaces a single monster with another from the same family.
   - **−/+** changes how many there are.
   - The badge shows how hard the fight is now.
4. Press **Add to initiative**. With **Second wave on round 3**, the second wave is added hidden: reveal it when it arrives.

Options: **Dungeon (Elites)** for group content, a chance of a **Rare** wandering in, and a **Monster family** list if you want, say, murlocs specifically. The **Bestiary** tab lists every family, so you can add any monster at any level by hand.

The difficulty bands were measured in the simulator. For a party of five, Easy fights cost about a tenth of their hit points, Medium a fifth, Hard a third, and Deadly about half, with the occasional loss.

## Loot

- After **End fight**, the Loot window rolls coins and items from the monsters you fought (Chapter 8 guidelines): coins, grey junk to sell, cloth from humanoids, the odd potion, and gear. Bosses always drop gear (blue from 6th level).
- For each item, pick who gets it, or tap **🎲 Need** to have everyone roll d100 (highest wins, shown in the log). **✕** removes an item; **Reroll everything** starts over.
- Coins split evenly between the ticked party members. You can change the total.
- **Add an item** gives you random green, blue or purple gear for the level, or a custom item with your own text.
- Tap **Give out**. Items land in their bags. Players **Wear** or **Equip** gear on their Inventory tab, and the bonuses show on the sheet: +attack and damage, +AC, ability scores (gear adds at most +2 to each score).
- Not after a fight? The **Loot** button on the Battle screen opens the same window: add monsters by level, grade and type.


## Shops

Players buy from named shops you open, not from one shop that sells everything. Open the **Shops** page from the top bar (or the **🛒 Shops** link on the Party page).

- **Making a shop:** pick a kind and press **+ New shop**. The kinds are general goods, blacksmith, weaponsmith, armorer, bowyer and gunsmith, tailor and leatherworker, alchemist, innkeeper, arcane goods, a trading post with everything, or an empty shop you stock yourself. Each kind starts stocked with the right goods from Chapter 6.
- **Editing:** **Edit** a shop to rename it, give it a shopkeeper (one of your NPC cards, for their portrait), and describe it for players.
  - **Prices:** set the whole shop dearer or cheaper (50% to 300% of the list price), or give any item its own price in copper.
  - **Stock:** limit it ("2 left"); blank means it never runs out. Sold-out items can't be bought.
  - **Buys anything:** on by default, as in WoW, at a quarter of the value. Untick it for a merchant who only buys what they sell.
  - **Items:** add any from the catalog with the search box, or remove them with ✕.
- **Opening a shop:** **Open** opens it for everyone. **Open for…** opens it for one player, for example the rogue alone at the fence's. **Close** shuts it when they leave.
- **Players:** when a shop opens they get a "🛒 … is open" banner. **Browse** takes them to their Inventory tab with its wares, or a choice of shops if several are open. They can only buy and sell while a shop is open to them.
- **Older campaigns:** the old one-stop shop is now a shop called **Trading post** with everything, open if your shop was open. Close it, or delete it, once you've set up your own.

## Bags and inventory

Each character's **Inventory** tab shows their coins, their bags and a grid of slots (Chapter 6's Bags and Inventory rule).

- **Slots.** The backpack holds 16 slots, and up to four bags add more. Goods (potions, food, arrows, materials) stack 20 to a slot. Each piece of gear takes its own slot. Equipped gear takes none.
- **Bags.** Players buy bags at the top of the tab while a shop that sells them is open (a general store or a tailor); a bought bag goes straight into a free bag slot. Bags from loot or Tailoring show a **Put on** button. Special bags only hold their own kind: quivers hold arrows, ammo pouches hold bullets, and herb and enchanting pouches hold those materials. A soul pouch raises a warlock's Soul Shard limit.
- **Moving things.** Players drag items between slots. On a phone they press and hold first, or tap the item and press **Move**.
- **When the bags are full.** Loot is never lost: anything that doesn't fit shows in a red "Doesn't fit" box until they make room. Buying is refused while the bags are full.

## Professions

Each character's **Professions** tab handles Chapter 5:

- **Choosing.** Players pick one primary profession at 1st level and a second at 3rd. Cooking, First Aid and Fishing come free.
- **Gathering.** Mining, Herbalism and Fishing can each be used once per long rest. To give a player another try (an ore vein, a herb patch, a fishing pool), open their Professions tab and press **Place a node (DM)**. Skinning is once per fight instead, so it isn't limited.
- **Crafting.** Potions, bandages and food can use Take 10 or a roll. Gear is a project, and each work session moves it along. Everyone gets one work session per long rest. When the party has a day off in town, press **Downtime day** on the party list (for everyone, or only the ticked characters). Each character gets exactly three sessions (leftovers don't add on). You can also give one character a day from their Projects card. Enchantments go onto gear the character is wearing.
- **Ranks.** A success at the character's own tier earns a practice mark, at most one a day. Five marks plus the level and the trainer's fee unlock the next rank. Artisan trainers usually need a quest first.
- **★ recipes.** Drop the recipe item as loot (named like "Formula: Enchant Weapon - Crusader" or "Pattern: Mooncloth Robe") and the player presses **Learn** on it in their bags. You can also teach one directly from the "★ recipes to find" list.
- **What each item does.** `CRAFTING-LIST.md` lists all 103 recipes and whether the app applies the finished item on its own or it is text you apply at the table.
- **Disenchanting.** Enchanters turn green or better gear into dust, shards and crystals, from the item in their bags.

## Leveling up

1. On the **Party** page, tap **Grant a level (everyone)**. To level only some characters, tick their cards first; the button changes to **Grant a level (ticked)**.
2. Each player sees a gold **Level up!** banner on their sheet. They tap it, read what's new (features, new spells or techniques, Rank upgrades), roll their hit die (or type in their own roll, or take the average), pick an Ability Score Improvement if it's that level, and tap **Take … level**.
3. If the new level gives a talent point, the last screen has a button straight to the Talents tab.

You can also open any character and tap **Level up** yourself (the DM doesn't need a grant). Players can no longer change their level on the Edit page; they use the button.

## Stop it

Press **Ctrl + C** in the terminal (on Windows, answer `Y` if it asks), or just close the window. Everything is already saved.

## If something goes wrong

| Problem | Fix |
|---|---|
| Phones can't load the page | Same Wi-Fi as the laptop? On Windows, allow **Node.js** through the firewall for **Private** networks, and set the Wi-Fi to **Private network**. Some phone hotspots block devices from seeing each other: try the laptop's own hotspot. |
| `[update] Couldn't update` | No internet, that's fine. It starts the version you have. |
| `'npm' is not recognized` | Node.js isn't installed on this computer. Install the LTS version from nodejs.org, then open a new terminal. |
| `Port 3000 is already in use` | The app is already running in another window. Use that one, or close it and start again. |
| Anything else | Copy what the terminal says and send it to Claude. |

## Backups

Accounts and characters are in the `app\campaign` folder. Copy that folder somewhere safe now and then (a USB stick or cloud drive). To restore, put it back in the same place.
