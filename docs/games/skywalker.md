# SkyWalker

Status: online rooms for 2–8 players and solo practice. Game ID: `skywalker`.

## Rules and controls

Keep moving: a touched tile disappears after one second. Falling eliminates a player. Last survivor wins; the round is capped at 120 seconds.

WASD / arrows / joystick move; Space / JUMP jumps.

## Files

### Engine

- [public/engine.js](../../public/engine.js)

### Renderer

- [public/renderer.js](../../public/renderer.js)

### Additional code

Uses shared project assets.

### Assets and footage

- [public/game-bgm.m4a](../../public/game-bgm.m4a)
- [public/intro/skywalker-v1.mp4](../../public/intro/skywalker-v1.mp4)
- [public/intro/skywalker-v1.webp](../../public/intro/skywalker-v1.webp)
- [public/intro/skywalker-v1.json](../../public/intro/skywalker-v1.json)

### Tests

- [test/engine.test.js](../../test/engine.test.js)
- [test/skywalker-tiles.test.js](../../test/skywalker-tiles.test.js)
- [test/camera.test.js](../../test/camera.test.js)

Shared runtime, networking, scoring, UI and recording tools: [project file index](../FILE_INDEX.md). Files are served through the common server; do not run an individual engine file as a standalone game.

