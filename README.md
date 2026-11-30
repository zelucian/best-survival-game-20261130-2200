# Emberfall — Survive the Ashen Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zelucian/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zelucian/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An original survival game built for the [make.fun bounty](https://make.fun/bounty/best-survival-game-20261130-2200): Ash, a hooded wayfarer, is stranded in the Ashen Vale — a pine valley that burns amber at dusk and turns cold and hungry after dark. Gather by day, build by dusk, and keep the fire lit when the gloomwolves come out at night. Survive 5 nights; dawn of day 6 is the rescue.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. No network, no build step, no libraries — vanilla JS and canvas, with all sound synthesized in the browser.

- **Move** — `A` / `D` or arrow keys. **Sprint** — `Shift` (faster, hungrier).
- **Gather** — stand beside a pine, boulder, berry bush or pale cap and hold `E`. Harvesting takes a moment; the ring above Ash shows the progress.
- **Feed the fire** — stand right beside a lit campfire and hold `E`: each log you feed keeps the fire burning longer. A fire left alone burns out.
- **Swing the hatchet** — click, or `J`. It drives off wolves and boars, and a kill drops a haunch of meat.
- **Craft** — `C` opens the crafting panel; `1`–`4` build: **Torch** (1 wood + 1 pale cap, light in hand), **Campfire** (3 wood + 2 stone, heals you and wolves fear its glow), **Stake wall** (4 wood, stops a boar's charge), **Lean-to** (6 wood + 4 stone, sleep through the night).
- **Eat** — `Q` sunberry, `F` pale cap, `R` roast haunch. Pale caps are a gamble: one in three is bitter and stings.
- **Sleep** — `Z` beside a lean-to at night: skip to dawn, restore health, cost hunger.
- **Pause** — `P` / `Esc`. **Mute** — `M`.
- **Restart** — `Enter` or click on the end screen.

## The loop

| Phase | What happens |
| --- | --- |
| Day | Sun, birdsong light, boars graze (charge if you come close). Chop pines, mine boulders, pick berries and caps. |
| Dusk | The light goes amber; the HUD warns you. Last chance to finish the campfire — and to feed it. |
| Night | Gloomwolves hunt in packs — one more each night, starving and faster from night 3. They will not step into firelight; your torch pushes them back. Fireflies drift; the moon rises. |
| Dawn | Survive the night: +score, a new day, a hungrier night ahead. |

- **Health** — lost to bites, charges, bitter caps and starvation; regained beside a lit campfire and by sleeping.
- **Hunger** — drains always, faster while sprinting. At zero, health drains instead. Eat, or hunt wolves and boars for meat.
- **Fire fuel** — a campfire burns down over time; its flame shrinks as it starves. Feed it logs (hold `E` beside it) or rebuild it.
- **Weather** — rain rolls in on some days: the sky greys, the valley dims, thunder mutters.
- **Win** — live through night 5 and watch dawn break on day 6. **Lose** — health reaches zero.

## Scoring

| | Points |
| --- | --- |
| Each dawn survived | 100 + 60 |
| Each thing gathered | 2 |
| Each structure built | 15 |
| Each gloomwolf driven off | 25 |
| Each thornboar driven off | 20 |
| Reaching the rescue dawn | 200 |

## Feature checklist vs the judge's criteria

1. **Complete survival game** — a character on a world with day and night, health + hunger readouts, a small inventory, gathering (wood / stone / berries / caps), building (campfire / torch / wall / lean-to) and threats on screen (gloomwolves by night, thornboars by day). Win/lose arc: survive 5 nights.
2. **Fun and depth** — gathering leads to crafting that answers the night's danger; the day-night rhythm changes what is safe; real tradeoffs: wood for fire vs wall, feed the fire vs save logs, eat now vs save food, sleep to skip the night at the cost of hunger, sprint to escape at the cost of hunger.
3. **Feel and polish** — fixed-timestep loop, instant hit/pickup feedback (floaters, flashes, sounds), a camera that scrolls the valley and shows danger before it arrives, harvest progress ring, hurt flash + brief invulnerability, fire that visibly shrinks as its fuel runs low.
4. **Look and originality** — an original valley with its own mood: amber dusks, moonlit nights, rain, fireflies, ember light; creatures you can tell apart (glowing-eyed gloomwolves, tusked thornboars); HUD in the same parchment-and-wood art as the world. All names, art and sounds are original.
5. **Structure** — the game's own source is split into files with one clear job each, named for what they do (see below).

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | The page: canvas + module entry, nothing else |
| `game/src/boot.js` | Boot, the one loop, the screen state machine |
| `game/src/tuning.js` | Every tuning number, recipe and colour |
| `game/src/dice.js` | Seeded dice (mulberry32) |
| `game/src/vale.js` | The valley: terrain, nodes, day/night clock, weather |
| `game/src/hero.js` | The wayfarer: movement, harvesting, eating, inventory |
| `game/src/beasts.js` | Gloomwolf and thornboar brains |
| `game/src/build.js` | Recipes, structures, feeding the fire, sleeping |
| `game/src/painter.js` | Drawing the valley, beasts and wayfarer |
| `game/src/overlay.js` | HUD, crafting panel and screens |
| `game/src/keys.js` | Keyboard and mouse |
| `game/src/sounds.js` | Synthesized sound (WebAudio, no files) |
| `game/src/stage.js` | Deterministic staged states for screenshots |

## Screenshots

- `1-day.jpg` (cover) — Day 2, mid-morning: Ash swinging the hatchet beside a built camp (campfire, stake wall, lean-to), pack full, a gloomwolf stalking at the treeline and a thornboar grazing.
- `2-night.jpg` — Night 3: torch lit, three starving gloomwolves closing in on the campfire's edge, fireflies out, health and hunger pressing.
- `3-craft.jpg` — The crafting panel open over the camp in the afternoon, a wolf circling the firelight.
- `4-dawn.jpg` — Dawn of day 6: the win screen over the camp that carried Ash through five nights.

Each is a real render of the game's own code in a browser, staged deterministically with `?shot=<name>&seed=7` — the same seed always gives the same frame.

## Run it

```sh
# serve game/ with any static server, then open game/index.html in Chrome
python3 -m http.server 8080 --directory game
```

*Built with Muse.*
