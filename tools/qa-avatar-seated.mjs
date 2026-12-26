import {PlayerAvatar} from '../src/game/Avatar.ts'
import {Box3,Vector3} from 'three'
const a=new PlayerAvatar()
for(const [name,height] of [['cafe',.4955],['market',.525],['duomo',.53],['orsan',.595],['tram',.675]]){
 a.setAction('sit',height);a.setLook(2.5,.6);a.updateMatrixWorld(true)
 const hip=a.leftLeg.getWorldPosition(new Vector3()),knee=a.leftKnee.getWorldPosition(new Vector3()),shoe=new Box3().setFromObject(a.leftFoot)
 const rightShoe=new Box3().setFromObject(a.rightFoot)
 if(Math.abs(hip.y-height-.09)>.001||Math.abs(hip.distanceTo(knee)-.40)>.001)throw Error('joint alignment '+name)
 if(shoe.min.y<-.015||rightShoe.min.y<-.015||shoe.min.y>.17)throw Error('foot grounding '+name+' '+shoe.min.y)
 if(a.backpack.visible||Math.abs(a.head.rotation.y)>1.15+1e-6||a.rotation.y!==0)throw Error('head/backpack/body '+name)
 console.log(name,'seat',height,'hip',hip.y.toFixed(3),'knee',knee.y.toFixed(3),'shoe bottom',shoe.min.y.toFixed(3),'head yaw',a.head.rotation.y.toFixed(2))
}
a.setAction('walk');a.updateMatrixWorld(true);if(!a.backpack.visible||Math.abs(new Box3().setFromObject(a.leftFoot).min.y)>.016)throw Error('standing restore')
console.log('PASS pelvis/knee continuity, shoe contacts, seated neck and backpack, standing restore')
