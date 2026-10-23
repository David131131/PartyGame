# Briefing: Build the Coin Dash mini-game (for Codex)

Goal: implement **Coin Dash — 金币冲刺** end-to-end (engine, renderer, integration,
tests) without touching the other three games. Work inside this repository only.
Zero npm dependencies, Node.js ≥ 22, no build step.

Read first: `DESIGN.md` §10 (the game outline), `HANDOFF.md` (current state and
conventions), and `public/potato.js` (the best template for the engine interface).

## 1. Game spec (the source of truth for this task)

One-liner: **grab coins from the central vault and bank them on your own colored
corner pad; the most coins banked in 90 seconds wins.**

| Rule | Value |
|---|---|
| Players | 2–8 (online rooms), solo practice = you + 3 bots |
| Arena | 17×13 courtyard for 2–5 players; one extra outer ring per player above five (reuse SkyWalker's scaling rule). No walls inside; the rim is decorative and solid at the outer edge |
| Vault | One fountain in the centre; every **2.5 s** it spits a coin; at most **6 loose coins** on the floor at a time |
| Coins | Walking within **0.55 tiles** of a loose coin picks it up. Carry cap **5** |
| Weight | Speed = **3.4 − 0.25 × carried**, floor **2.4** |
| Dash | `dash` input: **0.28 s** at **2.6×** speed, **2 s cooldown**. Dashing into a carrier (within 0.7 tiles at dash start/while dashing) knocks **up to 2** coins loose: they drop around the victim and become loose coins again (not banked) |
| Bank | Touching your own corner pad instantly banks every carried coin. Each player has their own pad, painted in their slime colour |
| Round | **90 s** hard stop. Placement by coins banked; ties share the better rank's points |
| Scoring | Use the shared place points from `engine.js` (`POINTS`) so a party stays balanced: 1st 10, 2nd 8, 3rd 6… Every player is "alive" (nobody is eliminated), so `engine.js`'s `awardPoints()` does **not** apply — write a small rank/points pass in `coin.js` instead |
| Winners | `g.winners` = ids of the top-scoring group (drives the result copy) |
| Bots | Head for the nearest loose coin while carrying < 3; otherwise run home to bank; dash at a nearby carrier when the cooldown allows |

Feel free to tune the numbers, but keep them in `RULES` and document any change in
the final reply.

## 2. Engine contract (same as every mini-game)

`public/coin.js` must export exactly:

```js
export {COLORS} from './engine.js';
export const RULES = Object.freeze({...});          // every tunable value
export function createPlayer(id, name, bot=false, color=null, hat=0) {...}
export function createGame(players) {...}           // full state, JSON-serialisable
export function step(g, dt, inputs={}) {...}        // server and solo both call this
```

- `inputs[id] = {x, y, jump, dash, action, interact}` — Coin Dash only needs
  `x/y` and `dash`; ignore the rest.
- Player objects: keep `id, name, bot, color, hat, alive:true, x, y, dx, dy, face,
  score, eliminatedAt:null` (the scoreboard and party scoring read these) and add
  your own fields (e.g. `carried`, `banked`, `dashCharges`, `dashLeft`, `dropCount`).
- `phase`: `'countdown'` (`time` from −3 to 0) → `'playing'` → `'ended'`; the
  server already freezes the round for the 5-second intro and the client already
  shows 3-2-1 for `countdown`.
- State must stay **plain data** (arrays/numbers/strings). No functions, Images,
  DOM nodes or class instances in `g`.
- Map scaling: copy the `starts[]` + ring-sizing approach from `public/engine.js`
  (`baseCols/baseRows`, +1 ring per player above the base count).

## 3. Renderer contract

`public/coinRenderer.js`:

```js
import {cameraFor, sprite, hatImage, fallTrail} from './renderer.js';
export class Renderer {
  constructor(canvas) { /* 960×640, imageSmoothingEnabled = false */ }
  draw(g, me, clock, preview=false, online=false, followId=null) {...}
}
```

- Reuse `cameraFor(g, me, size, 960, 640, 64, followId)` with a 2× follow camera
  while playing and a full-map fit when `preview` (same as `potatoRenderer.js`).
- Draw: warm stone courtyard, central fountain with a coin glow, loose coins as
  spinning pixel discs, the four corner pads in player colours, slimes via
  `sprite(...)` with their hats, a small coin-count tag above carriers, and a
  compact "BANKED n" row (or similar) so players can read the score.
- Keep the pixel look: no smoothing, integer-ish rectangles.

## 4. Integration checklist (all of these are required)

1. **Server** (`server.js`): import the engine and add it to the registry:
   `import * as coin from './public/coin.js';` → `ENGINES={...,coin}`; add
   `'/coin.js':'coin.js'` and `'/coinRenderer.js':'coinRenderer.js'` to the static
   asset map.
2. **Client** (`public/app.js`):
   - imports + `ENGINES`/`TITLES`/`renderers` entries (`coin` → `COIN DASH`)
   - `PICKABLE` array gains `'coin'`, `updateLineup` name map gains `'Coin Dash'`
   - solo menu: the button id `solo-coin` → `gameId='coin'; practice();`
   - practice subtitle + result copy for coin (e.g. "YOU BANKED THE MOST!")
   - `GAME_INTRO.coin = {name:'COIN DASH', bullets:[…]}` — max 4 short bullets,
     remember the 5-second read time
   - the DASH touch button already exists for Hot Potato; show/enable it for coin
     (`gameId==='coin'`), same for the `dash` input flag
3. **HTML** (`public/index.html`): host shelf gets a fourth selectable card
   (`select-coin`, canvas cover `coin-cover`), and the solo menu a
   `solo-coin` text button.
4. **Cover art** in `app.js`: draw a simple `coin-cover` (fountain + coins +
   corner pads) next to the existing covers.
5. **Tests** (`test/coin.test.js`): at least these cases —
   spawn cadence and the 6-coin cap; pickup range and carry cap 5; weight speed
   penalty (carrying 5 is slower than 0); dash knocks at most 2 coins loose and
   sets the cooldown; banking clears `carried` and raises `banked`; scoring order
   gives 1st place 10 points with ties sharing the better rank; the round ends at
   90 s with `winners` set; bots never leave the arena.

## 5. Constraints

- Do **not** change `engine.js`, `potato.js`, `colorRush.js`, the party flow
  (queue/ready/podium) or the intro/hold mechanics.
- Keep UI text in English; keep the pixel style.
- No new npm dependencies.
- `npm test` must be green (current baseline: 95 tests, 93 pass + 2 opt-in server
  tests skipped). Your new tests should bring the total up, all passing.
- Commit message: one English line.

## 6. Verification loop

```sh
cd PartyGame
node --check public/coin.js && node --check public/coinRenderer.js
npm test
# restart the server so the registry reloads, then play it:
pkill -f "node server.js"; HOST=0.0.0.0 npm start
# open http://localhost:4173 → SOLO GAMES → COIN DASH, and a hosted room with 2 tabs
DEMO_TEST_URL=http://localhost:4173 npm test   # full suite with the live server
```

## 7. Acceptance checklist

- [ ] `npm test` green, with the new `test/coin.test.js` cases passing
- [ ] Solo: COIN DASH runs with you + 3 bots; coins spawn, carrying slows you,
      DASH works and banks on your pad, the round ends after 90 s with a result card
- [ ] Online: two players in a room can play it; scores appear in the party
      scoreboard and feed the between-round standings
- [ ] Host shelf and SOLO menu both list Coin Dash
- [ ] 5-second intro bullets exist for Coin Dash and the countdown waits for them
- [ ] No regressions in SkyWalker / Hot Potato / Color Rush

Reply with: what you built, the final tuned `RULES` values, the test count, and one
screenshot of the solo round.
