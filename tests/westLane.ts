import {strict as assert} from 'node:assert'
import {DoubleSide,Mesh,MeshBasicMaterial,PerspectiveCamera,Raycaster,Texture,Vector2,Vector3} from 'three'
import study from '../data/west-lane-study.json'
import {views} from '../src/core/views'
import {Triangles,signedArea} from '../src/core/geometry'
import {westTurf} from '../src/model/westTurf'
import {inside} from '../src/core/polygon'
import type {Campus,Point} from '../src/core/types'
import {laneBeds,laneLocal,lanePoint,laneTree,laneTrees,lawnGrade,westLane} from '../src/model/westLanePlan'
import {Batch,release} from '../src/model/batch'
import {westCovers,westGrates} from '../src/model/westDrainage'
import {westBike,westBikeParts} from '../src/model/westBike'
import {gardenFixtures} from '../src/model/westFixtures'
import {laneLamps} from '../src/model/westLamps'
import {laneMargins} from '../src/model/westMargins'
import {westGarden} from '../src/model/westGarden'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'
import {canopyProfile,crownScale,plantRoots} from '../src/world/planting'
import {seats} from '../src/model/streetFurniture'
import type {Ground} from '../src/navigation/ground'
import {alignWest} from '../src/world/westPaving'

export function checkWestLane(data:Campus,ground:Ground,trees:number[][]){
  const way=data.ways.find(w=>w.id==='w484351210')!
  assert.deepEqual(way.path.slice(0,2),[westLane.origin,westLane.end])
  assert.equal(way.width,8.8)
  const forecourt=data.areas.find(a=>a.id==='west-yard')!
  const lane=data.areas.find(a=>a.id==='west-lane')!
  const paved=data.areas.filter(a=>['path','plaza','curb','road','sport'].includes(a.layer))
  assert.ok(forecourt.layer==='path'&&lane.layer==='path')
  for(const front of [true,false]){
    const tex=alignWest(new Texture(),front)
    const [w,h]=front?westLane.tiles:westLane.pavers
    const uv=(u:number,s:number)=>new Vector2(...lanePoint(u,s)).applyMatrix3(tex.matrix)
    const delta=uv(w,h).sub(uv(0,0))
    const expected=front?new Vector2(1/24,-1/24):new Vector2(1/20,-1/10)
    assert.ok(delta.distanceTo(expected)<1e-10)
    tex.dispose()
  }
  for(const [x,z,u,v] of data.paint){
    const [r,s]=laneLocal([(x+u)/2,(z+v)/2])
    assert.ok(Math.abs(r)>4.59||s<4.66||s>82.12,'paint crossing West 6–7')
  }
  assert.equal(forecourt.plan.length,3)
  const selected=trees.filter(([x,z])=>laneTree(x,z))
  assert.equal(selected.length,laneTrees.length)
  const base=plantRoots(data)
  for(const row of selected){
    const [x,z]=row,t=laneTree(x,z)!
    assert.deepEqual(row,[...t.root,t.h,t.kind])
    assert.equal(base(x,z),t.raised?westLane.soil:lawnGrade(t.root))
    assert.equal(canopyProfile(x,z),t.sheet)
    assert.equal(crownScale(x,z),t.width)
    assert.ok(paved.every(a=>!inside([x,z],a.plan)),'trees in paving '+[x,z])
    assert.equal(ground.at(x,z),null)
  }
  const [u,s]=westLane.bench,[a,b]=lanePoint(u,s)
  assert.ok(seats.some(([x,z])=>Math.hypot(x-a,z-b)<.01))
  assert.equal(ground.at(a,b),null)
  let surfaces=0,walks=0
  for(const s of [4.5,4.82,13,18.02,18.8,22,38,42,77,81,82.02,82.23]){
    for(const u of [-3.08,-2.2,-.13,.5,2.68,3.08]){
      const q=lanePoint(u,s)
      const covering=paved.filter(item=>inside(q,item.plan))
      assert.equal(covering.length,1,'double or missing paving at '+[u,s])
      const [area]=covering
      if(s<4.66||s>82.12)assert.equal(area.layer,'road')
      else assert.equal(area,s<18.22?forecourt:lane)
      surfaces++
    }
  }
  function walk(a:Point,b:Point){
    const start=lanePoint(...a),end=lanePoint(...b)
    const stop=ground.move(start,end[0]-start[0],end[1]-start[1])
    assert.ok(Math.hypot(stop[0]-end[0],stop[1]-end[1])<.001,
      'West walk '+a+' to '+b+' stopped at '+laneLocal(stop))
    walks++
  }
  for(const u of [-2.74,-1.34,0,1.34,2.74]){
    walk([u,1.38],[u,85.88])
    walk([u,85.88],[u,1.38])
  }
  for(const [x,s] of [[-12,37.8],[12,42.28]]){
    for(const d of [-1.52,0,1.52]){
      walk([0,s+d],[x,s+d])
      walk([x,s+d],[0,s+d])
    }
  }
  for(const s of [20.3,20.76,21.22]){
    walk([0,s],[-6.35,s])
    walk([-6.35,s],[0,s])
    for(let i=1;i<=65;i++){
      const p=lanePoint(-i/10,s)
      assert.ok((ground.at(...p)??0)>.07)
    }
  }
  for(const s of [8.88,14.36]){
    walk([.5,s],[18.69,s])
    walk([18.69,s],[.5,s])
  }
  walk([11.19,5.85],[11.19,18.15])
  walk([11.19,18.15],[11.19,5.85])
  checkTurf(data,ground)
  checkBeds(data,ground)
  checkSite(ground)
  console.log('West 6–7, paving samples',surfaces,'two-way runs',walks)
}

function checkTurf(data:Campus,ground:Ground){
  const patches=data.areas.filter(a=>a.id==='west-turf')
  assert.equal(patches.length,5)
  const model=new Triangles()
  let total=0
  for(const {plan,layer} of patches){
    assert.equal(layer,'grass')
    assert.equal(plan.length,1)
    total+=Math.abs(signedArea(plan[0]))
    westTurf(model,plan)
  }
  let seen=0
  const at=(k:number):Point=>{
    const j=model.indices[k]*3
    return [model.positions[j],model.positions[j+2]]
  }
  for(let k=0;k<model.indices.length;k+=3){
    const a=-signedArea([at(k),at(k+1),at(k+2)])
    assert.ok(a>=-1e-8)
    seen+=a
  }
  assert.ok(Math.abs(seen-total)<1e-6&&Math.abs(total-925.62)<.02)
  assert.ok(model.indices.length<3*2500)
  const mesh=new Mesh(model.bake(),new MeshBasicMaterial())
  const ray=new Raycaster(),down=new Vector3(0,-1,0)
  let error=0,sloped=0,count=0,passable=0
  const height=([x,z]:Point)=>{
    ray.set(new Vector3(x,.42,z),down)
    const hits=ray.intersectObject(mesh)
    assert.ok(hits.length,'gap in turf '+[x,z])
    return hits[0].point.y
  }
  const [,,,,high]=westLane.turf
  const redAt=(p:Point)=>{
    const [x,z]=p
    ray.set(new Vector3(x,.42,z),down)
    const {face,barycoord:coord}=ray.intersectObject(mesh)[0]
    assert.ok(face&&coord)
    const channel=(i:number)=>model.colors[i*3]
    return channel(face.a)*coord.x+channel(face.b)*coord.y+channel(face.c)*coord.z
  }
  const pale=westLane.worn.map(([u,s])=>redAt(lanePoint(u,s)))
  const plain=redAt(lanePoint(11,17.48))
  for(const {center,q} of Object.values(gardenFixtures)){
    assert.ok(redAt(center)<plain*.18)
    for(const s of [-1,1])assert.ok(redAt(q(0,s*.18))>redAt(center)&&redAt(q(0,s*.18))<redAt(q(0,s*.49)))
  }
  console.log('Turf including three fixture footprints',model.indices.length/3,'triangles')
  assert.ok(pale.reduce((a,b)=>a+b)/pale.length>1.16*plain)
  for(const cover of westCovers.filter(c=>c.lawn)){
    const rim=cover.height-height(cover.center)
    assert.ok(rim>.02&&rim<.026)
  }
  for(const tree of laneTrees)if(!tree.raised)assert.ok(Math.abs(height(tree.root)-high)<.0001)
  for(let s=9.37;s<81.65;s+=.29)for(let u=-16.05;u<19.71;u+=.37){
    const q=lanePoint(u,s)
    if(!patches.some(a=>inside(q,a.plan)))continue
    const y=height(q)
    error=Math.max(error,Math.abs(y-lawnGrade(q)))
    if(y<high-.002)sloped++
    count++
    const step=ground.at(...q)
    if(step!==null){
      // A kerb or inspection cover takes priority over the lawn under it.
      if([...westCovers,...laneMargins].some(a=>inside(q,a.shape)))continue
      assert.ok(Math.abs(y-step)<.001,'turf step '+[u,s,step,y])
      passable++
    }
  }
  assert.ok(error<.0003&&sloped>500&&passable>6300)
  console.log('West lawns, projected m², rays, sloped, walkable, peak',seen.toFixed(2),count,sloped,passable,error.toFixed(6))
  mesh.material.dispose()
  mesh.geometry.dispose()
}

function checkBeds(data:Campus,ground:Ground){
  const walls=new OrbitWalls(data)
  let rays=0,stops=0,edges=0,lids=0,peak=0
  const material=new MeshBasicMaterial({side:DoubleSide})
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>material,floor:()=>material} as unknown as Materials)
    westGarden(batch,detail)
    const root=batch.build('homes-west')
    root.updateMatrixWorld(true)
    const ray=new Raycaster()
    const height=([x,z]:Point)=>{
      ray.set(new Vector3(x,1.2,z),new Vector3(0,-1,0))
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit,'missing seat or soil '+[x,z])
      rays++
      return hit.point.y
    }
    for(const {a,b,p,q,top,root:stem} of laneBeds){
      assert.ok(!walls.clear(p(0,top+.27,0)))
      assert.ok(walls.clear(p(0,top+.58,0)))
      assert.ok(Math.abs(height(stem)-westLane.soil)<.01)
      for(const sign of [1,-1]){
        for(const side of [true,false]){
          const reach=side?a:b
          const at=(t:number,d:number)=>side?q(sign*(a-d),t):q(t,sign*(b-d))
          for(const t of [-.73,-.29,.09,.61,.85]){
            if(detail){
              const start=at(t,-.89),end=at(t,.14)
              assert.notEqual(ground.at(...start),null)
              const stop=ground.move(start,end[0]-start[0],end[1]-start[1])
              const [u,v]=laneLocal(stop),[i,j]=laneLocal(at(t,reach))
              assert.ok(Math.abs(sign*(side?u-i:j-v)-reach-.315)<.008)
              stops++
            }
            for(const d of [.035,.148,.214,.366,.406]){
              assert.ok(Math.abs(height(at(t,d))-top)<.001,'stone cap at '+[t,d])
            }
            assert.ok(height(at(t,.49))>=westLane.soil-.001)
          }
        }
      }
    }
    for(const {center,p,top,r} of laneLamps){
      assert.equal(ground.at(...center),null)
      assert.ok(!walls.clear(p(0,1.6,0)))
      assert.ok(!walls.clear(p(.22,top-.09,0)))
      assert.ok(walls.clear(p(0,top+.59,0)))
      ray.set(new Vector3(center[0],5,center[1]),new Vector3(0,-1,0))
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit&&Math.abs(hit.point.y-top)<.0001,'lantern cap '+center)
      const [u,s]=laneLocal(center)
      const dx=u<0?1:-1
      const start=lanePoint(u+dx*(r+.53),s)
      assert.ok(ground.at(...start)!==null)
      const pos=ground.move(start,center[0]-start[0],center[1]-start[1])
      assert.ok(Math.abs(Math.hypot(center[0]-pos[0],center[1]-pos[1])-r-.315)<.008)
    }
    for(const {center,p,q,base,top,shape} of Object.values(gardenFixtures)){
      assert.equal(ground.at(...center),null)
      assert.ok(!walls.clear(p(0,(top+base)/2,0)))
      assert.ok(walls.clear(p(0,top+.56,0)))
      for(const point of shape[0]){
        assert.ok(data.areas.some(a=>a.id==='west-turf'&&inside(point,a.plan)))
        assert.ok(![...westCovers,...laneMargins].some(a=>inside(point,a.shape)))
        assert.equal(lawnGrade(point),base)
      }
      ray.set(new Vector3(...p(.004,top+.2,.007)),new Vector3(0,-1,0))
      const hits=ray.intersectObject(root,true)
      assert.ok(hits.length&&Math.abs(hits[0].point.y-top)<.0002,'fixture roof')
      ray.set(new Vector3(...p(.004,base-.08,.007)),new Vector3(0,1,0))
      const foot=ray.intersectObject(root,true)[0]
      assert.ok(foot&&foot.point.y<=base+.0001&&foot.point.y>base-.02,'fixture floats')
      const start=q(0,1.1)
      assert.notEqual(ground.at(...start),null)
      const pos=ground.move(start,center[0]-start[0],center[1]-start[1])
      assert.ok(Math.hypot(pos[0]-center[0],pos[1]-center[1])>.34)
    }
    const bike=westBike
    for(const {shape} of westBikeParts)for(const pos of shape[0]){
      assert.ok(data.areas.some(a=>a.id==='west-turf'&&inside(pos,a.plan)),'bike off lawn')
      assert.ok(laneMargins.every(edge=>!inside(pos,edge.shape)),'bike on kerb')
      assert.equal(ground.at(...pos),null)
      assert.equal(lawnGrade(pos),bike.level)
    }
    assert.ok(!walls.clear(bike.p(.239,1.01,.31)))
    const supports=[[0,.527],[0,-.527]]
    if(detail)supports.push([-.194,-.144])
    for(const [x,z] of supports){
      ray.set(new Vector3(...bike.p(x,-.08,z)),new Vector3(0,1,0))
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit&&Math.abs(hit.point.y-bike.level)<.00024,'cycle contact '+[x,z,hit?.point.y])
    }
    const {q,p}=gardenFixtures.board
    for(const [u,y] of westLane.panels){
      const center=q(u,0)
      assert.equal(ground.at(...center),null)
      assert.ok(!walls.clear(p(u,y,0)))
      ray.set(new Vector3(...p(u,y,.38)),new Vector3(...p(u,y,0)).sub(new Vector3(...p(u,y,.38))).normalize())
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit&&Math.abs(hit.distance-(detail?.328:.3185))<.0001,'panel insert')
    }
    for(const kerb of laneMargins){
      const {profile}=kerb
      for(let i=1;i<profile.length;i++){
        const a=profile[i-1],b=profile[i]
        const length=Math.hypot(b.inner[0]-a.inner[0],b.inner[1]-a.inner[1])
        const n=Math.ceil(length/.131)
        for(let k=0;k<n;k++){
          const t=(k+.5)/n
          const q=(j:number)=>.5*((a.inner[j]+a.outer[j])*(1-t)+(b.inner[j]+b.outer[j])*t)
          const p:Point=[q(0),q(1)]
          assert.equal(ground.at(...p),kerb.height)
          assert.ok(Math.abs(height(p)-kerb.height)<.0001)
          edges++
        }
      }
    }
    if(detail){
      const yard=data.areas.find(a=>a.id==='west-yard')!.plan
      for(const part of [...westCovers,...westGrates]){
        for(const q of part.shape[0]){
          assert.equal(inside(q,yard),!('lawn' in part&&part.lawn),'drain beyond apron')
          assert.ok(laneMargins.every(m=>!inside(q,m.shape)),'drain intersects kerb')
        }
        const y=ground.at(...part.center)
        assert.equal(y,part.height)
        const delta=Math.abs(height(part.center)-part.height)
        peak=Math.max(delta,peak)
        assert.ok(delta<.016)
        lids++
      }
    }
    release(root)
  }
  material.dispose()
  console.log('West seats, near/far vertical rays',rays-edges-lids,'walking stops',stops)
  console.log('West edges',edges,'covers and grates',lids,'max grade mismatch',peak.toFixed(4))
}

function checkSite(ground:Ground){
  const shot=views.westLane,[w,h]=study.size
  const camera=new PerspectiveCamera(shot.fov,w/h,.08,300)
  camera.position.fromArray(shot.eye)
  camera.lookAt(...shot.aim)
  camera.rotateZ((shot.roll??0)*Math.PI/180)
  camera.updateMatrixWorld()
  function offset([x,z]:Point,y:number,points:number[][]){
    const point=new Vector3(x,y,z).project(camera)
    const mean=(i:number)=>points.reduce((n,p)=>n+p[i],0)/points.length
    return Math.hypot((point.x+1)*w/2-mean(0),(1-point.y)*h/2-mean(1))
  }
  const bicycle=[[0,.527],[0,-.527],[1.012,.309]].map(([y,z],i)=>
    offset(westBike.q(0,z),westBike.level+y*westBike.scale,[study.cycle[i]]))
  assert.ok(Math.max(...bicycle)<8,'cycle reference offset '+bicycle)
  console.log('Blue door cycle, contacts and bar in pixels',bicycle.map(v=>v.toFixed(2)))
  const markers=[study.fittings.board,study.fittings.redPost,study.fittings.bin]
  const objects=Object.values(gardenFixtures).map(({center,base,top},i)=>{
    const [x,y,end]=markers[i]
    const tip=new Vector3(center[0],top,center[1]).project(camera)
    return [offset(center,base,[[x,y]]),Math.abs((1-tip.y)*h/2-end)]
  })
  assert.ok(Math.max(...objects[0],...objects[1])<.1&&Math.max(...objects[2])<4.2,'lawn footprints '+objects)
  const panels=westLane.panels.flatMap(([u,y,w,h],i)=>
    [.5,-.5].flatMap(j=>[-.5,.5].map(k=>[u+w*k,y+h*j])).map(([x,v],j)=>
      offset(gardenFixtures.board.q(x,.061),v,[study.panels[i][j]])))
  assert.ok(Math.max(...panels)<2,'panel extents '+panels)
  console.log('West fixtures, projected offsets',objects.flat().map(v=>v.toFixed(2)),'panel peak',Math.max(...panels).toFixed(2))
  const {grates,lids,lawn}=study.drainage
  const bars=westGrates.map(({center,height},i)=>offset(center,height,grates[i]))
  const covers=westCovers.map(({center,height},i)=>
    offset(center,height,i<3?lids[i]:[lawn[i-3]]))
  assert.ok(Math.max(...covers)<2.1&&bars[0]<3&&bars[1]<13,'drainage '+[...covers,...bars])
  const tips=laneLamps.map(({center,top},i)=>offset(center,top,[study.lights.tops[i]]))
  const thin=westLane.worn.map(([u,s],i)=>offset(lanePoint(u,s),lawnGrade(lanePoint(u,s)),[study.thinGrass[i]]))
  assert.equal(thin.length,9)
  assert.ok(Math.max(...thin)<.35,'thin grass '+thin)
  assert.ok(Math.max(...tips.slice(0,4))<2&&tips[4]<14,'lanterns '+tips)
  const [x,s]=laneLocal(laneLamps[0].center),r=laneLamps[0].r
  let peak=0,visits=0,blocked=0
  for(let i=-15;i<19;i+=.115){
    let y=ground.at(...lanePoint(i,4.88))
    for(let j=4.89;j<=6.49;j+=.03){
      const next=ground.at(...lanePoint(i,j))
      // Separate the actual square foundation and the walker radius from
      // the full-width paving test. The entire kerb must remain accessible.
      const clear=Math.hypot(Math.max(Math.abs(i-x)-r,0),Math.max(Math.abs(j-s)-r,0))
      assert.equal(next===null,clear<.315)
      if(next===null){assert.ok(j>6.06);blocked++;y=next;continue}
      assert.ok(y!==null)
      peak=Math.max(peak,Math.abs(next-y))
      visits++
      y=next
    }
  }
  assert.ok(Math.abs(peak-.109)<.001)
  assert.equal(visits+blocked,15984)
  console.log('West lamp tips px',tips.map(t=>t.toFixed(2)),'shielded foot clearance',blocked)
  console.log('West apron',visits,'max step',peak,'projected offset px for covers and drains',
    [Math.max(...covers),...bars].map(v=>v.toFixed(2)))
}
