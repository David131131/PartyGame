# Work Briefing for Codex — PartyGame

> Historical briefing: Tasks 1 and 2 below have been completed. For the current
> project state and next steps, read `HANDOFF.md` (updated 2026-10-21) and
> `DESIGN.md`. PeekaBoo has been dropped and the 3D rewrite was rejected — the
> plan is now Color Rush multiplayer, then Coin Dash (`DESIGN.md` §10). The old
> test counts, file map, and task-specific editing/commit restrictions below are
> retained as history, not the new handoff.

This document hands off the current state of the PartyGame project and defines
your next two tasks. Read it fully before editing anything.

## 1. Project context

PartyGame is a browser-based multiplayer party game (2–8 players, room-code join,
no login, no install). It targets the Handshake × OpenAI "Create a Multiplayer
Game" challenge (submit by 2026-10-31). Full design baseline lives in `DESIGN.md`
— read it; it is the source of truth for game design.

Stack: **zero npm dependencies**, Node.js >= 22, one plain HTTP server with SSE.
Frontend is DOM UI + Canvas 2D pixel-art rendering. No build step, no bundler.

## 2. How to run

```sh
cd "PartyGame"
npm start          # serves on http://localhost:4173
npm test           # unit tests: 9 pass, 1 skipped (integration, opt-in)
```

Pages:
- `/`      — SkyWalker game (the playable game)
- `/home`  — new home/enter screen (video intro → menu with Start/Rules/Quit)

## 3. Repo map (read before touching)

| File | Role | Notes |
|---|---|---|
| `server.js` | HTTP server + room/session logic, SSE broadcast | **Do not change** API routes, game state flow, or asset whitelist unless adding a new public asset (see §7) |
| `public/engine.js` | Pure game logic: `RULES`, `createPlayer`, `createGame`, `step(game,dt,inputs)`, bot AI | **Gameplay mechanics are frozen.** Do not modify rules/physics. It is also imported by tests |
| `public/renderer.js` | Canvas rendering: `Renderer` class, `sprite()` function, `cloud()` helper | **Your main workspace for both tasks** |
| `public/app.js` | Client glue: input capture, UI state, requestAnimationFrame loop, `Renderer.draw()` calls | Touch only if a renderer signature change forces it |
| `public/style.css` | SkyWalker page styling (dark arcade theme) | UI polish only |
| `public/index.html` | SkyWalker page markup | Text/labels only if needed |
| `public/home.html` | Home/enter screen (self-contained CSS+JS): video intro `enter-bg.mp4` → freeze frame `enter-freeze.webp`, title, Start/Rules/Quit buttons, BGM | **Do not break this page.** It is demo-ready and reviewed |
| `public/` assets | `home-bg.webp`, `title.webp`, `buttons/*.webp`, `click-enter.webp`, `home-bgm.m4a`, `enter-bg.mp4`, `enter-freeze.webp`, `favicon.svg` | Served via whitelist in `server.js` |
| `Pictures/` | Raw AI-generated source art | **Input for Task 1**; do not edit |
| `artifacts/` | Screenshots/previews (gitignored) | Ignore |
| `test/engine.test.js` | Engine unit tests | Must keep passing |
| `test/server.test.js` | Opt-in integration suite | Unaffected |

Recent work already done (do not redo): UI translated to English, home page +
video intro + BGM wired, `replit.nix` added, all UI art cut to transparent WebP.

## 4. Design references for your tasks

- Slime character design: `Pictures/史莱姆形象.jpeg` (1408×768 reference sheet).
  The slime is a **jelly cube with soft rounded edges, glossy highlight on top,
  two big friendly eyes, small happy mouth**. 8 color variants shown = the 8
  player colors already used in-game.
- SkyWalker scene direction (from `DESIGN.md` §4): bright light-blue sky,
  floating island over open sky, soft clouds, vivid character colors; a short
  fall trail when a player drops; difficulty must stay readable (warning →
  crack → red → gone), never surprise elimination. Current night-sky scene is
  being replaced by this daytime look.

## 5. Task 1 — Replace the player character with the slime

Target file: `public/renderer.js`, function `sprite(c,x,y,color,scale=3,face=1,walk=0,ghost=false)`.

Requirements:
1. Redraw `sprite()` as a slime matching the reference image: cube-ish body with
   rounded corners, glossy top highlight, two big eyes (keep the dark outline),
   small mouth, in the given `color`. Keep pixel-perfect `fillRect` drawing style
   (no external images, no smoothing).
2. **Keep the function signature and call sites unchanged** — `Renderer.draw()`
   calls `sprite(c,px,py,color,2,p.face,walk)` and the ghost flag is reserved.
3. Add life: `walk` should produce a squash/bounce (e.g., slight vertical squash
   alternating with the walk cycle), and airborne frames (player `p.jump > 0`)
   should look stretched/rising. You may read `p.jump`/`p.cooldown` state via the
   existing call site if needed, but do not change `engine.js`.
4. Eyes should face movement direction (`face`) as they do today.
5. Keep the existing player shadow, name tag, "YOU" marker, and ghost handling in
   `draw()` working exactly as now.

## 6. Task 2 — Redesign the SkyWalker scene

Target file: `public/renderer.js`, `Renderer.draw()` (and helpers like `cloud()`).

Requirements:
1. Replace the night background (gradient `#151c32→#263050→#34365a`, stars,
   square moon) with a **bright daytime** scene: light-blue sky gradient, warm
   sun (pixel-style) or soft glow, a few soft rounded pixel clouds drifting
   slowly (reuse/extend `cloud()`, make them white/soft-blue).
2. The arena stays a floating tile island: give the tile deck a clearer
   "floating island" feel — e.g., grassier/lighter top tiles, visible island
   underside/roots, maybe a subtle floating bob or drifting background clouds
   for depth. All of this is decoration; **tile state colors must keep the
   gameplay language**: normal → warning (3 s) → crack (1 s) → red flash → falls.
   You may repaint the palette (e.g., grass-topped tiles) as long as warning
   states stay clearly distinguishable.
3. Falling tiles and falling players already animate; add a short **fall trail**
   on eliminated players (a few fading pixel particles along the fall path).
4. Keep the "⚠ OUTER TILES ARE COLLAPSING" banner behavior and the "READY WHEN
   YOU ARE" preview hint. Keep `imageSmoothingEnabled=false` pixel look.
5. Optional: adapt `public/style.css` page chrome (panel colors) to harmonize
   with the brighter scene — dark arcade chrome is acceptable, don't spend long.

## 7. Constraints (non-negotiable)

- **Zero new npm dependencies.** Pure JS + Canvas only.
- **Do not change `engine.js` gameplay**: movement speed, jump cooldown, tile
  decay timing, collapse schedule, round duration, win/tie rules.
- **Do not change `server.js` logic.** If you add a new static asset (unlikely;
  keep everything procedural), add it to the `assets` whitelist and the mime map.
- **Do not break `/home`** — its intro video, freeze frame, buttons and BGM must
  keep working.
- UI copy stays English.
- Keep `npm test` green.
- Do not commit to git; leave the working tree for review. Do not push anything.

## 8. Verification checklist (before you finish)

1. `npm test` → 9 pass / 1 skipped.
2. `npm start` → open `/` :
   - practice mode plays fine with the slime character (walk bounce, jump stretch,
     fall trail, face direction, YOU marker, name tags);
   - daytime scene reads clearly; crack/red tile warnings still obvious;
   - outer-ring collapse banner still appears at 45 s.
3. Two browser windows: create room → join → start → both slimes sync; host
   controls and replay still work.
4. `/home` page unchanged: video intro → freeze frame → click → menu + BGM.

## 9. Reference images for you

- Slime design: `Pictures/史莱姆形象.jpeg`
- Current SkyWalker look (before your changes): `artifacts/skywalker-demo.png`
- Home screen target style: `artifacts/home-v6-desktop.png` or open `/home`
