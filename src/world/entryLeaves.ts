import type * as T from 'three'
import {seeded} from '../core/geometry'
import {gateFrame} from '../model/axialPlan'
import {entryCrowns,crownPoint} from '../model/entryGarden'
import type {Materials} from './materials'
import {hedgeShoots} from './hedgeShoots'
import {hedgeMesh} from './quayLeaves'

/** Use very few sprays on faces hidden behind the solid pieces of wall.
 * The larger, darker shrubs also appear over the coping from the street. */
export function entryLeaves(atlas:T.Texture,m:Materials){
  const random=seeded(287715)
  const {shoot,geometry}=hedgeShoots(gateFrame.p,random)
  const green=[0x5c782b,0x617f29,0x406328,0x537730,0x769128]
  for(const c of entryCrowns){
    const flower=c.zone==='flower',front=c.zone==='bay'
    const n=flower?188:front?217:330
    for(let j=0;j<n;j++){
      const angle=j*2.39996+c.spin+.31*random()
      const t=flower?.092+.69*random():.017+.97*random()
      const face=Math.sin(angle)
      if(front&&face<-.32||!flower&&!front&&t<.78&&face>0)continue
      const [x,y,z]=crownPoint(c,t,angle)
      const w=flower?.143+random()*.136:front?.344+random()*.267:.471+random()*.35
      const tone=green[Math.floor(random()*(front||flower||t>.76?5:4))]
      shoot(x,y,z,w,angle-Math.PI/2+(random()-.5)*1.48,
        t>.78?.74+random()*.79:(random()-.5)*1.39,tone,(front?1.21:.779)*(.764+.536*t))
    }
  }
  return hedgeMesh(geometry,atlas,m,'东大门 · 墙间绿篱与花箱',2.1)
}
