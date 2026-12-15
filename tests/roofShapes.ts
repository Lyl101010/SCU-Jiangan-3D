import assert from 'node:assert/strict'
import { signedArea } from '../src/core/geometry'
import type { Building, Point, Vec } from '../src/core/types'
import type { Model } from '../src/model/api'
import { isLowRoof, lowRoof } from '../src/model/lowRoofs'

// All sloping sheets project to the footprint once. Wall panes, gables and
// end caps have zero plan area. Ridge trim and gutters use boxes or beams.
export function checkRoofShapes(blocks:Building[]){
  const roofs=blocks.filter(isLowRoof)
  assert.equal(roofs.length,6)
  for(const b of roofs){
    assert.equal(b.name,'')
    assert.equal(b.floors,1)
    const ring=b.plan[0],area=Math.abs(signedArea(ring))
    for(const detail of [false,true]){
      function profile(r:Point[]){
        let footprint=0,height=0
        const panels:Vec[][]=[]
        function triangle(a:Vec,b:Vec,c:Vec){
          const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
          const X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2]
          const plan=z*X-x*Z
          assert.ok(Math.hypot(plan,y*Z-z*Y,x*Y-y*X)>1e-7,'Collapsed panel '+b.id)
          footprint+=Math.abs(plan)*.5
          height=Math.max(height,a[1],b[1],c[1])
        }
        const probe:Model={
          prism(){},beam(){},box(){},cylinder(){},sign(){},
          quad(a,p,c,d){
            triangle(a,p,c)
            triangle(a,c,d)
            panels.push([a,p,c,d])
          }
        }
        lowRoof(probe,{...b,plan:[r]},detail)
        assert.ok(Math.abs(height-b.height)<1e-7,b.id+' ridge')
        assert.ok(Math.abs(footprint-area)<.001,b.id+' roof area '+footprint+' vs '+area)
        return panels
      }
      const reference=profile(ring)
      for(let i=0;i<ring.length;i++){
        const shifted=ring.slice(i).concat(ring.slice(0,i))
        if(i)assert.deepEqual(profile(shifted),reference,b.id)
        assert.deepEqual(profile(shifted.reverse()),reference,b.id)
      }
    }
  }
}
