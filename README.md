# History Walk — Firenze walking prototype

A first prototype from 178 City of Florence building-block footprints. Actual plan geometry and local metres; heights are intentionally ESTIMATED. No Blender is required to play; it is used to rebuild the visual assets. This is not a historically or visually accurate final reconstruction.

```powershell
python tools/export_florence.py
npm install
npm run dev
```
Open the localhost URL printed by Vite. Choose map overview or free walk, drag the canvas or hold Q/E to turn left/right and R/F to look up/down, and use WASD / arrows or the touch direction pad; in free walk, scroll to zoom the camera lens without moving the player (reset restores the default view); choose eco 30 FPS or balanced 60 FPS. Initial mode is a static overview to save power. Click or tap a location in the overview to enter walk mode there; drag (including Space + drag) to pan instead. Points on buildings snap to the nearest walkable area. To build: `npm run build`.

Free-walk click navigation: click/tap a visible, passable ground surface to walk there; the cyan ground ring marks the destination. Drag to turn the camera instead. A movement key, camera drag or new click cancels the current walk; the latter can select a new destination. The character follows validated straight/street or local A* paths using the same collision rules, not teleportation. Walls, roofs, water, out-of-range points and inaccessible paths are rejected. Flat interiors use the indoor route planner; tower stairs remain manual. Click-to-walk is disabled during guided tours, route selection and historic-character conversations so it cannot interfere with their controls. The minimap and map overview keep their existing teleport behavior.

Source: Comune di Firenze, Antropico - Cassone Edilizio, CC BY 4.0. See data/raw/florence/SOURCE.md. Source asset is `data/florence-pilot-buildings.gpkg`. No verified height attributes; building heights and facade details are estimates. Streets, bridges and water are now implemented (see below). Verified terrain elevations and tour stories remain future work. Some source polygons may be entire contiguous building blocks, not single buildings.

## Blender street pilot

Blender 5.3.1 creates an editable streetscape around the existing spawn point
from the same source footprint JSON. Architectural details and roof pitches
are illustrative; neither surveyed elevations nor true historical facades.
The source .blend includes the GIS shells as a separate reference collection.
The GLB includes only the visual overlay, leaving the existing physics and map
coordinate system intact.

- Editable model: assets/blender/florence-street-pilot.blend
- Web overlay: public/models/florence-street-pilot.glb
- Size / geometry / attribution: assets/blender/pilot-manifest.json
- Rebuild: blender -b --factory-startup -t 2 --python tools/build_blender_pilot.py

The first region uses batched materials, an original repeated 256x256 paving
texture, and no real-time shadows. Actual roads, terrain, river, building
heights and verified facades remain separate future data/modeling steps.
## City life and transit

Municipal CC BY 4.0 registry records for historic businesses, fixed retail and
food/beverage establishments are in data/raw/florence/shops. Official tram
centerlines and stops (2025-03-11 metadata) are in data/raw/florence/tram.
tools/export_city_life.py clips them to the existing EPSG:3003 map, preserves
historic business names and dates, and places selected storefronts at the closest
suitable exterior wall. Generic category signs are not real business names.
tools/build_blender_shops.py produces florence-street-shops.blend and
florence-street-shops.glb. Shopfront appearance is illustrative, not a survey.
Tram routes and stops appear on overview and minimap along the actual mapped route. A simulated tram follows the longest contiguous clipped route in walk mode; it does not represent live services.
Attribution and original dataset URLs: src/content/florence-city-life.json.

## Priority landmark: Santa Maria del Fiore

Exterior: use official measured dimensions (153 m length, 90 m transept;
octagonal dome exterior 55 m diameter; base of lantern about 90 m;
dome including lantern approximately 116 m); Giotto's bell tower 84.7 m.
Use the official footprint, reference facade images, and individually model the
octagonal dome, ribs, lantern, Gothic marble facade, bell tower and baptistery.
The interior should be a separate streamed scene with triple nave, pillars,
vaults, octagonal choir, three radial apses, marble flooring and stained glass.
Public-domain plan: https://commons.wikimedia.org/wiki/File:LaspeyresFlorencePlan.jpg
Official measurements: https://duomo.firenze.it/en/discover/cathedral
https://duomo.firenze.it/en/discover/dome
https://duomo.firenze.it/en/58/giotto-s-bell-tower
Research point cloud (reference only; public viewing does not grant reuse):
https://florenceasitwas.wlu.edu/pointcloud-models
No point-cloud copying or third-party model redistribution without a verified license.
## Full district exteriors and visual materials

All 178 existing municipal building blocks have an exterior prototype:
21 in the original pilot, 155 neighboring blocks as 28 streamed facade tiles,
and two unique cathedral/baptistery footprint models. The bell tower is modeled
separately at its documented location. Roofs are shared for the distant view.
Meshopt-compressed tiles load near the player and are released when out of range;
the map does not load the detailed facade tiles.
Rebuild: tools/build_blender_city.py then tools/compress_city_glb.py.
Blender landmark: tools/build_blender_duomo.py -> florence-duomo-exterior.blend.
This is a dimension-anchored exterior study, not a precise survey of ornament;
the cathedral interior is now a separately loaded scene (see below).

Photo-scanned generic materials (not actual photos of Florence facades)
from Poly Haven CC0: https://polyhaven.com/a/beige_wall_002 ,
https://polyhaven.com/a/cobblestone_pavement and https://polyhaven.com/a/roof_tiles .
One shared 1K diffuse texture per surface class, no shadow maps.
Photo-projected Duomo west facade/tower texture attribution and CC BY-SA 3.0 license: public/credits.html. Original photo by Cosmos1972, derivative by Carnby. The original 960px thumbnail is used via UV mapping. Visual shells are hidden when detailed exterior meshes are active; collision geometry stays unchanged.
Design decision: the owner prefers modeled geometry with faithful silhouette, colors and decorative relief instead of projecting facade photos. The Duomo exterior photo overlay was removed from runtime; the image remains an attributed research reference only.
## Walkable old-city environment and cathedral interior

The original clipped old-city map is now traversable with municipal street polygons (867), street centerlines (790), 14 mapped trees, Arno river shoreline digitized from 1.4 m municipal cartography, three modeled bridges (Ponte Vecchio, Ponte Santa Trinita and Ponte alle Grazie), and a simulated moving tram. Street names are shown while walking. Water blocks walking and teleporting except at bridge decks.

Santa Maria del Fiore now has a separate, on-demand interior scene with nave, 19 column/altar collision zones, Gothic arches, vaults, patterned marble floors, pews, stained glass and an approximate octagonal dome. Walk or teleport close to the central west portal to see the Enter prompt; press Enter or tap the prompt to go inside. The interior map supports teleporting within the walkable plan, and the exit prompt appears only by the door. The original sidebar controls remain unchanged.

Rebuild: `python tools/export_landscape.py`, `blender -b --factory-startup -t 2 --python tools/build_blender_duomo_interior.py`. See `assets/blender/duomo-interior-manifest.json` and `public/credits.html` for the interior artwork photo attribution and data licenses. The photo represents the historic painted ceiling, not the building facade.

This completes the existing 178-block pilot area as an exploratory game prototype, not the entire municipality or a surveyed reconstruction. Street elevations, building-by-building measured height and architectural detail are approximate.

## Lidar and architectural restoration, optional guide and avatar

177 of the 178 original GIS blocks now have wall-height proxies based on the city's 27 June 2023 0.5 m LiDAR DSM minus DTM. Roof geometry uses approximately 31,399 sampled 4 m lattice points, with representative wall height at the edge and a bounded measured height above. One block remains estimated. Both are derived approximations because contiguous source polygons merge buildings and roof pixels are not a survey of the facade. No facade photo projection. The separately modeled historic buildings cover Palazzo Vecchio with the documented 95 m tower, Orsanmichele, the Uffizi wings and Loggia dei Lanzi, plus Palazzo Strozzi and its court. They are batched into an editable Blender scene and a compressed GLB. The north and south river quays now have geometric stone parapets, including the balustrade style at the Uffizi riverside terrace; openings at the three bridges remain clear.

Press V or tap the perspective button to show a walking third-person traveler. V again returns to first person. The optional guide follows five walkable landmark stops (Duomo → Orsanmichele → Piazza della Signoria → Uffizi → Ponte Vecchio). Use the guide toggle; the minimap shows the real street route and screen displays direction and distance. You can walk yourself or start automatic walking along the mapped pedestrian path. Auto walking pauses at landmarks or if blocked, and manual input takes over. Each stop shows Traditional Chinese historical interpretation and its source.

Rebuild the measured geometry using QGIS Python: `tools/fetch_lidar_tiles.py` (only 12 tiles from each official ZIP; Deflate64 dependency scoped under data/raw/florence/lidar2023/_deps), `tools/apply_lidar_heights.py`. Then in Blender rebuild `tools/build_blender_historic_landmarks.py`, `tools/build_blender_pilot.py`, `tools/build_blender_city.py`, and `tools/compress_city_glb.py` in this order. See `assets/blender/lidar-height-manifest.json` and `historic-landmarks-manifest.json` for source and accuracy limits. The original pre-lidar GIS JSON is retained as `florence.pre-lidar.json` for rollback.

## Expanded individually mapped city — December 26, 2026

The original coordinate origin is retained. Expanded study bounds are 1.7 km east-west × 1.95 km north-south, including Palazzo Pitti and Santa Maria Novella railway station. The new city dataset has 5,652 mapped render/collision units: 5,390 OSM building footprints/volumetric portions, 252 municipal residual blocks and 10 hand-modeled landmark units. It uses 5,566 lidar height samples, 102,448 roof height samples and 5,637 sampled roof-color swatches from Regione Toscana 2023 orthophoto (not projected imagery). Facades are independently modeled per geographic unit using public tags where available, otherwise architectural approximations, not surveyed colors or window placements. Detailed models are streamed in 99 compressed exterior tiles; roof and distant facades are lower-cost LODs.

Pitti Palace plaza and exterior, the railway station with 13 canopies, seven tram stops, 177 clipped track segments, a 32-meter five-module articulated Sirio, 150 storefronts (including 20 historic names), public parks, five bridges and a geometric Neptune Fountain now populate the expanded area. The optional Medici tour adds Pitti Palace as a sixth stop. Small map includes zoom controls. Refined cathedral interior retains geometry with new marble floor patterns, clustered piers, ribbed vaults, stained glass, historical clock and octagonal choir.

Source references are in public/credits.html, src/content/pitti-palace.json, src/content/tram-station.json, and assets/blender/*manifest.json. Rebuild data with QGIS Python tools/fetch_osm_expanded.py, tools/assemble_individual_city.py, tools/fetch_lidar_tiles.py, tools/fetch_ortho_roof_colors.py, tools/apply_lidar_heights.py, tools/export_landscape.py; then Python tools/export_city_life.py and the Blender generators. Raw map datasets and orthophotos are not served to the browser.

## Guided itinerary update
The left panel now has a separate guide mode (classic, Medici, and churches/city life). Choose the itinerary and manual or automatic walking; the game teleports to the first meeting stop. It only recognises the currently scheduled stop, waits for a deliberate Continue, and follows checked street waypoints. The minimap zooms in, cyan ground arrows mark the route, and a floating triangle marks the destination and distance. Manual movement interrupts auto-walking; the user may resume or switch mode. All ten route legs across the three itineraries passed the actual physics simulation. See docs/2026-12-26-expanded-city.md for QA and accuracy limits.


## Extended indoor and aerial experience (December 26, 2026)
The city now has a modal itinerary picker with a distinct control card and long-form historical story card. Five representative walkable indoor scenes (cathedral, Orsanmichele, Palazzo Vecchio, Uffizi/Vasari Corridor, Pitti Sala Bianca) have internal story waypoints and indoor manual/auto navigation. The Vasari Corridor can exit to the Pitti plaza. The corridor route and selected rooms are public-reference approximations, not full surveys or an exact present-day visitor route. V toggles showing the local avatar, Space jumps, C sits, and the independent flight mode supports WASD/QE/RF, Space/Ctrl, Shift and wheel. The flower gardens follow clipped public paths; Pitti plaza has measured localized terrain. See docs/2026-12-26-indoor-aerial.md and public/credits.html. Preserve full 24-bit Meshopt precision on model exports (tools/reexport_precision.py) to avoid geometry layers quantizing into coplanar faces.

## Signoria square daytime artisan stalls
Five illustrative portable stalls with original geometry and procedural souvenir graphics now populate the west side of Piazza della Signoria; the actual monument zone and safe outdoor itinerary are kept clear. Stalls are not a record of existing vendors or operating hours. See docs/2026-12-26-signoria-market.md and public/credits.html.

## Corrected Uffizi Palace exterior
Restored the complete OSM U-shaped upper roof footprint, preserved adjacent municipal buildings, added open walkable Doric porticoes and central river Serliana, calibrated courtyard eaves with representative municipal LiDAR and aligned the tour/indoor entrance to mapped east entry. See docs/2026-12-26-uffizi-exterior.md for exact source and QA metrics. Replaced only old Uffizi/confirmed corridor/market generic meshes in affected tiles and roof; keep 24-bit precision.


## Mercato Centrale of Florence
The San Lorenzo Central Market now has its distinct OSM-aligned masonry/iron/glass exterior (way 480015428), an accessible ground-floor representative fresh-food market and a second-floor modern food hall. The historic 1869 published layout informs the crossed aisles; the 2014 Archea project informs the red iron-and-glass roof, food counters and communal dining. Select the Central Market map pin to face its entrance, enter and use the marked floor-transfer stairs to visit both public levels. The optional interior portals support atomically switching scene resources and additional separate GLBs. See docs/2026-12-26-mercato-centrale.md and public/credits.html; no actual shop or surveyed floor layout is claimed.

## Accademia Gallery and northern city art itinerary
The Via Ricasoli façade is aligned to OSM relation 1583912 and public street addresses; the walkable Hall of Prisoners, 8.70m central Tribuna and cross wings are based on official public plans/photos and published dimensions. Six Traditional Chinese indoor story markers, a CC BY-SA 4.0 scan of David at its 5.17m real height, original illustrative sculptural approximations and accessible museum entry are included. The optional Northern City Art itinerary connects Mercato Centrale, Accademia, Duomo, Orsanmichele and Uffizi while preserving the six classical stops. See docs/2026-12-26-accademia.md for public references and QA.

The Signoria market also includes a standalone traditional green newsstand at the mapped OSM newsagent near Via dei Calzaiuoli (confirmed in the Florence municipal Type-D kiosk plan), original newspapers and magazines, and two shaded outdoor café tables with chairs. These are visible from the Signoria map pin and Medici tour meeting orientation; model source in assets/blender/florence-signoria-edicola.blend. Actual present-day kiosk dimensions, styling and active vendor stock are approximate.

SMN railway station forecourt also has a burgundy Edicola at an approximate pedestrian location based on the published city kiosk designation, with verified nonintersection of classified road/tram surfaces. Exact operating status not claimed.

## Giotto's Bell Tower
A separate public entrance opens a continuous climb, not floor-teleport portals. The representative square winding staircase contains 414 risers, three intermediate free-walking rest decks and a roof terrace at ~82.6m with stairwell guards. WASD/QE control ascent and descent with real camera elevation; the progress minimap shows stairs and height. Public footprint geometry and the original Duomo exterior provide the geographically aligned skyline. Source generator, Blender asset and QA are listed in docs/2026-12-26-giotto.md.

## San Lorenzo outdoor street market
94 representative original 3D outdoor stalls line the municipal documented San Lorenzo market streets around the covered Mercato Centrale (Ariento, Panicale, Sant'Antonino and central market plaza). Ten geometry variants and seven product categories, mixed tent forms, instanced rendering, matching collision, open public major entrances and street-center clearance. Source placement and design rationale in docs/2026-12-26-san-lorenzo-market.md; actual vendor inventory/permit pitch boundaries approximate.

## Arno riverfront detail
35 distinct original-geometric facades replace repetitive models between Ponte alle Grazie and Ponte Vecchio, preserving mapped building positions and roofs except two verified false garden polygons. Individual evidence, 2023 orthophoto comparison, asset generation and QA are in docs/2026-12-26-arno-riverfront.md.

Giotto's revised OSM-separated tower geometry removes the erroneous municipal joining neck and replaces the previous broad collider; verified east portal node 4129833605, actual visible open Gothic door, weathered individual interior ashlar blocks and retained 414-step path. No currently nonexistent skybridge is modeled. See docs/2026-12-26-giotto.md.

## Landmark first-ring streetfronts
Public architecture inventory and modern photograph references inform distinct mapped frontages around Duomo, Signoria, Central Market, SMN station, Accademia, Pitti and Orsanmichele. The first-wave source list and geometry/streaming workflow are in docs/2026-12-26-landmark-frontages.md. No photographic facade skins; not all city buildings are individually surveyed.

## Southern hills and eastern district
The official Firenze 2023 bare-earth DTM supplies actual near/far hill terrain: 51.4m ASL datum, 4m near/20m far samples, Piazzale Michelangelo 51.7m above datum. Expanded playable GIS bbox with 1932 new mapped simplified buildings and 130 raised existing houses, 1951 mapped road/path lines and 125 mapped green areas; distant hills scenic only. Actual player/camera/roads follow terrain, landmark map fit/zoom and public Boboli / Piazzale viewpoints and barriers. Source and limitations: docs/2026-12-26-southern-hills.md.

## First refinement of the existing eastern/southern streets
1,932 independently keyed building footprints: 1,873 robust public 2023 DSM/DTM height estimates, 1,764 source sampled roof profiles, 1,931 orthophoto RGB roof swatches, 469 mapped priority-building frontages (687 street-facing edges). Six photo-identified plus four documented/silhouette treatments; all other facade details representative rather than surveyed. Native Float32 spatial batches validated, no meshopt. See docs/2026-12-26-hill-district-refinement.md and docs/hill-refinement-geometry-qa.json. Re-run tools/refine_hill_buildings.py then tools/refine_hill_frontages.py then tools/qa_hill_buildings.py under QGIS Python after sourcing the public raster tiles.

### Fast initial overview
The homepage loads a separate compact, event-driven 3D overview before any game physics, detailed city GLBs or NPC runtime. Use `npm run overview:build` after editing the source GIS data; `npm run build` updates it automatically. See [homepage performance notes](docs/2026-12-26-home-overview-performance.md) for measured cold-load data and LOD limits.

## Docker deployment

See [DEPLOY.md](DEPLOY.md) for the source multi-stage Docker build and the prebuilt VM-only release under `release/history-walk-vm.tar.gz`. Default port: VM loopback 127.0.0.1:8080, for the host's Nginx reverse proxy.

## GitHub source repository

See [GITHUB.md](GITHUB.md) for pushing the curated source repository and choosing direct source-build versus the prebuilt small-VM release. Raw Blender/GIS, local QA output, release archives and dependencies remain outside Git; runtime GLBs, assets and provenance remain versioned.

### Mobile layout and memory
On touch handsets, the homepage uses the same GIS footprints in a compact Canvas2D map, with collapsible controls and full-screen historical reading. Choosing a play mode still opens the true 3D game. See [mobile layout and QA](docs/2026-12-26-mobile-layout.md) for measured results and browser orientation limits.
