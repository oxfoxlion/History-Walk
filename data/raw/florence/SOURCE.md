# Firenze pilot GIS data

Source: Comune di Firenze, Direzione Sistemi Informativi, Antropico - Cassone Edilizio (PolygonZ; built-body footprints).
Dataset: https://opendata.comune.fi.it/page_dataset_show?id=6a0a42f0-3b1f-4498-8de1-a57b592cee59
Downloaded ZIP: https://datigis.comune.fi.it/shp/csEdi_s.zip
License: CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/
Downloaded 2026-12-25. Source metadata indicates 2017 survey data.
Pilot selection: 178 built-body polygon features selected interactively in QGIS using a four-corner polygon around central Florence (near Piazza della Signoria and Ponte Vecchio); whole intersecting features retained. Project display: WGS 84 / EPSG:4326, exported GeoPackage retains the source projected CRS (EPSG:3003). Outputs: data/florence-pilot.qgz and data/florence-pilot-buildings.gpkg. The draft tools/build_qgis_preview.py automation was not used to produce these final outputs.
Changes: selected subset and styled QGIS layers; no building heights or full facade meshes inferred.
