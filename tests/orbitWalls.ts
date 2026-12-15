import assert from 'node:assert/strict'
import {Vector3} from 'three'
import type {Campus,Point} from '../src/core/types'
import {views,frameView,homeView,type View} from '../src/core/views'
import {OrbitWalls,arcHeight} from '../src/navigation/orbitWalls'
import {catalog,visit,stops} from '../src/navigation/places'
import {qimingFrame} from '../src/model/qimingArcade'
import {swimFrame} from '../src/model/swimPlan'

export function checkOrbitWalls(data:Campus){
  const walls=new OrbitWalls(data)
  const places=catalog(data)
  let total=0
  for(const ratio of [1288/864,390/844,844/390,1.018,.562]){
    for(const [name,v] of Object.entries(views)){
      assert.ok(walls.clear((frameView(name,ratio)??v).eye),name+' in wall at '+ratio)
      total++
    }
    for(const p of places){
      assert.ok(walls.clear(visit(p,ratio).eye),p.id+' visit in wall at '+ratio)
      total++
    }
  }
  let arcs=0,cuts=0
  const checkArc=(a:Vector3,b:Vector3,name:string)=>{
    const path=walls.arc(a,b)
    if(!path){cuts++;return}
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
      last=next
    }
  }
  assert.equal(cuts,6,'only the covered court and pool positions need instant cuts')
  console.log('Camera transitions:',arcs,'arcs,',cuts,'direct cuts')
  const from=new Vector3(...views.street.eye),aim=new Vector3(...views.street.aim)
  const across=aim.clone().sub(from).setY(0).normalize().cross(new Vector3(0,1,0))
  for(const [side,stop] of [[1,8.766],[-1,11.348]]){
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
    const inside=from.clone().addScaledVector(across,side*14)
    assert(!walls.clear(inside.toArray()))
    assert(walls.limit(inside.clone().setY(80),inside)<1,'vertical descent through roof')
    assert.equal(walls.limit(inside,from),1,'can exit an interrupted arrival')
  }
  const pass=([x,z]:Point,[u,v]:Point,h:number)=>{
    assert(walls.clear([x,h,z]))
    assert.equal(walls.limit(new Vector3(x,h,z),new Vector3(u,h,v)),1,'blocked passage '+[x,z,u,v])
  }
  pass(qimingFrame.q(9,-2.06),qimingFrame.q(26,-2.06),1.9)
  pass(swimFrame.q(-32.67,28.6),swimFrame.q(-32.67,-30.76),1.75)
  for(const key of ['tennisInside','tennis','gymPass','swimPorch']){
    const {eye,aim}=views[key]
    const start=new Vector3(...eye),end=new Vector3(...aim)
    assert.equal(walls.limit(start,start.clone().lerp(end,.52)),1,key+' passage')
    if(key!=='gymPass')assert(walls.limit(start,start.clone().setY(36))<1,key+' canopy')
  }
  // An empty courtyard is a legitimate camera position even below the roof.
  const test=data.buildings.find(b=>b.plan.length>1)!
  const ring=test.plan[1]
  const x=ring.reduce((s,p)=>s+p[0],0)/ring.length,z=ring.reduce((s,p)=>s+p[1],0)/ring.length
  assert(walls.clear([x,2,z]),'inside '+test.id+' courtyard')
  assert(walls.limit(new Vector3(x,2,z),new Vector3(ring[0][0],2,ring[0][1]))<1,'inner wall')
  console.log('Aerial clearance:',total,'views and visits, both street walls, roof descent and open passages')
}
