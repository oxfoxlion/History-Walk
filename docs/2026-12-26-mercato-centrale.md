# Mercato Centrale di San Lorenzo — market exterior and two walkable interior scenes

## Historical/architectural references
- [Municipal historical markets](https://www.comune.firenze.it/istruzione/imprese-e-commercio/mercati/mercati-storici) and [Italia.it](https://www.italia.it/it/toscana/firenze/mercato-centrale-firenze): Giuseppe Mengoni, Florence's capital-era market redesign, 1874 agricultural exhibition, lower fresh-food market and upper culinary food hall.
- [1869 ground-floor plan in the Florence municipal archive's publication, p. 52](https://cultura.comune.fi.it/index.php/system/files/2018-12/Dal_mercato_vecchio_ai_nuovi_mercati.pdf#page=56): rectangular building with cross aisles and four stall areas. Used for design reasoning, not copied as a texture.
- [Archea Associati's 2014 project](https://www.archea.it/progetto/mercato-centrale-san-lorenzo/) and [sections and interior references](https://www.archea.it/wp-content/uploads/2019/09/Area-140-Mercato-Centrale-San-Lorenzo.pdf): preserved iron structure, glazed clerestory and three nave/aisle proportions, food stalls, tables, woven lamps.
- [Mercato Centrale official](https://www.mercatocentrale.com/florence/) and [2014 renovation history](https://www.mercatocentrale.com/who-we-are/): reopening of formerly underused upper floor as food culture/social venue.
- [OSM way 480015428](https://www.openstreetmap.org/way/480015428) © OpenStreetMap contributors (ODbL): the game retained its original mapped building collision polygon, about 70.27 × 82.67 m, and replaced only the generic visual shell/roof/facade with individually modeled geometry.

## What is implemented
- World entrance local x = -149.585, z = -745.744 (Piazza del Mercato Centrale; entrance radius 8.5m); click labeled map pin, camera yaw 2.183 rad faces market entrance and Enter becomes available.
- Original stone lower façade of repeated rounded arches/quoin masonry, green glazed ironwork, high central red-ribbed glazed gabled nave and lower roof wings. The roof profile is approximate.
- Lower scene: 68.8 × 81.2 m representative ground floor, four market stand areas arranged to leave broad crossed aisles; 24 stalls with geometry for produce, bakery, fish, cured meat, cheese and oil. Exact present stalls not surveyed.
- Upper scene: 46 × 75 m representative public food hall, central tables, red cast-iron piers and open-web roof trusses with ornate simplified shapes, glazing, 12 category food workshops and 24 communal dining table sets, woven pendant lamps. Not an exact present-day floor plan.
- Three historical/food stories on each floor; explicit stair geometry and Enter prompts transfer between floor scenes. Both levels remain accessible in free walking. Guided path visits lower stories, upper stories, returns to the lower exit and continues the outdoor itinerary. Portal metadata and source citations live in the two interior JSONs.
- All art built as geometry, without architectural photo projection or actual modern vendor names; floor and stall placements, exact sizes, furniture and decoration are approximate. Stairs use a linked scene/portal (not precise physical stairs).

## Assets and QA
Rebuild using Blender 5.3:
`blender -b --factory-startup -t 2 --python tools/build_blender_mercato_centrale.py`
Meshopt export precision set to 24 bits. Source .blends and manifest in assets/blender.
- Exterior `florence-mercato-centrale.glb`: 13 material meshes, 34,662 triangles, 669,424 bytes.
- Lower `florence-mercato-centrale-lower.glb`: 47 meshes, 205,515 triangles, 3,636,004 bytes, 166 unchanged circle collision obstacles (ground-floor wall refinement).
- Upper `florence-mercato-centrale-upper.glb`: 30 meshes, 108,058 triangles, 1,965,828 bytes, 266 obstacles.

`npm run check` passed after integration. Actual Chrome headless Vite gameplay: clicked named map pin, confirmed entrance, entered lower floor, moved using indoor minimap, saw stair prompt, entered upper level, viewed story, returned to lower floor, then successfully exited to street. No JS exceptions; screenshots show 29 FPS on the indoor hall in the eco setting during steady frames (software renderer varied during load). Both outside and all interior spawn/highlight/portal/exit coordinates passed isWalkable/indoorWalkable; every adjacent indoor route was non-empty using the actual route algorithm. Final additional pin test confirmed the camera faces the market sign and no JS exceptions.
- `assets/qa-market-map.png` map marker
- `assets/qa-market-exterior.png` facing real model entrance
- `assets/qa-market-lower-spawn.png`, `qa-market-lower-stalls.png`, `qa-market-stairs-up.png`
- `assets/qa-market-upper-iron.png`, `qa-market-upper-tables.png`, `qa-market-returned.png`
- `assets/qa-mercato-centrale.png`, `qa-mercato-centrale-lower.png`, `qa-mercato-centrale-upper.png` Blender geometric proofs.

The complete guided route was validated through individual indoor route legs and the actual free-walk floor transition UI; a full manual real-time guided walk around all attractions was not rerun independently.

## Ground-floor enclosure and wall refinement

The original lower model used shallow rectangular green panels on a single full-height box wall, and one uniform ceiling across the entire floor. It now has 48 perimeter arch bays (13 per long side and 11 per short side) with real thick plaster/masonry walls, recessed green timber-like louver panels, semicircular lighted fanlights with fine iron framing, projecting stone reveals/sills and base skirting. Four modeled entrance doors are within the existing perimeter; only the original east entrance remains the active public game portal. Ivory ceramic dado tiles and small hygienic prep walls/steel surfaces sit inside the existing stalls' footprints, never across the central or cross aisles. New perimeter aisle roof geometry, trusses, ducts and fluorescent-light geometry expose a higher side-aisle volume than the central suspended ceiling. The architectural dimensions and exact current finishes are representative, not measured interior CAD. No photographs were used as textures; the 24 existing vendor-category stalls and produce were retained. Aimed at a physically legible historic interior, not a complete exact survey of every active vendor.

Ground-floor visual references: [historical Florence Municipal plan, 1869](https://cultura.comune.fi.it/index.php/system/files/2018-12/Dal_mercato_vecchio_ai_nuovi_mercati.pdf#page=56), [Archea Associati official renovation project](https://www.archea.it/progetto/mercato-centrale-san-lorenzo/), [market official history](https://www.mercatocentrale.com/who-we-are/), [ground-floor fresh-market photos](https://myannoyingopinions.com/2023/08/16/shopping-at-mercato-centrale/) and [Visit Florence ground-floor market photos](https://www.visitflorence.com/what-to-do-in-florence/shopping/san-lorenzo-central-market.html). Photographs are visual references only, no photo content bundled in assets.

Targeted repeatable Blender command: `blender -b --factory-startup -t 2 --python tools/build_blender_mercato_centrale.py -- lower`. Meshopt precision 24 bits; lower GLB/source blend updated, exterior and upper-floor models unchanged. Front ceramic faces and grout omit tens of thousands of hidden triangles. Generator confirmed the 166 collision-obstacle records are exactly equal to original, so navigation JSON was not rewritten. Final Blender Workbench proof: `assets/qa-mercato-centrale-lower.png`.

Actual Vite game QA via `tools/qa-market-walls.mjs`: clicked Mercato Centrale map pin, entered the lower floor, used the real indoor minimap and Q/E/R keyboard controls to navigate and inspect east entry door, two perimeter corners/high arched shutters, north wall and stairs, went up to unchanged upper hall and back down, then exited to the street. All lower wall and stair screenshots and first upper-floor screenshot showed 30 FPS in eco mode; return and street transition temporarily reported 2 FPS while new assets loaded. Both transitions succeeded. Second optional screenshot pass halted to reduce machine load, not counted as verified.

- `assets/qa-market-wall-lower-entry.png`, `qa-market-wall-east-door.png`, `qa-market-wall-east-high-aisle.png`, `qa-market-wall-west-high-aisle.png`, `qa-market-wall-north-wall.png`.
- `assets/qa-market-wall-stair.png`, `qa-market-wall-upper.png`, `qa-market-wall-returned.png`, `qa-market-wall-street-return.png`.
