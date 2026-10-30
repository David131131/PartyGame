# PartyGame — Handshake submission draft

Checked on 2026-10-29. The browser form has been filled but has **not** been published.

- Mission: https://app.joinhandshake.com/learn/create-a-multiplayer-game-8d7d59b5
- Form: https://app.joinhandshake.com/learn/create-a-multiplayer-game-8d7d59b5/submit
- Project title: **PartyGame**
- Project URL: **https://partygame-slime-arcade.amplepika131.chatgpt.site** — filled in the browser after public multiplayer verification.
- Cover uploaded: `artifacts/coin-dash-party-ui-desktop.png` (actual gameplay, 1440 × 1000).
- Description: updated for all eight online games; under 500 characters.

> PartyGame is a pixel-art slime party game for 2–8 players. Join with a room code and compete across eight online mini-games, from disappearing-tile survival and coin delivery to racing and obstacle courses. No login or install is needed. Built with ChatGPT and Codex, the project grew through repeated playtesting, with a focus on responsive controls, synchronized gameplay, and short video tutorials. Next: add more maps and expand mobile playtesting.

## Verified requirements

At least two players on separate devices, understandable rules, and a live game that other people can reach. Publishing guidance lists ChatGPT Sites, Netlify and Vercel as recommendations, not an exclusive required platform. The submission form asks for title, playable URL, gameplay cover and a description of up to 500 characters. Its existing Share to Showcase checkbox was left selected; no final Publish action was taken.

The official rules PDF gives the contest deadline as **2026-10-30 11:59 PM Pacific**, equivalent to **2026-10-31 2:59 AM America/New_York**, although the mission overview says October 31. Use the earlier stated deadline when planning.

- Official rules: https://go.joinhandshake.com/rs/390-ZTF-353/images/%5BAI_Skills_Studio_Challenge%5D_Contest_Official_Rules.pdf?version=0
- Submission help: https://support.joinhandshake.com/hc/en-us/articles/43389244796823-Submit-Your-Project-from-a-Mission

## Public hosting fit

The current game runs a Node.js HTTP/WebSocket/SSE server with in-memory room state. A continuously running Node web service with **one instance** can preserve this implementation. Render's Node Web Services support WebSockets; the repo already has `render.yaml`. ChatGPT Sites uses Workers for hosted server code, so a direct static-folder upload does not run the existing backend.

The user selected **ChatGPT Sites** on 2026-10-29. The independent frontend and
gateway source is in `../sites/partygame`; gameplay remains on the original Node server.
Sites project ID: `appgprj_6ae3ca5734848191bc0b4f0ad067e674`.
Expected origin: `https://partygame-slime-arcade.amplepika131.chatgpt.site`.
The full game is deployed with public access and **public multiplayer verified**.
The Sites production runtime did not provide
the configured Durable Object room namespaces. The capability check and room
creation both returned 503; deployment success alone does not establish room
compatibility. The public UI can open without ChatGPT login. Google login is no
longer needed, and no Google-account interaction was performed.
The local port passed shared seven-game introductions, eight-player reconnect,
Laser Hop results, Scramble HTTP/SSE fallback and media range checks.

The user approved a Sites frontend with an independently hosted Node.js game
server. Render is live at `https://partygame-m0zi.onrender.com`, with Node 24,
Free compute, one Virginia instance and `/healthz` returning 200 with `{"ok":true}`.
Service: `srv-dbhtrifb9u1s73avvb00`; deployment: `dep-dbhtrivb9u1s73avvccg`.
Only `David131131/PartyGame` was authorized for the Render GitHub app.
Deployment branch: `codex/partygame-sites-backend`; source: `787b21b626ebb55be6b65cd817121567d4d02c00`.
Sites `GAME_SERVER_ORIGIN` is configured and environment revision 1 is deployed.
Sites deployment: `appgdep_6ae3e2407e408191918e73bcc2a848c0` (succeeded).

All four public live suites passed: seven-game introduction/READY gates, eight-player
reconnect and host transfer, Laser Hop results/scoring, and Scramble HTTP/SSE input.
Two real browser clients also joined one public room, watched a looping decoded
video, waited for both READY buttons and reached the same final standings.
See `artifacts/sites-public-live-tests.log`, `artifacts/sites-public-waiting-room.png`
and `artifacts/sites-public-introduction.png`.

The project link is filled and Publish is enabled. No final Publish was clicked.
Ready-to-submit screenshot: `artifacts/handshake-ready-to-publish.png`.
The contest rules state that entry accepts
the rules and prohibit automated entries; the final contest submission should be
completed manually by the entrant.

