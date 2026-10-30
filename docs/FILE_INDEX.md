# PartyGame — game file index

The eight game folders below document each game's engine, renderer, supporting modules, assets, controls and tests. Runtime URLs retain their existing paths so deployed imports and saved media links keep working.

| Slot | Game | File guide | Engine | Renderer |
| --- | --- | --- | --- | --- |
| 01 | SkyWalker | [skywalker](games/skywalker.md) | [public/engine.js](../public/engine.js) | [public/renderer.js](../public/renderer.js) |
| 02 | Hot Potato | [potato](games/potato.md) | [public/potato.js](../public/potato.js) | [public/potatoRenderer.js](../public/potatoRenderer.js) |
| 03 | Color Rush | [colorrush](games/colorrush.md) | [public/colorRush.js](../public/colorRush.js) | [public/colorRushRenderer.js](../public/colorRushRenderer.js) |
| 04 | Coin Dash | [coin](games/coin.md) | [public/coin.js](../public/coin.js) | [public/coinRenderer.js](../public/coinRenderer.js) |
| 05 | Laser Hop | [laser](games/laser.md) | [public/laser.js](../public/laser.js) | [public/laserRenderer.js](../public/laserRenderer.js) |
| 06 | Slime Rally | [rally](games/rally.md) | [public/rally.js](../public/rally.js) | [public/rallyRenderer.js](../public/rallyRenderer.js) |
| 07 | Slime Sumo | [sumo](games/sumo.md) | [public/sumo.js](../public/sumo.js) | [public/sumoRenderer.js](../public/sumoRenderer.js) |
| 08 | Slime Scramble | [scramble](games/scramble.md) | [public/scramble.js](../public/scramble.js) | [public/scrambleRenderer.js](../public/scrambleRenderer.js) |

## Shared files

### rooms

- [server.js](../server.js)
- [lobbySync.js](../lobbySync.js)
- [public/waitingRoom.js](../public/waitingRoom.js)
- [public/waitingPrediction.js](../public/waitingPrediction.js)
- [public/waitingRoomRenderer.js](../public/waitingRoomRenderer.js)
- [public/waitingRoom.css](../public/waitingRoom.css)

### network

- [realtimeSync.js](../realtimeSync.js)
- [public/netProtocol.js](../public/netProtocol.js)
- [public/realtime.js](../public/realtime.js)
- [public/roundPrediction.js](../public/roundPrediction.js)

### scoring

- [public/scoring.js](../public/scoring.js)

### introduction

- [introductionGate.js](../introductionGate.js)
- [introMediaServer.js](../introMediaServer.js)
- [public/gameIntro.js](../public/gameIntro.js)
- [public/gameIntro.css](../public/gameIntro.css)
- [scripts/introScenes.js](../scripts/introScenes.js)
- [scripts/introCapture.js](../scripts/introCapture.js)
- [scripts/intro-capture-server.mjs](../scripts/intro-capture-server.mjs)
- [scripts/record-intros.html](../scripts/record-intros.html)
- [scripts/preview-intros.html](../scripts/preview-intros.html)

### ui

- [public/partyUI.js](../public/partyUI.js)
- [public/partyUI.css](../public/partyUI.css)
- [public/profile.css](../public/profile.css)
- [public/style.css](../public/style.css)
- [public/joystick.js](../public/joystick.js)
- [public/orientation.js](../public/orientation.js)
- [public/landscape.css](../public/landscape.css)
- [public/gameCovers.js](../public/gameCovers.js)

## Other folders

- `public/accessories/`, `public/buttons/`, `public/fonts/`, `public/ui/`: shared shipped assets and font licenses.
- `public/intro/`: eight MP4 clips, eight WebP posters and their recording metadata.
- `Models/`: editable Rally vehicle and its source notes.
- `test/`, `testSupport/`: engine, rendering, networking and integration verification.
- `Pictures/`: retained original reference artwork; the playable derivatives are in `public/`.
- `docs/archive/`: preserved older instructions; current root documentation takes precedence.
- `artifacts/`: local QA captures and logs, excluded from release packages and Git.
- `release/`: generated submission materials, ZIPs and checksums, excluded from Git.

Machine-readable ownership map: [game-files.json](game-files.json). Run `npm run check:files` to check declared files, imports and asset references.

