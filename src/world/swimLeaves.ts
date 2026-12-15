import * as T from 'three'
import { seeded } from '../core/geometry'
import { swimFrame } from '../model/swimPlan'
import { swimCrowns,hedges,hedgeHeight,hedgeTint } from '../model/swimGarden'
import type { Materials } from './materials'
import { hedgeMesh } from './quayLeaves'

/** A shell of small shoots following the clipped crowns and planting beds.
 * Reuse the campus leaf atlas and keep the continuous core in both LODs. */
export function swimLeaves(atlas:T.Texture,m:Materials){
  const position:number[]=[],uv:number[]=[],color:number[]=[],indices:number[]=[]
  const random=seeded(573782)
  const tint=new T.Color()
  function shoot(x:number,y:number,z:number,w:number,az:number,tilt:number,hue:number,strength:number){
    const cs=Math.cos(az),sn=Math.sin(az),a=Math.cos(tilt),b=Math.sin(tilt)
    const base=position.length/3,cell=Math.floor(random()*3)
    tint.setHex(hue)
    const value=strength*(.81+.84*random())
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const dx=w*(u-.5),dy=w*1.062*(v-.5)
      position.push(...swimFrame.p(x+cs*dx-sn*dy*b,y+dy*a,z+sn*dx+cs*dy*b))
      uv.push((cell+.019+.962*u)*.25,(1.012+.976*v)*.5)
      const level=(.68+v*.83)*value
      color.push(level*tint.r,level*tint.g,level*tint.b)
    }
    indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  for(const {x,v,r,base,h,tint,tree} of swimCrowns){
    const n=Math.ceil(92*r*h)
    for(let k=0;k<n;k++){
      const t=random(),az=k*2.39996+random()*.31
      const d=Math.max(0,(t-(tree?.61:.31))/(tree?.39:.69))
      const radius=Math.sqrt(1-d*d)*(tree?.837+.16*Math.min(1,t/.4):.957)
      const a=r*radius+random()*.157-.074
      shoot(x+a*Math.cos(az),base+h*t,v+a*Math.sin(az),
        .276+.267*random(),az-Math.PI/2+(random()-.5)*1.42,
        .17+.7*random()+.63*d,tint,(tree?1.66:1.39)*(.48+t*.91))
    }
  }
  for(const [i,[a,b,c,d]] of hedges.entries()){
    const h=hedgeHeight(i),along=b-a>d-c
    const width=along?d-c:b-a,n=Math.ceil((along?b-a:d-c)*13)
    for(let k=0;k<n;k++)for(const j of [-2,-1,0,1,2]){
      const u=(k+.5)/n,edge=Math.abs(j)===2
      const off=width*j*.241+(random()-.5)*.161
      const x=along?a+(b-a)*u:(a+b)*.5+off
      const z=along?(c+d)*.5+off:c+(d-c)*u
      const y=edge?.289+(h-.29)*random():h+(random()-.5)*.106
      shoot(x,y,z,.283+.165*random(),(along?0:Math.PI*.5)+(random()-.5)*1.41,
        (.053+.53*random()+(edge?0:.716))*(j<0?-1:1),hedgeTint(i),edge?.76:1.13)
    }
  }
  return hedgeMesh({position,uv,color,indices},atlas,m,'未来游泳馆门前的修剪树和花池')
}
