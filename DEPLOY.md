# PartyGame — current hosting

Public game: https://partygame-slime-arcade.amplepika131.chatgpt.site

ChatGPT Sites serves the frontend and assets; a same-origin gateway forwards game HTTP/WebSocket/SSE to the existing Node backend. All eight games support online rooms. The root and `/home` show the opening/menu; START goes to `/party`.

## Render Node backend

| Setting | Value |
| --- | --- |
| Repository | Private `David131131/PartyGame` |
| Branch | `codex/partygame-sites-backend` |
| Runtime | Node 24 |
| Build / start | `npm ci --omit=dev` / `npm start` |
| Host | `0.0.0.0` |
| Health check | `/healthz` |
| Compute / region | Free, **one instance**, Virginia |
| Service ID | `srv-dbhtrifb9u1s73avvb00` |
| Origin | https://partygame-m0zi.onrender.com |

The tracked `render.yaml` describes this configuration. Render uses Node, not Docker. Git pushes to the deployment branch trigger deployment.

Latest gameplay release: `3d13ff2eeb3836f0c34884b46440405793aa1a01`; verified Live as deployment `dep-dbihn6ei0phs739epipg` on 2026-10-30. Later documentation-only commits may have newer deployment IDs without a gameplay change.

Rooms are in process memory: restart, redeploy or idle sleep clears them. Keep one instance. The Free service can sleep after inactivity, and a cold request can take about a minute to wake; warm-room verification must not be presented as a cold-start measurement.

## Sites frontend and gateway

- Checkout: sibling `../sites/partygame`.
- Project: `appgprj_6ae3ca5734848191bc0b4f0ad067e674`; preserve its public audience.
- Runtime variable `GAME_SERVER_ORIGIN` selects the Node origin above.
- Proxy only `/api/*`, `/realtime`, `/events`; preserve streaming/upgrade behavior.
- Strip Sites cookies, incoming Authorization and ChatGPT identity before forwarding.
- Maintain the normal Sites source-helper → package → save version → deploy workflow. Credentials belong only in session memory/stdin, never source or archives.
- Latest gameplay frontend source: `1259c4609b3db3ccbb8e986dd866d8ab94637158`, saved version 13; deployment `appgdep_6ae51bb2dba48191aca614c0300cb879` succeeded.
- Corresponding shared runtime JS/assets in both checkouts must match for gameplay changes. Documentation/package cleanup alone does not need a new Sites version.

## Before and after a gameplay release

1. Run `npm run check:files`, `npm test` and the relevant local live tests.
2. Publish matching Node and Sites runtime files; do not replace this project with Dean's version.
3. Confirm Render's deployed commit and Sites' successful deployment.
4. Verify public room creation/join, the changed mechanic and result/reconnect flow.
5. Keep Handshake's project link at the public root, not localhost or a private preview.

Verification history is in [docs/VERIFICATION.md](docs/VERIFICATION.md). The [submission draft](HANDSHAKE_SUBMISSION.md) records the final manual contest step.
