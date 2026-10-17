# PartyGame — Design Baseline

Merged vision for the Handshake "Create a Multiplayer Game" submission.
Sources: founder's original idea, ChatGPT design review, current codebase state (v0.1 demo).

## 1. Elevator pitch

A 2–8 player, room-code party game. One party = several short mini-game rounds
(each ≤ 3 minutes), chosen manually or drawn from a game pool. Friends join from
any phone or laptop with a room code — no logins, no installs. First launch ships
three mini-games: **SkyWalker**, **PeekaBoo**, **Hot Potato**.

## 2. Locked pillars (v1 scope)

- 2–8 players per party, room-code join
- Unified top-down view, one primary action key per mini-game
- Three launch mini-games; every round ≤ 3 minutes
- Unified party scoring; each mini-game's max score stays comparable

## 3. Party session flow

```
Create room → friends join → setup rounds → ready → rules card → mini-game
→ round results → next mini-game → … → final podium (party total)
```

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
- Party scoring: survival games score by placement; team games (PeekaBoo) score by side.
  Exact values tuned through playtesting; keep per-game max scores balanced.

## 4. SkyWalker — survive the vanishing floor

**Current demo already implements most of this spec** (marked ✓):

- ✓ Top-down floating tile arena over open sky, safe spawn points
- ✓ First step starts a 1-second decay; re-stepping never resets it
- ✓ Tile states normal → cracking → red flash → gone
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

## 5. PeekaBoo — hide & seek, disguise edition

Hiders disguise as objects in the room (pillow, lamp, plant, toy box…). Seekers hunt
unnatural placement and movement. 30 s hide phase, then hunt phase.

### Seeker / time table (overrides the original "below 4 / above 4" rule)

| Players | Seekers | Hiders | Hide | Hunt | Total |
|---:|---:|---:|---:|---:|---:|
| 2 | 1 | 1 | 30 s | 60 s | 90 s |
| 3 | 1 | 2 | 30 s | 80 s | 110 s |
| 4 | 1 | 3 | 30 s | 100 s | 130 s |
| 5 | 1 | 4 | 30 s | 120 s | 150 s |
| 6 | 2 | 4 | 30 s | 100 s | 130 s |
| 7 | 2 | 5 | 30 s | 120 s | 150 s |
| 8 | 2 | 6 | 30 s | 140 s | 170 s |

Keeps "+20 s per extra player" for the one-seeker range; re-baselines when the
second seeker appears. Max total 170 s — inside the 3-minute cap. Map size scales
with player count too, not just time.

### Round flow

1. Sides assigned; seekers see a waiting screen only
2. Hiders spawn scattered, 30 s to pick a spot and disguise
3. Seekers enter; hunt begins
4. All hiders caught → seekers win; timer ends with a hider alive → hiders win

### Check action (no blind clicking)

- Seekers must stand close to an object to check it
- Correct check = instant catch; wrong check drains energy, slow regen
- Successful catch refunds some energy

### Hider agency

- Can move while disguised, but a moving "object" looks wrong
- A few disguise changes per player
- Last 30 s: surviving hiders emit short directional sounds to break stalemates
- No full-map reveal ability in v1

### Ghost spectating (kept from original idea)

- Caught players become translucent ghosts: move freely, see all hiders' true
  identities/positions, no collision, no object triggers, no footprints
- Living players cannot see ghosts; ghost chat visible only to other ghosts

### Fairness

- 2 players: swap roles if PeekaBoo plays twice in a party
- Larger groups: prefer players who haven't been seeker yet

## 6. Hot Potato — sunset bazaar chase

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


## 7. UI / UX direction

Bright, rounded, toy-like 2D style. One character body per player, distinguished
by color / hat / face; each mini-game swaps the scene theme.

- **Home**: PARTY GAME title, two buttons (Create / Join), nickname + color pick,
  join = room code input, no account
- **Lobby** (desktop: players left, settings right; mobile: landscape with the room panel beside the arena): player stand + ready states + host crown, room code with
  copy-invite, free-pick / random-party settings with game cards, round count,
  estimated time, emoji reactions, host Start button
- **Rules card** before each mini-game: one-line goal, controls, win condition,
  short animation; full version first time, shortened on repeats
- **In-game HUD**: center-top timer; top-left game name + round #/total; top-right
  alive count or team counts; bottom action button + cooldown; name tags above
  players (hide enemy hider names in PeekaBoo)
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

## 8. Current codebase mapping

| Layer | Status |
|---|---|
| SkyWalker engine (`public/engine.js`) | Done; `createGame(players)` + `step(game,dt,inputs)` interface is the template for future mini-games |
| Server (`server.js`) | In-memory single-game rooms with SkyWalker/Hot Potato registry, six-digit numeric room codes, SSE state and HTTP input; round scores carry forward. Multi-game scheduler/random order and late-join spectating remain future work |
| Client (`public/app.js`, renderers) | Profile/customization, room flow, eight-slot game shelf, per-game renderers, practice, landscape-only mobile controls (joystick or D-pad); only one mini-game can be selected per room |
| Hot Potato (`public/potato.js`, `potatoRenderer.js`) | Playable locally and online; latest rules in §6 |
| PeekaBoo | Next contributor task; implementation scope, role visibility and verification in `HANDOFF.md` |
| Handshake readiness | UI + server messages in English; `replit.nix` ready; public deployment pending |

## 9. Next development handoff (updated 2026-10-17)

The next contributor implements **PeekaBoo**, using §5 as the first-demo design
baseline and `HANDOFF.md` for the current file map, integration work and acceptance
checklist. That table uses one seeker for 2–5 players and two for 6–8; it differs
from the earliest verbal “above four” idea, so do not mix the two rules.

PeekaBoo needs per-role server snapshots: waiting seekers cannot receive hidden
positions, living players cannot receive ghost positions, and object disguises
must not expose player identities. The current full-state broadcast needs a
PeekaBoo-specific projection; hiding data only in the renderer is insufficient.

Team scoring values remain to be tuned. Keep them separate from the existing
survival placement scoring and document the first-demo values. Multi-round
selection, random order and the final party podium remain later work.

## 10. Color Rush — Solo prototype (2026-10-17)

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
use the same movement speed. This prototype is solo-only; it does not replace
PeekaBoo's handoff or add a host-room game selection.
