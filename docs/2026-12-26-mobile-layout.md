# Mobile layout and low-memory overview

## Scope

Desktop keeps the original full 3D map, left panel, right history/guide cards, keyboard shortcuts, weather/music controls and world interaction. Compact layout uses real responsive media queries (narrow viewport or handheld coarse pointer), not a CSS rotation of the game or input coordinates.

- On mobile the left **模式** toggle opens a bounded, scrollable mode/quality/speed drawer. It starts collapsed, closes on choosing a mode, can be closed by the backdrop or Escape, restores focus, and does not pass dismissal taps to the map/game. **?** opens short touch instructions. The minimap and tour controls use separate compact toggles and close each other when opening.
- Phone map: all 20 landmark pins remain. The **景點** list gives a named, scrollable, touch-accessible path to every landmark even when nearby pins overlap at small zoom. Desktop retains fixed labels.
- In free roam, movement buttons stay at the left bottom and jump/role/reset on the right bottom. Drag to look, tap ground to walk, and use contextual entrance/history/NPC buttons without keyboard shortcuts. Guide progress, target and distance are visible in a narrow chip, and its actual world-space navigation markers are unchanged.
- The city-history scroll and scenic descriptions open a full-viewport mobile reading dialog, with sticky title/close, independent touch scrolling and native modal interaction isolation. Guide introductions require an explicit tap on **介紹** at arrival (or available indoor story), and closing returns to the same progression rather than automatically opening again. Desktop reading cards retain their non-modal behavior. The game pauses movement while a mobile reading dialog is open; this is separate from the existing turn-based NPC dialogue.
- NPCs already used real proximity-triggered buttons; on touch the keyboard hint is replaced with an explicit **對話** badge. Continue, answer, finish and close are touch-sized. Entry/exit, historical descriptions, jump and camera buttons no longer require discovering a desktop key.

## Orientation

The handheld portrait prompt recommends landscape; a deliberate **橫式全螢幕** tap requests fullscreen and then landscape lock if supported. If either API is unavailable/rejected, the UI asks the user to rotate the device manually, with no unhandled promise rejection. There is a dismiss option and a way to leave fullscreen. Rotation is never forced without user interaction. iOS/WebKit and in-app browsers vary in support; a web page cannot guarantee physical device rotation. See the [W3C Screen Orientation specification](https://www.w3.org/TR/screen-orientation/) on pre-lock conditions. Safe-area CSS accounts for display notches and `viewport-fit=cover`.

## Memory and transition

The initial map on handheld devices is a geographic Canvas2D overview, rather than a second WebGL scene. `tools/build-overview.mjs` generates compressed `florence-overview-mobile.json.gz`, containing 7655 source footprint records, grouped roof-color paths, roads, public green polygons, water and bridge decks from the same existing GIS datasets. Size at this build 469,224 compressed bytes (vs 4.84 MB desktop map binary). A raw JSON fallback supports browsers without DecompressionStream. The map preserves projection-based pin location, user pan/zoom/reset and direct map click, with dirty-only rendering at 1 CSS-pixel ratio. The desktop renderer is imported dynamically when required, so initial mobile map creates no WebGL or Three.js renderer.

When a phone chooses a 3D mode/location, the overview freezes to a small bitmap and discards its path/canvas buffers before importing the full runtime; the bitmap is discarded once the game is ready. If startup rejects, the overview is recreated and another mode can be chosen; no automatic retry/reload loop. The hidden game initialization preview is not rendered when Home already supplies the loading bitmap, and the collapsed mobile minimap does not allocate the large SVG subtree or footprint path until explicitly opened. Runtime graphics-context errors offer an explicit reload action which returns to the homepage. Mobile world resource budgets, streaming and reduced unnecessary scene allocations are described separately in the mobile resource implementation; they do not claim to eliminate every device-specific WebKit failure.

## Actual tests

`tools/qa-mobile-hud.mjs` ran a single actual Chromium browser with real DevTools touch events at 390×844 portrait, 844×390 landscape, and 896×414 landscape, plus 1440×900 desktop. Results at `assets/qa-mobile-hud.json`; local screenshots named `assets/qa-mobile-*.png`.

- 20 pins on initial phone map, instrumented canvas context calls only ['2d']; initial map released and frozen bitmap detected before 3D world initialization.
- Touch mode drawer open/auto-close, route modal, named Accademia pin selection, actual world walking, touch entry into the museum, actual indoor minimap teleport to the historical Michelangelo encounter, NPC touch dialogue → continue → choose answer → close. Actual portrait and landscape dialogue screenshots.
- Orientation request unsupported in this emulation: graceful rotate-device fallback, no runtime error. This is **not** a claim of physical iOS orientation-lock support.
- City-history reading overlays precisely 390×844 and 844×390; guided introduction overlay precisely 896×414, close then advance route; actual guide marker remains visible on screen.
- No horizontal viewport overflow. Conservative sum-of-visible-HUD-box estimate: 72.4% unobstructed default landscape free-roam viewport, 71.5% guided landscape arrival. Desktop restored full sidebar and W moved the actual player 2.10m.
- At Accademia mobile exterior: 1 resident landmark and 2 tiles, 8.33 MB decoded resident GLB data compared with original landmark baseline 150.3 MB; collision buffer 15.40 MB, shell buffer 34.12 MB, 198 GPU geometries/14 textures/115 draw calls. No HTTP/runtime exceptions in tested browser.

Physical iPhone/Safari/TikTok in-app WebKit process memory limits and actual device rotation must be validated on a real handset; Chromium emulation alone cannot prove those.

Resource manifest maintenance: `python tools/build-mobile-model-index.py` regenerates the checked-in exterior GLB/tile decoded-cost metadata whenever those assets are replaced. The normal build and Pages build use the committed metadata and do not require Python.

Final root production preview test (DPR3, after combined shell allocation and camera fixes) passed at 29 FPS sampled across walking, map, indoor models, Vasari, station and flight. Six initially resident models decoded 33.57 MB; normal interior/map/high flight unloaded exterior assets, Vasari 26.81 MB and station 31.53 MB. Explicit simulated graphics-context-loss recovery and reload returned to the mobile homepage. No browser HTTP or JS errors. Final screenshot files: assets/qa-mobile-world-portrait-home.png (1170×2532) and assets/qa-mobile-world-landscape-walk.png (2532×1170). Both root and Pages production builds passed; Pages artifact 207,224,553 bytes and strict subpath HTTP smoke checks include both mobile map payloads.
