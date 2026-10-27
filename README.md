# PartyGame

A pixel-art party game for 2–8 players: **SkyWalker**, **Hot Potato**,
**Color Rush**, **Coin Dash** and **Laser Hop**. Each also has SOLO practice
with three bots. Create a room, select games, choose whether to show introductions,
then invite friends with the six-digit room code.

## Run

Node.js 22 or newer is required. The only runtime dependency is `ws`; no build
step is needed. Install dependencies after pulling this update:

```sh
npm ci
npm start
```

Open http://localhost:4173/ (`/home` opens the animated main menu).
The game shelf includes **Slime Rally** for 2–8 player online parties. The SOLO
menu retains **Slime Rally · Demo** at `/rally`, with three bots.
The racing kart uses real low-poly 3D geometry; `/rally-kart` opens its interactive
model preview. The editable vehicle asset is `Models/slime-rally-kart.glb`.
For friends on the same Wi-Fi, start with `HOST=0.0.0.0 npm start` and share this
computer's LAN address and port 4173. Everyone must use the same server.

## Controls

WASD / arrows move; Space jumps in SkyWalker, Hot Potato and Laser Hop.
Shift dashes in Hot Potato and Coin Dash; E passes the bomb, and F enters a
nearby tunnel when carrying it. Phones use landscape orientation with a joystick
or the chosen D-pad, plus game-specific action buttons. Input devices share
the same movement speed and game rules.

- SkyWalker: stepped tiles disappear after one second; survive up to 120 seconds.
- Hot Potato: pass each 20-second bomb; two dashes refresh after every explosion.
- Color Rush: reach the called color within three seconds; safe tiles shrink to
  one by round 15. Player blocking applies only to this game.
- Coin Dash: collect and return coins to the shared bank. Hold 1.5 seconds to
  deposit; dash hits interrupt and spill coins. Current target: 80, or lead at
  five minutes. Peripheral airdrops grant automatically activated cards.
- Laser Hop: freely move and jump over accelerating, right-to-left laser sweeps.
  Beams warn before firing, arrive closer together over time, and eliminate
  grounded players they touch. Last survivor wins; 90-second limit.
- Slime Rally (online + SOLO demo): two laps of the expanded Jelly Gardens circuit,
  four karts side by side on a wide launch straight that gradually narrows,
  auto acceleration,
  A/D or left/right steering, hold Shift to drift and release for a mini turbo
  and nitro refill. Space spends 35% nitro; S/down brakes; R recovers behind
  the last checkpoint at a 15% nitro cost. Physical kart/tire/fence collisions,
  slower grass shoulders and 16 sequential gates per lap. After crossing, spectate
  other drivers with Q/E, left/right or the PREV/NEXT buttons. The first finisher
  starts a full ten-second countdown; results use finish order followed by the
  remaining drivers' progress at the deadline. Without a finisher, the race ends
  at 120 seconds. Landscape phones have steering, drift, nitro and spectator
  buttons, including RESET for recovery; P/Esc pauses the solo demo only.
  Online uses immediate local driving prediction, smooth opponent car/headings,
  held drift/brake across short packet gaps, and server-confirmed finishes.
  Normal steering is 31% gentler; drifting retains its tighter turning rate.
  Both laps and the finish use the painted start-grid stripe, crossed forward
  after all required checkpoints. Tire-friction and nitro-rush sounds follow
  actual driving in both modes, and stop on mute, pause or finish.
  Placement points add to the party total. No new dependencies or art assets.

Rooms support shuffled game lineups, between-round READY, cumulative placement
points, a final podium and choosing another lineup in the same room. The
waiting terminal includes free-roaming parkour and its exclusive rainbow reward.

## Multiplayer synchronization

The server runs fixed physics steps at 60 Hz and sends snapshots at 30 Hz.
Frequent input uses one authenticated WebSocket connection; lifecycle actions
remain HTTP. Local movement, jumps and dashes predict through the same movement
functions as the server, then replay unacknowledged inputs after reconciliation.
Remote players interpolate over a short buffer. Maps and unchanged tile/coin
sections are reused instead of retransmitted.

Hits, bomb transfers, floor changes, pickups, cards, deaths, points and winners
remain server decisions. Sequenced input, fixed server timesteps, bounded queues
and per-round IDs prevent duplicate actions, client speed changes and stale
commands leaking into another game. Reconnects receive a fresh full baseline;
SSE/HTTP compatibility remains available when WebSocket is unavailable.

For hosting behind a reverse proxy, forward WebSocket upgrades for `/realtime`
and avoid buffering `/events` responses. Rooms are held in memory and reset
when the server restarts. A disconnected client has a short reconnect grace
period; refreshing the page still requires rejoining. No public deployment
is created by these local changes.

## Verify

```sh
npm test
# With the local service running, also run real multiplayer checks:
DEMO_TEST_URL=http://localhost:4173 npm test
```

The live suite includes all five games, an eight-player Coin Dash room, Laser
Hop results / READY / reconnects, legacy HTTP/SSE clients, bomb/tunnel behavior,
rainbow reward carryover and the complete coin bank/airdrop round. Unit tests
include 200 ms round-trip jitter simulation and frame-rate consistency.
Detailed design and current handoff notes are in `DESIGN.md` and `HANDOFF.md`.
