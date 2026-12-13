[![make.fun — best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Andy74453533/makefun-best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Andy74453533/makefun-best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Glasswater Ledger

One lake, one dock, one day of light — and every fish written down.

You fish Glasswater Lake from dawn to dusk. Each cast costs daylight, so the
day is a budget: dawn and dusk feed the best fish, midday belongs to the
bream, and a thermos of tea from the shop buys you 45 minutes past last
light. Every catch is weighed, logged in the catch ledger, and sold; coins
buy gear that genuinely changes the cast and the fight.

Entered in the make.fun bounty: https://make.fun/bounty/best-fishing-game-20261213-1200

## How to play

- **Pick a spot** — keys `1`–`4` or the tabs: Reed Shallows, Lily Pads,
  Fallen Tree, The Deep Hole. Each holds different species at different depths.
- **Cast** — aim with the mouse, hold Space/mouse to charge, release to cast.
  Wind gusts drift the lure; the dotted arc shows the push.
- **Work the depth** — `W`/`S` raise and sink the lure. Fish keep to their own
  depth band, feeding hour and favourite lure, so spot + time + depth + gear
  together decide who answers.
- **Read the bite** — nibbles dip the bobber and mean *wait*; striking at a
  nibble spooks the fish. The true bite slams the bobber under with a `!` —
  strike then, inside a window that depends on the species' temperament
  (a silver dace gives you a blink; a sun perch gives you a breath).
- **Fight by reading, not mashing** — hold to reel while the fish rests,
  release through its surge or the line tension parts it, and never rest
  while it shakes its head: slack line shakes the hook free. Watch the
  tension gauge, the fish's stamina, and the rod bend.
- **Sell and upgrade** — `B` opens the Tackle Ledger shop: rods (cast reach,
  tension tolerance), line (breaking strength), lures (worm, copper spinner,
  glow jig, pad frog — each fishes a depth and flatters different species),
  a landing net, and tea for extra daylight. `Q` cycles lures you own.
- **The day ends** at last light with a ledger summary: fish landed, species
  met, coins earned, best catch. Tomorrow the lake stocks rarer, heavier
  secrets — including the Glasswater Mooncarp, which only feeds at dusk,
  and Old Mossback in the deep hole.

Other keys: `L` catch log, `H` help, `M` mute, `P` pause, `R` fresh day.

Nine species, each drawn to look like itself — barred sun perch, red-finned
golden rudd, a toothed amber pike, an ember-spotted trout, a pale mooncarp
with a crescent mark — with synthesized sound throughout (cast whoosh,
bobber plip, bite ding, reel clicks, splashes, coin chime, dawn birdsong).
No audio or image files; everything is drawn and synthesized in code.

## Run it

Static files, no build step, no network. Serve `game/` with any static
server, or with the bundled one (Node 22):

```sh
node serve.ts        # http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` to the output and writes
`dossier.json` via the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged scenes of the real game (`?shot=cover|bite|shop|dusk&seed=20261213`,
listed in `shots.json`), rendered headlessly at 1280×800.

## Layout

- `game/index.html`, `game/styles.css` — page shell, one canvas.
- `game/src/species-and-spots.js` — catalogue: species, spots, lures, gear, palettes.
- `game/src/seeded-random.js` — deterministic RNG helpers.
- `game/src/synth-audio.js` — WebAudio synthesis and ambience.
- `game/src/input-controls.js` — mouse/keyboard intents.
- `game/src/lake-state.js` — day, clock, coins, catch log, shop, particles.
- `game/src/fish-behaviour.js` — stocking, patrols, lure attraction scoring.
- `game/src/cast-and-fight.js` — aim/charge/cast/wait/bite/fight state machine.
- `game/src/render-sky-and-water.js` — sky, light, water, scenery.
- `game/src/render-fish-and-angler.js` — species art, dock, angler, rod, line.
- `game/src/render-hud-and-panels.js` — HUD, gauges, log, shop, help, summary.
- `game/src/screenshot-scenes.js` — deterministic staged screenshot states.
- `game/src/main.js` — boot and frame loop.
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library, unchanged.
- `serve.ts` — local static server; `shots.json` — screenshot scenes.

MIT licensed — see `LICENSE`.
