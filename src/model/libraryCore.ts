import type {frame,Model} from './api'
import type {Ring,Vec} from '../core/types'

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

// One edge facing the plaza and a short return towards the window
// jamb. The two corners are separately legible in the reference views.
function frontEave(m:Model,{p,yaw}:Axes,detail:boolean){
  const base=25.35,back=-20.9
  const a=p(x0-.036,t1,v1),b=p(-33.14,27.45,-19.26),c=p(-9.72,26.16,-17.72)
  const u=p(x0+.46,t1,v1),v=p(-33.14,26.98,back),w=p(-9.72,25.97,back)
  const below=([x,,z]:Vec):Vec=>[x,base,z]
  const face=(l:Vec,r:Vec)=>m.quad(below(l),below(r),r,l,stone,'stone')
  face(a,b);face(b,c);face(c,w);face(w,v);face(v,u)
  // The diagonal through the inside corner avoids spanning the notch.
  m.quad(b,v,u,a,0xe5c8a7,'stone')
  m.quad(b,c,w,v,0xe5c8a7,'stone')
  m.quad(below(b),below(a),below(u),below(v),0x938273,'stone')
  m.quad(below(b),below(v),below(w),below(c),0x938273,'stone')
  // Retain the corner coping at a distance. It sets the upper edge
  // of the wall seen from across the lake.
  m.beam(a,b,.09,.085,0xc9a388,'stone')
  m.beam(b,c,.13,.088,0xc9a388,'stone')
  if(!detail)return
  for(let i=0;i<=17;i++){
    const t=i/17
    const joint=b.map((v,j)=>v+(c[j]-v)*t) as Vec
    joint[0]+=Math.sin(yaw)*.016
    joint[2]+=Math.cos(yaw)*.016
    m.beam(below(joint),joint,.026,.026,0x886e59,'metal')
  }
}

export function libraryCore(m:Model,axes:Axes,detail:boolean){
  const {p,q}=axes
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
    m.beam(p(i===1?-9.72:x,25.87,z),p(u,25.87,v),.38,.36,0xe5c8a7,'stone')
  }

  frontEave(m,axes,detail)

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
