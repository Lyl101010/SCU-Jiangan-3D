import assert from 'node:assert/strict'
import type {Campus,Point,Polygon} from '../src/core/types'
import {inside,signedArea} from '../src/core/geometry'
import type {Ground} from '../src/navigation/ground'
import {gateFrame} from '../src/model/axialPlan'
import site from '../data/east-entrance.json'

const {q,local}=gateFrame

/** Sample the exported polygons, including their final centimetre rounding.
 * Keep the sidewalk in view without extending the playable area past OSM. */
export function checkEastApron(data:Campus,ground:Ground){
  const find=(id:string)=>{
    const matches=data.areas.filter(a=>a.id===id)
    assert.equal(matches.length,1,id)
    return matches[0].plan
  }
  const area=(poly:Polygon)=>poly.reduce((n,r,i)=>n+(i?-1:1)*Math.abs(signedArea(r)),0)
  const apron=find('east-entrance'),outside=find('east-sidewalk')
  assert.ok(Math.abs(area(apron)-2256.81)<.06&&Math.abs(area(outside)-296.73)<.06)
  for(let u=-9;u<=9;u+=.5){
    assert.ok(inside(q(u,75.5),apron))
    assert.ok(inside(q(u,77),outside))
    assert.equal(ground.at(...q(u,77)),null)
  }
  const spur=data.ways.find(w=>w.id==='w484339152')!
  const [a,b]=spur.path.slice(1,3).map(local)
  assert.ok(Math.hypot(a[0]-4.7,a[1]-87.35)<.02&&Math.hypot(b[0]-6.17,b[1]-45.05)<.02)
  for(const [x,z,u,v] of data.paint){
    const left=local([x,z]),right=local([u,v])
    if(Math.min(left[1],right[1])>82||Math.max(left[1],right[1])<50)continue
    const n=Math.ceil(Math.hypot(x-u,z-v)/.24)
    for(let i=0;i<=n;i++){
      const pt:Point=[x+(u-x)*i/n,z+(v-z)*i/n]
      assert(!inside(pt,apron)&&!inside(pt,outside),'old road marking on entrance')
    }
  }
  let total=0
  const segment=(a:Point,b:Point)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dz)/.13)
    for(let i=0;i<=n;i++){
      const y=ground.at(a[0]+dx*i/n,a[1]+dz*i/n)
      assert.ok(y!==null&&y>.035&&y<.09,'interrupted entrance paving')
      total++
    }
    const end=ground.move(a,dx,dz)
    assert.ok(Math.hypot(end[0]-b[0],end[1]-b[1])<.002,'obstructed entrance')
  }
  const lane=data.ways.find(w=>w.id==='e-art-lane')!
  assert(lane.side)
  for(let i=1;i<=site.artPath.length+1;i++){
    const a=lane.path[i-1],b=lane.path[i]
    segment(a,b)
    segment(b,a)
  }
  for(let i=0;i<=120;i++)assert.equal(ground.at(...q(0,51+i*.2)),site.paving)
  for(let i=0;i<19;i++)assert.equal(ground.at(...q(0,40+i*.5)),.05)
  segment(q(0,74.98),q(0,-.12))
  segment(q(0,-.12),q(0,74.98))
  console.log('East entrance',area(apron).toFixed(2),'m², central walk and art path',total,'paving samples')
}
