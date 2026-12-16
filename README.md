# The Night Librarian — Steal Back 432 Burned Letters Across 36 Nights, 12 Guard Types, 8 Endings

[![make.fun](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/naipi11/stealth-game/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/naipi11/stealth-game/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)

The Censor-General burned 432 love letters, confessions and last words in
the Grand Library's furnace court. You are the night librarian who
catalogued them. Across **36 nights** you slip past **12 guard types**,
steal each night's sealed bundle and reach the dawn door unseen. Get
caught, and the letters burn twice.

**36 nights · 432 letters · 12 guard types · 8 tools · 8 endings ·
108 stars · 4 modes · 306 guard posts · zero image files** — every shelf,
cone and envelope is drawn in code, offline, in one static folder.

![Cover](screenshots/1-cover.jpg)

## The theft

Each night: steal the glowing **sealed bundle**, gather up to **12 loose
letters** (each with a real author, rescued by name), and escape through
the **EXIT** door. Vision cones are ray-cast — shelves bite notches out of
what a guard can see. Detection is a meter, not a switch: a glimpse raises
suspicion (?), a full stare raises the alarm (!), and breaking line of
sight lets it cool. Ferns and shadow pools hide you; lamp light and the
bright rug expose you; sprinting is loud.

## 12 guard types

| Guard | Rule | Guard | Rule |
|-------|------|-------|------|
| Patrol | fixed round, learn it | Listener | nearly blind, hears a sprint across the wing |
| Sentry | stationary lighthouse sweep | Captain | shouts — nearby guards learn where you are |
| Lantern Keeper | its lantern burns away shadow | Twin Wardens | alert one, both come |
| Ash Hound | smells you through shelves | Sleepy Porter | nods off 4s in every 11 |
| Glass Eye | wall camera, instant alarm | Inspector | sees through disguises up close |
| Moth Drone | flies over shelves | Catalogue Wraith | drifts through shelves |

## 8 tools (keys 1–8)

Pebble (click to throw a distraction) · Smoke Bomb · Porter Coat disguise ·
Lamp Snuffer · Lockpick (grilles & chests) · Mirror Shard flash ·
Decoy Letter · Moonstep through shadow. Chests refill charges.

## 36 nights, 6 wings, 432 letters

Ashen Reading Room → Cartographers Gallery → Botanical Annex → Clockwork
Stacks → Drowned Archive → Furnace Court, six nights each, guards growing
3 → 14 a night, a new guard type every three nights. The ledger screen
lists all 36 nights with letters, stars and par times; the HUD always
shows `✉ x/432 letters saved`.

## 4 modes, 8 endings

**36 Nights** campaign · **Daily Ashes** seeded wing · **Ghost** (one full
stare ends the night) · **Endless Patrol**. Eight endings from *Ash and
Silence* to *Dawn, Unburned* (all 432 letters, 108 stars), decided by
letters saved, times spotted and stars. S/A/B/C grade and 3 stars a night:
escape, escape unseen, save all 12 letters.

## How it plays

- **WASD / arrows** move · **C** sneak (slow, quiet, harder to see) ·
  **Shift** sprint (fast, loud — guards investigate the noise)
- **Mouse click** throws a pebble at the reticle · **right-click** smoke ·
  **1–8** tools · **E** lockpick · **P** pause · **R** restart · **M** mute
- WebAudio-synthesised sound: paper rustles that climb a pentatonic scale
  as the bundle fills, alarm pulses as the eye fills, a night-library pad.
- Progress, stars and letters persist between visits.

## Screenshots

1. `1-cover.jpg` — Night 33, Furnace Court: ray-cast vision cones, ferns,
   sealed bundle, exit, 391/432 letters in the HUD.
2. `2-nights.jpg` — the 36-night ledger: six wings, 12 letters a night.
3. `3-codex.jpg` — 12 guard types, 8 tools, 8 endings.
4. `4-victory.jpg` — dawn on Night 36: S grade, 432/432, rescued authors.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # http://localhost:8080
# hand-in check:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/data.js` (36 nights, 12 guards, 8 tools,
8 endings, 432 authors), `world.js` (seeded wings, proven walkable),
`guards.js` (patrol / suspicion / chase brains), `render.js` (ray-cast
cones, lamplight, HUD), `screens.js` (ledger, codex, dawn), `audio.js`
(synthesised sound), `main.js` (state, input, tools). MIT licensed.
