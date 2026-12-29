# Meal Quality

![Meal Quality 1.0](images/title_1.0.png)

**[Website](https://atgrau.github.io/SF-MealQuality/)** · **[Nexus Mods](https://www.nexusmods.com/starfield/mods/19318)** · **[Download](https://github.com/atgrau/SF-MealQuality/releases/latest)**

Better food and drink keep you fed and hydrated for longer. In the base game everything gives 30 minutes, from an apple to a home-cooked dinner. Now it is 15, 30 or 60, by quality.

**In all 9 languages of the game:** English · Español · Français · Deutsch · Italiano · Polski · Português · 日本語 · 简体中文

## Three qualities

| Time | Typical items | Food status | Drink status |
|---|---|---|---|
| 15 min | Produce, small packs, alcohol | Fed | Hydrated |
| 30 min | Everyday meals, meats, multipacks, tea, coffee, soft drinks | Well Fed | Well Hydrated |
| 60 min | Elaborate recipes and crafted drinks | Very Well Fed | Very Well Hydrated |

The time depends on the dish, not on where you get it: some restaurants sell 60-minute food, and a few recipes you can cook give 30.

Every item shows its own time. The bonuses are those of the base game, the same for the three qualities.

The mod needs the Sustenance option turned on in Gameplay Options.

## Eating never takes time away

| Time left | You have | You keep |
|---|---|---|
| 50 min | An orange (15 min) | 50 min |
| 5 min | An orange (15 min) | 15 min |
| 5 min | An elaborate dish (60 min) | 60 min |

The longer status stays, and times do not add up. Food and drink are separate. The other effects of what you eat always apply.

## Installation

Download the [latest release](https://github.com/atgrau/SF-MealQuality/releases/latest) and install it with a mod manager, or copy both files from its `Data` folder to the game's `Data` folder and enable the plugin:

- `MealQuality.esm`
- `MealQuality - Main.ba2`

SFSE is not needed. As with any mod not from Creations, achievements are disabled.

If you are already fed or hydrated when you install it, the first thing you eat or drink can replace that status, even with a shorter one.

## Uninstallation

Remove both files. Food and drink go back to 30 minutes.

## Compatibility

No food or drink item is edited, so mods that change them keep working. Items added by other mods are covered if they use the sustenance effects of the game, as those of Shattered Space do. Mods that change the sustenance system itself conflict: the last one loaded wins.

## Technical overview

The plugin is generated from `Starfield.esm`, with no manual Creation Kit work. It has 28 records.

- **How the game works**: every food and drink item has one of six shared effects, `PEO_ConsumePotion_{Food|Drink}_Tier_{1|2|3}_Effect`. It makes the player consume a hidden potion that gives the status, and the potion takes its duration from a global. The game has a potion and a global for each tier, but its six effects all use the Tier 1 potion.
- **Tiers**: each effect now uses the potion and the global (`PEO_Sus_Dur_Tier_{1|2|3}_ALL`) of its own tier.
- **Overlap**: on its own, the game replaces a long status with a shorter one. `MealQualityConsume` replaces the script of the six effects and asks the quest `MealQualityQuest`, which compares the new duration with the time left. The time left is read from a hidden effect that lasts as long as the status, tracked by `MealQualityTimer`.
- **Loading a save**: the game brings back a shorter status hidden under the longer one, so a few seconds after loading the quest applies the longer one again with the time it had left. For this the duration globals are no longer constant. The game can also run the effect of a recent meal again; it is recognized by its elapsed time and ignored.
- **Texts**: item texts come from the game's own translations, with the new minutes. Only the status names are new.
- **Small fixes**: the Tier 1 food potion used the Tier 2 duration for its health bonus, and only that potion showed the "+30% Health" line.

| Tier | Food | Drink |
|---|---|---|
| 1 | 76 | 54 |
| 2 | 67 | 33 |
| 3 | 28 | 18 |

Items per tier in `Starfield.esm`. Shattered Space adds 6 foods of Tier 1 and 4 drinks of Tier 2.

## Building from source

Requires Node.js and the Starfield Creation Kit (Papyrus Compiler and Archive2). Run `src\Build.cmd`, and run it again after a game update.

Durations and status names are at the top of `src\build.js`. The plugin and the BA2 are written to `output`. The base game script sources are unzipped from the Creation Kit on the first run; they are Bethesda's and are not part of this repository.

## Project structure

```
src/        Papyrus scripts, plugin generator and build script
images/     Mod page images
docs/       Website
release/    Files of each version
```

## License

All rights reserved. Redistribution, modified versions and commercial use require the author's permission, and any permitted use must give credit. See [LICENSE](LICENSE).
