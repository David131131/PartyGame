# Coin Dash

Status: online rooms for 2–8 players and solo practice. Game ID: `coin`.

## Rules and controls

Collect coins and return to the shared bank. Hits interrupt deposits and spill half the carried coins, rounded up. The first to bank 80 wins; otherwise highest banked total at five minutes wins. Peripheral airdrops appear every 30 seconds and take three uninterrupted seconds to open.

WASD / arrows / joystick move; Shift / DASH attacks. Stay in the shared bank for 1.5 seconds to deposit.

## Files

### Engine

- [public/coin.js](../../public/coin.js)

### Renderer

- [public/coinRenderer.js](../../public/coinRenderer.js)

### Additional code

- [public/coinMap.js](../../public/coinMap.js)
- [public/coinEvents.js](../../public/coinEvents.js)
- [public/coinSprite.js](../../public/coinSprite.js)
- [public/coinFeedback.js](../../public/coinFeedback.js)
- [public/coinAudio.js](../../public/coinAudio.js)

### Assets and footage

- [public/coindash-bgm.m4a](../../public/coindash-bgm.m4a)
- [public/coin-spin.png](../../public/coin-spin.png)
- [public/coin-pickup.wav](../../public/coin-pickup.wav)
- [public/intro/coin-v1.mp4](../../public/intro/coin-v1.mp4)
- [public/intro/coin-v1.webp](../../public/intro/coin-v1.webp)
- [public/intro/coin-v1.json](../../public/intro/coin-v1.json)

### Tests

- [test/coin.test.js](../../test/coin.test.js)
- [test/coin-events.test.js](../../test/coin-events.test.js)
- [test/coin-sprite.test.js](../../test/coin-sprite.test.js)
- [test/coin-feedback.test.js](../../test/coin-feedback.test.js)
- [test/coin-renderer.test.js](../../test/coin-renderer.test.js)
- [test/coin-audio.test.js](../../test/coin-audio.test.js)
- [test/coin-server.test.js](../../test/coin-server.test.js)

Shared runtime, networking, scoring, UI and recording tools: [project file index](../FILE_INDEX.md). Files are served through the common server; do not run an individual engine file as a standalone game.

