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

## Mobile map gesture refinements

The physical iPhone tester confirmed the lower-memory mobile build works and requested names and two-finger map zoom. All 20 mobile landmark names now start visible, with the existing deterministic left/right label assignment (Duomo left, Giotto right) and no collision-based hiding. In the **景點** menu, the first **隱藏／顯示景點名稱** switch saves only the visibility preference locally. Desktop labels are unchanged even when the mobile preference is off. The named landmark list remains accessible.

Both the handheld Canvas2D homepage and the full game's 3D map use one touch gesture tracker: a pinch changes scale around the two-finger centroid, and a moving centroid pans in the same transform, rather than separately applying a second drag. The existing zoom limits, one-finger pan, +/- and reset controls remain. The full 3D map adjusts its orthographic camera projection during pinch instead of repeatedly resizing WebGL buffers. A multi-touch gesture remains non-tappable until all fingers release; canceled gestures and synthetic post-gesture clicks cannot trigger teleport. Touch handling is confined to the map/pins/labels, not the whole page or reading drawers.

The expanded outdoor and ordinary indoor minimaps support the same pinch and pan semantics. Guided minimaps still disallow arbitrary teleport, and tower climb progress is unchanged. Mobile minimaps remain lazy-mounted when opened, so no additional dormant SVG subtree or 3D assets are allocated.
Actual multi-touch Chrome verification (`tools/qa-map-pinch.mjs`, local evidence `assets/qa-map-pinch.json`) passed: Canvas2D map pinch landmark separation 206.63→373.45→206.63 px, followed by one-finger pan +30 px; full world map 170.84→309.04→170.84 px and pan +30 px. The 20 labels remain stable (Duomo left/Giotto right), the names preference persists on returning to full map and switching orientation, and desktop still shows 20 labels regardless of the mobile setting. Outdoor minimap viewBox width 2250→1192.23→2250, Accademia indoor floor viewBox width 46.4185→23.2092→46.4185, with player positions unchanged in both. Canceled touches did not teleport; a subsequent single touch on the real Accademia landmark and indoor entry succeeded. No JS/HTTP errors. Evidence includes portrait labels, pinched landscape and labels-off screenshots.


## Mobile 3D camera and flight gestures

Walk and guided travel now share the touch tracker with the map. One-finger drag looks around; spread two fingers to bring the view closer, close them to move it farther away. First person adjusts the bounded camera lens, third person adjusts the requested collision-swept orbit boom. The remaining finger after a pinch cannot immediately steer or trigger click-to-walk; a fresh gesture is required. Pinching alone does not cancel automatic guidance. Open modal dialogs cannot change the underlying camera.

Flight uses spread-to-descend and close-to-ascend (zoom toward/away from the city), with the same existing terrain/roof clearance and altitude limits. The lower-left directional pad holds the selected flight speed; lower-right controls show current altitude and speed, provide touch-release minus/plus altitude steps, a speed selector and reset. Desktop mouse wheel and keyboard behavior is retained.

Validation: `tools/qa-camera-pinch.mjs` checks zoom bounds, existing roof clearance and altitude limits; `tools/qa-mobile-camera-ui.mjs` uses actual Chrome multitouch events for first/third-person camera, manual/automatic guidance, modal input isolation, flight pinch/altitude controls/speed/D-pad, orientation and desktop wheel regression. Physical iPhone behavior still requires device retesting.
