import assert from 'node:assert/strict'
import * as T from 'three'
import {gateFrame} from '../src/model/axialPlan'
import {archWells,archStones,archTree} from '../src/model/archGardenPlan'
import {gateGarden} from '../src/model/gateGarden'
import {Batch,release} from '../src/model/batch'
import {archCourses} from '../src/world/archPaving'
import {archCrown} from '../src/world/archCrown'
import {thinCrown} from '../src/world/thinCrown'
import {crownScale,type Plant} from '../src/world/planting'
import type {Materials} from '../src/world/materials'
import type {Ground} from '../src/navigation/ground'

export function checkArchGarden(ground:Ground,trees:Plant[]){
  const q=gateFrame.q
  const map=new T.Texture()
  archCourses(map)
  for(const u of [-25/3,0,25/3])for(const v of [2.49,21.49,38.49]){
    const uv=new T.Vector2(...q(u,v)).applyMatrix3(map.matrix)
    assert.ok(Math.abs(uv.x*6-((u+25/3)*6/5))<1e-7,'misaligned paver edge')
    assert.ok(Math.abs(uv.y*10-(v-2.49)*2)<1e-7,'misaligned paver course')
  }
  map.dispose()
  const selection=trees.filter(([x,z])=>archTree(x,z))
  assert.equal(selection.length,24)
  assert.equal(archStones.length,20)
  let offset=0,samples=0
  for(const tree of archWells){
    const row=selection.filter(([x,z])=>archTree(x,z)===tree)
    assert.equal(row.length,1)
    const [[x,z,h,k]]=row
    assert.deepEqual([h,k,crownScale(x,z)],[tree.h,tree.kind,tree.width])
    offset=Math.max(offset,Math.hypot(x-tree.x,z-tree.z))
    assert.equal(ground.at(x,z),null,'tree')
    assert.equal(ground.at(...q(tree.u+.75,tree.v)),.07,'walkable rim')
    for(const [a,b] of archStones)
      assert.ok(Math.hypot(a-tree.u,b-tree.v)>tree.r+.326,'stone overlaps tree pit')
  }
  assert.ok(offset<.071)
  assert.equal(archWells.filter(t=>t.sparse).length,1)
  assert.deepEqual(archWells.map((t,i)=>t.tall?i:-1).filter(i=>i>=0),[7,8,9,13,14,15])
  const [limbs,leaves]=archCrown()
  const nodes=new Set(['0,-40,0'])
  for(let i=0;i<limbs.length;i+=8){
    assert.ok(nodes.has(limbs.slice(i,i+3).join(',')),'disconnected gate branch')
    assert.ok(limbs[i+4]>limbs[i+1])
    assert.ok(limbs[i+6]>=limbs[i+7]&&limbs[i+7]>0)
    nodes.add(limbs.slice(i+3,i+6).join(','))
  }
  let low=1e4,top=0
  for(let i=0;i<leaves.length;i+=4){
    const h=leaves[i+1],r=leaves[i+3]
    assert.ok(Math.hypot(leaves[i],leaves[i+2])<5500)
    assert.ok(r>0)
    low=Math.min(low,h)
    top=Math.max(top,h)
  }
  assert.ok(low>1800&&low<3100&&top>9400&&top<10100)
  const [wood,sprigs]=thinCrown()
  assert.equal(wood.length%8,0)
  assert.equal(sprigs.length%4,0)
  assert.equal(Math.max(...wood.filter((_,i)=>i%8===4)),10000)
  assert.ok(Math.max(...sprigs.filter((_,i)=>i%4===1))<9500,'branches above leaves')
  for(const [u,v] of archStones)assert.equal(ground.at(...q(u,v)),null,'stone ball')
  // All three arches and the outer row have passable gaps on the same lines.
  for(const u of [-6.94,0,6.94])for(let i=-76;i<=810;i++){
    assert.notEqual(ground.at(...q(u,i/20)),null,'blocked at '+u+', '+i/20)
    samples++
  }
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>material,floor:()=>material} as unknown as Materials)
    gateGarden(batch,detail)
    const root=batch.build('east')
    root.updateMatrixWorld()
    const top=(u:number,v:number)=>{
      const ray=new T.Raycaster(new T.Vector3(...gateFrame.p(u,3,v)),new T.Vector3(0,-1,0),0,3)
      return ray.intersectObject(root,true)[0]?.point.y
    }
    for(const [u,v] of archStones)assert.ok(Math.abs(top(u,v)-.695)<.006)
    for(const {u,v} of archWells)assert.ok(Math.abs(top(u,v)-.30)<.015)
    for(const u of [-6.94,0,6.94])assert.ok(Math.abs(top(u,38.16)-.084)<.001)
    release(root)
  }
  material.dispose()
  console.log('Ceremonial arch',selection.length,'tree pits, offset',offset.toFixed(3),
    archStones.length,'stone balls,',samples,'walking samples')
}
