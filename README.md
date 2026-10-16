# PartyGame — SkyWalker

The first pixel-art multiplayer party-game demo. Currently ships **SkyWalker** only.

## Run

Requires Node.js 22 or newer. Zero npm dependencies — no install or build step.

```sh
npm start
```

Open http://localhost:4173. Click **PRACTICE** to play against 3 bots, or open two browser windows, create a room, and join with the 6-character room code.

## Controls & rules

- WASD / arrow keys to move; Space to hop (no cooldown — jump again the moment you land). Phones get an on-screen D-pad and jump button.
- Tiles you step on vanish 1 second later; stepping on them again does not refresh the timer.
- Fall into a hole or walk off the platform and you're out. Last walker standing wins; simultaneous falls tie.
- After 45 s the outer ring starts collapsing; the round hard-stops at 120 s, surviving players tie.
- Multiplayer supports 2–8 players, no bots. The host starts / restarts rounds; hosting passes to the next player when the host leaves.
- Practice mode and multiplayer share the same rules engine. The server simulates authoritatively, broadcasts state over SSE, and receives input over HTTP.

## Play on the same Wi-Fi

The server binds to localhost by default. To let friends on the same Wi-Fi join:

```sh
HOST=0.0.0.0 npm start
```

Friends open this machine's LAN IP with port `4173` and enter the room code. Everyone must connect to the same server. There is no public deployment yet; a local localhost address cannot be used for the final Handshake submission.

## Deploy (Replit)

The game is a single zero-dependency Node server, so it deploys anywhere Node 22+ runs. Recommended path for the Handshake submission:

1. Create a Replit project and upload this folder (or push it from Git).
2. Add a `replit.nix` with `pkgs.nodejs_22` so Replit runs Node 22.
3. Set the run command to `npm start` (Replit auto-detects `package.json`).
4. Open the public `.replit.dev` URL, create a room, and confirm a second device can join with the code. Submit **that** URL to Handshake — never a localhost address.

> Rooms and rounds live in memory, so a host that restarts or sleeps mid-game resets everything. Keep that in mind when picking a host: free tiers that suspend idle projects (Render, Glitch) only sleep when nobody is playing, since the game's traffic keeps them awake.

## Verify

```sh
npm test
```

## Demo boundaries

Rooms and rounds are kept in memory only and disappear on restart. Players idle for 15 seconds without a heartbeat are removed; a refresh requires rejoining, and in-progress rounds reject new players. No public matchmaking, accounts, persistence, party scoring, extra mini-games, or production release yet. Sound effects default to off. All pixel art is drawn procedurally on Canvas with no external image assets; the UI font loads from the web when online and falls back to a system font offline.

This project is a local preview, not a finished deployed product.
