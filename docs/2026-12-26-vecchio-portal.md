# Palazzo Vecchio main entrance (26 December 2026)

The public-facing Piazza della Signoria entrance is verified by the municipal museum page and mapped OSM entrance node 2292273576 (game x57.807,z92.312). Nearby independently mapped David and Hercules positions are x55.308,z85.444 and x53.578,z95.862. The mapped node is projected to the original municipal western façade at x58.8679,z92.5052. The game pin visits x54.3423,z91.6811, heading -1.75092711, within the public 5m Enter interaction. This does not relocate the guided tour's square meeting point.

The model is a targeted patch of the already validated historic landmark Blender source: 34 intersecting façade/linework faces trimmed; all other original face coordinates retained. The three-metre true arched aperture has 3.55m approximate vestibule depth, wedge masonry, open timber leaves and six documented entrance steps. The blue-and-gold triangular pediment, radiating IHS seal, paired lion relief silhouettes and Latin lettering are original illustrative geometry. The real entrance leads to Michelozzo's courtyard; in this prototype Enter loads the existing representative Salone dei Cinquecento scene, with its original visible wooden exit, rather than claiming that its gallery is the ground-level court. Door width/depth and decorative details are approximations, not measured survey. David and Hercules models, the Neptune fountain, Loggia, neighboring facades and museum room geometry were not changed.

The Blender ray test from 6m outside through heights 1.72, 3.2 and 4.8m hits the recess termination 9.55m away (3.55m behind the façade), left/right jamb rays hit 5.73m away, and an upper wall ray hits 5.88m. Thus this is an actual mesh opening, not just a dark rectangle. 24-bit Meshopt export; final model 1,460,604 bytes and 93,954 triangles. TypeScript passed. Actual map/Enter/exit verification is included in the single subsequent historical-NPC QA browser.

Sources:
- https://www.openstreetmap.org/node/2292273576
- https://www.openstreetmap.org/node/1280727034
- https://www.openstreetmap.org/node/3659169577
- https://cultura.comune.fi.it/pagina/musei-civici-fiorentini/museo-di-palazzo-vecchio
- https://firenzecard.it/en/museum/palazzo-vecchio-museum
- https://www.visittuscany.com/export/shared/make/documenti/palazzo-vecchio-firenze-en.pdf#page=3
- https://www.comune.torino.it/pass/xmoduli/turismo2007/GUIDE_TURISTICHE/firenze.pdf#page=11
- visual doorway reference: https://www.tickets-florence.it/palazzo-vecchio/architecture/

Repeat: original generator calls tools/vecchio_portal_geometry.py. For an unpatched original blend, tools/patch_vecchio_portal.py stages a targeted patch without overwriting live assets. tools/qa_vecchio_portal_geometry.py ray-validates the published blend.
