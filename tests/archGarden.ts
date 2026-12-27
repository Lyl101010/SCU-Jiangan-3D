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

type Slab={left:number,right:number,back:number,front:number,rim:boolean}

// Inspect the faces emitted by both LODs, independently of the generator.
// The local frame is rotated in world space. Round solely for edge matching.
function watchPaving(batch:Batch) {
  const slabs:Slab[]=[]
  const quad=batch.quad.bind(batch)
  batch.quad=(a,b,c,d,color,surface,uv)=>{
    if(surface==='tile'&&Math.abs(a[1]-.084)<1e-6){
      const [[left,front],[x1,z1],[right,back],[x3,z3]]=[a,b,c,d].map(([x,,z])=>
        gateFrame.local([x,z]).map(n=>Math.abs(n)<5e-7?0:Math.round(n*1e6)/1e6))
      // The last course beyond 38.49 follows the slant of the road.
      if(front<=38.49){
        assert.ok([b,c,d].every(p=>p[1]===a[1]),'sloping gate stone')
        assert.deepEqual([x1,z1,x3,z3],[right,front,left,back])
        assert.ok(left<right&&back<front,'zero or inverted gate stone')
        slabs.push({left,right,back,front,rim:color===0x89857b})
      }
    }
    quad(a,b,c,d,color,surface,uv)
  }
  return ()=>{
    const cuts=[...new Set(slabs.flatMap(s=>[s.back,s.front]))].sort((a,b)=>a-b)
    assert.equal(cuts[0],-8.24)
    assert.equal(cuts.at(-1),38.49)
    for(let i=1;i<cuts.length;i++){
      const z=(cuts[i]+cuts[i-1])/2
      const row=slabs.filter(s=>s.back<z&&s.front>z).sort((a,b)=>a.left-b.left)
      let last=-28.02
      for(const s of row){
        assert.equal(s.left,last,'paving gap or overlap at '+z)
        last=s.right
      }
      assert.equal(last,28.02,'missing end of paving at '+z)
    }
    const onRim=(x:number,z:number)=>slabs.some(s=>s.rim&&x>=s.left&&x<=s.right&&z>=s.back&&z<=s.front)
    // Observed lines in SCU 35702, kept separate from the fitted centre.
    for(const [near,outer,bend] of [[-9.05,-6.275,13.15],[9.125,6.325,13.05]]){
      const sign=Math.sign(near)
      for(const z of [6,9,12.2])assert.ok(onRim(near,z)&&!onRim(outer,z))
      for(const z of [14,16,17])assert.ok(onRim(outer,z)&&!onRim(near,z))
      for(const x of [6.7,7.5,8.6])assert.ok(onRim(sign*x,bend))
      assert.ok(!onRim(sign*8.49,20)&&!onRim(0,bend))
    }
    return slabs.filter(s=>s.rim)
  }
}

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
  let coarse:Slab[]|undefined
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>material,floor:()=>material} as unknown as Materials)
    const checkPaving=watchPaving(batch)
    gateGarden(batch,detail)
    const lines=checkPaving()
    assert.equal(lines.length,6)
    if(detail)assert.deepEqual(lines,coarse,'gate stripes shift at LOD change')
    else coarse=lines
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
