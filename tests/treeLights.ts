import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Vec} from '../src/core/types'
import {qizhiLamps} from '../src/model/qizhiGarden'
import {outdoorBulbs,TreeLights} from '../src/world/treeLight'
import {Planting,type Plant} from '../src/world/planting'
import type {Materials} from '../src/world/materials'

const unpack=(n:number,x:number,z:number):Vec=>
  [x+((n&255)-128)/8,(n>>>16)/16,z+(((n>>8)&255)-128)/8]

export function checkTreeLights(data:Campus,trees:Plant[]){
  const bulbs=outdoorBulbs(data)
  const lighting=new TreeLights(bulbs)
  const unique=new Set(bulbs.map(p=>p.join(',')))
  assert.equal(unique.size,bulbs.length)
  assert.deepEqual(lighting.at(-5000,-5000),[0,0])
  let maxError=0,lit=0,pairs=0
  for(const [x,z] of trees){
    const found=lighting.at(x,z)
    const dist=([a,,b]:Vec)=>(x-a)**2+(z-b)**2
    const expected=bulbs.filter(p=>dist(p)<225).sort((a,b)=>dist(a)-dist(b)).slice(0,2)
    for(let i=0;i<2;i++){
      const raw=Math.fround(found[i])
      if(!expected[i]){assert.equal(raw,0);continue}
      if(i)++pairs
      else ++lit
      const p=unpack(raw,x,z),goal=expected[i]
      const error=Math.hypot(...p.map((s,k)=>s-goal[k]))
      maxError=Math.max(error,maxError)
      assert(error<.094,'packing error '+[x,z,raw,error])
    }
  }
  for(const [x,,z] of qizhiLamps)assert.equal(lighting.at(x,z)[0]&65535,32896)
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
  let k=0
  for(const obj of forest.children.slice(0,-1)){
    const {stem,nightBulbs}= (obj as T.Mesh).geometry.attributes
    for(let i=0;i<stem.count;i++){
      const p=[nightBulbs.getX(i),nightBulbs.getY(i)]
      assert.deepEqual(p,lighting.at(Math.round(stem.getX(i)*10)/10,Math.round(stem.getY(i)*10)/10))
      for(let j=0;j<4;j++,k++)assert.deepEqual([stream.getX(k),stream.getY(k)],p)
    }
  }
  assert.equal(k,4*trees.length)
  console.log('Lamp pools',bulbs.length,'bulbs',lit,'trees',pairs,'pairs',k,'vertices',maxError.toFixed(4),'m')
}
