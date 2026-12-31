import * as T from 'three'
import assert from 'node:assert/strict'
import type {Materials} from '../src/world/materials'
import {release} from '../src/model/batch'
import {crownScale,plantCell,plantRoots,Planting,type Plant} from '../src/world/planting'
import type {Campus} from '../src/core/types'
import {archTree} from '../src/model/archGardenPlan'
import {shuimingFront,understorey} from '../src/model/shuimingPlan'
import {RootShade} from '../src/world/rootShade'

export function checkRootShade(campus:Campus,canopy:Plant[]){
  const map=new RootShade(),eye=new T.Vector3(315,1.7,-.1)
  const {plantPatch:patch,plantFrame:frame}=map.field
  const trunks:Plant[]=[[319.9375,-.0625,13,1],[316,.5,8,3]]
  const shrubs:Plant[]=[[320.0625,1.0625,.84,1]]
  const bins=new Map<string,Plant[]>()
  function add(p:Plant){
    const key=plantCell(p)
    if(!bins.has(key))bins.set(key,[])
    bins.get(key)!.push(p)
  }
  trunks.forEach(add)
  const tiles=new Map([[plantCell(shrubs[0]),{shrubs}]])
  map.configure({trees:bins,tiles,base:(x)=>x===316?.31:0,scale:()=>1})
  map.update(eye,true)
  const initial=patch.value!
  const pixel=(x:number,z:number)=>{
    const {data,width}=patch.value!.image
    const i=Math.floor((x-frame.value.x)*8+width/2)
    const j=Math.floor((z-frame.value.y)*8+width/2)
    const k=4*(i+j*width)
    return Array.from(data.slice(k,k+4))
  }
  assert.deepEqual(pixel(316,.5),[0,0,0,0],'no extra shade from a raised planter')
  assert.ok(pixel(319.9375,-.0625)[0]>222)
  assert.ok(pixel(319.9375,-.0625)[1]>218)
  assert.ok(pixel(320.0625,1.0625)[3]>199)
  assert.ok(pixel(319,-.25)[2]>150)
  assert.equal(pixel(321,.125)[2],0)
  const joint=()=>Array.from({length:64},(_,k)=>pixel(317+k/8,-.0625))
  const before=joint(),version=initial.version
  eye.x=315.998
  map.update(eye,false)
  assert.equal(initial.version,version)
  assert.equal(frame.value.w,0)
  eye.x=317
  map.update(eye,true)
  assert.deepEqual(joint(),before)
  assert.equal(initial.version,version+1)
  tiles.clear()
  map.invalidate()
  map.update(eye,true)
  assert.equal(pixel(320.0625,1.0625)[3],0)
  let dispose=0
  initial.addEventListener('dispose',()=>dispose++)
  eye.y=28
  map.update(eye,true)
  assert.equal(frame.value.z,0)
  assert.equal(dispose,0)
  eye.y=66
  map.update(eye,true)
  assert.equal(dispose,1)
  assert.equal(patch.value,null)
  bins.clear()
  canopy.forEach(add)
  const base=plantRoots(campus)
  map.configure({trees:bins,tiles,base,scale:crownScale})
  for(const [u,v] of understorey.fans){
    const [x,z]=shuimingFront.q(u,v)
    eye.set(x,1.71,z-3)
    map.update(eye,true)
    const [contact,soil]=pixel(x,z)
    assert.ok(contact>215&&soil>230,'no soil or contact at a lab stem')
  }
  const raised=canopy.filter(([x,z])=>archTree(x,z))
  assert.equal(raised.length,24)
  for(const [x,z] of raised){
    eye.set(x,1.7,z-4)
    map.update(eye,true)
    assert.deepEqual(pixel(x,z),[0,0,0,0],'plaza atlas already covers this tree')
  }
  let tested=0
  for(let i=0;i<canopy.length;i+=143){
    const [x,z]=canopy[i]
    if(archTree(x,z)||Math.abs(base(x,z))>.145)continue
    eye.set(x+1,1.7,z-3)
    map.update(eye,true)
    assert.ok(pixel(x,z)[0]>130,'missing near contact at '+[x,z])
    tested++
  }
  assert.ok(tested>45)
  checkMovingBrush(campus)
  console.log('Plant contact at',tested,'campus trees, tile edges, height, unloading and sampling continuity')
}

// Use the actual switching and disposal paths. The title signs stay on
// their own layer. The moving geometry must contain just visible shrubs.
function checkMovingBrush(campus:Campus){
  const map=new T.Texture(),frame={value:new T.Vector4()}
  const planting=new Planting({noise:map,env:{}} as Materials,map,map,frame)
  planting.forest([[0,-20,8.3,1]])
  const points:Plant[]=[[0,-3,1,1],[.6,-12,.8,0],[0,6,1,0],[0,-150,.7,1]]
  const tile=planting.nearby({plants:points},campus,'test-shrub-patch')
  const camera=new T.PerspectiveCamera(70,1,.1,1200)
  camera.position.y=1.3
  const clip=(moving=true)=>{
    camera.updateMatrixWorld()
    const frustum=new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    planting.cull(camera,frustum,800,moving)
  }
  const cover=planting.groundCover
  clip()
  assert.equal(cover.children.length,1)
  const mesh=cover.children[0] as T.Mesh
  assert.ok(mesh.visible&&cover.visible&&mesh.layers.mask===2)
  assert.deepEqual([...mesh.geometry.index!.array.slice(0,12)],[0,1,2,0,2,3,4,5,6,4,6,7])
  assert.equal(mesh.geometry.drawRange.count,12)
  assert.equal(mesh.geometry.getAttribute('stem').getW(0),7)
  assert.equal(mesh.geometry.getAttribute('stem').getW(4),6)
  clip(false)
  assert.ok(!cover.visible)
  camera.rotation.y=Math.PI
  clip()
  assert.equal(cover.children[0],mesh)
  assert.equal(mesh.geometry.drawRange.count,6)
  assert.equal(mesh.geometry.index!.getX(0),8)
  let disposed=0
  mesh.geometry.addEventListener('dispose',()=>disposed++)
  release(tile)
  clip()
  assert.equal(cover.children.length,0)
  assert.equal(disposed,1)
}
