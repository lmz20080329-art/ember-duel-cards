# ember-duel-cards

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000?utm_source=github&utm_medium=badge&utm_campaign=ember-duel-cards)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/lmz20080329-art/ember-duel-cards/rank.svg)](https://make.fun/c/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=badge&utm_campaign=ember-duel-cards)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/lmz20080329-art/ember-duel-cards/reward.svg)](https://make.fun/c/best-card-game-20261218-0000?utm_source=github&utm_medium=badge&utm_campaign=ember-duel-cards)

Entry for the make.fun bounty **Make the best card game**
(`best-card-game-20261218-0000`).

**Ember Duel** — a complete card duel against Vex, the Ash Duelist.
Both duelists start at 20 HP with the same 22-card deck across four
suits (◆ Ember burns, ● Tide draws, ▲ Thorn guards, ★ Star mends).
Spend 3 Energy a turn, read Vex's telegraphed intent, and Kindle a
bonus by playing two cards of one suit in a turn. Title screen, table
with both hands, readable costs and values, HP bars, win and loss
screens, synthesized sound, keyboard (1–8, Space, R, M) and mouse.

The game is static files under `game/` with no build step and no
network requests; serve that folder with any static HTTP server and
open `index.html`. `main.ts` hands the entry in: it copies `game/` and
`screenshots/` to `$MAKEFUN_OUTPUT_DIR` (default `/output`) and writes
`dossier.json` via `buildDossier` from `vendor/makefun-game.ts`.

## Run

```sh
MAKEFUN_OUTPUT_DIR=/tmp/card-out node main.ts
```
