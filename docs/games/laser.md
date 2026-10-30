# Laser Hop

Status: online rooms for 2–8 players and solo practice. Game ID: `laser`.

## Rules and controls

Jump over irregular right-to-left singles and occasional doubles. One timed jump clears a double (0.22–0.32 seconds apart); groups retain landing time. Speed ramps from 3.2 to 24 tiles/s. Last survivor wins, with a 90-second limit. One authoritative round seed gives all clients the same pattern.

Space / JUMP jumps; players remain in the shared starting column.

## Files

### Engine

- [public/laser.js](../../public/laser.js)

### Renderer

- [public/laserRenderer.js](../../public/laserRenderer.js)

### Additional code

Uses shared project assets.

### Assets and footage

- [public/laserhop-bgm.m4a](../../public/laserhop-bgm.m4a)
- [public/intro/laser-v1.mp4](../../public/intro/laser-v1.mp4)
- [public/intro/laser-v1.webp](../../public/intro/laser-v1.webp)
- [public/intro/laser-v1.json](../../public/intro/laser-v1.json)

### Tests

- [test/laser.test.js](../../test/laser.test.js)
- [test/realtime-server.test.js](../../test/realtime-server.test.js)

Shared runtime, networking, scoring, UI and recording tools: [project file index](../FILE_INDEX.md). Files are served through the common server; do not run an individual engine file as a standalone game.

