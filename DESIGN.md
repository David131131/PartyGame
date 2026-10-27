# PartyGame — Design Baseline

Merged vision for the Handshake "Create a Multiplayer Game" submission.
Sources: founder's original idea, ChatGPT design review, current codebase state (v0.1 demo).

## 1. Elevator pitch

A 2–8 player, room-code party game. One party = several short mini-game rounds
(each ≤ 3 minutes), chosen manually or drawn from a game pool. Friends join from
any phone or laptop with a room code — no logins, no installs. First launch ships
five mini-games: **SkyWalker**, **Hot Potato**, **Color Rush**, **Coin Dash**, **Laser Hop**.

## 2. Locked pillars (v1 scope)

- 2–8 players per party, room-code join
- Unified top-down view, one primary action key per mini-game
- Four launch mini-games; every round ≤ 3 minutes
- Unified party scoring; each mini-game's max score stays comparable

## 3. Party session flow

```
Choose games → create room → Party Terminal waiting room → friends join / warm up
→ host starts → rules card → mini-game
→ round results → next mini-game → … → final podium (party total)
```

### Waiting room — Party Terminal

A separate pixel-art queue terminal replaces the selected game's frozen preview.
Cream tiles, mint queue belts, brass posts, check-in counter, benches and a
boarding board make it read as a place to gather. Room code, guest roster and
host start button stay in a ticket-style sidebar. Creating or joining a room
enters this shared space; two or more players let the host open the gate.

Players move and jump using keyboard or landscape touch controls. A five-pad
practice loop sits beside the queue; missed jumps respawn safely, and laps
never award party points. The server synchronizes this lobby separately from
mini-game state, allows new arrivals, and discards waiting inputs on game start.
There is no time limit or elimination in the waiting room.

Local movement uses fixed 60Hz input prediction with the same collision/jump
step as the authority. Sequenced frames are batched over the existing input API;
the server confirms only simulated frames and limits processing to earned real
time. The client replays outstanding input over each confirmed state. Local
poses draw immediately; peers remain smoothed. Queues/history are bounded and
waiting input is discarded when a mini-game starts. Each new room asks its
host whether game intros should be shown before entering the terminal.

The first server-confirmed completion of pads 01–05 claims the room's single
rainbow body skin. The body has a slowly flowing diagonal spectrum, with the
original pixel face, outline, highlights and hat retained. Local prediction
cannot grant it. Later completions earn no skin, and the prize remains claimed
if its owner leaves. It follows the room player into all mini-games, later
rounds, scoreboards and the podium without changing base color, speed or points.
This is a room reward rather than a persistent account unlock.

### Setup modes (host)

| Mode | How | Use case |
|---|---|---|
| Free pick | Check games, set how many times each is played, manual or shuffled order | Playing favorites |
| Random party | Pick total rounds; draw from enabled pool, shuffle | Surprise, no debate |

### Setup details

- Repeats allowed when rounds > game count, but avoid the same game back-to-back
- Optional "hide upcoming games" — reveal each round as it starts
- Show estimated total time ("5 rounds · ~10–15 min")
- Round presets 3 / 5 / 7 / custom (custom limited to 1–10)
- Settings lock when the party starts; late joiners spectate until the next party
- Party scoring: survival games score by placement, and every launch game uses the
  same placement table (1st 10, 2nd 8, …). Exact values tuned through playtesting;
  keep per-game max scores balanced.

## 4. SkyWalker — survive the vanishing floor

**Current demo already implements most of this spec** (marked ✓):

- ✓ Top-down floating tile arena over open sky, safe spawn points
- ✓ First step starts a 1-second decay; re-stepping never resets it
- ✓ Original 16×16 voxel-style grass tops with mottled green pixels;
  warning blocks remove all turf, transition green → gold → red, then fall/fade
- ✓ Fall into a hole or off the edge = eliminated
- ✓ Last walker standing wins; simultaneous falls tie (winners = all survivors)
- ✓ Short hop, no cooldown — crosses one-tile gaps, jump again as soon as you land
- ✓ No player collision (route-cutting competition only, no shoving)
- ✓ Outer ring starts collapsing ~45 s with visible warning, accelerates, hard stop 120 s
- ✓ Countdown before simultaneous start
- ✓ Follow-camera per player (2× zoom, smooth, clamped with a 64px sky margin);
  lobby/preview keeps the full-map view
- ✓ **Map scales with the party**: 3 players or fewer play the base 17×13 arena;
  every player beyond the third adds one outer ring (4 → 19×15 … 8 → 27×23)
- ✓ Fall trail particles + lighter game-feel polish
- ✓ Spectator view switching (◀ ▶ buttons or arrow keys) after elimination

Design notes: difficulty comes from readable danger, never from surprise/no-warning
decay. Two players → smaller map so they keep meeting.

## 5. Hot Potato — sunset bazaar chase

Implemented demo: 2–8 players in a 21×17 courtyard, expanded by one open tile
on every side with the existing layout centered. It has a raised central
terrace, four stairs, and solid walls/crates. Normal movement is 3.75 tiles/s; the current bomb holder moves at 1.2× that
(4.5 tiles/s). This role multiplier also applies to boosts and dashes. Desktop
and mobile use the same engine rules.

- A global 20-second fuse keeps burning through passes. E / PASS hands it to
  the nearest living slime within 1.6 tiles; both get a 1.5-second exchange lock.
- Explosion eliminates the holder and immediately deals a new 20-second bomb.
  Last survivor wins; placement scores accumulate. Estimated duration = (players−1)×20s.
  The final fuse must finish before the round ends; the estimated duration never
  declares multiple survivors winners before that explosion.
- Thirteen gold chevron tiles accelerate movement to 135%: the original five,
  one within each corner district, and four surrounding the central pad to form
  a five-tile cross, clear of spawns and tunnels. The buff lasts two seconds
  after leaving a pad; staying on or revisiting a pad refreshes its duration
  without stacking speed. Jumping over a pad does not activate it. Existing
  boosts persist through jumps and tunnels. Ice tiles have been removed.
- Four marked hatches form two bidirectional pairs: A1 ↔ A2 and B1 ↔ B2.
  A proximity popup at the top of the arena shows “Press F to enter tunnel”, the linked exit, and
  recharge time; other players see “Bomb holder only” and their tunnel button is disabled.
  Leaving the hatch dismisses it without interrupting play.
  Only the living bomb holder may use F / ENTER near a hatch to teleport to its partner, carrying the bomb and
  preserving the fuse and dash charge. Using a route locks both of its entrances for all players for five seconds;
  the other route remains available. These shared locks survive explosions
  and player deaths and reset for a new round. Travelling stops any current dash; holding the
  button never auto-returns. Dead or airborne slimes cannot enter.
- Every living player gets two dashes per bomb, capped at two. Explosion restores
  each survivor to two, including anyone who did not spend it. Passing never
  restores a charge; eliminated players have zero and cannot dash.
- Shift / DASH locks the last movement direction for a 0.28-second burst at
  2.6× movement speed. Active boosts also affect dashes. Dashes collide
  with walls, including during jumps. Space / JUMP keeps its hop animation but
  cannot cross walls or crates; reach the terrace through its stairs. Landing
  no longer snaps a player back to an earlier position. Held inputs cannot
  automatically consume a newly restored dash.
- Phone landscape: left joystick and a right-hand column of DASH / PASS / TUNNEL / JUMP.
  Action controls hide during spectating; the HUD shows the local dash count.


## 6. UI / UX direction

Bright 2D pixel party style: cream paper panels, fine gold insets, purple stepped
frames, green action buttons and rounded Lilita One / Nunito type. Raster corners
keep their size as panels stretch. One slime body per player is distinguished by
color / hat / face; each mini-game swaps the scene theme.

- **Home**: existing animated entrance, PARTY GAME artwork and Start / Rules / Quit
  buttons; Start leads to the nickname / slime studio, then Create / Join / Solo.
  Joining uses a six-digit room code, with no account.
- **Game shelf covers** (2026-10-24): four hand-built, coarse pixel icons in
  `public/gameCovers.js`, using the actual slime sprite and game palettes.
  Each reduces the arena to its key symbols: collapsing lawn, bomb chase,
  matching-color floor, and coin fountain with one depot. The 180×100 art is
  cached and fitted to each card on resize so short phone rows retain the whole
  composition. No in-image text or generated illustrations are used. Phone
  shelves give the playable row more space than the reserved slots.
- **Lobby** (desktop: players left, settings right; mobile: landscape with the room panel beside the arena): player stand + ready states + host crown, room code with
  copy-invite, free-pick / random-party settings with game cards, round count,
  estimated time, emoji reactions, host Start button
- **Rules card** before each mini-game: one-line goal, controls, win condition,
  short animation; full version first time, shortened on repeats
- **In-game HUD**: center-top timer; top-left game name + round #/total; top-right
  alive count; bottom action button + cooldown; name tags above players
- **Mobile orientation**: landscape play. Portrait shows a rotation prompt on the home,
  setup, and game screens. Rotating preserves the current room; live rounds continue.
  All setup pages use a viewport-height horizontal stage: side-by-side profile and
  room cards, and all eight game slots in a four-column, two-row shelf. Portrait
  layouts are replaced by the rotation prompt on every screen. In a round, the map
  stays centered with player status and touch controls in the side gutters.
- **Controls**: desktop WASD/arrows + Space action; mobile fixed left joystick + right
  jump button. The joystick has a 12 px center dead zone and outputs a unit
  direction vector outside it: shallow/full deflection and diagonals all use
  the same movement speed as desktop. Release, cancellation, blur and rotation
  clear movement; keyboard and joystick inputs never add velocities.
- **Results**: round result → points animation updating party ranking → final
  podium with "Best escape artist", "Sharpest seeker" style titles (no score effect)

## 7. Current codebase mapping

| Layer | Status |
|---|---|
| SkyWalker engine (`public/engine.js`) | Done; `createGame(players)` + `step(game,dt,inputs)` interface is the template for future mini-games |
| Server (`server.js`) | In-memory rooms with a SkyWalker/Hot Potato engine registry, shuffled party queue, per-round ready gate, six-digit numeric room codes, SSE state and HTTP input; round scores carry forward |
| Client (`public/app.js`, renderers) | Profile/customization, room flow, multi-select game shelf, per-game renderers, practice, party scoreboard, podium finale, landscape-only mobile controls (joystick or D-pad) |
| Hot Potato (`public/potato.js`, `potatoRenderer.js`) | Playable locally and online; latest rules in §5 |
| Color Rush (`public/colorRush.js`, `colorRushRenderer.js`) | Solo and hosted-room support for 2–8 participants (see §9) |
| Coin Dash (`public/coin.js`, `coinRenderer.js`) | Solo with 3 bots, 2–8 player hosted rooms, shared party points (see §10) |
| Handshake readiness | UI + server messages in English; `replit.nix` ready; public deployment pending |

## 8. Development handoff (updated 2026-10-23)

**PeekaBoo has been dropped** — the role/disguise/line-of-sight prototype was judged
too expensive for the remaining schedule, so it is no longer part of the launch set.
A 3D engine rewrite was also spiked and rejected; the project stays 2D pixel art.

Completed integrations:

1. **Color Rush → hosted rooms**: engine registry, host card and shared scoring
   are present. The game rules are in §9.
2. **Coin Dash** — the solo and online demo is implemented; details are in §10.
3. Party polish: kept as-is (shuffled queue, ready gate, podium finale are done).

## 9. Color Rush — Solo prototype (2026-10-17)

Available from the bottom-right SOLO GAMES menu, defaulting to one human and
three bots; a player-count selector supports 2–8 total participants. Arena sizes
are 11×9 for 2–3, 13×11 for 4–5, 15×13 for 6–7, and 17×15 for 8 players.
Size is fixed at round creation and does not shrink after eliminations.
Gameplay uses the shared follow camera at 68 pixels per tile, with a fixed
color/countdown HUD above the scrolling playfield. Spectating follows the selected
survivor; previews still fit the entire board.
The board uses 18 shades, including neighboring tones that must be matched
by eye (no unique tile symbols). A color cue gives exactly three seconds to
claim a matching tile; other tiles drop, eliminating players who miss. Safe tile
counts decline from 15 in round 1 to exactly one in round 15. There are at most
15 rounds and no timed shared-survival ending.

Every cue has three countdown tones, gated by the SFX toggle. Once all falls
finish, survivors pause for 1.5 seconds while the wrong tiles stay absent. Only
after this recovery do the floor and next target color appear together.

Tiles return between cues with the same layout for three rounds. Each layout
preallocates three target colors with the required counts, then reshuffles before
rounds 4, 7, 10 and 13. Planned colors have complementary central safe tiles so a matching cell is
geometrically reachable from any corner tile within three seconds at the unchanged
speed, even on the largest arena. The final unique cell is exactly central.
The final scarce tiles are all central, making the last cell contestable.

Only this engine reserves a whole occupied cell and checks slime body overlap
across adjacent cells. There is no pushing or jumping around the reservation.
Falling/eliminated players stop blocking tiles. Keyboard, joystick and D-pad
use the same movement speed. This prototype is solo-only; opening it to hosted rooms is the next integration
step (§8).

## 10. Coin Dash — Golden Gardens (updated demo, 2026-10-23)

A large-map coin hunt: gather scattered gold, dodge straight-line dash attacks,
and bring every haul back to the **shared southwest spawn depot**.
Hold the depot for 1.5 seconds to bank; a dash hit interrupts the deposit.
The latest user direction supersedes the original `BRIEFING_COINDASH.md` numbers.

- **Arena**: 33×25 for 2–4 players, 35×27 for 5–6, 37×29 for 7–8. Colored flags
  mark a common 8-slot southwest starting area. The shared bank is at
  `(4.5, rows - 4.5)`, over 12 tiles from the central fountain; there are no
  private banks. No fountain gold is placed within 6.5 tiles of the bank.
- **Layers and routes**: a raised 9×9 central plaza, four stair approaches (each
  three tiles wide). Asymmetric districts put an orchard to the northwest,
  broken ruins to the east and a southern return road from the common depot.
  `GARDEN LOOP` is a broad three-tile orchard circuit, `RUINS CUT` threads a
  one-tile stone choke, and `SOUTH ROAD` returns directly to the depot.
  Surface colors and signs distinguish the routes; hedge belts and stone walls
  create separate approaches. Terrain never changes the shared speed formula.
  Hedges, stone walls, crates and pillars are solid.
  The fountain's physical base is solid. Walking slides along obstacles; dashes
  stop against them. Both solo and server use the same collision map.
- **Loot**: 160 coins are scattered before play. Landing targets are weighted
  roughly 60% inner / 30% middle / 10% outer districts. Initial placement uses
  distinct free cells, falling back to other districts if a preferred zone fills.
  Every ground tile holds at most one coin; airborne gold reserves no tile.
  A coin landing on occupied ground disappears (earliest arrival, then ID wins).
- **Fountain**: six airborne coins every **5 seconds**, launched from the central
  spout to walkable places all over the gardens. They can be collected only after
  landing. At the 320-coin supply budget, unattended fountain gold more than
  three tiles from players is recirculated; recent spills and airborne coins
  are protected. Re-launching transfers existing gold; duplicate landings
  intentionally disappear. `mintedTotal + bonusTotal` equals loose + carried +
  banked + `discardedCoins`, including overflow losses and double-bank bonuses.
- **Carrying**: cap 20. Up to 10 coins: `3.4 - 0.04 × carried` tiles/second.
  Above 10: `max(1.65, 2.3 - 0.065 × (carried - 10))`. Empty / 10 / 11 / 20
  coins move at 3.4 / 3.0 / 2.235 / 1.65, respectively. The same calculation
  applies to every player and scales both walking and dash speed.
- **Dash**: Shift / touch DASH; direction locks at the start for 0.28 seconds,
  speed 2.6×, cooldown **1.5 seconds**. A wall stops the dash; steering cannot
  curve it. Contact within 0.7 tiles normally drops `ceil(victim.carried / 2)`; an active
  wipe card drops the full carried wallet instead.
  Each burst hits each victim only once. Spills ignore the fountain's supply
  limit and occupy distinct walkable cell centers within the victim’s
  surrounding **3×3** cells immediately. The sprites burst from the body along
  a 0.24-second arc; pickup grace is 0.25 seconds, so visuals finish before
  collection. The ground slot is never duplicated during that visual arc. Existing
  ground coins retain their slots. Blocked/occupied cells and any excess beyond
  the available nine slots discard the excess; the full prescribed loss still applies.
- **Banking**: everyone uses the same depot at spawn (1.8-tile radius, marked
  by a dotted ring). Remain in range continuously for **1.5 seconds** while
  carrying gold. Leaving, dying or being hit resets `bankProgress`. A hit
  still applies normal half loss or the full-wallet wipe effect; no banking
  time is credited on that tick.
  Each player channels independently. Completing the hold banks the full haul
  atomically; a final-tick completion counts before the round is scored.
- **Airdrops**: one crate every **30 seconds**, at 30, 60, …, 270. A 1.2-second
  parachute descent precedes opening. Choose a random reachable peripheral cell,
  excluding the whole southwest quadrant and all places within nine tiles of
  the depot. Unclaimed crates remain; new crates stay three tiles from them
  when possible. Every crate contains exactly one of the three random cards.
  Staying within 1.15 tiles automatically opens it after **3 continuous seconds**.
  Leaving, changing crates, death or a dash hit (even empty-handed) resets the
  hold. Multiple contenders may channel; only the earliest completion wins,
  with player ID as the deterministic exact-tie fallback. All contenders reset
  after the crate is claimed. No manual use key or inventory action is needed.
- **Cards**: `double` arms **the next successful bank ×2**, including the 100-coin
  target total. Interrupted holds retain it; a completed deposit consumes it.
  `wipe` arms the next **three successful player contacts** to spill their full
  carried wallet. Misses cost no charge; an empty blocker does, and hitting two
  different players in one dash costs two charges. Ordinary half loss resumes
  after charge three. `bind` immobilizes the highest-banked living rival for
  **5 seconds**, selecting second place if the opener leads. Exclude the opener
  in all ties, then use stable roster order. Bound players cannot move or dash;
  their existing dash stops. A held dash cannot queue through the bind. They
  may still be hit, pick up coins or finish a nearby hold. Repeat double cards
  refresh one ×2 bank (never ×4); repeat wipes refresh to three, never add six.
  Status badges, chains, opening bars and global activation notices explain them.
- **Warnings**: each drop creates an all-player four-second WARNING banner,
  blinking minimap marker, offscreen direction badge and SFX alarm. `dropNotice`
  remains independent of the latest card notice so a same-tick opening cannot
  overwrite it; warning audio is deduplicated by serial. Card sounds respect SFX.
- **Round and scoring**: at most **300 seconds**; the first completed deposit
  reaching **100 banked coins** ends early. Carried gold and party placement
  points do not count toward the target. Process deposits in actual completion
  order within a tick; later deposits cannot overtake an earlier 100-coin finish.
  Exact simultaneous completions are credited together and ranked by banked
  total, with equal totals sharing the better shared `POINTS` placement. The
  final time-limit tick can complete a deposit. `endReason` is `target` or `time`;
  awards happen once and the existing READY / party queue stays unchanged.
- **Bots**: route around real obstacles, gather toward a 12-coin haul, head to
  the common depot, then stop and wait for the full deposit hold. The return
  decision persists after a hit so a reduced haul does not lure a banking bot
  away. Outbound bots detour for nearby unclaimed airdrops and wait to open
  them; they can attack nearby carriers or interrupt an opener. Cards activate
  through exactly the same authority path as human players.
- **Arena polish (2026-10-25)**: the shared arena paints its own NITRO gauge and
  drift-charge bar, a 3-2-1/GO countdown and hides the survival HUD; SHIFT stays
  held for drifting (keyboard and the DRIFT touch button), the BRAKE touch button
  maps to `action`, and the canvas backing store is restored to 960×640 when the
  party advances to another game (rally sizes it to its widescreen view).
- **Scenery pass (2026-10-24)**: ~330 lawn trees plus sixteen planted groves and a
  blossom avenue along the opening straight; flower beds, shrubs, stones, lily pads
  and a garden pool painted into the cached ground texture; corner lamp posts,
  mushroom rings, park benches and flower pots; bobbling slime spectators gather
  beside the boards and the pool. Grandstands were removed on review (they faced the
  wrong way), so the start straight stays open. All props are decorative only and
  never affect collision.
- **Presentation**: textured gardens, raised mosaic plaza, gold showers with
  visible flight arcs, carrier labels, bank feedback, exchange beacon and a
  full-map minimap. Coins use the supplied six-pose `coin-spin.png` at 10 fps
  with per-coin phase offsets, fixed height and a stable center. World coins
  are drawn 20% larger; carrier badges use a static front-facing coin icon
  followed by × and the carried count. `coinSprite.js`
  samples the original sheet and keys only exterior-connected white at load
  time, preserving enclosed white highlights and the exact supplied artwork.
  Impact sparks and a small angry face are visible to everyone; only the victim
  gets a 0.32-second camera shake (HUD stays stable). Nearby impacts play a chip
  thud and a coin jingle, with local hits louder. `coinFeedback.js` consumes
  authoritative `hitSerial` changes once per hit, respects the SFX toggle and
  does not replay historical hits or new-round snapshots. Empty players still
  show impact feedback. Hats and rainbow body skins remain supported.
- **Shared party UI** (2026-10-23): the approved cream/gold/purple panel and
  green button skin now covers profile setup, room creation/joining, the eight-slot
  game shelf, the intro preference dialog, waiting terminal, all five mini-games
  in solo/online play, spectating, round standings and the podium. Existing home
  animation/artwork is retained; its rules dialog uses the same panel/font system.
  Nine-slice raster frames and locally hosted Lilita One / Nunito fonts are shared
  between CSS and Canvas. The lobby keeps its boarding sidebar. Landscape phones
  retain separate joystick/action space, compact setup controls and bounded,
  scrollable standings. Roster portraits show hats and animated rainbow paint.
  Asset provenance, extraction prompts and licenses are in `public/ui/README.md`.
- **Pickup audio**: `coin-pickup.wav` is the user's supplied video's original
  coin sound, trimmed from 0.161–0.813 seconds to a 0.652-second mono 44.1 kHz
  PCM clip, with only 1/5 ms edge fades and no pitch or speed change.
  `coinAudio.js` preloads and decodes it once, overlaps up to four one-shot
  voices, and stops them when SFX is muted or the player leaves the arena.
  Authoritative per-player `pickupSerial` / `pickupAt` events trigger only the
  local player's sound, including pickup-plus-bank and final-tick pickups.
  Repeated snapshots, remote pickups and late-join history do not replay it.
- **Files**: `coin.js`, `coinMap.js`, `coinRenderer.js`, `coinSprite.js`, `coinFeedback.js`, `coinEvents.js`, `coinAudio.js`, `coin-pickup.wav`, `coin-spin.png`; host shelf slot 04 and
  SOLO → COIN DASH. Existing intro/hold, READY and podium flow is reused.

Bench after Coin Dash: **Push Party** (shrink-arena sumo on a small platform) —
deferred because collision feel and netcode latency are the hardest parts of the
codebase to tune.


## 11. Laser Hop — Solo and online (2026-10-24)

- **Entry**: SOLO → LASER HOP with three practice bots, or multiplayer shelf
  slot 05 for 2–8 humans. Supports introductions, shuffled party queues, READY,
  cumulative points, final podium and choosing another lineup in the same room.
- **Shared start**: everyone stands in one vertical column at the same x. Players
  cannot move at all — steering input is ignored, so the only action is a jump.
  The deck height follows the party: `rows = max(6, 2×margin + (n−1)×1.6)`, so two
  players sit on a compact 6-row board and eight players extend the map downward
  to 14 rows, still one clean column (no squeezing). Space or JUMP uses the
  0.8s jump arc. No dash, pushing or midair double jump. Hats, colors and rainbow
  skins are retained.
- **Beam**: a full-height pink laser sweeps from right to left. Speed starts at
  **3.2 tiles/s**, rises **0.65 per wave**, and caps at **12.3 tiles/s (3.84×)**.
  Beams now launch while previous beams are still crossing the board. The first
  launch interval is about 2.76 seconds (previously 5.03), shrinking toward 1.25
  seconds. Faster trailing beams have a compensated launch interval so stationary
  crossing gaps remain at least 1.25 seconds throughout the map, including the
  left edge. Each launch has a 0.4-second emitter warning, a sound and a visible
  countdown so players near the right edge can anticipate the beam.
- **Jump**: 0.8-second parabolic arc, equal on keyboard and touch. A fresh press
  jumps; holding cannot automatically repeat or queue through landing. Contact
  while below the clearance height eliminates the player. Collision checks the
  whole swept contact interval using the player's relative movement, including
  takeoff/landing, backtracking through a passed beam and stopping at a wall.
  Each player's cleared count follows their position and counts each beam once.
  Practice bots never move either; they only time jumps, with per-bot error that
  grows as waves speed up.
- **Ending**: last surviving slime wins, or survivors share the win at 90 seconds.
  Simultaneous contacts are grouped; when a single survivor remains the round
  stops at that instant, before any later collision in the same frame. Placement
  points are awarded once. Spectating, retry, intro and results reuse shared UI.
- **Presentation**: mint tiled arcade deck, pixel beam glow/particles, a vertical
  starting queue, wave/speed HUD, per-player jump shadows and hit bursts. Launch,
  jump and elimination use existing synthesized SFX and obey the SFX switch.
- **Validation**: `test/laser.test.js` covers 2–8 starts, cosmetics/reset, countdown,
  movement speed/bounds, air control, relative swept collisions, landing hits,
  simultaneous finals, single-winner timing, per-player crossing counts, warning
  timing, shorter wave spacing, full 90-second survival at both map edges and
  fallible practice bots.


## 12. Shared low-latency multiplayer (2026-10-24)

- **Transport**: one same-origin, session-authenticated WebSocket for input and
  snapshots (`/realtime`), with the `ws` server dependency and native browser
  WebSocket. Lifecycle requests stay HTTP. SSE/HTTP fallback, reconnect with a
  full baseline, liveness checks, bounded socket backpressure and input-size /
  packet-rate limits keep old clients and interrupted connections usable.
- **Timing**: fixed 1/60 s server physics with wall-clock accumulation; 30 Hz
  snapshots. The clock bounds catch-up after a real process stall and does not
  use rounded timer intervals as simulated elapsed time. Clients generate the
  same fixed input frames at any render FPS, send at 30 Hz with immediate
  direction/action changes, and do not wait for each round trip before sending.
- **Prediction**: all six engines expose the exact movement through
  `stepPlayer`. Only the local player's movement, jumps, dashes and eligible
  tunnel motion are predicted. Authority snapshots acknowledge simulated
  sequences, discard confirmed inputs and replay pending frames. Small visual
  corrections settle over 70 ms; deaths, hits and teleports snap. Replay and
  speculative movement are bounded during an outage. Peers interpolate over
  40 ms without the renderers' former extra exponential delay.
  Rally uses its world-unit scale, a 70ms opponent buffer and shortest-angle
  heading interpolation. Its shared driving step predicts local terrain,
  steering, drift, nitro and recovery; nearby opponent contact uses disposable
  projected copies and is reconciled against authoritative collisions.
  Drift/brake remain held on every fixed frame, including multiple physics
  frames per rendered frame. Missing server frames retain Rally's held inputs
  for up to 350ms, with one-shot boost/recovery and explicit release/timeout.
- **Authority**: the server owns hits, bomb transfers, shared tunnel locks,
  terrain/floor changes, pickups, cards, deaths and scoring. It applies at most
  one player input frame per physics tick; action deduplication, bounded recent
  queues, stale-input expiry and per-round IDs prevent speed injection and
  duplicate/stale commands. Blur/orientation changes release queued movement.
- **Bandwidth**: each connection receives its own full baseline on join,
  reconnect and round change. Unchanged map, spawn, tile and coin sections are
  omitted from later snapshots and reconstructed immutably on the client.
  Private bot navigation paths are not transmitted. Slow connections skip old
  snapshots instead of accumulating seconds of stale state.
- **Validation**: unit coverage includes all five games' shared physics,
  30/60/120 render FPS, 200 ms RTT with jitter, reconciliation, duplicate actions,
  input flooding, map bounds, death/teleport correction, round isolation, snapshot
  reconstruction, backpressure, fallback and reconnect. Real service checks
  cover all five games (including an eight-player Coin Dash room), Laser Hop's
  complete READY/party flow, authentication and payload limits. Local input-to-
  peer snapshot measurements were 34–36 ms at approximately 30 snapshots/s;
  these are localhost measurements, not measurements of an Internet deployment.

## 13. Slime Rally — Online + Solo (2026-10-26)

An independent prototype at `/rally`, linked from the SOLO menu, plus a full
online mode in the party rooms (game id `rally`): two clockwise laps of **Jelly
Gardens** with 2–8 drivers. Solo runs one human and three AI drivers on the
dedicated page; online uses the shared arena canvas, room queue, ready gate,
spectator camera and party scoring (shared 10/8/6/… place points). The engine
exposes `needsStart()`/`start()` so the party server releases the race after the
five-second intro hold, and its `step()` accepts both native frames
(`steer/brake/drift/nitro`) and party frames (`x/y/jump/dash`).

Online also maps positive y / S / down to braking, `action` to held touch brake,
and `interact` / R / RESET to checkpoint recovery. Nitro decays back to cruising
speed through the normal deceleration rather than snapping instantly. Race
camera and skid history persist across snapshot objects using the round key.
Eight-entry standings fit the HUD; finished drivers get the same opponent-camera
switcher as solo, while disconnected karts stop participating in collisions.
`roundPoints` records placement; final `score` adds those points to prior party
points instead of replacing them. Eight live WebSocket clients, reconnect and
the full ten-second finish window passed along with the full 286-test suite.

- A roughly 13,685-unit circuit on a 4,000 × 2,900 map combines an overtaking
  straight, a double hairpin, an S section and wide bends. The road is 300 units
  wide, expanding to 480 around the start. Four karts start side by side with
  92-unit lateral spacing; eight entrants use two rows, 120 units apart. The
  launch straight stays fully wide for 800 units after the line, then smoothly
  tapers over the next 1,000. Physics, fences, map art and minimap share the same
  width profile, and bots retain their starting lanes before merging. The grass
  shoulder permits modest inside cuts at reduced speed. Outer safety fences
  and visible tire stacks are physical obstacles. Sixteen sequential gates
  per lap stop start-line reversing, cross-island skips and recovery shortcuts.
- Auto acceleration; A/D or left/right steer, S/down brakes.
  Normal steering is 1.35 rad/s (31% below the previous 1.95); drift steering
  remains 2.35 rad/s, making drift the tighter high-speed cornering option.
  Hold Shift while turning to reduce lateral grip and build a slide. Release a drift of at
  least 0.4 seconds to receive a short mini turbo and 10–35 nitro. Holding Shift
  on a straight or on grass cannot farm drift bonuses.
- Space spends 35 nitro on a 1.15-second burst. All drivers start at 70 with
  a 100 cap and 2.5/second passive recharge; normal/boost/grass target speeds
  are 440/650/195. Bots use the same physics, resources and collision rules.
- Cars exchange impulses and separate on contact. Collisions show sparks,
  sound and a brief local camera shake. Skid marks, charge sparks and cyan
  exhaust communicate drifting and boost. Existing slime colors and hats
  remain on the drivers. Map art is procedural and cached once.
- R recovers 55 units behind the last earned checkpoint, stops the car and
  costs 15 nitro, with a two-second cooldown. Each driver finishes after two laps.
  Both laps use `START_FINISH`, the painted checker stripe beside the common
  spawn grid. Ordered gates plus a forward segment crossing within the paved
  span decide lap completion, not accumulated projected distance alone. The
  same crossing fraction gives the finish time and exact stopped position.
  Nearest-road switches through hairpins can bias accumulated progress on a
  valid racing line. Crossing never requires that estimate to be within a
  small distance tolerance; each earned lap rebases progress to the stripe.
  The earliest crossing opens a full ten-second window, even if everyone finishes
  early or the window extends beyond 120 seconds. Without a finisher, the race
  ends at 120 seconds. Simulation stops exactly at the window deadline: finished
  cars sort by crossing time; unfinished cars use their progress at that moment.
  Final placements and points then freeze, including last-second overtakes.
- A local finisher automatically spectates the highest-ranked opponent still
  racing. Previous/next buttons, Q/E, A/D and left/right cycle opponents, without
  sending them any driving input. A manual selection survives changes in rank;
  when the watched car finishes, the camera moves to another active opponent.
  With all cars finished, cameras remain available until the timer expires.
  A new target cuts directly to its chase camera; its lap, position and minimap
  arrow update together. The footer shows the watched driver's name and speed;
  a shared top banner shows seconds until results. Restart restores the local
  driver's camera and controls. These controls also fit landscape phones.
- A START RACE button is followed by three pixel start lights and a 3/2/1/GO panel.
  A SPACE keycap explains nitro at the start; after GO it moves above the road
  and disappears on the first boost or after six seconds. Pause hides the cue,
  and restart resets it. The same compact layout fits landscape phones.
- Shared cream/gold/purple party UI, low-angle perspective chase camera,
  position/lap counter, small map and nitro gauge. The view smoothly follows the
  car's nose, including during sideways drifts. A sky horizon and distance scaling
  reveal more of the road ahead. Canvas 2D samples the cached flat ground into a
  512-pixel-wide scanline buffer; props and cars share that projection and sort
  far to near. The kart is now actual 3D geometry: beveled/sloping body, cockpit,
  engine, dual exhaust, rear wing and four independent cylinder wheels. Wheels
  roll with travel distance; front wheels steer; nitro uses tapered 3D flames.
  Height-aware face projection, culling, depth sorting and flat lighting retain
  the small pixel-game look without changing the 2D driving simulation.
  Trees, signs and slime drivers stand upright; foreground trees fade if
  they would obscure the local car. Physics remain entirely 2D. Names and HUD
  remain upright; the fixed-orientation map shows a heading arrow.
  Landscape phones have held steering, brake and
  drift controls, plus nitro. P/Esc pauses; blur/background/portrait pauses
  locally. This solo prototype does not change online pause behavior.

`rallyAudio.js` shares continuous filtered tire-friction and nitro jet sounds
between solo and online. Actual local driving state, including prediction,
starts/stops the loops each frame; mute, pause, leaving and finish fade them out.

Files: `rallyTrack.js`, `rally.js`, `rallySpectator.js`, `rallyRenderer.js`,
`rallyKart.js`, `rallyAudio.js`, `rallyApp.js`, `rally.html`, `rally.css`, `test/rally.test.js`,
`test/rally-audio.test.js`,
`test/rally-spectator.test.js`, and `test/rally-kart.test.js`.
`/rally-kart` previews the same model from selectable/orbiting views. The editable
seven-node GLB is `Models/slime-rally-kart.glb`; regenerate it using
`node scripts/export-rally-kart.mjs`. Slime/accessory sprites remain separate.
No new dependencies.
