# Santa Maria Novella Basilica facade and landmark arrival
The old map marker pointed to the middle of the OSM church building. Runtime walkable snap moved the avatar to (-451.49,-501.65), on the eastern side around Piazza dell'Unità Italiana, facing north (yaw 0), and the former generic facade did not resemble the church. The map marker itself stays in its geographic position; its walk destination is now (-476.4,-398.5), in the public square south of the facade, facing the church yaw 0.21767, pitch .24, zoom .82. This position was selected using the cached 2023 regional orthophoto solely to classify the plaza path.

New original dimensional geometry uses exact OSM church/tower footprints, existing city coordinate origin, approximate white marble and green serpentinite bands, six tombs, three doors, segmented portal moldings, four pilasters, decorated frieze, oculus tracery, scrolls and triangular sun pediment. Exterior body Gothic masonry/roof is inferred from footprint and reference views, not a measured roof or stone-by-stone survey. Tower eight stories, increasing lancet groups and approximately pyramid cusp; official height 64.57m. Original model is exterior only, with simplified proportions and details, no images projected on walls and no claim of an accessible church interior. Existing exact footprint collisions remain. The former church and tower city facade/roof meshes are removed independently from their city tile and rooftop GLBs; no convent or station changes.

- https://www.smn.it/en/artworks/the-facade/
- https://www.smn.it/en/events/work-in-progress-facade-maintenance/
- https://www.smn.it/it/magazine/il-restauro-del-campanile-di-santa-maria-novella/
- https://www.firenzepatrimoniomondiale.it/wp-content/uploads/2015/12/AB-S.Maria-Novella.pdf
- https://www.openstreetmap.org/way/449369047
- https://www.openstreetmap.org/way/449369043

Regenerate with Blender 5.3+ `tools/build_blender_novella_basilica.py` and surgically remove old generic city assets with `tools/trim_novella_basilica_generic.py`. New GLB is 925,108 bytes, 51,237 triangles/14 primitives; 24-bit Meshopt position compression decoded with max declaration error 0.061mm, all indices validated.

Native Chromium verification: assets/qa-novella-basilica-before-pin.png, assets/qa-novella-basilica-after-pin.png, assets/qa-novella-basilica-after-walk.png and assets/qa-novella-basilica-after.json. New home actual marker click reached (-476.39999,-398.5) with yaw 0.21767, visible facade at 29 FPS, keyboard W moved 2.31m into Piazza Di Santa Maria Novella; flight and return to map succeeded, no runtime exceptions. TypeScript check passed. Former rooftop mesh trim removed 498 triangles and tile facade trim removed 4,723 triangles. Tower not visible from initial square view due line of sight, geometry validated and included. No full church interior.
