<p align="center">
  <img src="public/title.webp" alt="PartyGame" width="260">
</p>

<h1 align="center">PartyGame</h1>

<p align="center">
  Eight mini-games. One slime party.<br>
  A pixel-art browser arcade for 2–8 players, with online rooms and solo practice.
</p>

<p align="center">
  <a href="https://partygame-slime-arcade.amplepika131.chatgpt.site/home"><strong>Play online</strong></a>
  · <a href="#mini-games">Mini-games</a>
  · <a href="#run-locally">Run locally</a>
  · <a href="#development">Development</a>
</p>

Customize your slime, invite friends with a six-digit room code, and build a lineup of games. Each round awards points by placement; the player with the highest total wins. Tied players share the points for the places they occupy.

No installation or account is needed to play. Use a desktop browser or turn your phone sideways for landscape touch controls.

## Gameplay

| SkyWalker | Coin Dash |
| :---: | :---: |
| ![SkyWalker: slimes survive on disappearing grass tiles](public/intro/skywalker-v1.webp) | ![Coin Dash: collect coins and bring them to a shared bank](public/intro/coin-v1.webp) |
| **Slime Rally** | **Slime Scramble** |
| ![Slime Rally: drift and boost around a kart track](public/intro/rally-v1.webp) | ![Slime Scramble: jump through a third-person obstacle course](public/intro/scramble-v1.webp) |

*Captured from the game's own engines and renderers.*

## Mini-games

All eight games support online rooms and solo practice.

| Game | The challenge | Guide |
| --- | --- | --- |
| **SkyWalker** | Keep moving as tiles disappear beneath you. Be the last slime standing. | [Rules and controls](docs/games/skywalker.md) |
| **Hot Potato** | Pass the bomb before it explodes. Use dashes, boosts and bomb-only tunnels. | [Rules and controls](docs/games/potato.md) |
| **Color Rush** | Find the called color in three seconds. Safe tiles get scarcer each round. | [Rules and controls](docs/games/colorrush.md) |
| **Coin Dash** | Collect coins, dodge thieves and deliver to the shared bank. First to 80 wins, with a five-minute limit. | [Rules and controls](docs/games/coin.md) |
| **Laser Hop** | Jump over unpredictable single and double lasers as the pace increases. | [Rules and controls](docs/games/laser.md) |
| **Slime Rally** | Race two laps with drifting, nitro and collisions. | [Rules and controls](docs/games/rally.md) |
| **Slime Sumo** | Charge up and knock opponents off a shrinking floating arena. | [Rules and controls](docs/games/sumo.md) |
| **Slime Scramble** | Clear four obstacle trials, save checkpoints and race to the finish. | [Rules and controls](docs/games/scramble.md) |

## Play with friends

1. Open the [game](https://partygame-slime-arcade.amplepika131.chatgpt.site/home), press **START**, and choose your name, slime color and accessory.
2. **Create a room** and choose its games, or **join** with a friend's six-digit code.
3. Explore the waiting terminal's parkour course while everyone arrives. Its first finisher earns the party's exclusive animated rainbow skin.
4. The host starts the party. If introductions are enabled, watch five seconds of gameplay and press **READY**; play begins when everyone is ready.
5. Compete for points and press **READY NEXT** between games. The final scoreboard crowns the party winner, including shared winners when tied.

Movement games use **WASD / arrow keys**; jumping games use **Space**. Phone players use the joystick and action buttons. Laser Hop uses jumping only; Rally uses **A/D** to steer, **Shift** to drift and **Space** for nitro. Each introduction explains the game's own actions.

Want to warm up? The **SOLO** menu offers practice against bots. Rally, Sumo and Scramble also have direct practice pages at `/rally`, `/sumo` and `/scramble`.

## Run locally

Requires **Node.js 22 or newer**. Production has been tested on Node.js 24.

```sh
git clone https://github.com/David131131/PartyGame.git
cd PartyGame
npm ci
npm start
```

Open [http://localhost:4173](http://localhost:4173). The Node server serves the game directly; no frontend build step is required.

For multiplayer on the same Wi-Fi, start the server with a LAN binding:

```sh
# macOS / Linux
HOST=0.0.0.0 npm start
```

Friends then open `http://<your-computer-LAN-IP>:4173` and join the same room. Only the host needs Node.js. See [local setup](LOCAL_SETUP.md) for Windows PowerShell, alternate ports and route details.

## Development

The game uses **JavaScript ES modules, Canvas rendering, Node.js and WebSockets**. The only Node runtime dependency is [`ws`](https://github.com/websockets/ws).

- **Server-authoritative gameplay:** the server settles hits, pickups, checkpoints, eliminations, placements and points.
- **Responsive multiplayer:** fixed 60 Hz simulation, 30 Hz snapshots, local prediction and reconciliation, remote interpolation and reconnect handling. HTTP/SSE provides a fallback transport.
- **Hosted game:** ChatGPT Sites serves the frontend and media; a same-origin gateway connects to a Render Node service. The standalone Node version runs from this repository.

Rooms are stored in memory. Restarting or redeploying the Node server clears them; a sleeping host can also delay the first connection.

### Checks

```sh
npm run check:files
npm test
```

To include full multiplayer integration tests, keep a **separate local server** running and use:

```sh
# macOS / Linux; complete rounds can take several minutes
DEMO_TEST_URL=http://localhost:4173 npm test
```

The ordinary test run skips those live-server tests. See the [verification record](docs/VERIFICATION.md) for previous test scope and results.

### Project structure

```text
public/          Browser clients, game engines, renderers, UI and playable media
server.js        Room APIs, game sessions and static asset serving
test/            Engine, rendering, audio, scoring and multiplayer tests
testSupport/     Shared test helpers
scripts/         File checks, intro recording and source packaging tools
docs/            Per-game guides, file catalog, assets and verification records
Models/          Editable Slime Rally kart model
Pictures/        Original reference artwork and source media
```

Start with the [file index](docs/FILE_INDEX.md) or [game catalog](docs/game-files.json) to find a game's engine, renderer and supporting files. Hosting details are in [DEPLOY.md](DEPLOY.md); maintainer context is in [HANDOFF.md](HANDOFF.md).

## Credits

Created for Handshake's multiplayer game challenge with help from ChatGPT and Codex. Slimes, game scenes and mini-game covers are drawn in project code; supplied artwork and AI-generated music provide additional visuals and sound.

See [asset provenance and bundled licenses](docs/ASSETS.md) for sources and font license files. Historical design and submission notes remain in the documentation.

**Good Luck, Have Fun!**
