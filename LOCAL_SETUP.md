# PartyGame — local setup

All eight games run from the same Node server. Only the host computer needs Node.js; players use a browser.

## Start

Use Node.js 22+; production is tested on Node 24.

```sh
cd PartyGame
npm ci
npm start
```

Open http://localhost:4173/. The animation leads to the home menu, then START → slime/name → create or join a room. SOLO offers all eight games. Online rooms need at least two people.

The game has no frontend build step. Python 3 is only needed for the optional submission ZIP tool.

## Same-Wi-Fi multiplayer

macOS/Linux:

```sh
HOST=0.0.0.0 npm start
```

Windows PowerShell:

```powershell
$env:HOST = "0.0.0.0"
npm start
```

Share the host computer's LAN address with port 4173, for example `http://192.168.1.23:4173`. Everyone must open the same host. Keep the server terminal running. Phone UI uses landscape orientation.

If the port is occupied, select another port (macOS/Linux: `PORT=4180 npm start`; PowerShell: `$env:PORT="4180"; npm start`). For LAN access retain HOST as above.

## Verify

```sh
npm run check:files
npm test
# With the local service running, opt into all live protocol tests:
DEMO_TEST_URL=http://localhost:4173 npm test
```

PowerShell live tests:

```powershell
$env:DEMO_TEST_URL = "http://localhost:4173"
npm test
Remove-Item Env:DEMO_TEST_URL
```

The baseline after the latest gameplay update is 427 tests: 410 passed and 17 opt-in integration tests skipped. Live checks can take several minutes because they play complete rounds.

## Routes

| URL | Purpose |
| --- | --- |
| `/`, `/home` | Opening animation and home menu |
| `/party` | Customization, room setup, eight-game shelf and party play |
| `/rally` | Standalone Slime Rally practice |
| `/sumo` | Standalone Slime Sumo practice |
| `/scramble` | Standalone Slime Scramble practice |
| `/rally-kart` | Editable kart mesh preview |
| `/healthz` | HTTP health check |

Room codes belong to one running server instance; restarting clears rooms. Different networks should use the [public game](https://partygame-slime-arcade.amplepika131.chatgpt.site). Deployment details are in [DEPLOY.md](DEPLOY.md).
