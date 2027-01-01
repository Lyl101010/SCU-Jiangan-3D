import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Ground} from '../src/navigation/ground'
import {frame} from '../src/model/api'
import {librarySteps} from '../src/model/library'

// These dimensions are independent of the model. See docs/LIBRARY_STAIRS.md.
const door=frame([-107.5,88.225],Math.atan2(60.63,62.72))
const half=43.575,rise=(1.5-.065)/8
const rim=(u:number)=>6-2.05*(u/half)**2
const across=[-43.5,-37,-29,-23,-16,-10,-6,-2,0,2,5,9,17,25,35,42,43.5]

export function checkLibraryStairs(scene:T.Group,detail:boolean){
  const mesh=scene.getObjectByName('paving')
  assert.ok(mesh instanceof T.Mesh)
  const ray=new T.Raycaster()
  const down=new T.Vector3(0,-1,0)
  const back=new T.Vector3(...door.p(0,0,-1)).sub(new T.Vector3(...door.p(0,0,0)))
  let error=0
  for(const x of across)for(let i=0;i<8;i++){
    const z=rim(x)-i*.45,y=.065+(i+1)*rise
    const at=(h:number,v:number)=>new T.Vector3(...door.p(x,h,v))
    const above=at(2.05,z-.225)
    ray.set(above,down)
    const top=ray.intersectObject(scene,true)[0]
    assert.ok(top&&top.object===mesh&&top.face&&top.uv,'missing step '+[x,i])
    assert.ok(top.face.normal.y>.9999&&Math.abs(top.point.y-y)<.00001)
    error=Math.max(error,Math.abs(top.point.y-librarySteps(above.x,above.z)))
    ray.far=.24
    ray.set(at(y-.09,z+.18),back)
    const front=ray.intersectObject(mesh)[0]
    ray.far=Infinity
    assert.ok(front?.face&&front.uv&&front.face.normal.dot(back)<-.99)
    assert.ok(Math.abs(front.distance-.18)<(detail?.0011:.0081))
    const u=11*(x+half)/(2*half)
    for(const uv of [front.uv,top.uv]){
      assert.ok(Math.abs(uv.x-u)<.00001,'offset joint')
      assert.equal(Math.floor(8*uv.y),i)
    }
    assert.ok(front.uv.y<top.uv.y)
    if(detail){
      ray.set(at(y+.08,z+.08),back.clone().add(down).normalize())
      const edge=ray.intersectObject(mesh)[0]
      assert.ok(edge?.face&&edge.uv&&Math.abs(edge.face.normal.y-.707)<.01)
      assert.ok(Math.abs(edge.uv.x-u)<.00001&&edge.uv.y<top.uv.y&&edge.uv.y>front.uv.y)
    }
  }
  assert.ok(error<.00001,'ground missed tread centres')
  return error
}

export function walkLibraryStairs(ground:Ground){
  for(const x of across){
    const from=rim(x)+.4
    const start=door.q(x,from),end=door.q(x,from-4)
    const dx=end[0]-start[0],dz=end[1]-start[1]
    let y=ground.at(...start)
    assert.ok(y!==null&&Math.abs(y-.07)<.001)
    for(let i=1;i<=80;i++){
      const next=ground.at(...door.q(x,from-.05*i))
      assert.ok(next!==null&&next>=y-1e-8&&next-y<=.02,'walk '+[x,i,y,next])
      y=next
    }
    assert.equal(y,1.5)
    const arrival=ground.move(start,dx,dz)
    const back=ground.move(arrival,-dx,-dz)
    assert.ok(Math.hypot(arrival[0]-end[0],arrival[1]-end[1])<.001)
    assert.ok(Math.hypot(back[0]-start[0],back[1]-start[1])<.001)
  }
  for(const side of [-1,1]){
    const base=door.q(side*(half+.7),1),inside=door.q(side*(half-.7),1)
    const stop=ground.move(base,inside[0]-base[0],inside[1]-base[1])
    assert.ok(door.local(stop)[0]*side>=half,'climbed the side wall')
  }
}
