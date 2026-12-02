[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Andy74453533/makefun-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Andy74453533/makefun-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# Nova Drift — Salvage Run

A 2D vertical arcade shooter built for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000). You fly the salvage skiff *Kestrel* through a neon asteroid drift: blast the scrap drones raining down, catch the salvage cells they drop, and chain kills into a combo multiplier — one hit resets it. Golden cores are worth 500 points but sweep past fast; armoured bulwarks shoot back from wave 3 on.

## How to play

- **Move** — arrow keys / WASD, or steer with the mouse
- **Fire** — hold SPACE, or hold the mouse button
- **Pause / mute / restart** — P, M, R

## Scoring

- **Drifter** 50 · **Weaver** 100 · **Bulwark** 200 · **Golden core** 500
- **Salvage cell** 25 (golden cells 100) — cells drift down and tug toward your skiff when close
- **Combo multiplier** — every 8 kills or catches without taking a hit raises the multiplier, up to x5; taking a hit resets it
- **Wave clear bonus** — 250 × wave number
- **Lives** — 3 skiffs, shown top-left; score top-centre; wave number top-right

## Run it

No build step, no network requests — every file the game loads sits under `game/`.

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots in `screenshots/` are real renders of the game (see `shots.json` for the staged scenes). `main.ts` hands the entry in: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

## Originality

All art is drawn in code on canvas, all sound is synthesised live with WebAudio, and every name is invented for this game. Nothing is copied from any commercial game.
