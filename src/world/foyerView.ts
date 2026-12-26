import * as T from 'three'
import {eastTree} from '../model/eastCourtPlan'
import {eightId} from '../model/eastTowerPlan'
import {newEast} from '../model/residencePlan'
import {entrances,lobbyPane} from '../model/foyerPlan'
import type {Campus,Point} from '../core/types'
import type {Plant} from './planting'

export const stemCount=8,wallCount=5,sillIndex=stemCount+2*wallCount
/** Build once when a nearby doorway is first visible. No extra download
 * or camera pass. Positions are in the frame of each pane with z pointing
 * outwards. The fixed table stores only its nearest silhouettes. */
export function foyerView(data:Campus,plants:Plant[]){
  const stride=sillIndex+1
  const scene=new Float32Array(4*stride*entrances.length)
  for(const [index,id] of entrances.entries()){
    const b=data.buildings.find(b=>b.id===id)!
    const door=lobbyPane(b)
    const [x,z]=door.f.q(door.x,0)
    const local=(p:Point):Point=>{
      const [u,v]=door.f.local(p)
      return [u-door.x,v-door.depth]
    }
    const base=index*stride
    scene.set([door.sill,door.height,id===newEast?2:+(id===eightId),0],4*(base+sillIndex))
    // The law doorway faces a lawn. Extend the horizon there and
    // reject grazing rays hidden behind the two deep entrance piers.
    const {radius,spread}=door
    const trees=[]
    for(const [a,c,h,k] of plants){
      if(k>=6||Math.abs(a-x)>radius||Math.abs(c-z)>radius)continue
      const [u,v]=local([a,c])
      if(v<.7||v>radius||Math.abs(u)>spread*v+door.width)continue
      // Dedicated broadleaf rows share atlas cell 4 but have different
      // crown widths. A negative code carries the width / height ratio.
      const bed=k===4?eastTree(a,c):undefined
      trees.push({u,v,h,k:bed?-.78*bed.width:k,d:Math.hypot(u,v)})
    }
    trees.sort((a,b)=>a.d-b.d)
    for(const [i,t] of trees.slice(0,stemCount).entries())scene.set([t.u,t.v,t.h,t.k],4*(i+base))
    const walls=[]
    for(const building of data.buildings){
      if(building===b)continue
      const [bx,bz]=building.center
      if(Math.hypot(bx-x,bz-z)>250)continue
      const ring=building.plan[0]
      for(let i=0;i<ring.length;i++){
        const [a,c]=local(ring[i]),[u,v]=local(ring[(i+1)%ring.length])
        const dx=u-a,dz=v-c
        const w=Math.hypot(dx,dz)
        if(Math.max(c,v)<1||w<1||a*dz-c*dx<=0)continue
        const t=Math.min(1,Math.max(0,-(a*dx+c*dz)/(w*w)))
        const dist=Math.hypot(a+t*dx,c+t*dz)
        if(dist>104)continue
        const priority=dist*(1+4/w)
        walls.push({a,c,dx,dz,w,priority,height:building.height,n:building.floors,east:building.kind==='east'})
      }
    }
    walls.sort((a,b)=>a.priority-b.priority)
    for(const [i,wall] of walls.slice(0,wallCount).entries()){
      const {a,c,dx,dz,height,n,w,east}=wall
      scene.set([a,c,dx,dz,height,n,w,+east],4*(base+stemCount+2*i))
    }
  }
  const table=new T.DataTexture(scene,stride,entrances.length,T.RGBAFormat,T.FloatType)
  table.name='玻璃门 · 树点、墙面与门槛'
  table.needsUpdate=true
  return table
}
