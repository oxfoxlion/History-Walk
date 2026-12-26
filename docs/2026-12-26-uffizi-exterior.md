# 2026-12-26 Uffizi exterior correction

## Root cause and corrected geography
- Previous municipal blocks `csEdiId_278` (2,561.68 m²; representative height 27.92 m), `csEdiId_419` (8,274.84 m²; 17.30 m), and `csEdiId_401` (3,126.85 m²; 17.86 m) combined Uffizi wings with neighboring structures. The original OSM museum building was subsequently reduced to a generic residual polygon of 2,757 m². The combination made an incorrect outline, mismatched east/west heights and omitted coherent south transverse gallery.
- Restored public OSM way 477279033 full roof footprint (9,071.69 m²) in the established EPSG:3003 local coordinates; the courtyard is aligned to public pedestrian way 23298781 (approximately 140.28 m long, 12.43–13.86 m between roof edges).
- Preserved 7,432.31 m² of adjoining municipal residual structures as ordinary adjoining models rather than labeling them all as the museum. The public Loggia dei Lanzi outline uses separate OSM way 43284457. City count is now 5,653 mapped building units.
- Ground arcade and roof footprint deliberately differ: the modeled ground open area is ~1,396.95 m² beneath the upper roof. Existing Rapier / walkability checks use separate collision polygons and pier footprints (86 modeled support records); map and building roof use the true mapped roof geometry.
- Main east courtyard eaves now use uniform 26.1 m representative height derived from 104 municipal LiDAR observations near the courtyard, median roof elevation difference 27.25 m. The roof ridge is a bounded approximation interpolating public sample heights, not a new survey.
- Actual OSM main entrance node 2292273573 anchors placement. Player approach at world x=34.307 and z=179.407 is inside the clear nearest colonnade intercolumn rather than on a pier; the representative portal is on the recessed wall. Vasari interior data and guide stop use the same approach. The corridor itself is unchanged.

## Original geometric facades
- The two long wings have continuous open ground porticoes, each with twelve tripartite Doric modules (36 openings). Niche-bearing piers and original interpretive marble figures represent the nineteenth-century niche program; they are not exact individual statue scans.
- The middle facade includes framed panels, balustrades and rhythm of alternate pediments; upper enclosed gallery has grouped wooden glazed windows, pilasters, cornices and projecting roof beams.
- The transverse southern gallery closes the horseshoe while the true central Serliana passage remains open to the Arno. River-facing facade has three arched bays plus narrow rectangular openings. The public square has geometric gray stone paving, without architectural photograph textures.
- Model: `public/models/florence-uffizi-exterior.glb` (5.93 MB, 294,103 triangles, 34 meshes; full 24-bit Meshopt), editable `assets/blender/florence-uffizi-exterior.blend`.
- Data and reproducibility: `src/content/uffizi-exterior.json`, `tools/export_uffizi_data.py`, `tools/build_blender_uffizi.py`; original four affected records backed up in `data/raw/florence/uffizi-precorrection-records.json`. Removed the old detailed Uffizi wing geometry from the historical landmarks model but retained Loggia and all other monuments.
- Targeted source geometry trim removes legacy generic Uffizi residual and three separately rebuilt Vasari-only building IDs, also the independently replaced Mercato Centrale: `tools/trim_uffizi_vasari_generic.py`. Only affected five facade tile files and shared roof file were re-exported. See `assets/blender/uffizi-vasari-generic-trim.json`; untouched 94 facade tiles preserved. Generic building count 5,564. All original source shapes for non-replaced buildings remain.

## QA
- `npm run check` passed after integration.
- Actual browser/Three.js application loaded independent Uffizi asset and hid generic shell (no duplicate).
- Actual Rapier player movement (fixed timestep, not merely point-to-point teleport) completed the central piazzale and Serliana route: 140.87 m, 1,174 steps, final distance 0.13 m. West arcade 121.91 m, 1,016 steps, 0.09 m error. East arcade 121.92 m, 1,016 steps, 0.08 m error. No runtime JavaScript errors. Eco outdoor scene ~29 FPS in test.
- At the corrected entrance the actual button showed “Enter 進入烏菲茲與瓦薩里空中走廊”, loaded existing interior and spawned at (0, 0).
- Map QA: `assets/qa-uffizi-map-before.png`, `assets/qa-uffizi-map-after.png`.
- Browser visual QA: `assets/qa-uffizi-game-court.png`, `qa-uffizi-game-portico.png`, `qa-uffizi-game-serliana.png`, `qa-uffizi-game-entrance.png`; Blender views `qa-uffizi-arno.png`, `qa-uffizi-aerial.png`.

## Sources and accuracy
- [OpenStreetMap museum outline 477279033](https://www.openstreetmap.org/way/477279033), [Piazzale outline 23298781](https://www.openstreetmap.org/way/23298781), [public main entrance 2292273573](https://www.openstreetmap.org/node/2292273573), [Loggia 43284457](https://www.openstreetmap.org/way/43284457). © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).
- Comune di Firenze public [2023 DSM](https://opendata.comune.fi.it/page_dataset_show?id=dsm-lidar-2023) and [DTM](https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023), CC BY 4.0; representative height differences, not facade measurements.
- [Official Uffizi Palace architectural account](https://www.uffizi.it/en/artworks/ll-palazzo-degli-uffizi), [gallery corridors](https://www.uffizi.it/en/artworks/i-corridoi-di-galleria), [museum history](https://www.uffizi.it/gli-uffizi/storia), [niche sculpture program](https://www.uffizi.it/en/pages/about-us), [historic entry](https://www.uffizi.it/en/news/rinasce-lingresso-storico-degli-uffizi), [official courtyard visual reference](https://www.uffizi.it/en/the-uffizi/notices).
- Original model approximates facade, decorative reliefs, actual column spacing and roof shape from sources; not a detailed measured facade survey or exact reproduction of every statue. Museum visitor entrance and access procedures may change. No architectural photo pixels reused.
