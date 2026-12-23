import * as T from 'three'
import { seeded } from '../core/geometry'
import { swimFrame } from '../model/swimPlan'
import { swimCrowns,hedges,crownAt,stems } from '../model/swimGarden'
import type { Materials } from './materials'
import { hedgeShoots } from './hedgeShoots'
import { hedgeMesh } from './quayLeaves'

/** Clipped crowns and hedge rows share the same positions as the solid
 * plants. The lighter multi-stem specimen has leaves along each shoot. */
export function swimLeaves(atlas:T.Texture,m:Materials){
  const random=seeded(573782)
  const {shoot,geometry}=hedgeShoots(swimFrame.p,random)
  const drift=(r:number)=>r*(random()-.5)
  for(const c of swimCrowns){
    const n=Math.ceil(71*(c.rx+c.rz)*(c.top-c.base))
    for(let k=0;k<n;k++){
      const t=random(),az=k*2.39996+random()*.31
      const [x,y,z]=crownAt(c,t,az)
      const skirt=c.tree&&t<.26
      if(skirt&&random()<.18)continue
      const tilt=.086+.68*random()+.71*t*t
      shoot(x+drift(.105),y+drift(.133)-(skirt?.312*random():0),z+drift(.105),
        .182+.192*random(),az-Math.PI/2+drift(1.89),tilt,c.tint,(skirt?2.41:1.85)+t*1.28)
    }
  }
  for(const {fork,tips} of stems)for(const tip of tips){
    for(let i=0;i<33;i++){
      const t=random()*1.2-.16
      const [x,y,z]=tip.map((a,j)=>fork[j]+t*(a-fork[j])+drift(.432))
      shoot(x,y,z,.146+.21*random(),random()*6.28,drift(1.33),t>.74?0x76835f:0x596746,1.61+t*.41)
    }
  }
  for(const {box:[a,b,c,d],top,tint} of hedges){
    const long=b-a>d-c,width=long?d-c:b-a
    const n=Math.ceil((long?b-a:d-c)*16),across=Math.max(4,Math.ceil(width*3.68))
    for(let k=0;k<n;k++)for(let j=0;j<=across;j++){
      const u=(k+.5)/n,edge=j===0||j===across
      const off=width*(j/across-.5)*.979+drift(.142)
      const x=long?a+(b-a)*u:(a+b)*.5+off
      const z=long?(c+d)*.5+off:c+(d-c)*u
      const y=edge?.217+(top-.217)*random():top+drift(.123)
      shoot(x,y,z,.184+.23*random(),(long?0:Math.PI*.5)+drift(1.94),
        (.133+.49*random()+(edge?0:.726))*(j<across/2?-1:1),tint,edge?1.46:1.92)
    }
  }
  return hedgeMesh(geometry,atlas,m,'未来游泳馆门前的修剪树和花池')
}
