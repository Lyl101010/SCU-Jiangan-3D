import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Campus} from '../src/core/types'
import {views} from '../src/core/views'
import type {Plant} from '../src/world/planting'
import {daylight} from '../src/world/twilight'
import {ResearchViews} from '../src/world/researchGlass'
import {bearings} from '../src/world/windowProfile'

export async function checkResearchView(data:Campus,plants:Plant[]){
  const atlas=new T.Texture()
  const survey=new ResearchViews(data,plants,daylight,atlas)
  const rows=[survey.tower.uniforms,survey.west.uniforms]
  for(const [i,view] of rows.entries()){
    const {x,y,z:c,w:s}=view.researchAxis.value
    const width=view.researchWidth.value
    const ring=data.buildings.find(b=>b.id===(i?'w914372357':'e-nw-research'))!.plan[0]
    assert.ok(ring.some(([u,v])=>Math.hypot(u-x,v-y)<.001))
    assert.ok(ring.some(([u,v])=>Math.hypot(u-x-width*c,v-y+width*s)<.001))
    assert.ok(c>.94&&s>0&&s<.25)
    assert.equal(view.researchTrees.value,atlas)
    const trees=view.researchRow.value.filter(t=>t.z>0)
    const expected=plants.filter(([u,v,_,k])=>{
      const a=(u-x)*c-(v-y)*s,b=(u-x)*s+(v-y)*c
      return k===4&&a>=-18&&a<=width+18&&b>=3&&b<=36
    })
    assert.equal(trees.length,expected.length)
    assert.equal(trees.length,i?7:12)
    for(const [j,t] of trees.entries()){
      if(j)assert.ok(t.y<=trees[j-1].y)
      assert.ok(expected.some(([u,v,h])=>Math.hypot(u-x-c*t.x-s*t.y,v-y+s*t.x-c*t.y,h-t.z)<.001))
      assert.ok(Math.abs(t.w*t.z*.78-1)<.001)
    }
  }

  // Test the mirror from the calibrated tripods, both sides of the
  // pillar, and the final walkable position at the glass.
  const glass=survey.mirror
  const forward=new T.Vector3(Math.sin(glass.yaw),0,Math.cos(glass.yaw))
  const across=new T.Vector3(forward.z,0,-forward.x)
  const at=(a:number,b:number,d:number)=>{
    const p=glass.center.clone().addScaledVector(across,a).addScaledVector(forward,d)
    return p.setY(p.y+b)
  }
  assert.ok(!glass.project(at(0,0,-2)))
  for(const eye of [new T.Vector3(...views.researchPorch.eye),new T.Vector3(...views.researchPlaque.eye),
    at(-3.9,0,.456),at(2.9,.06,8.2),at(7.,1.3,3.2)]){
    const cam=glass.project(eye)!
    assert.ok(cam&&cam.position.distanceTo(eye)>0)
    // Projected location agrees with a ray through the actual mirror,
    // independent of off-axis angle. The wall itself must be clipped.
    for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
      const panel=at(u*glass.width,v*glass.height,0)
      const q=panel.clone().project(cam)
      assert.ok(Math.abs(q.x+u*2)<1e-7&&Math.abs(q.y-v*2)<1e-7&&q.z< -1)
      const beyond=panel.clone().sub(eye).reflect(forward).multiplyScalar(3.).add(panel).project(cam)
      assert.ok(Math.abs(beyond.x-q.x)<1e-7&&Math.abs(beyond.y-q.y)<1e-7&&beyond.z> -1&&beyond.z<1)
    }
  }

  let changes=0,disposed=0
  function watch(key:string,reverse=false){
    const shot=views[key]
    const cam=new T.PerspectiveCamera(shot.fov,1.5,.13,5200)
    cam.position.fromArray(shot.eye)
    cam.lookAt(new T.Vector3(...shot.aim))
    if(reverse)cam.rotateY(Math.PI)
    cam.updateMatrixWorld()
    const f=new T.Frustum().setFromProjectionMatrix(cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse))
    survey.detail(cam,f,()=>{changes++})
  }
  const read=()=>rows.map(r=>r.researchLine.value)
  watch('overview')
  watch('research',true)
  assert.deepEqual(read(),[null,null])
  assert.ok(!survey.pending)
  watch('research')
  const end=performance.now()+6000
  while(survey.pending){
    assert.ok(performance.now()<end,'Missing research window profiles')
    await new Promise(f=>setTimeout(f,5))
  }
  const maps=read()
  assert.equal(changes,2)
  assert.notEqual(maps[0],maps[1])
  for(const t of maps){
    assert.ok(t&&t.image.width===bearings&&t.image.height===19*4)
    assert.equal(t.generateMipmaps,false)
    // Building horizons, nearer roofs, street and distant trees all exist.
    for(let j=0;j<4;j++){
      const start=j*19*bearings*4
      assert.ok(t.image.data.subarray(start,start+19*bearings*4).some((v,k)=>k%4===1&&v>0))
    }
    t.addEventListener('dispose',()=>disposed++)
  }
  watch('overview')
  assert.equal(disposed,2)
  assert.deepEqual(read(),[null,null])
  watch('research')
  assert.ok(!survey.pending)
  assert.ok(read().every((t,j)=>t===maps[j]))
  watch('overview')
}
