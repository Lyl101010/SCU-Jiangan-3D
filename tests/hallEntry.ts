import assert from 'node:assert/strict'
import * as T from 'three'
import {frame} from '../src/model/api'
import {hallFrame,hallYaw} from '../src/model/auditoriumPlan'
import type {Ground} from '../src/navigation/ground'

/** Independent rays in the survey frame. Sample the infill as well as
 * the raised edges. A horizontal mullion across the doorway must fail. */
export function checkHallEntry(root:T.Group,ground:Ground,detail:boolean){
  const side=frame(hallFrame.q(170.65,-2.5),hallYaw+Math.atan2(24.74,7.71))
  const back=frame(hallFrame.q(178.36,-27.24),hallYaw+Math.PI+Math.atan(.0364))
  const ray=new T.Raycaster()
  ray.far=1
  let count=0
  const depth=(f:typeof side,x:number,y:number)=>{
    const from=f.p(x,y,.9),to=f.p(x,y,-.1)
    ray.ray.origin.set(...from)
    ray.ray.direction.set(...to).sub(ray.ray.origin).normalize()
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit,'gap at '+[x,y])
    count++
    return .9-hit.distance
  }
  const length=Math.hypot(24.74,7.71),step=(17.06-1.04)/16
  const sideBays=[-14.69,-13.75,-11.48,-9.75,-7.29,-4.63,-1.88,0].map(x=>length+x)
  const endBays=[0,1.02,2.08,3.14,4.08,5.07,6.2,7.41]
  for(const [f,grid] of [[side,sideBays],[back,endBays]] as const){
    for(let i=0;i<7;i++){
      const door=f===side&&i===1
      const x=(grid[i]+grid[i+1])*.5
      for(let j=door?3:0;j<16;j++){
        const y=1.04+j*step
        const bar=depth(f,x,y),glass=depth(f,x,y+.51)
        assert.ok(bar>.144,'horizontal rail '+[x,y,bar])
        assert.ok(Math.abs(glass-.11)<.002,'pane at '+[x,y,glass])
      }
      if(i)assert.ok(depth(f,grid[i],5.45)>.15,'missing vertical trim')
    }
  }
  for(const x of [length-13.28,length-11.95]){
    for(const y of [1.43,1.95,2.39,3.04,3.47])
      assert.ok(Math.abs(depth(side,x,y)-.058)<.002,'door obstructed '+[x,y])
    assert.ok(depth(side,x,2.044)>.079,'missing orange tape')
    assert.ok(depth(side,x,3.65)>.2,'no transom')
  }
  const center=length-12.615
  assert.ok(depth(side,center,3.76)>.24)
  assert.ok(depth(side,center+.119,1.97)>(detail?.18:.057))
  assert.ok(ground.at(...side.q(center,.18))===null,'walked through glass')
  for(const x of [7.82,9.21]){
    assert.ok(depth(back,x,1.63)>.4,'silver post')
    assert.equal(ground.at(...back.q(x,.61)),null,'inside silver post')
    assert.notEqual(ground.at(...back.q(x,1.04)),null,'path behind post')
  }
  for(const f of [side,back]){
    const x=f===side?length-1:3.6
    assert.equal(ground.at(...f.q(x,.473)),null,'walked into plinth')
    assert.notEqual(ground.at(...f.q(x,.841)),null,'plinth too deep')
  }
  const a=side.p(length,0,.86),b=back.p(0,0,.86),corner=back.p(0,0,0)
  for(const y of [1.68,7.66,10.76,16.72]){
    ray.ray.origin.set((a[0]+b[0])/2,y,(a[2]+b[2])/2)
    ray.ray.direction.set(corner[0],y,corner[2]).sub(ray.ray.origin).normalize()
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit&&hit.distance<.476,'open corner at '+y)
    count++
  }
  console.log('Hall entrance',detail?'near':'far',count,'rays, 16 courses, two leaves')
}
