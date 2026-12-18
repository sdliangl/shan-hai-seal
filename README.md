# Shan Hai Seal 山海印 — Seal 72 mythic beasts or be sealed: chain the Five Elements across 45 nodes to face Zhulong

v2 visual rebuild: 72 painted beast portraits, ink-wash gilt backgrounds, cinnabar seal wheel — aligned to the original design shots. (v1.1: element colour-coded cards, bilingual labels, duel-first screenshots.)

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/competitions/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/sdliangl/shan-hai-seal/rank.svg)](https://make.fun/competitions/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/sdliangl/shan-hai-seal/reward.svg)](https://make.fun/competitions/best-card-game-20261218-0000)

A complete, original card game that plays offline in a desktop browser from its own
static files. Built for the make.fun competition
[best-card-game-20261218-0000](https://make.fun/competitions/best-card-game-20261218-0000).

## The game

You are a beast-sealer climbing the Five Peaks （五岳）. Your deck is drawn from
**72 unique beasts of the Shan Hai Jing （山海经）** — Taotie, Qiongqi, Zhulong,
Nine-Tailed Fox, Kunpeng and 67 more — each with an element （金木水火土）, power,
cost, rarity, a skill, and a knowledge card quoting or paraphrasing the classic.

**The second verb is the seal （落印）.** Playing a card is only half a turn: after
every card you stamp one of five element seals on it.

- **Generating cycle （相生）** — wood feeds fire, fire feeds earth, earth feeds
  metal, metal feeds water, water feeds wood. Chaining generating seals builds a
  combo multiplier (×1.5 → ×2 → ×3).
- **Overcoming cycle （相克）** — a seal that overcomes your own beast backfires:
  you take the damage and the combo breaks. Seal choice is a real decision
  every turn, not decoration.

## What is inside

- **72 beast cards**, balanced across the five elements, each with a knowledge
  card in the codex — play and learn the Shan Hai Jing as you go.
- **Five Peaks campaign: 45 nodes** across Taishan, Huashan, Hengshan (south),
  Hengshan (north) and Songshan.
- **6 named opponents + the Zhulong （烛龙） boss** at the final node.
- **18 talismans （护符）** and **12 chance encounters （奇遇）** between nodes.
- **Copper, renown and 5 ranks** — from apprentice （学徒） to grand master
  （一代宗师） — with progress saved in localStorage.
- Title screen, duel table with both hands and HP bars, win and loss screens,
  campaign map and codex, all shown in `screenshots/`.

## Run it

Open `game/index.html` in a desktop browser (or `node serve.ts`, then
http://localhost:8080). No network request, no build step, keyboard and mouse.

Hand in with `node main.ts` (copies `game/` and `screenshots/` to the output
directory and writes `dossier.json`).

## License

MIT. Beast portraits and backgrounds are original AI-generated art made for
this entry; beast lore is from the public-domain Shan Hai Jing.
