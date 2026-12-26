from pathlib import Path
p=Path('src/game/World.ts');s=p.read_text(encoding='utf8')
changes=[
 ("import {plazaHeight,PITTI_RAISE,groundHeight,hillTerrainGeometry} from './Terrain'","import {plazaHeight,PITTI_RAISE,groundHeight,hillTerrainGeometry} from './Terrain'\nimport {VasariWindowView,stripVasariLegacyExterior,vasariWorldXZ} from './VasariWindowView'"),
 ("  private insideAsset:VisualAsset|null=null","  private insideAsset:VisualAsset|null=null\n  private vasariView?:VasariWindowView\n  private exteriorTileAnchor(){return this.vasariView&&this.insideScene?vasariWorldXZ(this.insidePos.x,this.insidePos.z):this.mode==='fly'?this.flight.camera.position:this.body?.translation()}"),
 ("    const asset={object,resources}\n    if(this.insideAsset)","    const asset={object,resources}\n    const vasariView=place.id==='uffizi'?new VasariWindowView(stripVasariLegacyExterior(object,resources)):undefined\n    if(this.insideAsset)"),
 ("    this.insideAsset=asset\n    const s=new THREE.Scene();","    this.insideAsset=asset;this.vasariView=vasariView\n    const s=new THREE.Scene();"),
 ("    for(const a of this.tileAssets.values())this.releaseAsset(a)\n    this.tileAssets.clear();this.desiredTiles.clear();this.updateShellVisibility()","    // The Vasari windows use the same bounded exterior tiles. Other interiors\n    // continue releasing outdoor detail, as before.\n    if(!vasariView){for(const a of this.tileAssets.values())this.releaseAsset(a);this.tileAssets.clear();this.desiredTiles.clear()}\n    this.lastTilePose=null;this.updateShellVisibility()"),
 ("    this.insideScene=null;this.insideAsset=null;this.insidePlace=null;this.towerClimb=null","    this.insideScene=null;this.insideAsset=null;this.insidePlace=null;this.towerClimb=null;this.vasariView=undefined;this.lastTilePose=null"),
 ("const lod=this.farDetailMeshes.get(name),p=this.mode==='fly'?this.flight.camera.position:this.body?.translation();","const lod=this.farDetailMeshes.get(name),p=this.exteriorTileAnchor();"),
 ("    if(this.disposed||!this.body||this.insideScene)return\n    const p=this.mode==='fly'?this.flight.camera.position:this.body.translation()","    if(this.disposed||!this.body||(this.insideScene&&!this.vasariView))return\n    const p=this.exteriorTileAnchor();if(!p)return"),
 ("    this.syncGuideMarker();this.renderer.render(this.insideScene??this.scene,this.walkCamera)","    this.syncGuideMarker();\n    if(this.vasariView&&this.insideScene){\n      const dt=Math.min(elapsed/1000,.05)\n      this.vasariView.render(this.renderer,this.scene,this.insideScene,this.walkCamera,this.insidePos,camera=>{\n        this.landscape?.tick(dt);this.weather?.tick(dt,camera,this.quality,'walk')\n      })\n    }else this.renderer.render(this.insideScene??this.scene,this.walkCamera)")
]
for old,new in changes:
 assert s.count(old)==1,(old,s.count(old))
 s=s.replace(old,new,1)
p.write_text(s,encoding='utf8',newline='')
