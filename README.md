# Emberhedge — a lantern-lit hedge labyrinth

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/cocolats18-svg/best-maze-game-20261212-1200-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/cocolats18-svg/best-maze-game-20261212-1200-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

You are the lantern keeper of a hedge labyrinth at dusk. Five gardens stand
between you and the open moon — The Front Hedge, Twilight Rows, The Moth
Garden, Nightshade Walks and The Moon Gate Deep — each one larger, darker
and more tangled than the last.

In every garden the way out is the **Moon Gate**, a silver arch of swirling
moonlight, marked on your map from the first step. But it is chained shut.
The **Moon Key** lies hidden in a far dead end, a proper detour from the
gate, and only carrying it there will open the way. Along the paths drift
**ember motes** worth gathering, and your **explorer's map fills in as you
walk**, so the hedge slowly gives up its shape. Every run is **timed** and
every **step counted**, against a par time and the shortest possible route.

## How to play

- **Arrow keys / WASD** — walk the paths (hold to keep walking, diagonals work)
- **Click or drag** — mark a path on the ground and the keeper follows it;
  pressing a movement key takes the reins back
- **P / Esc** — pause · **R** — restart the garden · **M** — mute
- **Enter / Space** — confirm on title and clear screens

Gather embers (+100), fetch the Moon Key (+250), slip through the gate
(+500, plus a time bonus for beating par). Clear all five gardens for a
final rank, from Lantern Keeper up to Keeper of the First Lantern.

## About the build

- Pure static files, no build step, no network requests, no libraries:
  `game/index.html` plus ES modules under `game/src/` (config, seeded
  random, maze generation, input, generated WebAudio sound, canvas
  rendering, screenshot staging, game state).
- Gardens are procedurally grown from a seed (recursive-backtracker carving
  with a light "braid" so paths loop), so `?seed=N` replays a particular
  hedge. `?shot=start|play|end&seed=N` stages the deterministic scenes in
  `screenshots/`, walked there by an autopilot along true shortest paths.
- Sound is generated live with WebAudio — pentatonic ember plucks, a key
  chime, a gate harp figure, and a hushed evening pad. No audio files.
- Serve it locally with `node serve.ts`, then open http://localhost:8080.
  `main.ts` (Node 22) is the entry program: it copies `game/` and
  `screenshots/` to `/output` and writes the dossier with the vendored
  make.fun library in `vendor/makefun-game.ts`.

## Screenshots

| | |
|---|---|
| ![Title](screenshots/1-start.jpg) | The title over the first garden, fully grown. |
| ![Mid-walk](screenshots/2-play.jpg) | Twilight Rows mid-walk: key in hand, map half-filled, path marked to the gate. |
| ![Out under the open moon](screenshots/3-end.jpg) | All five gardens cleared — final time, steps, embers and rank. |

## License

MIT — see [LICENSE](LICENSE).
