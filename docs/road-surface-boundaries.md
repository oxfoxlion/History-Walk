# Road surface boundary refinement

The pavement layer uses OSM `surface`, `width` and `lanes` tags and municipal Aree stradali polygons. These sources do not supply surveyed asphalt kerbs. Toscana 2023 orthophotos were consulted only as a visual reference; no photos are projected onto the game.

- Smooth OSM corridor buffer joins at 12 samples per quadrant instead of 3; preserve the municipal outline, classified routes, station crossings, bridge decks, Pitti slope and garden exclusions.
- Round sub-20 cm asphalt clipping spikes and notches inside existing road land only. Preserve isolated small mapped asphalt components. All classification/provenance records remain in `data/raw/florence/road-surface-evidence.json`.
- Repartition at 0.1 mm coordinate precision, eliminating the deliberate 4 mm disjoint gap. Lower non-asphalt pavement reaches 6 cm below the asphalt boundary; asphalt surface is 25 mm higher, making the overlap invisible rather than coplanar. Lane markings are clipped to the asphalt and sit 16 mm above it.
- Explicitly mapped and inferred light-grey sidewalk stone slabs use one seamless paving mesh and continuous world-coordinate UVs. Classification/areas remain separate in evidence metadata. The station no longer shows an artificial triangular colour boundary where two visually identical slab areas meet.
- `tools/export_road_surfaces.py` then `tools/finalize_road_surfaces.py` reproduce the geometry. `tools/qa-road-edges.mjs` uses an isolated local Chrome debugging session to record the actual game at station and two representative city streets.

The resulting line is an approximation of the pavement edge, not a claim to exact surveyed curbs or lane widths. Existing route/collision geometry is unchanged.
