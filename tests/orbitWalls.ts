import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import type {Campus,Point} from '../src/core/types'
import {views,frameView,homeView,type View} from '../src/core/views'
import {OrbitWalls,arcHeight,orbitRange,orbitMinimum} from '../src/navigation/orbitWalls'
import {catalog,visit,stops} from '../src/navigation/places'
import {gateFrame} from '../src/model/axialPlan'
import {shoreSlopes} from '../src/model/shore'
import {southGate} from '../src/model/southGatePlan'
import {qizhiFront} from '../src/model/qizhiPlan'
import {qimingFrame} from '../src/model/qimingArcade'
import {lawFront} from '../src/model/lawPlan'
import {swimFrame,entrances,parked as swimBike,stairSoffit,stairRail,sectionHeight,floor as poolFloor} from '../src/model/swimPlan'

export function checkOrbitWalls(data:Campus){
  const walls=new OrbitWalls(data)
  const places=catalog(data)
  shoreSlopes(data) // Initialise the stair heights when this test runs alone.
  const camera=new PerspectiveCamera()
  const controls=new OrbitControls(camera)
  Object.assign(controls,orbitRange)
  const initial=(name:string,{eye,aim}:View)=>{
    camera.position.fromArray(eye)
    controls.target.fromArray(aim)
    camera.lookAt(controls.target)
    controls.update()
    assert(camera.position.distanceTo(new Vector3(...eye))<.00001,name+' orbit clamped')
    assert(camera.position.y+.00001>=orbitMinimum(camera.position,data),name+' below camera floor')
    assert(walls.clear(eye),name+' in wall')
  }
  let total=0
  for(const ratio of [1288/864,390/844,844/390,1.018,.562]){
    for(const [name,v] of Object.entries(views)){
      initial(name+' at '+ratio,frameView(name,ratio)??v)
      total++
    }
    for(const p of places){
      initial(p.id+' visit at '+ratio,visit(p,ratio))
      total++
    }
  }
  let arcs=0
  const cuts:string[]=[]
  const checkArc=(a:Vector3,b:Vector3,name:string)=>{
    const path=walls.arc(a,b)
    if(!path){cuts.push(name);return}
    const p=new Vector3()
    for(let i=1;i<160;i++){
      const u=i/160,k=u*u*(3-2*u)
      p.lerpVectors(a,b,k)
      p.y+=arcHeight(path,k)
      assert(walls.clear(p.toArray()),name+' flight through '+p.toArray().join(','))
    }
    arcs++
  }
  const north=(v:View,name:string)=>{
    const a=new Vector3(...v.eye),aim=new Vector3(...v.aim)
    const b=walls.north(a,aim)
    assert(walls.clear(b),name+' north destination')
    assert(b[0]===aim.x&&b[2]>aim.z)
    checkArc(a,new Vector3(...b),name+' north')
  }
  for(const ratio of [1288/864,390/844]){
    const start=new Vector3(...homeView(ratio).eye)
    for(const [name,v] of Object.entries(views))north(frameView(name,ratio)??v,name)
    for(const p of places){
      const preset=visit(p,ratio)
      north(preset,p.id)
      checkArc(start,new Vector3(...preset.eye),p.id)
    }
    let last=start
    for(const id of stops){
      const next=new Vector3(...visit(places.find(p=>p.id===id)!,ratio).eye)
      checkArc(last,next,'tour '+id)
      checkArc(next,last,'tour back '+id)
      last=next
    }
    // End automatically at home. Manual navigation wraps both ways.
    const first=new Vector3(...visit(places.find(p=>p.id===stops[0])!,ratio).eye)
    checkArc(last,start,'tour finish')
    checkArc(last,first,'tour repeat')
    checkArc(first,last,'tour previous at start')
  }
  for(const v of [views.galleryPane,views.galleryPath]){
    const eye=new Vector3(...v.eye),y=orbitMinimum(eye,data)
    assert.ok(y>.59&&y<eye.y)
    eye.x-=3.6
    assert.equal(orbitMinimum(eye,data),1.44)
  }
  const under=new Vector3(...views.lawThresh.eye)
  assert.equal(orbitMinimum(under,data),1.32+1.44)
  const before=new Vector3(...lawFront.p(50.6,2.96,-1.63))
  assert.ok(walls.clear(before.toArray())&&walls.limit(under,before)===1,'recess before glass')
  assert.ok(walls.limit(before,new Vector3(...lawFront.p(50.6,3,-3.72)))<.2)
  assert.ok(walls.limit(before,before.clone().setY(7))<.7,'awnings stop upward pan')
  const out=new Vector3(...walls.north(under,new Vector3(...views.lawThresh.aim)))
  const lift=walls.arc(under,out),land=walls.arc(out,under)
  assert.ok(lift?.shelter&&land?.shelter,'glass awning should permit a level exit and return')
  assert.ok(lift.shelter.start>.14&&lift.shelter.start<.20)
  assert.equal(1-lift.shelter.start,land.shelter.end)
  for(let i=0;i<=400;i++){
    const k=i/400
    const p=under.clone().lerp(out,k)
    p.y+=arcHeight(lift,k)
    if(k<=lift.shelter.start)assert.ok(Math.abs(p.y-under.y)<1e-6)
    assert.ok(walls.clear(p.toArray()),'blocked law awning exit')
    assert.ok(Math.abs(arcHeight(lift,k)-arcHeight(land,1-k))<1e-6,'reversible approach')
  }
  // A north turn at the outer step just grazes the B canopy. The
  // opposite view under the roof cannot ascend through its back wall.
  const glass=new Vector3(...views.wingGlass.eye)
  const above=new Vector3(...walls.north(glass,new Vector3(...views.wingGlass.aim)))
  const away=walls.arc(glass,above),back=walls.arc(above,glass)
  assert(away&&back)
  for(let i=0;i<=1600;i++){
    const k=i/1600
    const point=glass.clone().lerp(above,k)
    point.y+=arcHeight(away,k)
    assert(walls.clear(point.toArray()),'B eave at '+k)
    assert(Math.abs(arcHeight(away,k)-arcHeight(back,1-k))<1e-6,'B eave return at '+k)
  }
  // The Arts College stair camera stands under the gallery roof. A
  // north reset is almost parallel to the eave. The entire first quarter
  // of the segment remains beneath the slab, so a level departure cannot
  // rise here. A short move towards the courtyard does clear it.
  const stair=new Vector3(...views.artStairPhoto.eye)
  const reset=new Vector3(...walls.north(stair,new Vector3(...views.artStairPhoto.aim)))
  for(let i=0;i<=24;i++){
    const p=stair.clone().lerp(reset,i/96)
    assert.ok(walls.clear([p.x,stair.y,p.z]),'under the art gallery')
    assert.ok(!walls.clear([p.x,7.34,p.z]),'gallery above the stair viewpoint')
  }
  // The two-view roof fit moved the northern rim to Z 141.87.
  // Test both sides of its .52 m orbit setback independently.
  assert.ok(!walls.clear([stair.x,7.34,stair.z-1.6]),'roof above the approach')
  assert.ok(!walls.clear([stair.x,7.34,141.4]),'north roof margin')
  assert.ok(walls.clear([stair.x,7.34,141.3]),'the courtyard is open')
  assert.equal(walls.arc(stair,reset),null)
  assert.equal(walls.arc(reset,stair),null)
  // The fourth round rooflight is wide enough to leave by the sky.
  // Moving to the edge only clears the lens centre, not the orbit margin.
  const well=new Vector3(...views.artSkyWalk.eye)
  const sky=new Vector3(...walls.north(well,new Vector3(...views.artSkyWalk.aim)))
  assert.ok(walls.clear([well.x,7.34,well.z]))
  assert.ok(!walls.clear([-550.48,7.34,169.42]))
  const exit=walls.arc(well,sky),enter=walls.arc(sky,well)
  assert.ok(exit&&enter)
  for(let i=0;i<=1600;i++){
    const k=i/1600,p=well.clone().lerp(sky,k)
    p.y+=arcHeight(exit,k)
    assert.ok(walls.clear(p.toArray()),'rooflight exit '+i)
    assert.ok(Math.abs(arcHeight(exit,k)-arcHeight(enter,1-k))<1e-6)
  }
  const covered=['artStairPhoto','tennis','tennisInside','swimPorch','qizhiPorch','gymPass','wingEntry'].map(name=>name+' north')
  assert.deepEqual(cuts.sort(),[...covered,...covered].sort(),'only cut when the canopy blocks an upward flight')
  console.log('Camera transitions:',arcs,'arcs,',cuts.length,'direct cuts')
  const phoneStreet=frameView('street',390/844)!
  const phoneEye=new Vector3(...phoneStreet.eye)
  const phoneRight=new Vector3(...phoneStreet.aim).sub(phoneEye).setY(0).normalize().cross(new Vector3(0,1,0))
  for(const [side,stop] of [[1,10.091],[-1,9.943]]){
    const end=phoneEye.clone().addScaledVector(phoneRight,side*85)
    assert(Math.abs(walls.limit(phoneEye,end)*85-stop)<.014,'portrait street crossing '+side)
  }
  const from=new Vector3(...views.street.eye),aim=new Vector3(...views.street.aim)
  const across=aim.clone().sub(from).setY(0).normalize().cross(new Vector3(0,1,0))
  for(const [side,stop] of [[1,7.311],[-1,8.547]]){
    const end=from.clone().addScaledVector(across,side*85)
    const t=walls.limit(from,end)
    assert(Math.abs(t*85-stop)<.014,'swept street crossing '+side)
    const touch=from.clone().lerp(end,t)
    assert(walls.clear(touch.toArray()))
    assert.equal(walls.limit(touch,from),1,'must be able to back away')
    assert.equal(walls.limit(from.clone().setY(100),end.clone().setY(100)),1,'free above roofs')
    const short=from.clone()
    for(let i=0;i<240;i++){
      const step=short.clone().addScaledVector(across,side*.277)
      walls.move(short,step)
      short.copy(step)
    }
    assert(short.distanceTo(touch)<.002,'collision depends on framerate')
    for(const k of [.16,.3,.64]){
      const zoom=touch.clone().addScaledVector(aim.clone().sub(from),k)
      walls.move(touch,zoom,false,true)
      assert(zoom.distanceTo(touch)>5,'zoom trapped against oblique wall')
      assert(walls.clear(zoom.toArray()),'slide through next obstacle')
      assert.equal(walls.limit(touch,zoom),1,'zoom chord clips a corner')
    }
    // This part of the street has a column between the window and the
    // open lane. Escaping a single solid must never bypass the next one.
    const at=(d:number)=>from.clone().addScaledVector(across,side*d)
    const post=at(stop+.45),aisle=at(stop+1.69),inside=at(14)
    assert(!walls.clear(post.toArray())&&!walls.clear(inside.toArray()))
    assert(walls.clear(aisle.toArray()),'arcade behind column')
    assert(walls.limit(inside.clone().setY(80),inside)<1,'vertical descent through roof')
    assert.equal(walls.limit(post,from),1,'can exit an interrupted arrival in the column')
    assert.equal(walls.limit(inside,aisle),1,'can leave building for covered walk')
    const column=walls.limit(inside,from)
    assert(column>0&&column<1,'a second solid must still block the camera')
    const exit=inside.clone().lerp(from,column)
    assert(walls.clear(exit.toArray())&&exit.distanceTo(aisle)<.35,'stop at inner column face')
  }
  const pass=([x,z]:Point,[u,v]:Point,h:number)=>{
    assert(walls.clear([x,h,z]))
    assert.equal(walls.limit(new Vector3(x,h,z),new Vector3(u,h,v)),1,'blocked passage '+[x,z,u,v])
  }
  // Gate portals are independent of the 146 building footprints. Walk
  // through in both directions, then try the arch and the roof from above.
  const opening=(site:typeof gateFrame,u:number,v:number,ceiling:number,roof:number)=>{
    pass(site.q(u,-5),site.q(u,5),1.73)
    pass(site.q(u,5),site.q(u,-5),1.73)
    const eye=new Vector3(...site.p(u,1.73,v)),sky=eye.clone().setY(26)
    const up=eye.clone().lerp(sky,walls.limit(eye,sky))
    const down=sky.clone().lerp(eye,walls.limit(sky,eye))
    assert(Math.abs(up.y-ceiling)<.005,'lintel at '+u+' '+up.y)
    assert(Math.abs(down.y-roof)<.005,'cap at '+u+' '+down.y)
    assert(walls.clear(up.toArray())&&walls.clear(down.toArray()))
    assert.equal(walls.arc(eye,sky),null,'no flight through a roof')
    for(const side of [-1,1])assert(walls.limit(eye,new Vector3(...site.p(u+side*5,1.73,v)))<.45)
  }
  for(const sign of [-1,1]){
    opening(southGate,sign*9.02,0,3.08,6.804)
    opening(southGate,sign*40.10+.50,.336,3.919,5.836)
    opening(southGate,sign*47.20+.50,.336,4.149,6.066)
    assert(!walls.clear(southGate.p(sign*24,3,1)),'side glazing')
    assert(!walls.clear(gateFrame.p(sign*18,1,-1.25)),'inscribed stone')
  }
  pass(southGate.q(12.75,-5),southGate.q(12.75,5),1.73)
  pass(southGate.q(-12.75,5),southGate.q(-12.75,-5),1.73)
  assert(!walls.clear(southGate.p(-12.75,3.55,0))&&walls.clear(southGate.p(12.75,3.55,0)))
  assert(!walls.clear(southGate.p(0,1.6,11)),'south plaque')
  for(const u of [-6.94,0,6.94]){
    const high=u===0?6.242:6.011
    opening(gateFrame,u,0,high,u===0?12.61:10.263)
    pass(gateFrame.q(u,-5),gateFrame.q(u,5),high-.06)
    assert(!walls.clear(gateFrame.p(u+.88,high-.06,0)),'vault curves down')
  }
  const {q,p}=qizhiFront
  pass(q(103.1,88),q(103.1,66.04),3.14)
  pass(q(103.1,66.04),q(103.1,88),3.14)
  const lobby=new Vector3(...views.qizhiPorch.eye)
  const stop=(dest:Vector3)=>lobby.clone().lerp(dest,walls.limit(lobby,dest))
  assert(Math.abs(stop(lobby.clone().setY(0)).y-2.02)<.001,'porch deck')
  assert(Math.abs(stop(lobby.clone().setY(45)).y-4.65)<.001,'first landing')
  const curve=new Vector3(...p(103.1,3.14,70.26)),up=curve.clone().setY(30)
  assert(Math.abs(curve.lerp(up,walls.limit(curve,up)).y-4.13)<.001,'curved landing')
  for(const uv of [[100,72],[107.83,70.26],[103.08,62.4]]){
    const end=new Vector3(...p(uv[0],3.14,uv[1]))
    assert(stop(end).distanceTo(end)>1,'stair, drum and glass doors')
  }
  const tower=new Vector3(...p(5,45,60)),base=new Vector3(...p(5,12,60))
  assert(Math.abs(tower.lerp(base,walls.limit(tower,base)).y-40.22)<.001,'end tower cap')
  pass(qimingFrame.q(9,-2.06),qimingFrame.q(26,-2.06),1.9)
  pass(swimFrame.q(-32.67,28.6),swimFrame.q(-32.67,-30.76),1.75)
  for(const {x,foot,rails,half} of entrances){
    const portal=swimFrame.q(x,30.71)
    // Keep the free camera's existing 52 cm margin in front of the
    // projecting fixtures as well as the recessed glazing.
    const stop=x===entrances[0].x?30.41:30.322
    assert(!walls.clear(swimFrame.p(x+.83,2.198,stop-.003)))
    assert(walls.clear(swimFrame.p(x+.83,2.198,stop+.003)))
    for(const sign of [-1,1]){
      const u=x+sign*half*.54
      const near=swimFrame.q(u,30.71),far=swimFrame.q(u,39)
      pass(far,near,2.06)
      pass(near,far,2.06)
      if(rails.length===2)pass(near,portal,2.06)
      assert(!walls.clear(swimFrame.p(u,.39,30.71)),'approach platform')
    }
    for(const du of rails)assert(!walls.clear(swimFrame.p(x+du,1.11,foot-.76)),'approach rail')
  }
  assert(!walls.clear(swimBike.p(0,1.35,.05)),'pool parked cycle')
  const poolPath=[[-40.6,-8.26],[-37.71,-8.26],[-37.71,-2.54],
    [-32.7,-2.54],[-32.7,-21.29],[-40.9,-24.13]].map(([u,v])=>swimFrame.q(u,v))
  for(let i=1;i<poolPath.length;i++){
    pass(poolPath[i-1],poolPath[i],1.734)
    pass(poolPath[i],poolPath[i-1],1.734)
  }
  for(const v of [-20.1,-17.4,-14.41]){
    const a=new Vector3(...swimFrame.p(-40.5,1.74,v))
    const b=new Vector3(...swimFrame.p(-37.4,1.74,v))
    assert(walls.limit(a,b)<.33,'west stair solid at '+v)
  }
  for(let i=0;i<=32;i++){
    const v=-9.3+.1*i
    const a=new Vector3(...swimFrame.p(-38.45,1.74,v)),b=a.clone().setY(24)
    const low=a.clone().lerp(b,walls.limit(a,b)),high=b.clone().lerp(a,walls.limit(b,a))
    const gap=poolFloor+sectionHeight(stairSoffit,v)-low.y
    const cap=high.y-poolFloor-sectionHeight(stairRail,v)
    assert(walls.clear(low.toArray())&&gap>.50&&gap<1.24,'pool stair below '+[v,gap])
    assert(walls.clear(high.toArray())&&cap>.53&&cap<1.3,'pool stair above '+[v,cap])
  }
  for(const key of ['tennisInside','tennis','gymPass','swimPorch']){
    const {eye,aim}=views[key]
    const start=new Vector3(...eye),end=new Vector3(...aim)
    assert.equal(walls.limit(start,start.clone().lerp(end,.52)),1,key+' passage')
    assert(walls.limit(start,start.clone().setY(36))<1,key+' canopy')
  }
  // An empty courtyard is a legitimate camera position even below the roof.
  const test=data.buildings.find(b=>b.plan.length>1)!
  const ring=test.plan[1]
  const x=ring.reduce((s,p)=>s+p[0],0)/ring.length,z=ring.reduce((s,p)=>s+p[1],0)/ring.length
  assert(walls.clear([x,2,z]),'inside '+test.id+' courtyard')
  assert(walls.limit(new Vector3(x,2,z),new Vector3(ring[0][0],2,ring[0][1]))<1,'inner wall')
  console.log('Aerial clearance:',total,'views and visits, both street walls, roof descent and open passages')
}
