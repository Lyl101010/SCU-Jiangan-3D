import {strict as assert} from 'node:assert'
import * as T from 'three'
import {views} from '../src/core/views'
import type {Vec} from '../src/core/types'
import type {frame} from '../src/model/api'
import type {Ground} from '../src/navigation/ground'
import type {OrbitWalls} from '../src/navigation/orbitWalls'

/** Test the independent readings from the two 409 by 273 originals.
 * Drill photos show open leaves. Project only the fixed frame and steps. */
export function checkSixEntry(root:T.Group,detail:boolean,f:ReturnType<typeof frame>,ground:Ground,walls:OrbitWalls){
  const x=22.57,at=(u:number)=>x+(u-4.5)*9.75/9
  const point=(p:Vec)=>new T.Vector3(...p)
  const hit=(a:Vec,b:Vec)=>{
    const start=point(a)
    const ray=new T.Raycaster(start,point(b).sub(start).normalize(),0,start.distanceTo(point(b))+.001)
    const first=ray.intersectObject(root,true)[0]
    assert.ok(first,'missing entrance face at '+a)
    return first
  }
  let treads=0
  for(const [d,level] of [[2.09,.186],[1.78,.316],[1.46,.446]]){
    for(const offset of [-7,-5.7,-4.1,-1.4,0,1.4,4.1,5.7,7]){
      const u=x+offset
      const stone=hit(f.p(u,.81,d),f.p(u,.05,d))
      assert.equal(stone.object.name,'stone')
      assert.ok(Math.abs(stone.point.y-level)<.003)
      assert.equal(ground.at(...f.q(u,d)),level)
      treads++
    }
  }
  // The same three risers return round both ends of the flight.
  for(const s of [-1,1]){
    for(const [u,height] of [[7.92,.056],[7.63,.186],[7.32,.316],[7.07,.446]]){
      assert.equal(ground.at(...f.q(x+s*u,1.45)),height)
    }
    const start=f.q(x+s*7.92,1.45),end=f.q(x+s*7.07,1.45)
    const stop=ground.move(start,end[0]-start[0],end[1]-start[1])
    assert.ok(Math.hypot(stop[0]-end[0],stop[1]-end[1])<.001)
  }
  for(const k of [5.375,6.125,6.875,7.625]){
    const u=at(k)
    const pane=hit(f.p(u,1.68,2),f.p(u,1.68,.3))
    assert.equal(pane.object.name,'foyerGlass')
    assert.ok(Math.abs(pane.distance-1.605)<.001)
    const start=f.q(u,2.75),end=f.q(u,0)
    const stop=ground.move(start,end[0]-start[0],end[1]-start[1])
    const [a,v]=f.local(stop)
    assert.ok(Math.abs(a-u)<.001&&Math.abs(v-1.335)<.001)
    assert.equal(ground.at(...stop),.446)
    const back=ground.move(stop,start[0]-stop[0],start[1]-stop[1])
    assert.equal(ground.at(...back),.056)
  }
  for(const k of [1,2,3,4,5,5.75,6.5,7.25,8]){
    const u=at(k)
    const mullion=hit(f.p(u,1.68,2),f.p(u,1.68,.3))
    if(Number.isInteger(k*2))assert.ok(Math.abs(mullion.distance-1.51)<.001)
    else assert.equal(mullion.object.name,'foyerGlass')
  }
  for(const [k,plane] of [[5.75,.49],[7.25,.49]]){
    for(const s of [-1,1]){
      const u=at(k)+s*.033
      assert.ok(Math.abs(hit(f.p(u,1.7,2),f.p(u,1.7,.3)).distance+plane-2)<.001)
    }
  }
  if(detail)for(const s of [-1,1]){
    const u=x+s*.29*9.75
    assert.equal(hit(f.p(u,3.065,2),f.p(u,3.065,.4)).object.name,'opal')
  }
  const error:number[]=[]
  for(const id of ['eastSixExit','eastSixDoors'] as const){
    const {eye,aim,fov,roll}=views[id]
    assert.ok(walls.clear(eye))
    const c=new T.PerspectiveCamera(fov,409/273,.1,300)
    c.position.fromArray(eye)
    c.lookAt(...aim)
    c.rotateZ(T.MathUtils.degToRad(roll))
    c.updateMatrixWorld()
    const screen=(u:number,y:number,d:number)=>{
      const pt=point(f.p(u,y,d)).project(c)
      assert.ok(pt.z>0&&pt.z<1)
      return [(1+pt.x)*204.5,(1-pt.y)*136.5]
    }
    const near=id==='eastSixExit'
    const samples=near?[[5,12,19,218],[6.5,132,24,218],[8,242,25,217],[9,313,25,216]]:
      [[2,49,39,188],[3,109,39,188],[4,168,38,188],[5,228,38,188],[6.5,317,37,188],[8,404,37,188]]
    let sum=0
    for(const [k,x,top,bottom] of samples){
      for(const [h,y] of [[3.173,top],[.446,bottom]]){
        const [a,b]=screen(at(k),h,.49)
        sum+=(a-x)**2+(b-y)**2
      }
    }
    const rms=Math.sqrt(sum/(2*samples.length))
    assert.ok(rms<(near?2.5:1),id+' frame error '+rms)
    error.push(Number(rms.toFixed(2)))
    const steps=near?[231,245,258,269]:[198,209,220,228]
    for(const [i,[h,d]] of [[.446,1.61],[.316,1.92],[.186,2.23],[.056,2.23]].entries()){
      const [,v]=screen(x+(near?3:0),h,d)
      assert.ok(Math.abs(v-steps[i])<2.5,id+' stair '+i)
    }
  }
  console.log('East Six entrance',detail?'near':'far',{treads,pairs:2,frameRms:error})
}
