# PartyGame

A pixel-art party game for 2–8 players: **SkyWalker**, **Hot Potato**,
**Color Rush**, **Coin Dash**, **Laser Hop**, **Slime Rally**, **Slime Sumo** and **Slime Scramble**. Each also has SOLO practice
with three bots. Create a room, select games, choose whether to show introductions,
then invite friends with the six-digit room code.

## Run

Node.js 22 or newer is required. The only runtime dependency is `ws`; no build
step is needed. Install dependencies after pulling this update:

```sh
npm ci
npm start
```

Open http://localhost:4173/ for the animation and main menu. START opens `/party`.
The game shelf includes **Slime Rally** for 2–8 player online parties. The SOLO
menu retains **Slime Rally** at `/rally`, with three bots.
**Slime Sumo** is also in SOLO, at `/sumo`. Choose 2–8 entrants (you plus
bots), hold Shift to charge, aim with WASD/the joystick, then release to ram.
Knock opponents off the shrinking sky ring; late gusts warn before blowing.
It supports landscape touch controls, knockout spectating and a 90-second
limit. The seventh shelf slot also supports 2–8 online players, shared shrinking/wind,
server-authoritative collisions and points, introduction READY, reconnect and spectators.
The held-charge input is predicted locally; blur, touch cancellation and a real
connection outage cancel a charge safely.
**Slime Scramble** is selectable in the eighth slot for 2–8 real players, shuffled
party lineups, placement points, READY and the final podium. SOLO → `/scramble`
retains practice with 1–7 bots. Race across four floating trials from a
raised third-person chase camera that shows more landing surfaces, with 3D platforms/traps and the original shared pixel
slime sprites (including faces, accessories and animated skins). W/up or
stick up moves forward; A/D strafe, S backs up. Small staggered islands, narrow
bridges, three moving lifts and four flip pads face 17 trap groups: double
pendulums, timed punches, transverse spike rows, sliding walls, jumpable rollers,
low rotating bars and a final timed press. Variety replaces duplicate slots;
platform layout, running speed and jump physics keep the current difficulty.
Trap models include rounded pixel fists with articulated-looking cuffs/pistons,
mounted pendulums, slotted spike rows, roller bearings and hydraulic press supports.
Warning lamps share the engine clock. Conveyors have circulating tread plates,
end drums, bearings and motors, animated at the actual transport speed. Two gentle
first-trial belts introduce forward (.85) and sideways (.7) push on spike-free pads;
the stronger third-trial belts keep their existing forces. Jumping releases belt force.
Space/JUMP jumps, R/RESPAWN returns to the last flag. F/HELP at a checkpoint bell
parks the previous trial's exit traps for 2.2 seconds to help trailing runners
(10-second shared cooldown, then a .35-second restore warning). Falling retries after one
second, with a safe checkpoint after each trial. No player blocking. The first
finish starts 20 seconds to results, capped at the three-minute round limit;
finishers can switch spectator targets with Q/E or the buttons. P/Esc pauses.
This preview has distance-limited mechanical warnings/foley, elastic jump/rebound,
layered knockback/launch and a distinct checkpoint-save melody. Foreground actions
duck nearby machinery and stay deduplicated across online confirmation. It also has landing,
retry/flag/bell sound effects, safe pause/mute cleanup and landscape touch
controls. Online controls are W/stick up forward, A/D strafe, Space jump,
R/RETRY and F/HELP; finished runners spectate with Q/E or the arrows. Falling
retries locally at the saved flag rather than switching to spectator mode.
A dedicated music track is not yet connected.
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
Scramble predicts the shared 120 Hz player substeps immediately, holds movement
across short packet gaps, reconciles acknowledged inputs and interpolates remote
jump height. Impacts, flags, bells, respawns and results remain server decisions.
Its stone platform meshes cache geometry/lighting, reduce distant detail, and
translate moving lifts each frame; network snapshots keep one stable camera round
identity. Unchanged bell/event sections reuse the snapshot baseline.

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

### Gameplay introductions

When the host chooses **YES · SHOW INTROS**, each of the eight room games opens
with rules on the left and a silent, inline 5-second gameplay clip on the right.
Each player must watch five seconds of visible playback before READY appears.
The clip keeps looping while the room waits. Only after everyone presses READY
does the server release the ordinary 3–2–1 countdown; it never auto-starts at the
five-second mark. Skipping introductions adds no hold or READY gate. The eight
clips also include Slime Sumo. Standalone Rally, Scramble and Sumo, plus embedded
solo practice, use the same five-second watch and READY flow (bots are ready).

Clips and posters live in `public/intro/`; `public/gameIntro.js` owns the shared
content/playback lifecycle and `public/gameIntro.css` keeps two columns on phone
landscape. Videos pause when the introduction ends, on leaving, and in hidden
tabs. MP4 responses support HEAD and byte ranges for mobile playback.

To regenerate footage after changing a game's mechanics:

1. Run `node scripts/intro-capture-server.mjs` locally.
2. Open `http://localhost:4175/` in a browser with H.264 MediaRecorder support.
3. Click **Record all 8 gameplay clips** and keep that tab foreground for about
   40 seconds. It saves 720×480 silent MP4s, WebP posters and recording metadata.
4. Review `http://localhost:4175/preview` (desktop/phone sizes) and
   `http://localhost:4175/preview?gallery` (all clips, with frame inspection).
5. Run `node --test test/game-intro.test.js test/game-intro-scenes.test.js test/introduction-gate.test.js`.
   With the game server running, also run
   `DEMO_TEST_URL=http://localhost:4173 node --test test/game-intro-server.test.js`.

The recording scenes use the real engines, renderers and scripted player inputs;
only their opening practice positions are staged. They demonstrate disappearing
SkyWalker tiles, a bomb pass/explosion, Color Rush's safe color, collecting and
banking coins, laser jumps, drifting/nitro, a Sumo knockout, and a Scramble
checkpoint/retry. Recording/preview routes are local developer tooling and are not
exposed by the game server. If replacing published media, increment its versioned
filename and the matching media-route whitelist to avoid stale cached videos.

Room introduction votes use `/api/intro-ready` with the current `roundId` and are
separate from post-round READY NEXT votes. `introductionGate.js` rejects early or
stale-round votes, retains readiness across reconnects, removes departing players,
and resets votes for every mini-game. An unready disconnected player remains
during the normal reconnect grace period, then stops counting on session expiry.
