import {strict as assert} from 'node:assert'
import {Footprint} from '../src/navigation/footprint'
import {touches,seeded} from '../src/core/geometry'
import type {Campus,Polygon} from '../src/core/types'

/** Compare a linear walk over the rings and the strip index, including
 * exact vertices, horizontal edges, clearances, holes and strip seams. */
export function checkFootprints(data:Campus){
  const random=seeded(43264)
  let queries=0,plans=0
  const check=(plan:Polygon,pad:number)=>{
    const q=new Footprint(plan,pad)
    const test=(x:number,z:number)=>{
      const indexed=q.hit(x,z),whole=touches([x,z],plan,pad)
      if(indexed!==whole)assert.fail('collision difference '+[x,z,pad,plans,queries])
      queries++
    }
    const xs=plan[0].map(p=>p[0]),zs=plan[0].map(p=>p[1])
    const x0=Math.min(...xs)-pad,z0=Math.min(...zs)-pad
    const x1=Math.max(...xs)+pad,z1=Math.max(...zs)+pad
    for(let i=0;i<85;i++)test(x0+random()*(x1-x0),z0+random()*(z1-z0))
    for(let z=z0;z<=z1;z+=8){
      const x=x0+(x1-x0)*random()
      test(x,z-1e-8);test(x,z);test(x,z+1e-8)
    }
    for(const ring of plan)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [x,z]=ring[i],[u,v]=ring[j]
      test(x,z)
      test((x+u)/2,(z+v)/2)
      test(x+pad,z-pad)
      test(x-pad,z+pad)
      test(x+.00001,z-.00001)
    }
    plans++
  }
  const stairs:Polygon=[[[0,0],[25,0],[25,8],[43,8],[43,16],[20,16],[20,28],[0,28]],
    [[1,2],[6,2],[6,18],[1,18]],[[8,8],[13,8],[13,13],[8,13]]]
  for(const pad of [0,.28,.315])check(stairs,pad)
  for(const a of data.areas){
    if(a.plan[0].length>48||a.plan.length>3)check(a.plan,a.layer==='water'?.28:0)
  }
  for(const b of data.buildings){
    if(b.plan[0].length>48||b.plan.length>3)check(b.plan,.315)
  }
  console.log('Collision bands verified against whole polygons',plans,queries)
}
