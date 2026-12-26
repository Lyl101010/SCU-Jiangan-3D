import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Vec} from '../src/core/types'
import {laneBulbs} from '../src/model/westLamps'
import {footprint} from '../src/core/buildingPlan'
import {inside} from '../src/core/polygon'
import {ginkgos,avenueTree} from '../src/model/qimingWalkPlan'
import {qizhiLamps} from '../src/model/qizhiGarden'
import {outdoorBulbs,TreeLights} from '../src/world/treeLight'
import {Planting,type Plant} from '../src/world/planting'
import type {Materials} from '../src/world/materials'

const unpack=(n:number,x:number,z:number):Vec=>
  [x+((n&255)-128)/8,(n>>>16)/16,z+(((n>>8)&255)-128)/8]

export function checkTreeLights(data:Campus,trees:Plant[]){
  const foundRow=trees.filter(([x,z])=>avenueTree(x,z))
  assert.equal(foundRow.length,20)
  for(const {root:[x,z],height,width} of ginkgos){
    assert.ok(foundRow.some(([a,b,h,k])=>x===a&&z===b&&h===height&&k===4))
    assert.equal(avenueTree(Math.fround(x),Math.fround(z))?.width,width)
  }
  const bulbs=outdoorBulbs(data)
  const lighting=new TreeLights(bulbs,data)
  const unique=new Set(bulbs.map(p=>p.join(',')))
  assert.equal(unique.size,bulbs.length)
  assert.deepEqual(lighting.at(-5000,-5000),[0,0])
  const low=new Set<Vec>()
  let maxError=0,lit=0,pairs=0
  const hidden:string[]=[]
  const bounds=data.buildings.map(b=>{
    const plan=footprint(b),name=b.name
    const xs=plan[0].map(p=>p[0]),zs=plan[0].map(p=>p[1])
    return {lowX:Math.min(...xs),highX:Math.max(...xs),lowZ:Math.min(...zs),highZ:Math.max(...zs),plan,name}
  })
  for(const [x,z] of trees){
    const found=lighting.at(x,z)
    const dist=([a,,b]:Vec)=>(x-a)**2+(z-b)**2
    // Independent visibility check, sampling at most every 12.5 cm
    // rather than sharing the ray/edge intersection code.
    const expected=bulbs.filter(p=>{
      if(dist(p)>=225)return false
      const n=Math.ceil(Math.sqrt(dist(p))*8)
      for(const b of bounds){
        if(Math.max(x,p[0])<b.lowX||Math.min(x,p[0])>b.highX)continue
        if(Math.max(z,p[2])<b.lowZ||Math.min(z,p[2])>b.highZ)continue
        for(let i=1;i<n;i++)if(inside([x+(p[0]-x)*i/n,z+(p[2]-z)*i/n],b.plan)){
          hidden.push(b.name)
          return false
        }
      }
      return true
    }).sort((a,b)=>dist(a)-dist(b)).slice(0,2)
    for(let i=0;i<2;i++){
      const raw=Math.fround(found[i])
      if(!expected[i]){assert.equal(raw,0);continue}
      if(i)++pairs
      else ++lit
      const p=unpack(Math.abs(raw),x,z),goal=expected[i]
      assert.equal(raw<0,laneBulbs.includes(goal))
      if(raw<0)low.add(goal)
      const error=Math.hypot(...p.map((s,k)=>s-goal[k]))
      maxError=Math.max(error,maxError)
      assert(error<.094,'packing error '+[x,z,raw,error])
    }
  }
  assert.equal(low.size,laneBulbs.length)
  assert.deepEqual(hidden.sort(),['西园16舍','西园17舍','西园20舍','西园21舍'])
  const first=qizhiLamps[0],last=qizhiLamps.at(-1)!
  for(const [index,lamp] of qizhiLamps.entries()){
    const [x,,z]=lamp
    assert.equal(lighting.at(x,z)[0]&65535,32896)
    const f=index/(qizhiLamps.length-1)
    assert(Math.hypot(...lamp.map((v,j)=>v-first[j]-(last[j]-first[j])*f))<.0001,'lantern spacing')
  }
  // The static instance and the expanded motion stream must use the
  // exact same slots, even across a boundary with a negative coordinate.
  const atlas=new T.Texture()
  const palette=new Planting({env:{}} as unknown as Materials,atlas,atlas,{value:new T.Vector4()},lighting)
  const forest=palette.forest(trees)
  const camera=new T.PerspectiveCamera(72,1.2,.13,6200)
  camera.position.set(-350,140,-13)
  camera.lookAt(-66,0,44)
  camera.updateMatrixWorld()
  const frustum=new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  palette.cull(camera,frustum,640,true)
  const stream=(forest.children.at(-1) as T.Mesh).geometry.attributes.nightBulbs
  // Match each Float32 stem to its original position. Some planting pits
  // are placed in centimetres, so rounding to decimetres can move a lamp
  // into another eighth-metre bin even though the two render paths agree.
  const coord=(x:number,z:number)=>Math.fround(x)+','+Math.fround(z)
  const source=new Map(trees.map(p=>[coord(p[0],p[1]),p]))
  assert.equal(source.size,trees.length)
  let k=0
  for(const obj of forest.children.slice(0,-1)){
    const {stem,nightBulbs}= (obj as T.Mesh).geometry.attributes
    for(let i=0;i<stem.count;i++){
      const p=[nightBulbs.getX(i),nightBulbs.getY(i)]
      const key=coord(stem.getX(i),stem.getY(i))
      const tree=source.get(key)
      assert.ok(tree,'Unexpected or duplicate rendered tree '+key)
      source.delete(key)
      assert.deepEqual(p,lighting.at(tree[0],tree[1]))
      for(let j=0;j<4;j++,k++)assert.deepEqual([stream.getX(k),stream.getY(k)],p)
    }
  }
  assert.equal(source.size,0)
  assert.equal(k,4*trees.length)
  console.log('Lamp pools',bulbs.length,'bulbs',lit,'trees',pairs,'pairs',k,'vertices',maxError.toFixed(4),'m')
}
