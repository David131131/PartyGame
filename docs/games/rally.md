# Slime Rally

Status: online rooms for 2–8 players and solo practice. Game ID: `rally`.

## Rules and controls

Complete two laps through all 16 ordered checkpoints per lap, then cross the painted start/finish line forward. The first finish starts a full ten-second finish window. Remaining drivers rank by actual progress. Without a finish, the race is capped at 120 seconds. Online and standalone /rally are available.

Auto acceleration; A/D or left/right steer; hold Shift to drift; Space boosts; S/down brakes; R recovers; Q/E switches spectator targets.

## Files

### Engine

- [public/rally.js](../../public/rally.js)

### Renderer

- [public/rallyRenderer.js](../../public/rallyRenderer.js)

### Additional code

- [public/rallyTrack.js](../../public/rallyTrack.js)
- [public/rallyKart.js](../../public/rallyKart.js)
- [public/rallySpectator.js](../../public/rallySpectator.js)
- [public/rallyAudio.js](../../public/rallyAudio.js)
- [public/rallyApp.js](../../public/rallyApp.js)
- [public/rally.html](../../public/rally.html)
- [public/rally.css](../../public/rally.css)
- [public/rallyKartPreview.js](../../public/rallyKartPreview.js)
- [public/rallyKart.html](../../public/rallyKart.html)
- [scripts/export-rally-kart.mjs](../../scripts/export-rally-kart.mjs)

### Assets and footage

- [public/rally-bgm.m4a](../../public/rally-bgm.m4a)
- [Models/slime-rally-kart.glb](../../Models/slime-rally-kart.glb)
- [Models/README.md](../../Models/README.md)
- [public/intro/rally-v1.mp4](../../public/intro/rally-v1.mp4)
- [public/intro/rally-v1.webp](../../public/intro/rally-v1.webp)
- [public/intro/rally-v1.json](../../public/intro/rally-v1.json)

### Tests

- [test/rally.test.js](../../test/rally.test.js)
- [test/rally-network.test.js](../../test/rally-network.test.js)
- [test/rally-online.test.js](../../test/rally-online.test.js)
- [test/rally-spectator.test.js](../../test/rally-spectator.test.js)
- [test/rally-kart.test.js](../../test/rally-kart.test.js)
- [test/rally-audio.test.js](../../test/rally-audio.test.js)

Shared runtime, networking, scoring, UI and recording tools: [project file index](../FILE_INDEX.md). Files are served through the common server; do not run an individual engine file as a standalone game.

