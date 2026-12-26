# San Lorenzo basilica and Medici Chapels exterior

The original map pin referenced the center of the San Lorenzo church footprint, inside the generic 16.58m GIS mass; arrival snapped to the nearest wall with default yaw, so users did not see recognizable church architecture. There was also a 41m generic block for the Chapel of the Princes. The original footprints and collisions remain unchanged. Replace only osmW599900778 (Basilica di San Lorenzo) and osmW24883267 (Cappella dei Principi) generic geometry. The original city roof mesh has 644 fewer target triangles; facade tile -1-2 was trimmed by matching target ring segments' outward-facing normals and exact mapped footprint, retaining other buildings, cloister and market stalls. No original city footprint or road/collision was moved.

The new original batched 24-bit geometry describes the actual unfinished stepped rough stone front, three arch-headed timber portals, upper blind arch and small high window, broad staircase, red-tile nave and aisles, clerestory windows, true OSM roof subparts, two smaller sacristy domes, high crossing tiburio, mapped 54m bell tower and octagonal Chapel of the Princes drum with broad framed windows and 59m terracotta dome. Official municipal sources describe the chapel as approximately 60m. Exact mapped roof outlines and dimensions are reused; individual masonry blocks, windows, roof profiles and decorative detail are representative and not a measured architectural survey. No photography used as textures; no interior added. Final model 71,464 triangles and 1,419,488 bytes.

The church map pin still marks the actual institution, but visits open Piazza di San Lorenzo at (-44.7171,-519.9726), heading 1.3494525 with 0.15 pitch and 0.79 zoom. The viewpoint has at least 15.65m clearance to mapped building polygons. The Medici Chapels pin visits public Piazza Madonna degli Aldobrandini (-206,-543), facing the actual mapped rear door, yaw -1.0737475. View adjusted upward for the cupola (pitch 0.53 zoom 0.55). Market stalls are over 70m from both arrival spots. Existing historical H UI remains available.

Actual native GPU browser QA: both pins landed at exact intended coordinates/yaws and correct street/plaza labels; 29FPS. WASD plaza walk proceeded from (-44.7171,-519.9726) to (-47.9130,-522.9887), 4.39m; returned to overview; no JS exceptions. Initial visual screenshots revealed overlap of the model's own detailed rough front and a mapped base wall plane (slightly offset geometry). Final source excludes only those forward base/upper-nave faces, leaving one detailed front. Subsequent scene QA shares the next single native browser session. Existing footprint, market, and routing records remain intact.

Sources:
- https://www.visittuscany.com/en/attractions/basilica-of-san-lorenzo/
- https://chieseitaliane.chiesacattolica.it/chieseitaliane/AccessoEsterno.do?code=88891&mode=guest&type=auto
- https://www.italia.it/it/toscana/firenze/complesso-di-san-lorenzo
- https://bargellomusei.it/en/museum/cappelle-medicee/
- https://portalegiovani.comune.fi.it/urlnews/webzine/37660.html
- https://www.openstreetmap.org/way/599900778
- https://www.openstreetmap.org/way/24883267
- https://www.openstreetmap.org/way/662907266
- https://www.openstreetmap.org/way/673454449
- https://www.openstreetmap.org/node/4200343201
- https://www.openstreetmap.org/node/867469419

Rebuild: tools/prepare_san_lorenzo_exterior.py; tools/build_blender_san_lorenzo_exterior.py; tools/trim_san_lorenzo_generic.py only against an untrimmed city source. Map model metadata: src/content/san-lorenzo-exterior.json. Actual QA: tools/qa-san-lorenzo-exterior.mjs.
