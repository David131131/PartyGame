# Slime Sumo

Status: online rooms for 2–8 players and solo practice. Game ID: `sumo`.

## Rules and controls

Knock other slimes off the shrinking ring. A longer charge is stronger, but missing leaves you sliding. Bodies collide and can chain knockbacks. Wind warns before blowing. Last survivor wins; the round is capped at 90 seconds. Online and standalone /sumo are available.

WASD / joystick move and aim; hold Shift / CHARGE, then release to ram. Q/E switches spectator targets after elimination.

## Files

### Engine

- [public/sumo.js](../../public/sumo.js)

### Renderer

- [public/sumoRenderer.js](../../public/sumoRenderer.js)

### Additional code

- [public/sumoApp.js](../../public/sumoApp.js)
- [public/sumo.html](../../public/sumo.html)
- [public/sumo.css](../../public/sumo.css)

### Assets and footage

- [public/sumo-bgm.m4a](../../public/sumo-bgm.m4a)
- [public/intro/sumo-v1.mp4](../../public/intro/sumo-v1.mp4)
- [public/intro/sumo-v1.webp](../../public/intro/sumo-v1.webp)
- [public/intro/sumo-v1.json](../../public/intro/sumo-v1.json)

### Tests

- [test/sumo.test.js](../../test/sumo.test.js)
- [test/sumo-network.test.js](../../test/sumo-network.test.js)
- [test/sumo-server.test.js](../../test/sumo-server.test.js)

Shared runtime, networking, scoring, UI and recording tools: [project file index](../FILE_INDEX.md). Files are served through the common server; do not run an individual engine file as a standalone game.

