# PartyGame — Handshake submission draft

Checked on 2026-10-29. The browser form has been filled but has **not** been published.

- Mission: https://app.joinhandshake.com/learn/create-a-multiplayer-game-8d7d59b5
- Form: https://app.joinhandshake.com/learn/create-a-multiplayer-game-8d7d59b5/submit
- Project title: **PartyGame**
- Project URL: pending a verified public deployment; do not submit a localhost or LAN URL.
- Cover uploaded: `artifacts/coin-dash-party-ui-desktop.png` (actual gameplay, 1440 × 1000).
- Description: 446/500 characters.

> PartyGame is a pixel-art slime party game for 2–8 players. Join with a room code and compete across seven online mini-games, from disappearing-tile survival and coin delivery to racing and obstacle courses. No login or install is needed. Built with ChatGPT and Codex, the project grew through repeated playtesting, with a focus on responsive controls, synchronized gameplay, and short video tutorials. Next: bring the Slime Sumo solo demo online.

## Verified requirements

At least two players on separate devices, understandable rules, and a live game that other people can reach. Publishing guidance lists ChatGPT Sites, Netlify and Vercel as recommendations, not an exclusive required platform. The submission form asks for title, playable URL, gameplay cover and a description of up to 500 characters. Its existing Share to Showcase checkbox was left selected; no final Publish action was taken.

The official rules PDF gives the contest deadline as **2026-10-30 11:59 PM Pacific**, equivalent to **2026-10-31 2:59 AM America/New_York**, although the mission overview says October 31. Use the earlier stated deadline when planning.

- Official rules: https://go.joinhandshake.com/rs/390-ZTF-353/images/%5BAI_Skills_Studio_Challenge%5D_Contest_Official_Rules.pdf?version=0
- Submission help: https://support.joinhandshake.com/hc/en-us/articles/43389244796823-Submit-Your-Project-from-a-Mission

## Public hosting fit

The current game runs a Node.js HTTP/WebSocket/SSE server with in-memory room state. A continuously running Node web service with **one instance** can preserve this implementation. Render's Node Web Services support WebSockets; the repo already has `render.yaml`. ChatGPT Sites uses Workers for hosted server code, so a direct static-folder upload does not run the existing backend.

The user selected **ChatGPT Sites** on 2026-10-29. An independent port is being
prepared in `../sites/partygame`; the original Node project remains unchanged.
Sites project ID: `appgprj_6ae3ca5734848191bc0b4f0ad067e674`.
Expected origin: `https://partygame-slime-arcade.amplepika131.chatgpt.site`.
The full game has been deployed and public access enabled, but this is **not a
verified public multiplayer URL**. The Sites production runtime did not provide
the configured Durable Object room namespaces. The capability check and room
creation both returned 503; deployment success alone does not establish room
compatibility. The public UI can open without ChatGPT login. Google login is no
longer needed, and no Google-account interaction was performed.
The local port passed shared seven-game introductions, eight-player reconnect,
Laser Hop results, Scramble HTTP/SSE fallback and media range checks.

The user approved a Sites frontend with an independently hosted Node.js game
server. The same-origin gateway is deployed but no external backend is configured.
Render Free / Node / one Virginia instance is being prepared on deployment branch
`codex/partygame-sites-backend`. A Render account connection is still needed.
Resolve hosting and test two public clients before adding the URL to the form. The contest rules state that entry accepts
the rules and prohibit automated entries; the final contest submission should be
completed manually by the entrant.

