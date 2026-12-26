# Botanical garden public entrance (Giardino dei Semplici)

Official University of Florence sources confirm Via Pier Antonio Micheli 3. The actual public visitor plan marks the entrance between the cold and warm greenhouses with the bookshop to its left. OSM node 2361797193 is explicitly entrance=main, house number 3; mapped public highway=footway, indoor=yes way 1393272374 leads through the existing museum/greenhouse frontage to garden-side entrance node 11211858863 (access=yes). This is a documented approximately 12.49 m passage, not an invented shortcut through an unrelated or private building.

Project originally rendered the complete OSM building osmW155516379 as a solid envelope, and clicked pins teleported deep into planting to avoid the resulting collision. The updated collisionPolygons remove only the 3.1 m-wide verified indoor route (38.7026 m²; two remaining collision polygon parts), retaining the original building footprint and all roofs, greenhouse buildings, unrelated paths and private areas. The single Florence facade tile 2-5 is patched at the two actual doorway positions: 11 entrance faces and 2 garden-side faces; 24bit Meshopt. Centerline Blender ray traverses the whole corridor without hitting the exported geometry. Original warm ochre arched stone gate, open iron doors, representative narrow lit publicly accessible corridor, address number and university garden identifier are geometry, not photographs. Door width, height and decorative details are deliberately approximate because the public plan does not specify architectural dimensions. The documented OSM route is paved visibly along the public passage and exterior garden connection, and one unmapped inferred tree and one ornamental shrub were shifted away from the approach; mapped plant records are retained.

Map pin remains on the actual entrance (494.96288,-1051.84359); clicking lands on the public street at (498.18648,-1055.66568), facing the opening at yaw 2.4409348164. There is no forced teleport into the trees. The existing H history interaction remains available. Players can walk continuously from the street through the public gate and corridor into the garden, and return along the same route.

Actual QA: pin body position matched within 0.00004 m. All twelve sampled route positions were walkable. Controller walked eight successive route targets including both door openings and garden paths (each within 0.071m), then walked the same route in reverse and returned within 0.069m of the original street position. No JavaScript exceptions. Screenshots: assets/qa-botanical-entrance-street.png, passage.png, garden.png, exit.png. Final visual finish adds a 181.36m² mapped low gravel connection (including the original route around access paths) and fills tiny upper arch shoulder gaps. No collision or navigation change in final visual pass.

Sources:
- https://www.sma.unifi.it/vp-244-orto-botanico.html
- https://www.sma.unifi.it/vp-860-come-raggiungere-l-orto-botanico-di-firenze.html
- https://www.sma.unifi.it/upload/sub/immagini_interne/mappe/mappa_orto_botanico_firenze_italiano_breve.pdf
- https://www.openstreetmap.org/node/2361797193
- https://www.openstreetmap.org/node/11211858863
- https://www.openstreetmap.org/way/1393272374
- https://www.openstreetmap.org/way/1393272394
- https://www.destinationflorence.com/en/points-interest/museo-di-storia-naturale-delluniversita-di-firenze-botanical-garden-giardino-dei

Repeat GIS preparation: tools/prepare_botanical_public_entrance.py. Blender staging: tools/patch_botanical_public_entrance.py with an original unpatched city source, or --from-backup for this specific published edition. Actual browser QA: tools/qa-botanical-entrance.mjs. The generated entrance source metadata and route are in src/content/florence-botanical-entrance.json.
