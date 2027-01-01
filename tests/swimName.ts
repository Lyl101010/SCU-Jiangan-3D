import assert from 'node:assert/strict'
import * as T from 'three'
import {signedArea} from '../src/core/geometry'
import {swimFrame} from '../src/model/swimPlan'
import {swimName} from '../src/model/swimName'
import type {Model} from '../src/model/api'
import type {Polygon,Vec} from '../src/core/types'

const {p,local}=swimFrame

/** Check the oblique face in the packed mesh, including rear winding,
 * sidewalls, the hole inside each R and the five Chinese counters. */
export function checkSwimName(root:T.Group,detail:boolean){
  const pieces:{rings:Polygon,depth:number}[]=[]
  const pads:Vec[]=[]
  const collect:Pick<Model,'box'|'upright'>={
    box(pos,size){
      if(size[0]<.05)pads.push(pos)
    },
    upright(rings,_z,depth){pieces.push({rings,depth})}
  }
  swimName(collect as Model,detail)
  assert.equal(pieces.length,34)
  let area=0,holes=0,sides=0,clips=0
  for(const {rings,depth} of pieces){
    const [shell,...cuts]=rings.map(r=>Math.abs(signedArea(r)))
    holes+=cuts.length
    area+=shell-cuts.reduce((a,b)=>a+b,0)
    sides+=2*rings.reduce((n,r)=>n+r.length,0)
    if(!detail)continue
    const heights=rings[0].map(pt=>pt[1])
    const centre=heights[0]>13.6?14.476:13.273
    if(Math.min(...heights)<=centre+.0595&&Math.max(...heights)>=centre-.0595)continue
    // Off-centre strokes have a short vertical extension to the rail.
    assert(pads.some(pos=>{
      const [u,v]=local([pos[0],pos[2]])
      return Math.abs(u-(-34.9+depth))<.024&&rings[0].some(([x,y])=>
        Math.abs(v-x-19.75)<.022&&Math.abs((y+centre)/2-pos[1])<.02)
    }))
    clips++
  }
  assert.equal(holes,7)
  assert.equal(clips,pads.length)

  const surface=root.getObjectByName('plaster') as T.Mesh
  const coords=surface.geometry.getAttribute('position')
  const index=surface.geometry.index!
  const vert=(i:number)=>{
    const j=index.getX(i),[u,v]=local([coords.getX(j),coords.getZ(j)])
    return [u,coords.getY(j),v] as Vec
  }
  let front=0,back=0,wall=0
  const ys:number[]=[],zs:number[]=[]
  for(let i=0;i<index.count;i+=3){
    const points=[vert(i),vert(i+1),vert(i+2)]
    if(!points.every(([u,y,v])=>u< -34.75&&u> -34.91&&y>12.9&&y<15.4&&v>15&&v<24.4))continue
    const n=points.filter(([x])=>Math.abs(x+34.9)<.0001).length
    const value=signedArea(points.map(([,y,z])=>[z,y]))
    if(n===3){
      assert(value>0,'backwards swimming hall letter')
      front+=value
      for(const [,y,z] of points){ys.push(y);zs.push(z)}
    }else if(!n){
      assert(detail&&value<0,'back of a letter')
      back-=value
    }else wall++
  }
  assert(Math.abs(front-area)<.002)
  assert(Math.abs(back-(detail?area:0))<.002)
  assert.equal(wall,detail?sides:0)
  const a=Math.min(...zs),b=Math.max(...zs),h=Math.max(...ys)
  console.log('Pool sign',holes,'counters,',wall,'edge triangles,',front.toFixed(3),'m²')
  return {signL:p(-34.9,h,a),signR:p(-34.9,h,b),signB:p(-34.9,Math.min(...ys),b)}
}
