import {Color} from 'three'
import {inside} from '../core/polygon'
import {Triangles,seeded,signedArea} from '../core/geometry'
import {turfBase} from '../core/groundCover'
import type {Point,Polygon} from '../core/types'
import {gardenFixtures} from './westFixtures'
import {laneLocal,lanePoint,laneTrees,lawnGrade,lawnMix,lawnPlanes,westLane} from './westLanePlan'

const field=new Color(turfBase.plain),shade=new Color(0x718253)
const colour=(p:Point)=>field.clone().lerp(shade,lawnMix(p)).getHex()

// A long triangle from the back wall to a kerb may cross two grades.
// Keep the lowest plane in each convex piece. Two-point inputs are the
// exposed perimeter and receive the identical cuts as the top.
function pieces(points:Point[],emit:(ps:Point[])=>void){
  const open=points.length===2
  for(let i=0;i<4;i++){
    let part=points
    for(let j=0;j<4&&part.length;j++){
      if(j===i)continue
      const out:Point[]=[]
      const d=part.map(p=>{
        const v=lawnPlanes(p)
        return v[i]-v[j]
      })
      for(let k=0;k<part.length;k++){
        const a=part[k],l=(k+1)%part.length
        if(d[k]<=0)out.push(a)
        if(open&&l===0)break
        if(d[k]*d[l]>=0)continue
        const t=d[k]/(d[k]-d[l]),b=part[l]
        out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
      }
      part=out
    }
    if(part.length>=points.length)emit(part)
  }
}

// Give the thin grass at the foot of a tree a ragged, warmer edge.
// Inset the patches into the surface itself. An overlaid sheet flickers
// with distance, and using multiple materials adds a draw for each patch.
function accents(g:Triangles,plan:Polygon){
  const cuts:Polygon=[]
  const earth=new Color(),leaf=new Color()
  function patch(u:number,s:number,ru:number,rs:number,n:number,stages:number,kind:'root'|'cover'|'thin'|'foot'){
    const mid=lanePoint(u,s)
    if(!inside(mid,plan))return
    const rnd=seeded(Math.floor(u*1007+s*1301))
    const worn=kind==='thin'
    const tint=(x:number,y:number,t:number)=>{
      if(t===1)return shade.getHex()
      if(kind==='foot'){
        const t0=Math.max(0,(t-.14)/.86)
        return leaf.copy(shade).multiplyScalar(.135+.865*t0*t0*(3-2*t0)).getHex()
      }
      const scatter=rnd()
      const pale=earth.setHex(worn?0xc9aa92:kind==='cover'?0xa08a6b:0x453b2f)
      let weight=1-t
      if(worn){
        let near=99
        for(const [a,b] of westLane.worn){
          const dx=x-a,dz=y-b+.09*dx
          near=Math.min(near,dx*dx+2.36*dz*dz)
        }
        weight=Math.exp(-near*3.9)*(.15+.67*scatter)
      }else weight=Math.min(.95,(1-t*t)*(.57+.44*scatter))
      return leaf.copy(shade).lerp(pale,weight).multiplyScalar(.74+.49*rnd()).getHex()
    }
    const c=g.positions.length/3
    g.vertex(mid[0],lawnGrade(mid),mid[1],...mid,tint(u,s,0))
    const run=Array.from({length:n},()=>.875+.125*rnd())
    // Shared spokes keep the annuli nested when the radial jitter
    // reaches opposite extremes on two neighbouring rings.
    const axes=run.map((_,i)=>(i+.38*(rnd()-.5))*2*Math.PI/n)
    const outline:Point[]=[]
    for(let k=1;k<=stages;k++){
      const t=k/stages,start=g.positions.length/3
      for(let i=0;i<n;i++){
        const r=kind==='foot'?t:run[i]*(t+(k===stages?0:(rnd()-.5)*.62/stages))
        const a=axes[i]
        const x=u+r*ru*Math.cos(a),y=s+r*rs*Math.sin(a)
        const p=lanePoint(x,y)
        if(k===stages)outline.push(p)
        g.vertex(p[0],lawnGrade(p),p[1],...p,tint(x,y,t))
        const next=start+(i+1)%n
        if(k===1)g.indices.push(c,start+i,next)
        else g.indices.push(start+i-n,start+i,next,start+i-n,next,next-n)
      }
    }
    cuts.push(outline)
  }
  patch(10.91,20.48,2.24,1.58,28,9,'thin')
  for(const tree of laneTrees)if(!tree.raised)patch(...laneLocal(tree.root),.53,.49,9,2,'root')
  for(const [u,s] of westLane.lawnCovers)patch(u,s,.53,.55,14,3,'cover')
  // Narrow contact shadows need finer placement than the metre grid.
  for(const part of Object.values(gardenFixtures)){
    const r=part===gardenFixtures.bin?.471:part===gardenFixtures.board?.36:.32
    patch(...laneLocal(part.center),r,r,10,3,'foot')
  }
  return cuts
}

export function westTurf(g:Triangles,plan:Polygon){
  const top=new Triangles()
  top.face([...plan,...accents(g,plan)],0,turfBase.plain)
  const get=(i:number):Point=>{
    const n=top.indices[i]*3
    return [top.positions[n],top.positions[n+2]]
  }
  for(let i=0;i<top.indices.length;i+=3){
    pieces([get(i),get(i+1),get(i+2)],points=>{
      const idx=g.positions.length/3
      for(const p of points){
        const [x,z]=p
        g.vertex(x,lawnGrade(p),z,x,z,colour(p))
      }
      for(let k=2;k<points.length;k++)g.indices.push(idx,idx+k-1,idx+k)
    })
  }
  const ring=signedArea(plan[0])>0?[...plan[0]].reverse():plan[0]
  ring.forEach((v,i)=>pieces([v,ring[(i+1)%ring.length]],([a,b])=>{
    const [x,z]=a,[u,w]=b
    g.quad([x,-.01,z],[u,-.01,w],[u,lawnGrade(b),w],[x,lawnGrade(a),z],0x56492f,.66)
  }))
}
