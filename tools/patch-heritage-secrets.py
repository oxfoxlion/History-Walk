from pathlib import Path
def edit(path,changes):
 p=Path(path);s=p.read_text(encoding='utf8')
 for old,new in changes:
  assert s.count(old)==1,(path,old,s.count(old))
  s=s.replace(old,new,1)
 p.write_text(s,encoding='utf8',newline='')
edit('src/game/World.ts',[
 ("import {plazaHeight,PITTI_RAISE,groundHeight,hillTerrainGeometry} from './Terrain'","import {plazaHeight,PITTI_RAISE,groundHeight,hillTerrainGeometry} from './Terrain'\nimport {addHeritageSecrets} from './HeritageSecrets'"),
 ("  private guideArrows?:THREE.InstancedMesh","  private hiddenMemorials?:THREE.Group\n  private heritageReading=false\n  setHeritageReading(reading:boolean){this.heritageReading=reading;if(reading){this.cancelAutoRoute();this.clearKeys()}}\n  private guideArrows?:THREE.InstancedMesh"),
 ("    this.weather.registerObject(this.scene)","    this.hiddenMemorials=addHeritageSecrets(this.scene,this.disposables);this.hiddenMemorials.visible=this.mode==='walk'\n    this.weather.registerObject(this.scene)"),
 ("    this.weather?.setMode(mode)","    this.weather?.setMode(mode)\n    if(this.hiddenMemorials)this.hiddenMemorials.visible=mode==='walk'"),
 ("    if(this.historicalDialogueActive())return\n    if(e.target instanceof HTMLInputElement","    if(this.historicalDialogueActive()||this.heritageReading)return\n    if(e.target instanceof HTMLInputElement")
])
edit('src/app/App.tsx',[
 ("import {HillStory} from './HillStory'","import {HillStory} from './HillStory'\nimport {HeritageSecrets} from './HeritageSecrets'"),
 ("  const [historicDialogue,setHistoricDialogue]=useState<string|null>(null)","  const [historicDialogue,setHistoricDialogue]=useState<string|null>(null)\n  const [heritageReading,setHeritageReading]=useState(false)\n  useEffect(()=>{world.current?.setHeritageReading(heritageReading)},[heritageReading])"),
 ("mode==='walk'&&!tour.active&&!tourChooser&&!historicDialogue&&!entering","mode==='walk'&&!tour.active&&!tourChooser&&!historicDialogue&&!entering&&!heritageReading"),
 ("[ready,mode,tour.active,tourChooser,historicDialogue,entering]","[ready,mode,tour.active,tourChooser,historicDialogue,entering,heritageReading]"),
 ("{activeHistoric&&<HistoricalDialogue character={activeHistoric} onClose={closeHistoric}/>}","{activeHistoric&&<HistoricalDialogue character={activeHistoric} onClose={closeHistoric}/>}\n    <HeritageSecrets enabled={ready&&mode==='walk'&&!inside&&!tour.active&&!tourChooser&&!entering&&!historicDialogue&&action==='walk'} x={pose.x} z={pose.z} onReadingChange={setHeritageReading}/>")
])
