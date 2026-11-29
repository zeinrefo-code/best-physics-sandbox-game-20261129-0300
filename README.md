# Wreck Yard — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zeinrefo-code/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zeinrefo-code/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox that runs offline in a desktop browser from static
files — no library, no network requests, all art drawn in code, all sounds
synthesized with WebAudio.

## Play

Serve it and open http://localhost:8080:

```sh
node serve.ts
```

Or open `game/index.html` from any static server. Mouse + keyboard.

## The game

You run a demolition yard at dusk. A crane swings a wrecking ball, a launch
ramp waits on the left, and a high platform holds three TARGET crates.

- **Build** with the bottom toolbar (keys 1–7): Grab, Box, Plank, Ball,
  Wheel (spawns a drivable car), Barrel, Erase. Pick a material — Wood,
  Metal, Stone — then click to spawn or drag to lay a trail.
- **Smash**: grab the wrecking ball and fling it, drive the car with A/D,
  or click a barrel to light its fuse and watch it blow a tower apart.
- **Challenges**: Sky High (stack a tower up to the star), Knockdown (knock
  all 3 TARGET crates off the high platform), or Free Build. Score grows
  with your tallest tower and every crate toppled.
- **Keys**: A/D drive · G gravity · H earthquake (Shake!) · Space pause ·
  C clear · R reset challenge · M mute.

## Physics

A Verlet position-based engine written for this game (`game/src/physics.js`):
every solid is point particles held by distance constraints — boxes are 4
corner particles plus 2 diagonals, planks are 3 particles in a line, the
wrecking ball hangs from a 9-link chain, the car is a chassis plank with two
wheel balls. Particles collide with each other and with the yard (ground,
walls, platform, ramp); barrels explode with a radial impulse, smoke and
sparks.

## Layout

- `game/index.html` — the page; `game/src/main.js` — loop & staged shots
- `game/src/config.js` — tuning · `rng.js` — seeded RNG · `physics.js` — engine
- `game/src/audio.js` — synthesized sounds · `input.js` — mouse/keyboard
- `game/src/world.js` — tools, spawning, challenges, scoring
- `game/src/render.js` — all art, HUD, toolbar · `game/src/shots.js` — staged scenes
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `serve.ts` — tiny static server on :8080 · `shots.json` — the 4 screenshots

## License

MIT — see `LICENSE`.
