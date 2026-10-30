# Hot Potato

Status: online rooms for 2–8 players and solo practice. Game ID: `potato`.

## Rules and controls

Pass the bomb before its 20-second fuse expires. Transfers have a 1.5-second cooldown. The carrier moves at 1.2× normal speed. Each explosion restores two dashes to survivors. Bomb-only tunnels share a five-second cooldown; boosts last two seconds.

WASD / arrows / joystick move; E / PASS transfers the bomb; Shift / DASH dashes; F / tunnel action enters a nearby tunnel while carrying the bomb.

## Files

### Engine

- [public/potato.js](../../public/potato.js)

### Renderer

- [public/potatoRenderer.js](../../public/potatoRenderer.js)

### Additional code

Uses shared project assets.

### Assets and footage

- [public/hotpotato-bgm.m4a](../../public/hotpotato-bgm.m4a)
- [public/intro/potato-v1.mp4](../../public/intro/potato-v1.mp4)
- [public/intro/potato-v1.webp](../../public/intro/potato-v1.webp)
- [public/intro/potato-v1.json](../../public/intro/potato-v1.json)

### Tests

- [test/potato.test.js](../../test/potato.test.js)
- [test/potato-renderer.test.js](../../test/potato-renderer.test.js)
- [test/server.test.js](../../test/server.test.js)

Shared runtime, networking, scoring, UI and recording tools: [project file index](../FILE_INDEX.md). Files are served through the common server; do not run an individual engine file as a standalone game.

