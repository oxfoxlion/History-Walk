# Independent homepage overview

## What changed

The entry point formerly imported the entire `App` → `World` graph. Evaluating the modules created the collision grid and street network, then `WalkWorld.init` initialized Rapier and loaded exterior landmark GLBs, detailed city tiles, terrain, materials and city life even though the initial state was the map. A translucent intermediate frame could also expose incompletely loaded city extension geometry.

`src/app/Home.tsx` now mounts the real independent WebGL overview. It imports the pure tour catalog, landmark list, weather state, city history scroll, and the small renderer `src/game/OverviewMap.ts`; it does not import the walk runtime or the routing graph. The existing city history, quality toggle, weather/music controls, pan, zoom, reset, complete geographic marker catalog and modal of five itineraries are retained. A mode or map point is an explicit entry intent. The full game is dynamically imported only when an intent is selected, initializes behind the still-visible map, and applies that intent once before switching to the walking, flight, or guided scene. If entry fails, the map remains usable and another mode selection retries. Once initialized the existing game instance is retained across returns to its full overview, without re-downloading the actor/physics runtime on each toggle.

The lightweight renderer only requests a frame when camera, quality, or viewport changes; the map landmark overlay follows projection/resize events. No player physics, NPC animation, GLTF/GLB loader or procedural full city environment is created by the initial overview. Existing game controls/physics are not replaced.

## Geometry generation

- `tools/build-overview.mjs` builds `public/models/florence-overview.bin.gz` from the same 5,654 original + 1,932 expanded + 69 seam restoration building records. The map has 7,655 source footprints, with 1,836 LiDAR-derived or verified roof mesh records. Older buildings use existing source eaves/roof swatches and simple massing; landmark skyline silhouettes are simplified approximate geometry, not copies of detailed walk-mode landmark assets. Coordinates are the original metre system, quantized to 0.1 m, not separate artwork.
- Uniform 10 m terrain derived from municipal DTM (same southern height blend), public green polygons, mapped streets, bridge decks and river shape provide a single consistent coverage style across the former city boundary. This is deliberately a lower-detail view than the playable world; exact garden trees, textures, architectural ornament and individual street props are not loaded early.
- The binary layout is HWM1 header (vertex/index counts and footprint count), quantized signed i16 XYZ positions, RGB u8 linear colors, alignment padding, u32 indices. Gzip-compressed transfer ~4.84 MB; decoded ~14.20 MB, 870,356 vertices / 530,421 triangles at the measured version. Native Fetch sometimes decodes the Content-Encoding:gzip automatically (Vite), so only apply DecompressionStream if gz magic bytes remain.
- Source hashes make generation reproducible; `npm run overview:build` refreshes after GIS source updates. The production `npm run build` also runs this generation (skips when source hash is unchanged). Regenerated output reflects subsequent source footprint edits. Road edges are clipped to the playable bbox in the generator.

## Cold test, localhost:5173

Same 1440×980 actual headless Chrome, disabled browser cache, from navigation to 19 location markers / enabled modes, then 1.5 s settling window. No concurrent QA Chrome. The independently recorded cold before/after JSON are `assets/qa-home-before.json` and `assets/qa-home-after.json`, with before/after overview screenshots. (The after navigation's in-page ready performance mark was 2.451 s; use the comparable external measurement below.)

| Metric | Before | After |
| --- | ---: | ---: |
| First usable map | 17.882 s | 2.714 s |
| Requests | 130 | 31 |
| Total network encoded bytes | 77,885,748 | 9,083,712 |
| JavaScript requests | 104 | 27 |
| JavaScript response bytes | 26,538,745 | 3,455,550 |
| GLB downloads | 17 / 49,131,327 bytes | 0 / 0 bytes |

Measured first map ~6.6× faster and 88.3% lower transferred bytes in dev; no claim that all users/devices will see exactly these timings. 19 pins shown; after 1.2s idle GPU render counter stayed 3→3, zoom changed anchor x563→540 px, pan x563→623 px, reset restored initial projection. Opening route chooser showed five routes and still zero World/GLB requests. Clicking classic route triggered the full game only after selection. The actual browser CDP confirmed walking mode, Duomo rendezvous, route progress 1/6, story and minimap; no runtime exceptions. The original script's later assertion erroneously returned a DOM element rather than Boolean, so the script stopped despite the confirmed valid actual view; this QA predicate has been corrected for subsequent tests. Additional actual point-entry and return mode checks are coordinated with other features' QA before final build to avoid multiple concurrent Chrome processes.

Sources and license: same data lineage as `docs/2026-12-26-hill-district-refinement.md` and project credits; no new external photographs/textures or music have been added.

### Subsequent live verification
The Santa Maria Novella façade task also exercised the new initial map: it clicked the actual Home basilica pin, reached x=-476.4/z=-398.5, heading 0.21767, walked 2.31 m on the piazza at 29 FPS, returned to overview and switched to flight mode, with no JS exceptions (assets/qa-novella-basilica-after.json).

In response to the user's request that landmarks stay visible while moving the map, both overview variants now create all 20 label/pin pairs (the earlier collision-dependent layout showed only 19) on every camera update and no longer hide or move them based on collision/occlusion or the UI bounding boxes. Adjacent Duomo and Giotto use a stable continuous separation along their relative projected direction (minimum 24 px), plus fixed left/right labels. Similarly medici chapels and San Lorenzo maintain stable label sides. Viewport clipping remains natural. Marker DOM identity is exposed by data-landmark-id for verification.

Final actual Chrome test (tools/qa-home-overview.mjs labels) passed with no JS exceptions. Initial 20 labels; all 24 continuous pan samples across default, zoom-out and zoom-in cameras maintained 20 labels, Duomo left/Giotto right, and a minimum 23.02 px pin separation. Clicking directly on the **initial map canvas**, not a marker, at viewport (680,535) loaded the full walk scene at x254.246/z326.392. Returning to the full overview and panning through five more samples retained all 20 labels and their fixed sides (minimum separation 24.02 px). Cold ready time in this later run 2.887 s. Evidence: assets/qa-home-labels.json, assets/qa-home-labels-stable.png, assets/qa-home-labels-full-map-return.png.
