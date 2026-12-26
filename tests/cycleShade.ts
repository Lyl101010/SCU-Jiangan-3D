import * as T from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import {westBike} from '../src/model/westBike'
import {parkedCycle} from '../src/model/arenaCycles'
import {beamPose} from '../src/model/beam'
import {bridgeFrame} from '../src/model/axialPlan'
import {vergeAtlas} from '../src/world/vergeUV'
import assert from 'node:assert/strict'
import {projectedRow,rows,rowScale} from '../src/world/cycleShade'

export function checkCycleShade(){
  const connected=checkAssembly()
  checkVerge()
  let pixels=0,tubes=0,feet=0
  for(const row of Object.values(rows)){
    const texelsPerMetre=rowScale(row)
    const {x,z,width,height,lines,tyres}=projectedRow(row)
    assert.ok(width<=512&&height<=512)
    assert.equal(tyres.length,row.length*2)
    for(const tire of tyres){
      const [a,b]=tire
      const near=lines.some(({a:[x1,z1],b:[x2,z2],stroke})=>
        Math.min(Math.hypot(x1-a,z1-b),Math.hypot(x2-a,z2-b))<stroke+.018)
      assert.ok(near,'projection misses a contact point')
    }
    for(const {a,b,stroke} of lines)for(const [u,v] of [a,b]){
      const i=(u-x)*texelsPerMetre,j=(v-z)*texelsPerMetre
      assert.ok(Math.min(i,j,width-i,height-j)>(stroke*.5+.17)*texelsPerMetre)
    }
    pixels+=width*height;tubes+=lines.length;feet+=tyres.length
  }
  const park=projectedRow(rows['west-park'])
  assert.deepEqual(park.tyres,[-.527,.527].map(z=>westBike.q(0,z)))
  assert.equal(park.lines.length,connected)
  assert.equal(feet,30+126+4+2)
  assert.ok(pixels<262144*2&&tubes>8200)
  console.log('Connected cycle parts',connected,'stationary cycle shading',feet,'wheels',tubes,'parts',pixels,'texels')
}

function checkAssembly(){
  const boxes:OBB[]=[],obj=new T.Object3D()
  const rubber=new Set<OBB>(),rims=new Set<OBB>()
  const add=()=>boxes.push(new OBB(obj.position.clone(),obj.scale.clone().multiplyScalar(.5),
    new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(obj.quaternion))))
  parkedCycle({
    box(p,size,_,yaw=0){
      obj.position.fromArray(p);obj.rotation.set(0,yaw,0);obj.scale.fromArray(size)
      add()
    },
    beam(a,b,w,h){
      assert.ok(beamPose(obj,a,b,w,h))
      add()
      if(w===.037&&h===.036)rubber.add(boxes.at(-1)!)
      if(w===.024&&h===.019)rims.add(boxes.at(-1)!)
    }
  },true,[0,0],0,0,0)
  // A frame can look aligned in profile while small bars float beside it.
  // Follow physically intersecting parts starting at the back tyre.
  const connected=new Set([boxes[0]])
  for(const a of connected)for(const b of boxes)
    if(!connected.has(b)&&b.intersectsOBB(a))connected.add(b)
  const gaps=boxes.filter(b=>!connected.has(b)).map(b=>b.center.toArray())
  assert.deepEqual(gaps,[],'unconnected bicycle parts: '+JSON.stringify(gaps.slice(0,6)))
  assert.equal(rubber.size,36)
  for(const tyre of rubber)for(const part of boxes)
    if(!rubber.has(part)&&!rims.has(part))assert.ok(!tyre.intersectsOBB(part),
      'part passes through tyre at '+part.center.toArray())
  return connected.size
}

// Compare to an unpacked copy in world coordinates. No pipe can cross
// a fold and all contact disks must stay within their half of the road.
function checkVerge(){
  const row=rows['knowledge-entry']
  const atlas=projectedRow(row),original=projectedRow(row.slice())
  const {edge,west,east,along,aisle}=vergeAtlas
  const check=(a:number[],r:number)=>{
    const [u,v]=bridgeFrame.local([a[0],a[1]])
    const [lo,hi]=u>=edge?east:west
    assert.ok(u-r>lo&&u+r<hi&&Math.abs(v+(u>=edge?along:0)-aisle)>r)
  }
  for(const [i,l] of original.lines.entries()){
    const {a,b}=atlas.lines[i]
    check(l.a,l.stroke*.5+.21);check(l.b,l.stroke*.5+.21)
    const before=Math.hypot(l.a[0]-l.b[0],l.a[1]-l.b[1])
    assert.ok(Math.abs(before-Math.hypot(a[0]-b[0],a[1]-b[1]))<1e-6)
  }
  for(const p of original.tyres)check(p,.33)
  for(const {origin} of row)check(origin,1.04)
  console.log('Jingxing contact atlas',atlas.width,atlas.height,rowScale(row),'px/m')
}
