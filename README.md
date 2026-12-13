# LANTERN TIDE — The Dusk Angler's Ledger

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/nazarakaylaa-jpg/lantern-tide/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/nazarakaylaa-jpg/lantern-tide/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)


An original fishing game that plays offline in a desktop browser from its
own static files. You fish a lantern-lit lagoon at dusk: aim with the
mouse, hold Space (or the mouse) to charge a cast, release to throw,
click the instant the "!" appears, then hold to reel while keeping line
tension in the green zone — red snaps the line, slack lets the fish go.

Twelve original species swim the cross-section lagoon, from Dusk Minnows
in the shallows to The Tidewyrm in the deep. Every catch is weighed,
measured and priced in the angler's ledger; sell the creel and spend the
coins in the tackle shop (bait, rod and line upgrades with real effects).
Each day is three minutes of dusk with a coin target that grows nightly.

Keys: mouse aim · Space/mouse cast, strike and reel · L ledger & shop ·
H help · M mute · P pause · X reel in · Esc close.

## Run

Serve the `game/` folder with any static HTTP server and open
`game/index.html`, or:

    python3 -m http.server --directory game 8080

No build step, no network requests, no external assets: art is canvas,
sound is procedural WebAudio.

## Layout

- `main.ts` — Node 22 entry that copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `game/src/` — config, rng, species, world (simulation), render,
  input, audio, shots (deterministic screenshot staging), main.
- `screenshots/` — real renders of the game (`shots.json` lists queries).

MIT licensed; see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=n57c1zpm&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
