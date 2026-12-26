import assert from 'node:assert/strict'
import * as T from 'three'
import type {Point} from '../src/core/types'
import {views} from '../src/core/views'
import {entranceAnchors} from '../src/ui/anchors'
import type {Ground} from '../src/navigation/ground'
import {frame} from '../src/model/api'
import {avenueBeds,ginkgos,walkLights,walkPoint,walkPosts,walkYaw} from '../src/model/qimingWalkPlan'

function checkPins(root:T.Group){
  const ray=new T.Raycaster(),id='w604436540'
  for(const view of ['wingFoyer','wingAccess','wingGallery','wingLinkB']){
    const origin=new T.Vector3(...views[view].eye)
    const candidates=entranceAnchors(id,origin)!
    assert.equal(candidates.length,3)
    for(const point of candidates){
      const target=new T.Vector3(...point),delta=target.clone().sub(origin)
      ray.set(origin,delta.normalize())
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit,view+' floating pin')
      assert.ok(hit.point.distanceTo(target)<.01,view+' pin hits '+hit.object.name+' at '+hit.point.distanceTo(target))
      assert.equal(hit.object.name,'atriumGlass',view+' glass anchor')
    }
  }
  for(const view of ['wingAutumn','wingStepsC','qimingRoof','qimingDoor']){
    assert.equal(entranceAnchors(id,new T.Vector3(...views[view].eye)),undefined)
  }
}

export function checkAvenue(root:T.Group,ground:Ground,detail:boolean){
  const ray=new T.Raycaster(undefined,undefined,0,1.3)
  const down=new T.Vector3(0,-1,0)
  function height([x,z]:Point,objects=root.children){
    ray.set(new T.Vector3(x,1.24,z),down)
    return ray.intersectObjects(objects,false)[0]?.point.y??-1
  }
  checkPins(root)
  assert.equal(walkLights.length,42)
  for(const {root:p,top} of walkPosts){
    assert.equal(ground.at(...p),null)
    assert.ok(Math.abs(height(p)-top)<.002,'missing path fixture '+p)
  }
  let faces=0
  for(const {root:p} of walkLights)for(let k=0;k<4;k++){
    const local=frame(p,walkYaw+k*Math.PI*.5)
    function front(x:number,y:number){
      const eye=new T.Vector3(...local.p(x,y,.315))
      const foot=new T.Vector3(...local.p(x,y,0))
      ray.set(eye,foot.sub(eye).normalize())
      return ray.intersectObjects(root.children,false)[0]?.object.name
    }
    assert.equal(front(-.037,.931),'opal')
    assert.equal(front(.037,.931),'opal')
    assert.ok(front(.068,.835)?.startsWith('metal'))
    assert.equal(front(0,.928),detail?'metal-instances':'opal')
    faces++
  }
  const lawn=root.children.filter(m=>m.name==='grass')
  let n=0
  for(const {lo,hi} of avenueBeds)for(const d of [-1.21,.86,1.81]){
    for(let i=lo+.3;i<hi-.25;i+=.51){
      const p=walkPoint(i,d),y=ground.at(...p)
      if(y===null)continue
      assert.ok(Math.abs(y-height(p,lawn))<.001,'ground mismatch '+[i,d,y])
      n++
    }
  }
  assert.ok(n>760)
  for(const {root:p} of ginkgos)assert.equal(ground.at(...p),null)
  for(const d of [-4.11,-3.21,3.58,4.57]){
    const a=walkPoint(12,d),b=walkPoint(182.8,d)
    for(const [start,end] of [[a,b],[b,a]]){
      const p=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert.ok(Math.hypot(p[0]-end[0],p[1]-end[1])<.001,'avenue traffic '+[d,p,end])
    }
  }
  console.log('Qiming walk',walkPosts.length,'fixtures',faces,'lamp faces',n,'lawn rays and eight traversals')
}
