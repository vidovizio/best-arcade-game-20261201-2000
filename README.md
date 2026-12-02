# STARSHARD ARCADE

Original 2D top-down arcade game built for the make.fun "Best Arcade Game" bounty. No build step, no external assets — all graphics drawn with Canvas 2D, all audio synthesized with WebAudio.

## Gameplay

You pilot the **Kestrel** fighter at the bottom of the screen. Waves of crystal **Shards** fall from above in increasingly complex patterns. Shoot them with mouse click or Space. Shards that reach the bottom cost a life. Catch golden **Star Shards** for +500 points and a 2× score multiplier for 10 seconds. Close-range kills award 2× points.

**Controls**
- **WASD / Arrow keys** — move
- **Mouse** — aim
- **Click / Space** — fire
- **P / Esc** — pause
- **R** — instant restart (after game over)

## How to Run

Open `game/index.html` directly in a browser, or serve the folder:

```bash
node serve.ts --port 8080
# then open http://localhost:8080
```

## Build

```bash
node main.ts
# Output written to MAKEFUN_OUTPUT_DIR (dossier.json + game/ + screenshots/)
```

---

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/vidovizio/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/vidovizio/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
