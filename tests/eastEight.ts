import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus} from '../src/core/types'
import {views} from '../src/core/views'
import {Batch,release} from '../src/model/batch'
import {eightNeighbours} from '../src/model/eastNeighbours'
import {eightId,eastSixGate,frontScale} from '../src/model/eastTowerPlan'
import {eastResidence,eastResidenceBarriers} from '../src/model/eastResidences'
import {residenceDoor} from '../src/model/residencePlan'
import {entrances} from '../src/model/foyerPlan'
import type {Materials} from '../src/world/materials'
import type {Plant} from '../src/world/planting'
import {foyerView,wallCount,stemCount} from '../src/world/foyerView'
import study from '../data/east-six-study.json'

export function checkEight(data:Campus,trees:Plant[]){
  const b=data.buildings.find(b=>b.id===eightId)!
  const r=b.plan[0]
  const {x,f,surround,width}=residenceDoor(b)!
  const w=f.local(r[1])[0],k=frontScale(w)
  const base=data.buildings.find(b=>b.id===study.building)!.plan[0]
  assert.ok(Math.abs(w/k-Math.hypot(base[7][0]-base[8][0],base[7][1]-base[8][1]))<.0001)
  const to=(u:number,h:number,v:number)=>new T.Vector3(...f.p(k*u,h,v))
  assert.ok(Math.abs(k-.98439694)<.00001)
  assert.ok(Math.abs(x-k*22.57)<.00001&&Math.abs(width-k*14.29)<.00001)
  const barriers=eastResidenceBarriers([b])
  assert.equal(barriers.length,2)
  assert.deepEqual(barriers[1],surround)
  // The southwest windows face away from the older pair.
  const seven=data.buildings.find(b=>b.id==='w956998275')!.plan[0]
  const glass=foyerView(data,trees)
  const table=glass.image.data,idx=entrances.indexOf(b.id)
  assert.equal(idx,10)
  const walls=new Set<number>()
  for(let j=0;j<wallCount;j++){
    const offset=4*(idx*glass.image.width+stemCount+j*2)
    const [u,v,dx,dz]=Array.from(table.slice(offset,offset+4))
    for(const [i,a,c,m,n] of eightNeighbours){
      assert.deepEqual([a,c],seven[i])
      assert.deepEqual([m,n],seven[(i+1)%seven.length])
      const [tu,tv]=f.local([a,c])
      if(Math.hypot(u-tu+x,v-tv+eastSixGate.glass)<.002){
        const [eu,ev]=f.local([m,n])
        assert.ok(Math.hypot(eu-tu-dx,ev-tv-dz)<.002)
        walls.add(i)
      }
    }
  }
  assert.equal(walls.size,3,'the hall also reflects the neighbouring tower')
  glass.dispose()
  // Compare endpoints of the modelled portal and lower windows in the
  // original camera. The jambs may hide parts of the glass. Several
  // portal marks were used for the initial fit, so this tests alignment.
  const {eye,aim,fov}=views.eastEightOuter
  const [W,H]=study.size
  const camera=new T.PerspectiveCamera(fov,W/H,.1,300)
  camera.position.fromArray(eye)
  camera.lookAt(...aim)
  camera.updateMatrixWorld()
  const errors:number[]=[]
  function mark(i:number,key:string,u:number,h:number,z:number){
    const [a,c]=(study.groups[i].marks as Record<string,number[]>)[key]
    const p=to(u,h,z).project(camera)
    errors.push(Math.hypot((1+p.x)*W/2-a,(1-p.y)*H/2-c))
  }
  for(const side of [-1,1]){
    const tag=side<0?'L':'R'
    const edge=22.57+side*4.875
    mark(0,'head'+tag,edge,5.87,.395)
    mark(0,'beam'+tag,edge,3.2,.604)
    mark(0,'threshold'+tag,edge,.1845,.395)
    mark(0,'rail'+tag,edge,4.466,.434)
    mark(1,'cap'+tag,22.57+side*7.145,7.25,1.02)
    mark(1,'foot'+tag,22.57+side*7.145,.056,1.02)
  }
  for(const [name,l,a,d,c] of [
    ['ribbon',2.9285,7.6285,.89,2.47],
    ['casement',9.9835,11.8735,.85,2.45],
    ['highLight',12.4385,14.4785,1.83,2.45]
  ] as const){
    mark(2,name+'TL',l,c,.076)
    mark(2,name+'BR',a,d,.076)
  }
  const mean=errors.reduce((a,v)=>a+v,0)/errors.length
  const max=Math.max(...errors)
  console.log('East 8',walls.size,'reflected edges,',errors.length,'points, mean/max px',mean.toFixed(2),max.toFixed(2))
  assert.ok(errors.length===18&&mean<8.5&&max<14)
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat} as unknown as Materials)
    batch.sign=()=>{}
    eastResidence(batch,b,detail)
    const root=batch.build(eightId)
    root.updateMatrixWorld(true)
    const pane=(root.getObjectByName('foyerGlass') as T.Mesh).geometry
    assert.equal(pane.index!.count,6)
    const uv=pane.getAttribute('uv')
    for(let i=0;i<4;i++){
      assert.ok(Math.abs(Math.abs(uv.getX(i))-k*4.875)<.0001)
      assert.ok(Math.abs(uv.getY(i)-8*idx-k*4.875)<.0001)
    }
    if(detail){
      const glass=(root.getObjectByName('eastGlass') as T.Mesh).geometry
      assert.equal(glass.index!.count,215*6)
      const grilles=(root.getObjectByName('towerScreen') as T.Mesh).geometry
      assert.equal(grilles.index!.count,14*6)
    }
    let rays=0
    function hit(u:number,h:number,z:number,surface:RegExp){
      const eye=to(u,h,4)
      const ray=new T.Raycaster(eye,to(u,h,z).sub(eye).normalize())
      const first=ray.intersectObject(root,true)[0]
      assert.match(first?.object.name||'',surface,[detail,u,h,first?.object.name].join('/'))
      assert.ok(Math.abs(4-first.distance-z)<.003,[detail,u,h,z,4-first.distance].join('/'))
      rays++
    }
    for(const x of [16.2,28.5])hit(x,1.63,1.02,/^stone/)
    for(const x of [18.18,21.98,26.67])hit(x,1.93,.395,/^foyerGlass$/)
    for(const x of [3.61,10.33,12.99])hit(x,2.16,.076,detail?/^eastGlass$/:/^darkGlass$/)
    for(const x of [5.6385,12.5385,28.4085,35.3085,42.2085,49.1085]){
      for(let j=0;j<14;j++){
        const y=6.71+(j+.62)*(b.height-.64-6.71)/14
        hit(x,y,detail?1.112:1.043,detail?/^towerScreen$/:/^mosaic$/)
        hit(x-1.36,y,.15,detail?/^eastGlass$/:/^(lit|darkGlass)$/)
      }
    }
    for(let j=0;j<14;j++)hit(17.51,6.71+(j+.57)*(b.height-.64-6.71)/14,.14,detail?/^eastGlass$/:/^(lit|darkGlass)$/)
    console.log('East 8',detail?'near':'far',rays,'facade rays')
    release(root)
    mat.dispose()
  }
}
