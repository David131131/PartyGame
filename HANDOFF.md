# PartyGame — current handoff

Updated 2026-12-10, America/New_York. Start with [README.md](README.md) and the [file index](docs/FILE_INDEX.md). The previous long handoff is preserved in [docs/archive/HANDOFF-before-submission-2026-10-30.md](docs/archive/HANDOFF-before-submission-2026-10-30.md); it is historical.

## Current project

- The owner's version is in this repository. Do not replace it with the separate Dean checkout.
- Eight online games and solo practice: SkyWalker, Hot Potato, Color Rush, Coin Dash, Laser Hop, Slime Rally, Slime Sumo, Slime Scramble.
- Engine/render/support/media/test ownership is recorded in [docs/game-files.json](docs/game-files.json), with a guide for each game under `docs/games/`.
- Root/home opens the animation and main menu; `/party` opens customization and room flows.
- 2–8 real players join one server with a six-digit code, without login or installation.
- Use the existing bright pixel UI, shared slime sprite, accessories and landscape phone controls.

## Latest gameplay decisions

- Post-submission music patch: user supplied Doubao “蹦跃云间” for Scramble and explicitly authorized updating the existing site. `public/scramble-bgm.m4a` now plays in standalone and online Scramble; SFX remain independent. Preserve the original sealed `release/PartyGame-submission-2026-10-30/` materials as the submitted-era backup.

- Laser Hop: jump-only starting column; seeded irregular single/double groups. Pairs share speed and have 0.22–0.32s spacing for one jump. At least 1.08s between groups at the far-left edge, with acceleration compensation. Speed rises from 3.2 by 0.8 per wave to 24 tiles/s. The first two beams are singles. Solo and server use the same engine.
- Coin Dash: current implemented target is **80 banked coins**, or highest banked total at five minutes. The older 100-coin wording is superseded. Shared bank, 1.5s deposit, hit interruption, spill-half, peripheral air drops/cards remain.
- Shared scoring: preserve elimination/finish order. Only genuinely tied ranks share the average of their occupied position points. Four-player 4th/3rd then tied 1st is **4, 6, 9, 9**. Round settlement is idempotent; party totals and co-champions retain fractions.
- Rally: all sequential gates, two physical forward crossings of the painted start/finish stripe; a full ten-second window after the first finish. Scramble: four checkpoint trials and a 20-second finish window capped at three minutes. Sumo: server-owned charge/collisions/elimination.
- Introduction: watch five seconds of visible video, then READY; wait for every player before the ordinary countdown. Reconnect/host transfer/leavers are handled. READY NEXT is a separate between-round vote.

## Architecture and deployment

- Original Node source: current repository, no game build step; `npm ci`, then `npm start`.
- Source branch used by Render: `codex/partygame-sites-backend` in `David131131/PartyGame`. The GitHub default branch is `main`; keep intended release changes synchronized. Do not alter unrelated branches or repository access without the owner's request.
- Frontend/gateway checkout: sibling `../sites/partygame`; its runtime/public files must match corresponding original files when gameplay changes.
- Sites project: `appgprj_6ae3ca5734848191bc0b4f0ad067e674`, existing public audience.
- Public URL: https://partygame-slime-arcade.amplepika131.chatgpt.site
- Node origin: https://partygame-m0zi.onrender.com, one Free Node 24 instance, Virginia, health `/healthz`.
- Gateway preserves WebSocket/SSE but strips Sites cookies, Authorization and ChatGPT identity. Never expose repository credentials in documentation, scripts, logs or archives.
- Use the Sites skill for frontend publication. Read [DEPLOY.md](DEPLOY.md) before changing hosting. No paid services are needed.

## Verification and preparation

- Gameplay baseline: `3d13ff2eeb3836f0c34884b46440405793aa1a01`. Later Scramble music patch is published as Sites version 14; see the verification record.
- Laser update: 410 default tests passed, 17 live tests opt-in; 23 Laser tests include 72 full-round seed/position/frame-rate cases. Local synchronization and public Laser result/reconnect/READY tests passed.
- On the same date, public eight-client Rally, Scramble and Sumo full-round tests passed. See [verification record](docs/VERIFICATION.md) for scope and logs.
- Run `npm run check:files` and `npm test` before packaging; test the extracted source ZIP rather than assuming the archive is complete.
- Source package command: `python3 scripts/prepare_submission.py`. This is a maintainer tool, not a game runtime requirement.
- Preserve original user artwork/briefings. No destructive cleanup is needed; generated QA material is excluded from deliverables.

## Submission

See [HANDSHAKE_SUBMISSION.md](HANDSHAKE_SUBMISSION.md). The user reported submitting the project. A submitted confirmation has not been independently inspected. The user explicitly requested this later Scramble music update regardless of uncertainty about judges considering post-submission site changes. Do not resubmit or alter the contest entry.

Official PDF deadline: **2026-10-30 23:59 Pacific = 2026-10-31 02:59 New York**. Final Publish/contest entry is performed manually by the user. Do not infer eligibility or accept contest terms on their behalf.
