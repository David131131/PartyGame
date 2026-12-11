# Asset provenance and included licenses

This inventory documents project materials; it does not assign new rights to the project.

| Material | Source / handling | Shipped location |
| --- | --- | --- |
| Shared slime, map elements and mini-game covers | Drawn in the project's Canvas code; shared across games | `public/renderer.js`, game renderers, `public/gameCovers.js` |
| Title, party background, UI panel/button art | User-supplied artwork; prepared transparent/optimized derivatives. UI preparation notes are retained. | `public/title.webp`, `public/party-background.jpeg`, `public/ui/`, `public/buttons/` |
| Spinning coin | User-supplied sprite sheet; six poses prepared for animation | `public/coin-spin.png`, `public/coinSprite.js` |
| Coin pickup sample | Extracted from the video supplied by the user; raw video is not in the release | `public/coin-pickup.wav` |
| Background music | User-provided tracks, including Doubao shares for Laser Hop, Rally, Sumo and Scramble | `public/*-bgm.m4a` |
| Other SFX | Synthesized by game code / shared Web Audio helpers | `public/app.js`, `*Audio.js` |
| Introduction footage | Recorded from the project's real engines/renderers with scripted inputs | `public/intro/`, `scripts/introScenes.js` |
| Lilita One / Nunito | Bundled font files with their original SIL Open Font License texts | `public/fonts/*-OFL.txt` |
| Rally kart model | Exported from project geometry; editable GLB and source notes retained | `Models/`, `public/rallyKart.js` |
| WebSocket dependency | `ws`, locked by package-lock; its license is installed with the package | `package-lock.json` / installed `node_modules/ws/LICENSE` |

`Pictures/` preserves original reference artwork and source media in this repository. Generated source ZIP packages include playable derivatives in `public/`; they exclude raw references and the original coin-pickup source video.

Slime Scramble music: **蹦跃云间**, user-supplied [Doubao share](https://www.doubao.com/music-sharing?vid=v0d292g10006dbiiu1i7dld0918rh6cg&share_id=60219380648152066&task_id=0&source_type=web), connected on 2026-10-30 after the user reported submission. The original 116-second stereo AAC/M4A file is retained without transcoding as `public/scramble-bgm.m4a`. No temporary signed media URL is used at runtime.
