import {Color} from 'three'
import {Triangles,signedArea} from '../core/geometry'
import {turfBase} from '../core/groundCover'
import type {Point,Polygon} from '../core/types'
import {lawnGrade,lawnMix,lawnPlanes} from './westLanePlan'

const field=new Color(turfBase.plain),shade=new Color(0x6b7747)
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

export function westTurf(g:Triangles,plan:Polygon){
  const top=new Triangles()
  top.face(plan,0,turfBase.plain)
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
