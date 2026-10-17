# Briefing: Redesign the Hot Potato Map (for Codex)

Goal: the current Hot Potato arena looks flat and ugly. Rebuild the **map visuals**
(and, if you judge it necessary, the map data model inside the engine) so the arena
has real depth — **not plain flat 2D**. Pseudo-3D is explicitly welcome.

You own: `public/potatoRenderer.js` (rewrite freely) and `public/potato.js`
(map data / layout only). Keep the rest of the project untouched.

## 1. What the game is right now

Hot Potato is a 2–8 player chase game. A bomb with a **global 20-second fuse**
(visible in a top banner) rides one player; the holder runs **faster** (4.3 vs 3.4)
and can **pass** the bomb to the nearest slime within 1.6 tiles (`E` / PASS button).
Passing never resets the fuse. When it explodes the holder is eliminated and a fresh
bomb lands on a random survivor immediately. Space **jumps** (0.48s hop) and the hop
**clears walls/crates**. Round length = (players−1)×20s. Last slime standing wins.

## 2. Non-negotiable interfaces (do NOT break these)

`public/app.js` wires the game like this:

```js
const renderers={skywalker:new SkyRenderer(canvas),potato:new PotatoRenderer(canvas)};
renderers[gameId].draw(display, me, now/1000, isPreview, isOnline, spectateId);
```

So `public/potatoRenderer.js` must keep exporting:

```js
export class Renderer {
  constructor(canvas)         // 960x640 2D context, set imageSmoothingEnabled=false
  draw(g, me, clock, preview=false, online=false, followId=null)
}
```

`server.js` imports `{createGame, createPlayer, step, COLORS}` from `potato.js`.
`test/potato.test.js` imports `{createGame, createPlayer, step, wallAt, RULES}`.
Keep **all of these exports and their behavior**. `server.js` must stay untouched —
the whole game state is JSON-serialized and broadcast, so **no functions, Images,
DOM nodes or circular references in the game state**. Positions stay in tile units.

The slime, hats and fall effect come from `renderer.js` — reuse them:

```js
import {cameraFor, fallTrail, sprite, hatImage} from './renderer.js';
sprite(c,x,y,COLORS[color],scale,face,walk,ghost,hatImage(hat));  // keep pixel slime + hats identical
```

`cameraFor(g,me,size,vw,vh,margin,followId)` gives you the follow camera; the renderer
lerps toward it (`k=dt*6`), 2× zoom while playing, full-map fit when `preview`.
Keep that behavior (players must be able to read the chase). Keep the bomb icon on
the holder (flash when ≤3s), the top-center `BOMB · name · 20s` banner, the
`SPACE = JUMP OVER THINGS · E = PASS` hint, and the falling/spectating visuals.

**The whole game is pixel art** (`imageSmoothingEnabled=false`). Pseudo-3D must stay
pixel-styled — hand-drawn side faces, depth shading, drop shadows — not smooth 3D.
The party screen / shell around the canvas is light blue and white; SkyWalker uses a
blue sky + green tiles, so **make Hot Potato clearly its own world**.

## 3. What "not flat 2D" can mean here (pick one, or combine)

The gameplay is top-down movement on a tile grid — keep controls intuitive:

1. **Layered elevation** (lowest risk): several height levels per tile, each level
   drawn with a visible cliff side face (south + east), cast shadows onto lower
   levels, bridges/ramps connecting floors. Readable and cheap.
2. **2.5D billboard walls**: walls/crates drawn with a strong vertical face and a
   top face, like a top-down fake-3D beat 'em up. Good for "rooms" and corridors.
3. **Full isometric-ish projection** (highest risk): allowed only if you keep
   WASD/jump/pass feeling natural and `cameraFor`-style follow intact; you must
   keep the existing tests green or rewrite them with clear justification.

Suggested themes (pick any, or propose one): sunset desert bazaar, lava volcano
fortress, candy town, ice palace, jungle ruins. Whatever you pick must keep:
obstacles obvious, the raised area obviously higher, the holder/bomb instantly
readable, and mobile-legible at 2× zoom.

## 4. Engine map changes (only if needed)

Current model in `potato.js`:

```js
g.walls[y][x]          // booleans, blocks grounded movement
g.plateau={x0:6,y0:4,x1:10,y1:8}   // raised region, 4 stair openings
```

You may replace this with heights (`g.h[y][x]` ints), zones, decorations etc.,
provided:

- `wallAt(g,x,y)` stays (tests + step() use it),
- gameplay rules stay identical: 20s non-resetting fuse, immediate re-deal after an
  explosion, 1s pass cooldown on **both** slimes, holder speed 4.3, jump 0.48 with
  wall-crossing + snap-back, (players−1)×20s duration, `awardPoints` scoring,
- spawn points stay on open tiles,
- all state stays JSON-serializable.

## 5. Files

| File | Rule |
|---|---|
| `public/potatoRenderer.js` | **Rewrite freely** |
| `public/potato.js` | Map data / layout only; keep exports + gameplay |
| `test/potato.test.js` | Keep green; extend for the new map if you change the model |
| `server.js`, `app.js`, `engine.js`, `renderer.js`, `test/server.test.js` | **Do not touch** (if you truly need a small app.js hook, describe it in your reply instead of editing) |

## 6. Acceptance checklist

- [ ] `node --check public/potato.js public/potatoRenderer.js` clean
- [ ] `npm test` — all tests pass (currently 44 tests; the one skipped is an opt-in
      server integration test, expected)
- [ ] Restart the server (`npm start`, port 4173) and play Hot Potato solo:
      countdown → bomb dealt → chase/pass/jump all feel right on the new map
- [ ] Elevation/height differences are obvious at a glance; obstacles don't blend
      into the floor; not visually confused with SkyWalker
- [ ] Mobile: joystick + JUMP + PASS buttons still work; canvas fits landscape
- [ ] Submit 1–2 screenshots (in-play and lobby preview)

## 7. Quick verification loop (no browser needed)

```sh
cd PartyGame
node --check public/potato.js && node --check public/potatoRenderer.js
npm test
# engine changed? restart the server so it imports the new file:
pkill -f "node server.js"; npm start   # then open http://localhost:4173
```

Ask the owner for a screenshot review before pushing.
