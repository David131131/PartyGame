# Submission verification — 2026-10-30

## Gameplay baseline

Latest gameplay commit: `3d13ff2eeb3836f0c34884b46440405793aa1a01`.

- Default regression suite: **427 tests; 410 passed, 0 failed, 17 opt-in live tests skipped**.
- Laser Hop: 23 tests, including 72 complete 90-second scenarios across eight seeds, three positions and 30/60/120 FPS. Random pair spacing, recovery windows, swept hits and tie scoring passed.
- Local protocol tests for the five original games and Laser Hop's two-round READY/result/reconnect/score flow passed.
- Public Laser test confirmed the new 24 tiles/s limit, double chance and serialized seed; result/reconnect/READY/stale-round/tie scoring passed.
- Four public runtime files were byte-compared with tested source after deployment and matched.

## Public whole-game audit on the same date

- All eight introduction gates and videos; eight-player readiness/reconnect/host transfer/next-round reset passed.
- Public five-game input/ack synchronization passed, including eight Coin Dash clients.
- Eight-client Rally: all finished; first finish 63.819s, results exactly ten seconds later.
- Eight-client Scramble: all finished; first finish 48.360s; checkpoints, retries, bells, reconnect, READY and HTTP/SSE compatibility passed.
- Eight-client Sumo: 75 launches observed; round ended at 66.883s with one winner; collisions, results and next round passed.
- Two Chrome clients joined one room by code, watched decoded video, waited for both READY votes, agreed on Hot Potato 10/5 points and carried the party into Sumo.
- Root/home flow, eight-game shelf, no-login access, solo entry and a full slime/NYU hat at 852×393 landscape were checked. This is browser viewport testing, not a claim of testing every physical device or browser engine.

## File and package readiness

The organized source ZIP was extracted into a new temporary directory and checked independently:

- 223 allowlisted source files, about 26 MB compressed; eight game guides, all runtime media and font licenses included.
- Every archived file matched its SHA-256 inventory; Git metadata, environment files, installed dependencies, local QA logs and raw references were absent.
- Fresh `npm ci --omit=dev --ignore-scripts` succeeded from the lockfile.
- File audit passed: 174 declared files, 176 module imports, 87 asset references and 92 static route targets.
- Extracted source regression: 410 passed, 0 failed, 17 optional live tests skipped.
- The extracted server started independently; all 92 static routes returned exact packaged file contents, health returned OK, and private source/environment/Git paths returned 404.
- All eight introduction/READY flows, eight-player reconnect/host transfer, next-round reset and media checks passed (3 live tests).
- The cover copy has its correct JPEG extension; the original capture was JPEG-encoded despite its old `.png` filename.
- The Dockerfile was repaired to install locked dependencies and include all server helper modules. The native Node package was tested; a container image build was not run.

Run `npm run check:files` to repeat the file audit. Run `python3 scripts/prepare_submission.py` to regenerate the source archive, inventory and checksums. The generated `manifest.json` records its exact source commit and whether the working tree was dirty.

Historical logs/screenshots remain in local `artifacts/`, excluded from Git and the source ZIP:

- `laser-random-regression.log`, `laser-random-pattern-tests.log`, `laser-random-local-online.log`, `laser-random-public-online.log`.
- `submission-public-full-races.log`, `submission-public-intro-functional.log`, `submission-public-network-functional.log`, `submission-public-media.log`.
- `submission-final-verification.md`, `laser-random-verification.md`.
- `handshake-final-ready-to-publish.png`, `laser-random-public-preview.png`.
- `submission-organized-tests.log`, `submission-package-build.log`, `submission-extracted-tests.log`, `submission-extracted-live.log`, `submission-extracted-assets.log`.

## Scope and observations

- Sites serves short intro MP4s as complete valid HTTP 200 files; the local media server additionally supports byte ranges. Actual browser playback passed.
- Public-network tests use appropriate deadlines and timestamp-based samples, rather than localhost-only headers or indexing into a rolling log.
- Free Render idle sleep can delay a cold multiplayer request; a warm-server latency sample is not a guarantee for all networks.
- A nonblocking browser-tab-title issue was observed when switching mini-games within a party: the tab retained the first game's name while the visible game/state correctly changed.
- Handshake is prepared as a draft. Final contest publication is not verified until its confirmation screen is visible.
