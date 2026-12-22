# Saffron Caravan Kart — 4 tracks · 8 racers · 9 items · 3 cups

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mazireal/saffron-caravan-kart-20261222/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mazireal/saffron-caravan-kart-20261222/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

A caravan of spice traders races tea-carts and pomegranate wagons across Persia.
Drift the sweepers, roll comeback items, find every shortcut, cross first.

## The game

- **4 tracks, 3 laps each** — Saffron Fields of Qaen, Caspian Citrus Groves,
  Yazd Windcatcher Alleys, Tabriz Bazaar Vaults. Each hides a named shortcut
  (dry riverbed, irrigation cut, qanat tunnel, carpet-hall cut).
- **8 racers** — you plus seven caravan rivals (ANAR, CHAI, SARA, PASHA, ROYA,
  KAVEH, NARENJ), each a distinct colour and silhouette, with named AI states
  you can read over their karts: CRUISE, CHASE, ITEM-HUNT, DEFEND, SHORTCUT, RECOVER.
- **9 items** — Saffron Boost, Pomegranate Bomb, Tea Shield, Rosewater Slick,
  Pistachio Shell, Flying Carpet, Barberry Barrage, Golden Samovar, Date Magnet.
  Rolls are position-weighted: the tail of the field gets the comeback items,
  the leader gets defence, so no race is decided on lap one.
- **3 cups** — Crocus, Caravan and Golden Samovar cups run 2–4 races with
  points (15-12-10-8-6-4-2-1).
- **Feel** — three-tier drift boost (blue → orange → violet), boost pads and
  flames, skid marks, drift smoke, one clean spin per hit, synthesised engine,
  santur-style plucked music and per-event sound cues. No audio files.

## Controls

| Key | Action |
|---|---|
| ↑ / W | accelerate |
| ↓ / S | brake · reverse |
| ← → / A D | steer |
| SPACE (hold in a turn) | drift — release for boost |
| E / ENTER / click | use item |
| R | back to track |
| P | pause |
| M | mute |

Mouse: click track/cup cards and START; hold left/right thirds to steer.

## Run

Static files, no build step, no network: serve `game/` with any static server
(`node serve.ts`, then http://localhost:8080) and play in desktop Chrome.

Source is split one job per file under `game/src/`: `config` (catalogue),
`track` (spline geometry), `kart` (physics), `ai` (named states), `items`,
`particles`, `sound`, `input`, `render`, `shots`, `main` (race direction).

Entered in the make.fun kart racer bounty:
https://make.fun/c/best-kart-racer-game-20261222-1600
