from pathlib import Path
import sys
from qgis.core import (QgsApplication, QgsProject, QgsVectorLayer,
    QgsCoordinateReferenceSystem, QgsCoordinateTransform, QgsRectangle,
    QgsReferencedRectangle, QgsVectorFileWriter, QgsFeature, QgsGeometry,
    QgsFillSymbol)
from qgis.PyQt.QtCore import QVariant

base = Path(r"C:\PunPun\history-walk")
raw = base / "data" / "raw" / "florence" / "buildings" / "csEdi_s.shp"
out = base / "data" / "processed" / "florence"
out.mkdir(parents=True, exist_ok=True)
dest = out / "pilot-buildings.gpkg"
boundary = out / "pilot-boundary.gpkg"
project_file = base / "data" / "florence-preview.qgz"
for path in (dest, boundary, project_file):
    if path.exists():
        raise FileExistsError(f"Will not overwrite {path}")

app = QgsApplication([], False)
app.initQgis()
project = QgsProject.instance()
source = QgsVectorLayer(str(raw), "Firenze – official building blocks (full source)", "ogr")
if not source.isValid():
    raise RuntimeError(f"Invalid source: {raw}")
crs = source.crs()
if not crs.isValid():
    raise RuntimeError("Source CRS invalid")
project.setCrs(crs)
wgs = QgsCoordinateReferenceSystem("EPSG:4326")
transform = QgsCoordinateTransform(wgs, crs, project)
# First draft bounding box: Piazza della Signoria, Uffizi, Ponte Vecchio.
# This is a study boundary, not the finalized route design.
bounds = QgsRectangle(11.2505, 43.7658, 11.2580, 43.7725)
rect = transform.transformBoundingBox(bounds)
source.selectByRect(rect)
selected_count = source.selectedFeatureCount()
if not selected_count:
    raise RuntimeError("No buildings found inside pilot area")

def save_layer(layer, path, name, selected_only=False):
    opts = QgsVectorFileWriter.SaveVectorOptions()
    opts.driverName = "GPKG"
    opts.layerName = name
    opts.onlySelectedFeatures = selected_only
    result = QgsVectorFileWriter.writeAsVectorFormatV3(
        layer, str(path), project.transformContext(), opts)
    if result[0] != QgsVectorFileWriter.NoError:
        raise RuntimeError(str(result))
    saved = QgsVectorLayer(str(path), name, "ogr")
    if not saved.isValid():
        raise RuntimeError("Invalid output " + str(path))
    return saved

pilot = save_layer(source, dest, "pilot_building_blocks", True)
source.removeSelection()
source.renderer().setSymbol(QgsFillSymbol.createSimple({"color":"217,214,204,255","outline_color":"177,172,160,255","outline_width":"0.12"}))
pilot.setName("Pilot area – selected complete building blocks")
pilot.renderer().setSymbol(QgsFillSymbol.createSimple({"color":"198,134,99,255","outline_color":"111,78,61,255","outline_width":"0.18"}))
aoi = QgsVectorLayer(f"Polygon?crs={crs.authid()}", "Pilot boundary", "memory")
if not aoi.isValid():
    raise RuntimeError("Invalid AOI layer")
feature = QgsFeature(aoi.fields())
feature.setGeometry(QgsGeometry.fromRect(rect))
aoi.dataProvider().addFeatures([feature])
aoi.updateExtents()
aoi_saved = save_layer(aoi, boundary, "pilot_boundary")
aoi_saved.setName("Study boundary – Signoria to Ponte Vecchio")
aoi_saved.renderer().setSymbol(QgsFillSymbol.createSimple({"style":"no","outline_color":"26,115,104,255","outline_width":"0.65","outline_style":"dash"}))
project.addMapLayer(source)
project.addMapLayer(pilot)
project.addMapLayer(aoi_saved)
extent = QgsRectangle(rect)
extent.scale(1.12)
project.viewSettings().setDefaultViewExtent(QgsReferencedRectangle(extent, crs))
project.metadata().setTitle("History Walk – Firenze pilot building blocks")
project.setFileName(str(project_file))
if not project.write():
    raise RuntimeError("QGIS project not saved")
print(f"source_count={source.featureCount()} selected_count={selected_count} output_count={pilot.featureCount()} crs={crs.authid()}")
print(f"project={project_file}")
# PyQGIS exits with a native teardown crash on some Windows configurations.
# Clear all layers before exit.
project.clear()
sys.stdout.flush()
