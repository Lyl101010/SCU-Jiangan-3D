import * as T from 'three'
import {doorOrder,residenceDoor} from '../model/residencePlan'
import type {Campus,Point} from '../core/types'
import type {Plant} from './planting'

export const stemCount=8,wallCount=5
/** Build once when a nearby residence is first visible. No extra download
 * or camera pass. Positions are in the frame of each pane with z pointing
 * outwards. The fixed table stores only its nearest silhouettes. */
export function foyerView(data:Campus,plants:Plant[]){
  const stride=stemCount+2*wallCount
  const scene=new Float32Array(4*stride*doorOrder.length)
  for(const [index,id] of doorOrder.entries()){
    const b=data.buildings.find(b=>b.id===id)!
    const door=residenceDoor(b)!
    const [x,z]=door.f.q(door.x,0)
    const local=(p:Point):Point=>{
      const [u,v]=door.f.local(p)
      return [u-door.x,v-(door.tower?.395:.39)]
    }
    const base=index*stride
    const trees=[]
    for(const [a,c,h,k] of plants){
      if(k>=6||Math.abs(a-x)>54||Math.abs(c-z)>54)continue
      const [u,v]=local([a,c])
      if(v<.7||v>54||Math.abs(u)>5*v+door.width)continue
      trees.push({u,v,h,k,d:Math.hypot(u,v)})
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
  const table=new T.DataTexture(scene,stride,doorOrder.length,T.RGBAFormat,T.FloatType)
  table.name='宿舍门玻璃 · 树点与墙面'
  table.needsUpdate=true
  return table
}
