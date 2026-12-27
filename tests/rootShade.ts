import * as T from 'three'
import assert from 'node:assert/strict'
import {crownScale,plantCell,plantRoots,type Plant} from '../src/world/planting'
import type {Campus} from '../src/core/types'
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
  let tested=0
  for(let i=0;i<canopy.length;i+=143){
    const [x,z]=canopy[i]
    if(Math.abs(base(x,z))>.145)continue
    eye.set(x+1,1.7,z-3)
    map.update(eye,true)
    assert.ok(pixel(x,z)[0]>130,'missing near contact at '+[x,z])
    tested++
  }
  assert.ok(tested>45)
  console.log('Plant contact at',tested,'campus trees, tile edges, height, unloading and sampling continuity')
}
