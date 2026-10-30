# PartyGame

A browser party arcade for **2–8 players**, with eight online mini-games and solo practice. Customize a slime, share a six-digit room code, choose a game lineup, and compete for placement points. Highest total wins; genuinely tied places split the points for the positions they occupy.

**Play:** https://partygame-slime-arcade.amplepika131.chatgpt.site

## Run locally

Use Node.js 22 or newer (production is tested on Node 24). The only runtime dependency is `ws`; the Node game server needs no build step.

```sh
npm ci
npm start
```

Open http://localhost:4173/ for the opening animation and home menu. START opens `/party`: slime → rooms → game selection → optional introductions → waiting terminal → games → results.

For devices on the same Wi-Fi, use `HOST=0.0.0.0 npm start` and share the computer's LAN address with port 4173. Players need only a browser; hold phones sideways. Windows instructions: [LOCAL_SETUP.md](LOCAL_SETUP.md).

## The eight games

| Slot | Game | Core play | Files |
| --- | --- | --- | --- |
| 01 | SkyWalker | Keep moving; touched tiles vanish after 1s. Last survivor wins. | [Guide](docs/games/skywalker.md) |
| 02 | Hot Potato | Pass the bomb, dash and use bomb-only tunnels before zero. | [Guide](docs/games/potato.md) |
| 03 | Color Rush | Reach the called color within 3s; safe tiles shrink to one. | [Guide](docs/games/colorrush.md) |
| 04 | Coin Dash | Collect coins and hold 1.5s in the shared bank; first to 80, or lead after 5 minutes. | [Guide](docs/games/coin.md) |
| 05 | Laser Hop | Time jumps over random singles/doubles; speed rises to 24 tiles/s. | [Guide](docs/games/laser.md) |
| 06 | Slime Rally | Two laps, drift, nitro and collisions; first finish starts 10s to results. | [Guide](docs/games/rally.md) |
| 07 | Slime Sumo | Hold/release a charge to knock opponents off the shrinking ring. | [Guide](docs/games/sumo.md) |
| 08 | Slime Scramble | Third-person obstacle race with checkpoint retries and help bells. | [Guide](docs/games/scramble.md) |

All eight are in the room shelf and SOLO menu. Rally, Sumo and Scramble also retain standalone practice pages at `/rally`, `/sumo` and `/scramble`. The editable Rally kart is in `Models/`; `/rally-kart` previews it.

## Controls and party flow

Keyboard/touch actions are described in each game guide. Most games use WASD/arrows or a fixed-speed joystick, Space/JUMP and game-specific Shift/E/F actions. Laser Hop is jump-only. Rally auto-accelerates; A/D steers, Shift drifts and Space boosts.

Optional introductions pair rules with real 5s gameplay footage. READY appears after five seconds of visible playback; all players must press it before the 3–2–1 countdown. Videos loop while waiting. Between games, READY NEXT keeps the same room and cumulative points.

The waiting terminal has free-roaming parkour. Its first finisher receives the exclusive animated rainbow body skin, keeping their accessories into the games.

## Files and documentation

- [Complete file index](docs/FILE_INDEX.md) and [machine-readable game catalog](docs/game-files.json).
- [Local setup](LOCAL_SETUP.md), [deployment](DEPLOY.md), [current handoff](HANDOFF.md).
- [Submission details](HANDSHAKE_SUBMISSION.md), [verification](docs/VERIFICATION.md), [asset provenance](docs/ASSETS.md).
- [Detailed design](DESIGN.md); older handoff/setup documents are preserved in `docs/archive/`.
- `Pictures/` retains original reference art; runtime assets are in `public/`.
- `artifacts/` contains local QA material; `release/` contains generated submission packages. Neither is committed.

## Verification and source package

```sh
npm run check:files
npm test
# Opt-in full integration checks against a running LOCAL game server:
DEMO_TEST_URL=http://localhost:4173 npm test
# Optional maintainer tool; requires Python 3:
python3 scripts/prepare_submission.py
```

The package tool creates a source ZIP, checksums, per-game file inventory, submission text and gameplay cover in `release/PartyGame-submission-2026-10-30/`. It excludes Git credentials/history, environment files, dependencies, local QA logs and raw reference artwork. The ZIP preserves executable source paths and includes all runtime assets, tests, documentation and font licenses.

## Hosting and synchronization

The public frontend runs on ChatGPT Sites; its same-origin gateway forwards only `/api/*`, `/realtime` and `/events` to one Render Node service. Visitors need no account or install.

The server owns hits, pickups, checkpoints, eliminations, ranks and points. Fixed 60Hz physics, 30Hz snapshots, local prediction/reconciliation, remote interpolation and reconnect baselines keep controls responsive. WebSocket is primary; HTTP/SSE fallback remains available. Game rooms are held in memory, so a service restart or sleep clears them. Free Render cold starts can take around a minute.

Final Handshake contest publication is completed manually by the entrant; the prepared form is a draft, not a confirmation of submission.
