import type {frame,Model} from './api'
import type {Ring} from '../core/types'

// The roof is level under the light well. At the west corner the stone
// parapet falls below that level. Fold the roof down locally behind the
// parapet. Use an existing node of the rear glazing for the other end
// of the diagonal so the two roofs meet along the same straight edges.
const x0=-35.8,x1=-23.855,z0=-61.38,deck=25.79
const v0=-59.4,v1=-19.38,t0=24.4,t1=26.85
const pitch=(t1-t0)/(v1-v0)
const height=(z:number)=>t0+pitch*(z-v0)
const drop=.18,low=height(z0)-drop,z1=v0+(deck+drop-t0)/pitch
const stone=0xd8b293,roof=0x746c65
type Axes=ReturnType<typeof frame>&{yaw:number}

export function lakeJoin(x:number){
  return [x,Math.min(deck,low+(deck-low)*(x-x0)/(x1-x0)),z0] as const
}

export function libraryCore(m:Model,{p,q}:Axes,detail:boolean){
  const outer:Ring=[[x0,-20.9],[-34.48,-19.3],[26.15,-19.3],[26.15,-56.2],[24.81,z0],
    [x1,z0],[x1,z1],[x0,z1]]
  m.prism([outer.map(([x,z])=>q(x,z))],0,25.7,stone,'stone')
  // The inner edges meet the folded corner exactly. The two
  // short diagonal returns near the entrance still have a small inset.
  m.prism([outer.map(([x,z],i)=>i<4?q(x*.9993,z*.9993-.035):q(x,z))],
    25.674,.116,roof,'roof')
  const back=p(x0,low,z0),inner=p(x1,deck,z0),side=p(x0,deck,z1)
  m.quad(side,p(x1,deck,z1),inner,back,roof,'roof')
  m.quad(p(x0,0,z0),p(x0,0,z1),side,back,stone,'stone')
  m.quad(p(x1,0,z0),p(x0,0,z0),back,inner,stone,'stone')
  if(detail)for(let i=0;i<4;i++){
    const [x,z]=outer[i],[u,v]=outer[i+1]
    m.beam(p(x,25.87,z),p(u,25.87,v),.38,.36,0xe5c8a7,'stone')
  }

  // The upper end is the original front jamb. The lake end is read
  // from the same two side views as the sloping window, independently
  // of the low arc above it.
  const outerX=x0-.036,innerX=x0+.46,base=23.46
  const at=(v:number,u=outerX)=>p(u,height(v),v)
  const a=at(v0),b=at(v1),c=at(v1,innerX),d=at(v0,innerX)
  m.quad(p(outerX,base,v0),p(outerX,base,v1),b,a,stone,'stone')
  m.quad(a,b,c,d,0xb9a596,'roof')
  m.quad(p(innerX,base,v1),p(innerX,base,v0),d,c,stone,'stone')
  m.quad(p(outerX,base,v1),p(innerX,base,v1),c,b,stone,'stone')
  m.quad(p(innerX,base,v0),p(outerX,base,v0),a,d,stone,'stone')
  if(detail){
    m.beam(a,b,.095,.098,0xb39e89,'metal')
    for(let i=1;i<28;i++){
      const v=v0+(v1-v0)*i/28
      m.beam(p(outerX-.005,base,v),at(v),.022,.022,0x95735d,'metal')
    }
  }
}
