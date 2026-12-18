# Starfall Sigils

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Z66372/card-game-01/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Z66372/card-game-01/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A duelling card game beneath a falling sky, built for the
[make.fun](https://make.fun/bounty/best-card-game-20261218-0000)
"Make the best card game" bounty.

Summon sigil-bound creatures (Ember, Tide, Grove, Star, Void), spend
mana that grows each round, cast spells, and bring the Warden — the AI
opponent — to zero health before your own falls.

## Play

Open `game/index.html` in a desktop browser (fully offline, no network
requests), or serve it:

```sh
node serve.ts        # then open http://localhost:8080
```

Mouse: click glowing hand cards to play them, click a READY creature
then a target to attack, End Turn when done.
Keyboard: `1`–`8` play/select, `Enter` confirm target, `E` end turn,
`Esc` cancel, `H` help, `M` mute, `R` duel again.

Three difficulties (Casual / Adept / Warden), 32-card decks, keywords
GUARD / SWIFT / DRAIN / SURGE, a duel chronicle log, and synthesized
WebAudio sound — no audio or image assets, all art is CSS/SVG.

## Layout

- `game/` — the playable static game (`index.html` + `src/` modules:
  `cards.js` card pool, `engine.js` rules + Warden AI, `render.js`
  table rendering, `audio.js` synthesized sound, `main.js` input/flow)
- `screenshots/` — title, duel table, victory and defeat screens
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

MIT licensed; see `LICENSE`.
