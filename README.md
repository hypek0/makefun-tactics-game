# Emberfall Tactics

[![Competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=bounty)
[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hypek0/makefun-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=bounty)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hypek0/makefun-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=bounty)

Every wraith shows its target. In Emberfall Tactics, 4 heroes hold 1 Ember
Shrine through 3 waves on a seeded 10×8 battlefield, each wraith wearing
an intent badge naming the hero or shrine it strikes next. Damage forecasts
show hit and crit chance before you commit, forest cover, high ground and
flanking shift the odds, and permadeath means a fallen hero never gets back up.

![Emberfall Tactics mid-battle](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in desktop Chrome (it plays straight from `file://`),
or serve it locally:

```sh
node serve.ts   # then open the printed address
```

Add `?seed=YOURS` to the address for a different battlefield; the same seed
always builds the same map.

## How it plays

- **Heroes:** Bram the Knight (Shield Slam stuns every adjacent wraith),
  Sera the Archer (Ember Volley hits everything at range 2–3), Pyra the
  Pyromancer (Cinder Blast, a 12-damage 3×3 explosion), and Mira the
  Cleric (Mending Light heals an ally for 15). Abilities run on cooldowns.
- **Each turn** every hero may move once and act once. Blue tiles are move
  range, red tiles are attack range; hovering a wraith shows a damage
  forecast with hit chance, crit chance and every modifier explained.
- **Terrain matters:** ashwood forest gives cover (−20% to be hit), high
  ground adds +2 damage and +1 range, blackwater and broken walls block
  movement. Flanking a wraith adds +2 damage.
- **Enemies telegraph intent:** every wraith wears a badge naming its next
  target — a hero, or the shrine itself. Brutes soak damage, spitters shoot
  from range 2, and the Ashlord's blows splash neighbouring heroes.
- **The siege tightens:** from round 13 the wraiths gain +1 attack every
  four rounds, so turtling forever is not a plan.
- **Win** by destroying all three waves; **lose** if the shrine's HP hits
  zero or every hero falls. The end screen tallies rounds, kills, damage,
  shrine HP and heroes standing.

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Select hero / move / attack / aim ability |
| Arrow keys + Enter | Move the cursor and confirm (mirrors the mouse) |
| Tab | Cycle to the next hero who can still act |
| Q | Use the selected hero's ability |
| W | Wait (hold position) |
| Space | End turn |
| Esc | Cancel / deselect |
| M | Mute sound |
| R | Restart on the same seed |

Sound is synthesised live with WebAudio oscillators — there are no audio
files, fonts, images or network requests anywhere in the game.

## Structure

The source is split into single-job files under `game/src/`:

- `rng.js` — seeded randomness from the seed text
- `maps.js` — the 10×8 grid, terrain rules and seeded map generation
- `units.js` — hero/enemy templates and the three waves
- `state.js` — pure rules: reach, forecasts, hit resolution, win/lose
- `combat.js` — hero attacks and the four signature abilities
- `ai.js` — wraith intent/targeting plus a hero auto-player for balance sims
- `art.js` — hand-drawn canvas terrain and unit silhouettes
- `render.js` — board, overlays, side panel, banners and end screens
- `input.js` — mouse and keyboard
- `audio.js` — WebAudio synth effects
- `shots.js` — deterministic staged states behind `?shot=cover|move|ability|victory`
- `main.js` — boot and turn flow

`sim.mjs` runs headless balance simulations of the pure rules across seeds.
`main.ts` stages `game/` and `screenshots/` into the output folder and
writes the make.fun dossier; `vendor/makefun-game.ts` is the kit library.

## License

MIT — see [LICENSE](LICENSE).
