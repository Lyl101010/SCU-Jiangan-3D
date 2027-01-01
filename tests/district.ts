import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {District} from '../src/world/district'
import {alongStreets,StreetLight} from '../src/world/streetLight'
import {outsideRiver} from '../src/world/riverCut'
import {MovingSurfaces} from '../src/world/frustumRuns'

/** Resolve texture requests manually to cover late arrival, quick zoom
 * reversal and failed loads without depending on a GPU or HTTP server. */
export async function checkDistrict(){
  const arrivals:Array<(texture:T.Texture)=>void>=[]
  const failures:Array<()=>void>=[]
  let draws=0,freed=0
  const make=(ms?:number)=>new District(()=>new Promise((resolve,reject)=>{
    arrivals.push(resolve)
    failures.push(reject)
  }),ms)
  const field=make()
  const changed=()=>{draws++}
  const at=(y:number)=>field.detail(y,changed)
  const value=()=>field.field.value
  const image=()=>{
    const map=new T.Texture()
    map.addEventListener('dispose',()=>{freed++})
    return map
  }
  for(const y of [66,115,2,128,141])at(y)
  assert.equal(arrivals.length,0)
  for(const y of [206,270,141,100,270])at(y)
  assert.equal(arrivals.length,1)
  assert(field.pending)
  at(85)
  assert(!field.pending)
  arrivals[0](image())
  await Promise.resolve()
  assert.equal(value(),null)
  assert.equal(freed,1)
  at(1640);at(3200)
  assert.equal(arrivals.length,2)
  const map=image()
  arrivals[1](map)
  await Promise.resolve()
  assert.strictEqual(value(),map)
  at(125)
  assert.equal(draws,1)
  at(115);at(3);at(7)
  assert.equal(freed,2)
  assert.equal(value(),null)
  at(215)
  failures[2]()
  await Promise.resolve()
  assert(!field.pending)
  for(let i=0;i<12;i++)at(1670)
  assert.equal(arrivals.length,3)
  at(69);at(322)
  assert.equal(arrivals.length,4)
  at(60);at(237)
  arrivals[3](image())
  await Promise.resolve()
  assert(value()&&!field.pending)
  at(44)
  assert.equal(freed,3)
  const slow=make(2)
  slow.detail(500,changed)
  await new Promise(done=>setTimeout(done,12))
  assert(!slow.pending)
  slow.detail(67,changed)
  slow.detail(510,changed)
  const next=image()
  arrivals[5](next)
  arrivals[4](image())
  await Promise.resolve()
  assert.strictEqual(slow.field.value,next)
  assert.equal(freed,4)
  slow.detail(30,changed)
  assert.equal(freed,5)
  const read=(name:string)=>JSON.parse(readFileSync('public/data/'+name+'.json','utf8'))
  const context=read('context')
  checkStreets(context.roads)
  const {ground,river}=outsideRiver(read('earth'),context.water)
  const original=new T.PlaneGeometry(100,100,48,48)
  const land=new T.Group()
  const bankMesh=new T.Mesh<T.BufferGeometry>(original)
  land.add(bankMesh)
  const cuts=new MovingSurfaces(land)
  const index=ground.index!.array.slice()
  const away=new T.Frustum()
  away.planes[0].setComponents(0,0,1,-500)
  cuts.select(away)
  assert.ok(!bankMesh.visible)
  cuts.replace(bankMesh,ground)
  bankMesh.geometry=ground
  assert.ok(bankMesh.visible)
  assert.equal(original.drawRange.count,0)
  original.dispose()
  const camera=new T.PerspectiveCamera(32,1,.2,50)
  camera.position.set(-173,12,98)
  camera.lookAt(-144,2,78)
  camera.updateMatrixWorld()
  cuts.select(new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)))
  assert.equal(original.drawRange.count,0)
  assert(ground.drawRange.count<index.length)
  cuts.restore()
  assert.deepEqual(ground.index!.array,index)
  assert.equal(ground.drawRange.count,Infinity)
  assert(river.visible&&river.layers.isEnabled(1))
  console.log('District load, return, timeout, fallback, disposal and river inset indices',index.length)
}

function checkStreets(roads:Parameters<typeof alongStreets>[0]){
  const lamps=new StreetLight()
  const field=()=>lamps.map.value
  lamps.update(1850,true)
  assert(!field(),'not before city data')
  const bent:typeof roads=[[12,[[64,-640],[64,-608],[96,-608]]]]
  const coords:number[][]=[]
  alongStreets(bent,(x,z)=>coords.push([x,z]))
  assert.deepEqual(coords,[[67.24,-624],[80,-604.76]])
  const split:number[][]=[]
  alongStreets([[12,[[64,-640],[64,-635],[64,-619],[64,-608],[80,-608],[96,-608]]]],(x,z)=>split.push([x,z]))
  assert.deepEqual(coords,split)
  lamps.roads=bent
  lamps.update(115,true);lamps.update(1800,false)
  assert(!field())
  lamps.update(1800,true)
  const a=field()!
  assert(!a.flipY&&a.image.data.length===1235000)
  const read=(x:number,z:number)=>Number(a.image.data[(475+Math.floor(z/4))*1300+650+Math.floor(x/4)])
  assert.equal(read(64,-608),55,'between lamps at the corner')
  for(const [x,z] of coords){
    assert.equal(read(x,z),192,'wide road peak')
    assert.equal(read(x,-z),0,'north and south')
    assert.equal(read(-x,z),0,'east and west')
  }
  lamps.update(130,true)
  assert.equal(field(),a)
  let released=0
  a.addEventListener('dispose',()=>released++)
  lamps.update(115,true)
  assert.equal(released,1)
  lamps.roads=roads
  lamps.update(1600,true)
  const b=field()!
  assert.notEqual(b,a)
  const counts:Record<string,number>={}
  alongStreets(roads,(x,z,p)=>{
    assert(Math.abs(x)<2610&&Math.abs(z)<1910)
    counts[p]=(counts[p]||0)+1
  })
  assert.deepEqual(counts,{'0.15':986,'0.36':1177,'0.57':845,'0.96':2999})
  let lit=0
  for(const x of b.image.data)if(x>0)lit++
  assert(lit>425000&&lit<490000)
  b.addEventListener('dispose',()=>released++)
  lamps.update(1700,false);lamps.update(1700,false)
  assert.equal(released,2)
  assert(!field())
  console.log('Night street pools',Object.values(counts).reduce((n,x)=>n+x,0),'lit texels',lit,'release',released)
}
