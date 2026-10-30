# Party UI — shared game skin

The approved Solo Coin Dash skin now covers the complete setup flow, waiting
room, all eight mini-games in solo and hosted play, spectating and results.
Home artwork and its entrance animation remain, with the shared rules panel.

## Assets

- `party-panel.png`: transparent cutout derived from the user's selected second
  cream/purple panel (Jimeng file ending in `3248`).
- `party-button.png`: transparent cutout derived from the user's selected first
  green button (Jimeng file ending in `7227`).
- The built-in image generation tool was used for background extraction.
  Downloaded originals were retained. These files are the final selected outputs.
- `../partyUI.js` selects the asset bounds once when loading and uses nine-slice
  drawing: corners keep their size while edges and interiors stretch.
  The button cutout has transparent pixels inside its green face, so a green
  backing is drawn beneath that interior before its frame is used.
- Prepared textures are shared between Canvas HUD panels and CSS borders.
  CSS application is gated by `body[data-ui="party"]`.

## Typography

Local fonts are served from `/fonts/`, with their original SIL Open Font License
files alongside them:

- [Lilita One](https://github.com/google/fonts/tree/main/ofl/lilitaone):
  titles, timer, scores and buttons.
- [Nunito](https://github.com/google/fonts/tree/main/ofl/nunito):
  names, controls and supporting labels.

## Native pixel covers (2026-10-24)

`../gameCovers.js` replaces all four old shelf previews with hand-built pixel
icons. It uses the real shared slime sprite, the Color Rush palette and compact
arena motifs. These covers are Canvas-native artwork, not AI-generated images.
The 180×100 compositions are cached once, fitted in full to each card, and
repainted by ResizeObserver when the shelf becomes visible or changes size.
The game names remain ordinary accessible text below the artwork. On landscape
phones the four playable cards get a taller row than the four reserved slots.

Verified at 1440×1000 and 844×390, including multiple selected games and resizing
back from a hidden setup screen. Screenshots:
`../../artifacts/party-pixel-game-covers-desktop.png` and
`../../artifacts/party-pixel-game-covers-mobile.png`.

## Final built-in image prompts

### Panel — background-extraction

Edit target: the supplied cream blank panel with purple stepped outline, fine
gold inset and a short lower right purple shadow. Remove ONLY the outside white
background and make that region genuinely transparent. Preserve the exact
geometry, straight edges, stepped corners, all interior cream/green color, gold
lines, highlights and purple borders. This is an existing production game UI
asset: do not redesign, embellish or add anything. Preserve all interior colors
and no text. Center the original asset with very tight transparent padding around
its outermost shadow, no more than 1% of the image dimension. Keep its original
aspect ratio, front facing flat orthographic. Keep the exterior transparent with
clean edges, no white fringe, no checkerboard, no outside soft shadow, no environment.

### Button — background-extraction

Isolate the existing blank lime-green game button. Preserve its original pixels,
color and shape as closely as possible. The ENTIRE button, including its large
green center, cream/gold rim and purple stepped border and bottom thickness, MUST
be fully OPAQUE. There are NO holes or translucent regions inside the button.
ONLY the white area OUTSIDE its closed purple outline is transparent. No
atmospheric glow, no gradient fade into transparency, no outside shadow.
Tight-crop around the original button with small transparent padding. Same
horizontal aspect ratio. No text, no redesign, no added objects. Transparent PNG.

The generated button did not fully satisfy the opaque-center instruction;
the runtime backing above resolves that without changing its border.

## Verification (2026-10-23)

- Desktop: 1440 × 1000; mobile landscape: 844 × 390.
- Actual solo movement, coin count badge, selected player row, and DASH button
  cooldown checked in the browser; no warnings or errors.
- Creation with the intro preference dialog, a second player joining, online
  Hot Potato, round standings / READY and clean room exit checked.
- Profile, room menu, eight-slot shelf and waiting room checked on desktop and
  landscape mobile; SkyWalker and Color Rush checked with the shared HUD.
- Compact profile pickers, joystick clearance and scrollable result standings
  keep their controls accessible on short viewports.
- Final podium checked with two connected players on mobile; character feet align
  with the gold/silver/bronze artwork and nameplates leave hats visible.
- Default suite: 236 tests, 226 passed, 10 opt-in live integrations skipped.
- Screenshots include `../../artifacts/party-ui-lineup-desktop.png`,
  `../../artifacts/party-ui-waiting-desktop.png`,
  `../../artifacts/party-ui-profile-mobile.png`,
  `../../artifacts/party-ui-hotpotato-mobile.png` and
  `../../artifacts/party-ui-colorrush-mobile.png`. The final podium is captured in
  `../../artifacts/party-ui-podium-mobile.png`.


Laser Hop is available in shelf slot 05 and the shared online flow. Its cover
uses the same procedural sprite style. Both shelf rows now have equal height
so the fifth playable game stays usable on landscape phones. Latest captures:
`artifacts/laser-online-game-shelf.png`, `laser-hop-online-desktop.png` and
`laser-hop-online-mobile.png`. All five games also have online verification
captures under `artifacts/online-*-verified.png`.
