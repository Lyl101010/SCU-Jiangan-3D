import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus,Point} from '../src/core/types'
import {eightSupports,eightWall,eastTrees} from '../src/model/eastCourtPlan'
import {Triangles} from '../src/core/geometry'
import {eightLips} from '../src/world/eastSlabs'
import {inside} from '../src/core/polygon'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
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
import roof from '../data/east-eight-roof.json'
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
  // Reproject the long edges at both ends of each wing. Measurements
  // refer to the line even where the projecting jamb hides its very end.
  const lineError=(marks:number[][],h:number,v:number)=>{
    const [l,r]=[0,w/k].map(u=>{
      const p=to(u,h,v).project(camera)
      return [(p.x+1)*W/2,(1-p.y)*H/2]
    })
    return marks.map(([x,y])=>Math.abs(y-l[1]-(x-l[0])*(r[1]-l[1])/(r[0]-l[0])))
  }
  const stoneErrors=[...lineError(roof.cornice.top,6.714,1.232),...lineError(roof.cornice.base,5.716,1.16)]
  console.log('East 8 cornice',stoneErrors.length,'marks, max error',Math.max(...stoneErrors).toFixed(2),'px')
  assert.ok(Math.max(...stoneErrors)<2)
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
    // Rays are cast through the merged mesh, including the projecting caps
    // and not just the front wall. Check against the whole frame at each LOD.
    const ray=new T.Raycaster()
    const sky=(x:number,y:number)=>{
      ray.setFromCamera(new T.Vector2(2*x/W-1,1-2*y/H),camera)
      return !ray.intersectObject(root,true).length
    }
    const stats=(ps:number[][],dy:number)=>ps.filter(([x,y])=>sky(x,y+dy)).length
    for(const [i,[a,b]] of roof.openings.entries()){
      const middle=(a+b)/2
      assert.ok(sky(middle,(middle-225)*.826+9.5),'upper aperture '+i)
      if(i){
        const pier=(roof.openings[i-1][1]+a)/2
        assert.ok(!sky(pier,(pier-225)*.826+9.5),'roof pier '+i)
      }
    }
    // Upper edge of the beam and the first row of visible sky below it.
    assert.equal(stats(roof.edges,-3),roof.edges.length)
    assert.equal(stats(roof.edges,3),0)
    assert.equal(stats(roof.lids,-2),0)
    assert.equal(stats(roof.lids,2),roof.lids.length)
    // One of the foreshortened right-hand sills differs by about 8 px.
    const lower=stats(roof.lower,-5)
    assert.ok(lower>=roof.lower.length-1)
    assert.equal(stats(roof.lower,-9),roof.lower.length)
    assert.equal(stats(roof.lower,3),0)
    console.log('East 8 roof',detail?'near':'far',roof.openings.length,
      'openings,',roof.edges.length+roof.lids.length,'beam marks,',lower,'of',roof.lower.length,'lower marks within 5 px')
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
    for(const x of [.8,5.64,12.54,14.9,30.16,35.31,42.21,49.11,52.2]){
      hit(x,5.92,1.16,/^stone/)
      hit(x,6.58,1.168,/^metal/)
      hit(x,6.67,1.232,/^metal/)
    }
    for(const x of [16.2,28.5]){
      hit(x,1.63,1.02,/^stone/)
      hit(x,6.18,1.02,/^stone/)
    }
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

/** Follow the added path from the public cross-walk to the actual
 * closed glazing. Keep both flanks clear of roots and tripod feet. */
export function checkEightApproach(data:Campus,ground:Ground){
  const lip=new Triangles()
  eightLips(lip,data.areas)
  const joints=[0,0]
  for(let i=0;i<lip.positions.length;i+=12){
    const [x,y,z,u,_,v]=lip.positions.slice(i,i+6)
    if(y!==0)joints[+(y>.075)]+=Math.hypot(u-x,v-z)
    assert.equal(lip.positions[i+7],.056)
  }
  assert.ok(Math.abs(joints[0]-3.799)<.002&&Math.abs(joints[1]-19.598)<.002,'unclosed edge '+joints)
  const lane=data.ways.find(w=>w.id==='e-east-eight-approach')!
  const panels=data.areas.filter(a=>a.id.startsWith('eight-'))
  assert.equal(lane.width,3.8)
  const main=data.ways.find(w=>w.id==='e-east-dorm-cross')!
  const [a,b]=main.path
  const [x,z]=lane.path.at(-1)!
  const gap=Math.hypot(x-a[0],z-a[1])+Math.hypot(x-b[0],z-b[1])-Math.hypot(a[0]-b[0],a[1]-b[1])
  assert.ok(gap<.001&&ground.at(x,z)===.075)
  assert.equal(panels.length,4)
  const oldCourt=ground.at(66.64,-550.24)
  assert.ok(oldCourt!==null,'keep the original approach through the court')
  const paved=(p:Point)=>panels.some(row=>inside(p,row.plan))
  let samples=0
  for(const sign of [-1,0,1]){
    let foot:Point|undefined
    for(let i=lane.path.length-1;i>0;i--){
      const [sx,sz]=lane.path[i],[ex,ez]=lane.path[i-1]
      const dx=ex-sx,dz=ez-sz,span=Math.hypot(dx,dz)
      const steps=Math.ceil(span/.075)
      for(let j=0;j<=steps;j++){
        const p:Point=[sx+dx*j/steps-dz/span*sign*1.52,sz+dz*j/steps+dx/span*sign*1.52]
        const y=ground.at(...p)
        assert.ok(y!==null,'obstruction on new path '+p)
        assert.ok(y===.056||y===.075||y===.11||y===.1845,'height mismatch '+[p,y])
        if(Math.hypot(x-p[0],z-p[1])>2.6)assert.ok(paved(p),'grass under walk '+p)
        if(foot){
          const q=ground.move(foot,p[0]-foot[0],p[1]-foot[1])
          assert.ok(Math.hypot(q[0]-p[0],q[1]-p[1])<.002,'side step on walk '+p)
        }
        foot=p
        samples++
      }
    }
    assert.equal(ground.at(...foot!),.1845)
  }
  const camera=new T.PerspectiveCamera(views.eastEightOuter.fov,586/734,.1,300)
  camera.position.fromArray(views.eastEightOuter.eye)
  camera.lookAt(...views.eastEightOuter.aim)
  camera.updateMatrixWorld()
  const braces=eightSupports(),walls=new OrbitWalls(data)
  const points=eastTrees.filter(t=>t.site==='eight'&&t.band===1)
  assert.equal(braces.length,6)
  const offsets:number[]=[]
  for(const [i,t] of points.entries()){
    const [a,b,c,d]=study.trees.marks[i]
    const error=(u:number,v:number,h:number)=>{
      const p=new T.Vector3(t.x,h,t.z).project(camera)
      return Math.hypot(293*(1+p.x)-u,367*(1-p.y)-v)
    }
    offsets.push(error(a,b,0),error(c,d,t.height))
    const {u,v,outline}=braces[i]
    assert.ok(Math.hypot(...eightWall.q(u,v).map((k,j)=>k-[t.x,t.z][j]))<.001)
    for(const p of outline){
      assert.ok(!paved(p))
      assert.equal(ground.at(...p),null)
      assert.ok(!walls.clear([p[0],1.6,p[1]]))
    }
  }
  const largest=Math.max(...offsets)
  assert.ok(largest<12)
  console.log('East 8 walk',samples,'positions, 18 brace feet, max sapling offset',largest.toFixed(2),'px')
}
