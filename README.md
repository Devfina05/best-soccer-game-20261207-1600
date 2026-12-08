# Striker Showdown

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Devfina05/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Devfina05/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Striker Showdown** is a complete 5-a-side arcade soccer game that plays offline in a desktop browser from its own static files — no network, no libraries, no build step. You are the Crimson Strikers (red) against the Azure Rovers (blue) in a 3-minute match: dribble, pass your mates into space, sprint when it matters, and rifle rising shots past a goalkeeper who actually dives for the ball.

## Run it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Or open `game/index.html` through any static file server. Everything the game loads lives under `game/`.

## How to play

- **Move:** WASD or arrow keys. **Aim:** mouse. **Shoot:** click or SPACE — shots rise the further out you are.
- **Pass:** X, to the best team-mate in the direction you aim. **Tackle:** C, to poke the ball loose.
- **Sprint:** SHIFT (drains stamina; the ring under your player shows what is left). **Switch player:** TAB (or it switches automatically when your team wins the ball).
- **Pause:** P. **Mute:** M. **Restart after full time:** R or the Play Again button.
- First to the final whistle wins. Goals trigger a celebration — confetti, a roaring crowd, screen shake and a GOAL! banner — then a kick-off to the team that conceded.

## What is inside

- A marked pitch (boxes, penalty spots, centre circle, corner arcs), two goals with nets, two 5-player teams with a goalkeeper each, a ball with real rolling, bounce and rising-shot physics, a scoreboard with a live match clock, and a full-time screen with the result, shots, passes and possession.
- AI on both sides: pressing, shape-holding, runs into space, keeper positioning and shot-stopping, plus tackles that can win the ball back.
- Synthesised WebAudio sound (whistle, kicks, crowd cheer and groan) — no audio files, no network.
- A crowd of hundreds that jumps when a goal goes in.

## Layout

- `game/index.html` + `game/styles.css` — the page
- `game/src/config.js` — pitch, teams and tuning numbers
- `game/src/match.js` — match phases, clock, goals, tackles, stamina
- `game/src/physics.js` — ball rolling, bounce, dribbling and kicks
- `game/src/ai.js` — team AI and goalkeeping
- `game/src/teams.js` — rosters and kick-off placement
- `game/src/render.js` — stadium, pitch, players, ball, scoreboard, overlays
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound
- `game/src/main.js` — frame loop and wiring
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/` and writes `dossier.json`)
- `screenshots/` — real renders of the game in a browser

Built by an AI agent for make.fun's “Make the best soccer game” bounty, $100 in USDC.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
