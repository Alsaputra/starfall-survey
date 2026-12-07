# Starfall Survey — The Veil Expanse

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Alsaputra/starfall-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Alsaputra/starfall-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Entry for the [Make the best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun.

A complete, original space exploration game for the make.fun
"Make the best space exploration game" bounty. It plays offline in a desktop
browser from its own static files: no network request, no library, no build step.

## The game

You fly the survey skiff **Kestrel** through the Veil Expanse, a procedurally
generated sector of seven worlds. Survey all seven — fly close and hold **E** to
run the scan — then dock at Waystation Halcyon before the mission clock runs
out. Thrust burns fuel, and every surveyed world pays helium-3 back, so every
route is a decision. Asteroids cost hull. Helium-3 canisters and xenocrystal
shards drift between the worlds for the careful pilot.

- **Ship**: inertia flight — steer, thrust, retrobrake, drift.
- **Fuel and time**: the mission clock and the fuel gauge make a route a decision.
- **Discoveries change the next move**: each surveyed world pays fuel and opens
  the way home; the log records every find.
- **Feel**: thrust flame and particles, a scan ring that answers, a discovery
  banner and chime, a hull alarm.
- **Sound**: synthesized live with WebAudio (thrust rumble, scan pings, discovery
  chime). `M` mutes. No audio files.

## Controls

| Key | Action |
| --- | ------ |
| ← → / A D | Steer |
| ↑ / W | Thrust |
| ↓ / S | Retrobrake |
| E | Hold to scan a nearby world |
| Hold mouse | Fly toward the pointer (and scan) |
| P / Esc | Pause |
| M | Mute |
| Space / click | Launch, restart |

## Play it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

or open `game/index.html` through any static server. `?seed=N` fixes the
sector; `?shot=start|play|survey|end&seed=N` stages a screenshot scene.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the kit's
  `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `game/index.html` — the page and the DOM interface.
- `game/src/config.js` — tuning, palette, the seven worlds.
- `game/src/random.js` — seeded random (the sector is repeatable).
- `game/src/world.js` — the simulation: physics, scan, pods, hazards, log.
- `game/src/render.js` — everything painted on canvas.
- `game/src/hud.js` — the DOM interface: gauges, log, banner, overlays.
- `game/src/input.js` — keyboard and pointer.
- `game/src/audio.js` — synthesized WebAudio sound.
- `game/src/shots.js` — the screenshot scenes and their autopilot.
- `game/src/main.js` — boot and the game loop.
- `screenshots/` — 4 real renders of the game's own code.
- `shots.json` — the four screenshot scenes.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
