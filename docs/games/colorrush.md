# Color Rush

Status: online rooms for 2–8 players and solo practice. Game ID: `colorrush`.

## Rules and controls

Reach the called color within three seconds. Wrong tiles disappear, and falling players lose. Safe tiles decrease to one by round 15. The palette has 18 colors, players block each other, and survivors receive 1.5 seconds to react after falls.

WASD / arrows / joystick move to the called color. No jump or dash advantage.

## Files

### Engine

- [public/colorRush.js](../../public/colorRush.js)

### Renderer

- [public/colorRushRenderer.js](../../public/colorRushRenderer.js)

### Additional code

Uses shared project assets.

### Assets and footage

- [public/colorrush-bgm.m4a](../../public/colorrush-bgm.m4a)
- [public/intro/colorrush-v1.mp4](../../public/intro/colorrush-v1.mp4)
- [public/intro/colorrush-v1.webp](../../public/intro/colorrush-v1.webp)
- [public/intro/colorrush-v1.json](../../public/intro/colorrush-v1.json)

### Tests

- [test/color-rush.test.js](../../test/color-rush.test.js)
- [test/color-rush-renderer.test.js](../../test/color-rush-renderer.test.js)

Shared runtime, networking, scoring, UI and recording tools: [project file index](../FILE_INDEX.md). Files are served through the common server; do not run an individual engine file as a standalone game.

