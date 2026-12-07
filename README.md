# Ember Derby — Harbor Lights Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Hasanrdp/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Hasanrdp/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Five-a-side soccer under the floodlights, played in a desktop browser from
static files with no network request. You are the **Ember Foxes** (orange)
against the **Harbor Gulls** (teal) in a 2:00 Harbor Lights Cup derby: pass,
sprint, shoot, and beat the keeper before the full-time whistle.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrows** — move the ringed player (auto-switches to whoever is
  nearest the ball)
- **Hold SPACE, release** — charge and shoot at goal (aim with your movement)
- **X** — pass to the best-placed teammate
- **Click the pitch** — pass there when you have the ball, or send your
  player running there when you don't
- **SHIFT** — sprint (drains stamina, shown under your player and bottom left)
- **P** pause · **M** mute · **R** restart

## What's in the game

- A full match: kickoff, a 2:00 clock, goals with a banner, confetti and a
  roaring crowd, and a full-time screen with scorers and match stats.
- Depth that rewards building a move: passing lanes, pressing defenders who
  tackle the carrier, stamina that punishes endless sprinting, and a
  goalkeeper who tracks the ball and dives at shots.
- Feel: shots that rise, passes that travel, a ball that reads at speed, and
  synthesised sounds (kick, whistle, crowd) made with Web Audio — no audio
  files, no network.
- An original night-match look: striped pitch, marked boxes, floodlit stands
  full of crowd dots that jump when a goal goes in.

## Layout

- `game/index.html` — the page; `game/src/main.js` boots it.
- `game/src/config.js` — pitch, teams, formations and tuning.
- `game/src/random.js` — the seeded RNG that keeps matches deterministic.
- `game/src/input.js` — keyboard and mouse.
- `game/src/physics.js` — ball and player movement, tackles, goal lines.
- `game/src/ai.js` — team shape, pressing, goalkeeping, carrier decisions.
- `game/src/game.js` — the match state machine and screenshot staging.
- `game/src/render.js` — stands, pitch, players, HUD, banners and screens.
- `game/src/audio.js` — synthesised match sounds.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — real renders of this game's own code, staged with
  `?shot=menu|play|goal|fulltime` (see `shots.json`).

## Entry

Built for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600)
(`best-soccer-game-20261207-1600`). MIT licensed.
