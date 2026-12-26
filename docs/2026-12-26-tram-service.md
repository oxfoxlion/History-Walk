# 2026-12-26 Tram service repair

## Observed defect

The original code selected the longest greedy chain of deduplicated municipal tram geometry and operated only one five-module vehicle at 4.2m/s. It selected a 1,019.86m mixed-line chain. The actual public Alamanni–Santa Maria Novella platform at (-683.149,-649.206) is on a different chain; the selected route approached no closer than 172.35m. The greedy join also made a 163.9-degree turn through a junction. On slow-rendering devices, the 50ms frame-delta clamp further slowed its motion. This explains why the tram could exist in the scene and move yet never arrive at the expected station.

Actual before browser proof from the public platform approach x=-671,z=-663, yaw 2.4195: tram visible property true, route closest distance 172.35m, single vehicle moved from route distance 118.99m to 129.87m; no tram at this station. Before screenshot and QA JSON in local assets/qa-tram-before-*.

## Corrected service

Use Comune di Firenze original line membership from the local tram-expansion routeFeatures. All 177 visible route segments match their service-line geometry. Graph-selected actual paths use line-specific connections with maximum turns 22.13, 26.38 and 12.84 degrees (no 164-degree switch movement). Three independently operated five-module trams use the existing Sirio-inspired 32m model geometry:

- T2 western demonstration: Unità – Alamanni/Santa Maria Novella – Rosselli.
- T1 northern demonstration: Valfonda/Santa Maria Novella – Fortezza; it starts 48m north of the shared junction and does not cross the T2 vehicle.
- T2 separate eastern clipped fragment: San Marco Università – La Marmora/Orto Botanico.

These are intentionally truncated, non-overlapping in-map demonstration services, not exact full operator routes, headways, live locations or operating hours. Actual municipal stops are projected within 0.025m; the two boundary stops have center placement adjusted by up to 4.7m to keep all modules on mapped track. Vehicles initially dwell at the major stops, move at up to 6.4m/s, decelerate and stop ~6.5s, and reverse at the clipped service ends. No invented connections or parallel track offset added. All three active train swept centerline envelopes remain at least 10.59m apart; sampled centerline audit finds zero samples inside mapped solid footprint polygons. This is geometric clearance validation, not complete obstacle clearance or full moving vehicle physics. Existing rails, shelter geometry, station collision, and pedestrian routing are unchanged.

The five car templates batch material geometry and all three vehicles share those buffers/materials. Mobile uses the same capped fleet, only three trains; frustum culling is per module mesh. Separate tram elapsed time cap .5s retains visible movement on slower devices while normal physics remains clamped. Map mode still hides and pauses trains; outdoor simulation is not real time.

## Sources and reproducibility

- Comune di Firenze [tram alignment](https://opendata.comune.fi.it/page_dataset_show?id=23160550-904f-4765-8fc9-89c88dc60226), [tram stops](https://opendata.comune.fi.it/page_dataset_show?id=607b8031-252b-4442-950a-7b4452d9db8f), CC BY 4.0.
- Existing [Hitachi Rail Sirio Firenze dimensions](https://www.hitachirail.com/products-and-solutions/rolling-stock/tram-systems/sirio-florence-tram/) are already attributed in public/credits.html; model is an original simplified approximation, not a downloaded vehicle.
- tools/prepare_tram_service.py uses the existing locally generated raw routeFeatures and exact runtime route segments to reproduce src/content/tram-operations.json. No GIS downloads are required to run the shipped game.
- Native test tools/qa-tram-service.mjs, before/after proof and snapshots under local ignored assets/. Source-only commit, no push.

Actual after desktop browser at the same Alamanni approach: initial station-centered vehicle visible at 26 FPS, three five-module service vehicles; 81 meshes share only 27 geometries. Alamanni moved from service distance 309.288m to 306.593m after initial dwell (same camera, local after-desktop snapshots). Deterministic 800-second service audit visited all seven assigned stops, reversed both directions, and stayed in route distance/speed bounds. Longest station gap sampled excluding dwell was ~160s at Alamanni and <276s across all seven stops. Mobile verification uses the real small-touch resource profile, not the debug harness default virtual viewport.
