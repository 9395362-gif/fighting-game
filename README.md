# Lantern Clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/9395362-gif/fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/9395362-gif/fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original two-player rooftop fighting game built with plain HTML5 Canvas 2D and synthesized WebAudio. Pit **Ember** (slim flame-dancer with fast strikes and Lantern Fireballs) against **Gale** (broad storm-monk with commanding reach and Squall Crescents) in local 2-player versus or against a tactical CPU opponent.

## Features

- **Original cast & stage**: Ember vs Gale on a lantern-lit dusk rooftop overlooking a moonlit city skyline, rendered entirely in procedural Canvas 2D with WebAudio SFX and pentatonic music.
- **Crisp fighting-game mechanics**: Frame-timed jab, heavy strike, knockdown sweep, and meter-powered special projectiles, plus input buffering, directional guard with chip damage, hitstop freeze frames, hit sparks, screen shake, corner pushback transfer, projectile clashes, and KO slow-motion.
- **Full match flow**: Title/VS screen with 2P Local / VS CPU toggle, round intros, 60-second timer, best-of-3 round pips, and instant rematch (`R` or click).

## Controls

| Action | P1 (Ember) | P2 (Gale) |
| --- | --- | --- |
| Move | `A` / `D` | `Left` / `Right` |
| Jump | `W` | `Up` |
| Block (hold) | `S` | `Down` |
| Jab | `F` | `,` |
| Heavy | `G` | `.` |
| Sweep (knockdown) | `H` | `/` |
| Special (35 meter) | `T` | `'` or `Right Shift` |

Press `M` (or click `SFX: ON`) to toggle audio, `Enter`/`Space` to start from the title screen, and `R` to rematch.

## Run Locally

```bash
node serve.ts
```

Then open `http://localhost:8080` in a desktop browser.

## Build Output Locally

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
