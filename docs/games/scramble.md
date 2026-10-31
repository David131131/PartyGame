# Slime Scramble

Status: online rooms for 2–8 players and solo practice. Game ID: `scramble`.

## Rules and controls

Race through four stone-platform obstacle trials. Falling respawns at the latest checkpoint. Bells temporarily help trailing runners. The first finish starts a 20-second finish window, capped at three minutes overall. Unfinished players rank by checkpoint and course progress. Online and standalone /scramble are available. The supplied Doubao track “蹦跃云间” loops during solo/online play and spectating, independently from action SFX; pause, hidden tabs, results and exit stop it.

W/up or stick up moves forward; A/D strafes; Space jumps; R retries from the saved flag; F rings a nearby checkpoint help bell; Q/E spectates after finishing.

## Files

### Engine

- [public/scramble.js](../../public/scramble.js)

### Renderer

- [public/scrambleRenderer.js](../../public/scrambleRenderer.js)

### Additional code

- [public/scrambleCourse.js](../../public/scrambleCourse.js)
- [public/scrambleMechanisms.js](../../public/scrambleMechanisms.js)
- [public/scrambleAudio.js](../../public/scrambleAudio.js)
- [public/scrambleMusic.js](../../public/scrambleMusic.js)
- [public/scrambleApp.js](../../public/scrambleApp.js)
- [public/scramble.html](../../public/scramble.html)
- [public/scramble.css](../../public/scramble.css)

### Assets and footage

- [public/scramble-bgm.m4a](../../public/scramble-bgm.m4a) — 蹦跃云间, user-supplied Doubao share; original 116-second AAC track.

- [public/intro/scramble-v1.mp4](../../public/intro/scramble-v1.mp4)
- [public/intro/scramble-v1.webp](../../public/intro/scramble-v1.webp)
- [public/intro/scramble-v1.json](../../public/intro/scramble-v1.json)

### Tests

- [test/scramble.test.js](../../test/scramble.test.js)
- [test/scramble-network.test.js](../../test/scramble-network.test.js)
- [test/scramble-server.test.js](../../test/scramble-server.test.js)
- [test/scramble-mechanisms.test.js](../../test/scramble-mechanisms.test.js)
- [test/scramble-conveyor.test.js](../../test/scramble-conveyor.test.js)
- [test/scrambleAudio.test.js](../../test/scrambleAudio.test.js)

- [test/scrambleMusic.test.js](../../test/scrambleMusic.test.js)

Shared runtime, networking, scoring, UI and recording tools: [project file index](../FILE_INDEX.md). Files are served through the common server; do not run an individual engine file as a standalone game.

