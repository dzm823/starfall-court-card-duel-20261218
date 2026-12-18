# ✦ Starfall Court — Duel of the Four Banners

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/dzm823/starfall-court-card-duel-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/dzm823/starfall-court-card-duel-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete, original duelling card game that plays offline in a desktop
browser from its own static files. Built for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

You are the Bannerlord, champion of the Fallen Star. Across the table sits
the Pale Regent, keeper of the Hollow Throne. Raise minions under four
banners — **Ember ◆**, **Tide ●**, **Grove ▲** and **Star ✦** — spend your
starlight crystals wisely, trade blows through Guard walls and Aegis
bubbles, and empty the Regent's life orb before yours goes dark.

## How it plays

- **Starlight economy**: gain a crystal each round (up to 8); they refill
  every turn. Every card's cost is the blue gem in its corner.
- **A real board**: up to five minions a side, each with readable attack ⚔
  and health ♥ orbs, banner colours and keyword tags. Minions attack the
  round after they arrive — **Swift** ones strike at once.
- **Keywords that interact**: **Guard** must be attacked first, **Aegis**
  swallows the first hit, **Venom** destroys whatever it wounds, **Leech**
  heals your hero, **Rally** battlecries raise the whole court's attack.
- **Spells with targets**: bolts, mending tides, grove blessings, a
  starfall barrage and court decrees — click the card, then its victim.
- **A readable opponent**: the Regent plays its biggest affordable cards,
  hides behind Guards, bolts your most dangerous minion, barrages wide
  boards, heals when hurt and races your face when it smells lethal. Its
  hand, deck, starlight and every move are on the table and in the log.
- **Three difficulties** (Squire / Regent / Nightmare), fatigue when a deck
  runs dry, armor, a running score, and a win/loss ceremony with duel
  statistics and a persistent local record.
- **Feel**: cards lift and glow when playable, minions arrive with a bounce,
  damage floats off the wounded, the screen announces each round, and every
  sound — draws, summons, clashes, fanfares — is synthesized with WebAudio.
  No audio or image files anywhere.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Click a glowing card to play it; click a READY minion, then a target |
| `1`–`7` | Pick a card from hand |
| `←` `→` + Enter | Cycle legal targets and confirm |
| Space | End turn |
| Esc | Cancel selection |
| `M` | Mute |
| `R` | Rematch after the duel |

## Run it

Open `game/index.html` in a desktop browser — that is all. No build step,
no network requests, no external assets: card art is type and gradients,
sound is oscillators. Add `?shot=battle` (or `victory` / `defeat`) to see
a staged mid-duel tableau, the same position used for the screenshots.

The hand-in program is `main.ts` (Node 22.18+): it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
kit's `buildDossier`. Rehearse it with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — title screen, battle table, help and end overlays
- `game/style.css` — midnight-court theme, card faces, table, animations
- `game/src/cards.js` — the four banners, keyword glossary, full card pool, decks
- `game/src/engine.js` — pure rules: turns, combat, spells, fatigue, the Regent's AI
- `game/src/render.js` — card faces, board minions, card backs, mana crystals
- `game/src/audio.js` — WebAudio-synthesized sound effects
- `game/src/main.js` — input, keyboard play, animated AI turns, ceremonies
- `screenshots/` — real renders of the game in play
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `main.ts` — the hand-in program

MIT licensed; see `LICENSE`.
