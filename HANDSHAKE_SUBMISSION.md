# PartyGame — prepared submission

Updated 2026-10-30. Prepared materials and a saved draft do **not** mean the project has been published. The user completes the final contest entry manually.

## Required fields

- Mission: https://app.joinhandshake.com/learn/create-a-multiplayer-game-8d7d59b5
- Submission page: https://app.joinhandshake.com/learn/create-a-multiplayer-game-8d7d59b5/submit
- Title: **PartyGame**
- Playable URL: **https://partygame-slime-arcade.amplepika131.chatgpt.site**
- Cover: actual Coin Dash gameplay, 1440 × 1000. Source capture: `artifacts/coin-dash-party-ui-desktop.png`; prepared copy: `release/PartyGame-submission-2026-10-30/project-cover.jpg`.
- Description: **478/500 characters**, matching the saved draft:

> PartyGame is a pixel-art slime party arcade for 2–8 players. Join by room code and compete in eight online mini-games: survival, color matching, coin delivery, laser jumping, racing, sumo and obstacle courses. Round placement earns points; the highest total wins. No login or install needed. Built with ChatGPT and Codex, I learned to refine real-time sync, controls and fair tie scoring through playtesting. Looping video guides help newcomers. Next: more maps and playtesting.

The existing **Share to Showcase** checkbox is selected. Handshake says this publicly displays the project and enters the monthly challenge. The saved form was reloaded and verified on October 30; no Publish confirmation has been observed.

## Deadline and final step

The official contest PDF states **October 30, 2026, 11:59 PM Pacific**, equivalent to **October 31, 2026, 2:59 AM America/New_York**. The mission overview's shorter October 31 label should not be read as the end of October 31.

[Official rules](https://go.joinhandshake.com/rs/390-ZTF-353/images/%5BAI_Skills_Studio_Challenge%5D_Contest_Official_Rules.pdf?version=0), checked 2026-10-30. The rules require title, cover, description and project link, and restrict automated entries. Eligibility and final acceptance are for the entrant to review. The last Publish/contest entry is manual.

[Submission help](https://support.joinhandshake.com/hc/en-us/articles/43389244796823-Submit-Your-Project-from-a-Mission) says a successful submission shows **Project submitted** and a project tile. Verify that visible result after clicking; a filled form alone is not submitted.

## Reviewer quick start

1. Open the public URL; click to enter, then START.
2. Enter a nickname and customize a slime.
3. Create a room, choose games and whether to show introductions.
4. Another browser/device opens the same URL and joins with the six-digit code.
5. Explore the waiting terminal; the host starts the party.
6. With introductions enabled, watch 5s, then every player presses READY.
7. Play, see placement points, READY NEXT; highest cumulative total wins.

Phones use landscape orientation. No game account, payment or installation is needed. SOLO allows a reviewer to practice without a second player. Free backend wake-up can take around a minute after idle.

## Prepared local delivery

Run `python3 scripts/prepare_submission.py` after checks. It creates:

- `PartyGame-source.zip`: runnable Node source, runtime assets, all game guides, tests and font licenses.
- `project-cover.jpg`, `description.txt`, `project-url.txt`, `SUBMIT.md`.
- `manifest.json` and `SHA256SUMS.txt` for inventory/integrity.

Handshake's form uses the playable link and cover; the source ZIP is a prepared handoff/backup, not a substitute for the URL. The private GitHub repository remains private.

Current file organization: [docs/FILE_INDEX.md](docs/FILE_INDEX.md). Verification scope and caveats: [docs/VERIFICATION.md](docs/VERIFICATION.md).
