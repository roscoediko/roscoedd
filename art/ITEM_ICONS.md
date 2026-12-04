# Painted item icons: brief for an image generator

The app already draws an icon for every item from 70 simple vector pictures. Painted icons look much closer
to a classic MMO bag. Any picture you add replaces the drawing for that kind of item. You don't need all
70 at once; anything missing keeps its drawing.

## Where the files go

- `app/web/src/icons/<name>.png`: one per kind, named exactly as in the list below (for example `sword.png`, `potion-heal.png`).
- `app/web/src/icons/items/<item-name>.png` (optional): one item only, for special rewards. Use lowercase with hyphens, for example `defias-gauntlets.png` for "Defias Gauntlets".
- Use square PNG or WebP files, 256 × 256 or 512 × 512. The app adds the coloured quality border itself (grey, green, blue, purple), so **don't paint a border**.

Then send them to me (or commit them) and I'll rebuild. There's nothing else to set up.

## Automatic: OpenAI's image API

Instead of copying them over from ChatGPT by hand, Claude can make them all with `tools/icons/generate.py`:

1. Get an API key at platform.openai.com. API use is billed separately from a ChatGPT subscription, a few
   cents per image.
2. Add it to the cloud environment: open the environment menu in the session's title bar, choose **Edit**, then
   **Network secrets**, and add host `api.openai.com` with your key. On your own computer, set `OPENAI_API_KEY` instead.
3. In a **new** session, ask: *"Make the item icons with tools/icons/generate.py: one test icon first, then the rest."*

To run it by hand:

```bash
python3 tools/icons/generate.py --only sword
```

```bash
python3 tools/icons/generate.py
```

The first command makes one test icon; the second makes every icon that's still missing. Then rebuild the web
app. Add `--force` to redo icons that already exist and `--quality high` for more detail.

## The prompt (paste this first)

> I'm making original inventory icons for a fantasy tabletop RPG app. Please paint one icon per image in a
> consistent set, with these rules for every icon:
>
> - Square, 512 × 512, hand-painted high-fantasy MMO inventory-icon style: rich colours, strong rim lighting,
>   slight 3/4 view, the object filling about 80% of the frame, bold and readable at 40 pixels.
> - Background: a dark, softly lit painted backdrop (deep brown, or a tint that suits the item: blue for
>   mana or frost, red for healing, green for nature, purple for shadow). No pure white or transparent background.
> - No border, frame, text, letters, numbers, watermark or UI elements.
> - Original designs only: don't copy any existing game's icons, logos or characters.
> - Keep the same lighting direction (top left) and painting style across the whole set.
>
> I'll ask for them one at a time (or in a 3 × 3 sheet of equal squares with thin gaps if you can). Confirm the
> style first with this one: **a steel longsword with a leather-wrapped grip and a brass crossguard.**

Then ask for the rest from the list below, a few at a time, for example: "Next: `dagger`, `axe`, `greataxe`".
If you get 3 × 3 sheets, I can cut them into single files for you; just tell me which name is in which square
(left to right, top to bottom).

## The list (file name: what to paint)

### Weapons
| File | Paint |
|---|---|
| `sword` | A steel longsword, leather grip, brass crossguard |
| `greatsword` | A huge two-handed sword with a long grip and a wide blade |
| `dagger` | A short dagger with a curved crossguard |
| `axe` | A one-handed battle axe with a single bearded blade |
| `greataxe` | A massive two-handed double-bladed axe |
| `mace` | A flanged iron mace with a wooden haft |
| `hammer` | A heavy warhammer with a square iron head |
| `staff` | A tall gnarled wooden staff topped with a small glowing crystal |
| `spear` | A spear with a leaf-shaped steel head and a wrapped shaft |
| `polearm` | A halberd with an axe blade and a spike |
| `bow` | A recurved wooden longbow, strung |
| `crossbow` | A wooden crossbow with a steel prod |
| `gun` | A dwarven flintlock rifle with brass fittings |
| `wand` | A slender carved wand with a softly glowing purple tip |
| `fist` | A spiked fist weapon (a gauntlet with claws) |
| `whip` | A coiled leather whip |
| `sling` | A leather sling with a smooth stone |

### Armor and worn gear
| File | Paint |
|---|---|
| `robe` | A cloth robe in deep blue with gold trim |
| `leather` | A brown leather jerkin with stitched panels |
| `mail` | A chain mail shirt |
| `plate` | A polished steel breastplate |
| `shield` | A round wooden shield with an iron boss and rim |
| `helm` | A steel helm with cheek guards |
| `shoulders` | A pair of armoured pauldrons |
| `bracers` | A pair of leather bracers with metal studs |
| `gloves` | A pair of leather gauntlets |
| `belt` | A leather belt with a brass buckle |
| `legs` | A pair of armoured leggings |
| `boots` | A pair of leather boots |
| `amulet` | A gold amulet with a red gem on a chain |
| `cloak` | A folded crimson cloak with a clasp |
| `ring` | A gold ring set with a blue stone |
| `trinket` | A small carved charm on a cord (bone and feathers) |

### Potions, food and consumables
| File | Paint |
|---|---|
| `potion-heal` | A round glass flask of glowing red liquid, cork stopper |
| `potion-mana` | A round glass flask of glowing blue liquid, cork stopper |
| `bread` | A round loaf of brown bread |
| `water` | A clay water jug or waterskin |
| `meat` | A roasted haunch of meat on the bone |
| `fish` | A cooked fish on a leaf |
| `bandage` | A rolled linen bandage |
| `apple` | A shiny red apple with a leaf |
| `pie` | A golden-crusted fruit pie with a cut slice |
| `fruit` | A bunch of tropical fruit (plantains) |
| `egg` | A baked egg dish in a small iron pan |
| `soup` | A steaming bowl of hearty soup with a wooden spoon |
| `milk` | A glass bottle of milk with a cork |
| `juice` | A clay cup of bright fruit juice with a slice of fruit |
| `healthstone` | A glowing green crystal stone |
| `gem` | A cut purple-blue mana gem |
| `torch` | A burning wooden torch |
| `lantern` | A brass lantern with a warm flame inside |
| `candle` | A lit wax candle in a small holder |
| `oil` | A small flask of lamp oil |
| `arrows` | A bundle of fletched arrows |
| `bullets` | A small pile of lead shot with a powder horn |

### Bags
| File | Paint |
|---|---|
| `bag` | A cloth bag tied with a cord |
| `quiver` | A leather quiver full of arrows |
| `pouch` | A small leather belt pouch |
| `soulbag` | A dark purple pouch with faint glowing violet runes |
| `herbbag` | A green cloth satchel with leaves sticking out |
| `sack` | A plain burlap sack (for odd items) |

### Crafting materials
| File | Paint |
|---|---|
| `herb` | A bundle of fresh leafy herbs with a small flower |
| `ore` | A chunk of rough ore with metallic flecks |
| `bar` | A smelted metal ingot |
| `hide` | A folded animal hide |
| `cloth` | A folded bolt of linen cloth |
| `dust` | A small pile of shimmering magical dust |

### Tools, reagents and other things
| File | Paint |
|---|---|
| `pack` | A travel backpack with a bedroll strapped on |
| `tools` | Lock picks and small tools in a leather roll |
| `scroll` | A rolled parchment scroll with a wax seal |
| `rune` | A smooth stone carved with a glowing arcane rune |
| `key` | An ornate iron key |
| `symbol` | A golden holy symbol (a radiant sun) |
| `totem` | A small carved wooden totem with painted markings |
| `mistletoe` | A sprig of mistletoe with white berries |
| `bedroll` | A rolled bedroll tied with leather straps |
| `rope` | A coil of hempen rope |
| `tinderbox` | A small tin tinderbox with flint and steel |
| `messkit` | A nested tin cup, pot and plate with a spoon |
| `crowbar` | An iron crowbar |
| `pitons` | A handful of iron climbing pitons on a ring |
| `bell` | A small brass hand bell |
| `almsbox` | A small locked wooden alms box with a coin slot |
| `incense` | Blocks of incense with a thin curl of smoke |
| `censer` | A brass censer on a chain, smoking gently |
| `book` | A thick leather-bound book with brass corners |
| `ink` | A glass ink bottle with a quill pen |

## Later, if you like

- **Quest items and special rewards:** paint them one at a time and save them in `icons/items/` under the item's name.
- **Different metals for the same item:** one file per kind is enough to start. Copper, iron and mithril
  versions of the same weapon would need per-item files.
