import assert from 'node:assert/strict'
import * as T from 'three'
import {pavingLevel} from '../src/core/elevation'
import {palms} from '../src/model/palms'
import {pots} from '../src/model/canalBeds'
import {colleges} from '../src/model/colleges'
import {Batch,release} from '../src/model/batch'
import {frame} from '../src/model/api'
import {inside} from '../src/core/polygon'
import {lawSpec as spec,lawCycles,lawFront,lawHeight,lawTreads,lawWater} from '../src/model/lawPlan'
import type {Campus,Point,Vec} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'
import {views} from '../src/core/views'
import observation from '../data/law-study.json'

function photo(r:ReturnType<typeof lawWater>){
  const still=observation.photo
  const [w,h]=still.size,view=views.lawPhoto
  const cam=new T.PerspectiveCamera(view.fov,w/h,.1,4600)
  cam.position.fromArray(view.eye)
  cam.lookAt(...view.aim)
  cam.updateMatrixWorld()
  const errors=Object.entries(still.model).map(([id,[x,v,y]])=>{
    const [u,t]=still.controls[id as keyof typeof still.controls]
    const p=new T.Vector3(...r.p(x,y,v)).project(cam)
    return Math.hypot(w*(1+p.x)/2-u,h*(1-p.y)/2-t)
  })
  const average=errors.reduce((a,b)=>a+b)/errors.length
  console.log('Law web frame, no sensor roll',errors.length,average.toFixed(2),Math.max(...errors).toFixed(2))
  assert.ok(average<6&&Math.max(...errors)<11)
}

/** The near cycad is in front of the glass corner in both road views.
 * Measure vertices of assembled leaves, including the tilt of each frond. */
function cycad(mat:T.MeshBasicMaterial){
  const cam=views.lawAlong
  const eye=new T.PerspectiveCamera(cam.fov,1288/864,.1,4500)
  eye.position.fromArray(cam.eye)
  eye.lookAt(...cam.aim)
  eye.updateMatrixWorld()
  const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
  const front=pots.find(p=>p.side===1&&p.r===1.78)!.cycad
  palms({m,detail:true},[front])
  const root=m.build('cycad')
  const leaf=root.getObjectByName('羽状叶') as T.InstancedMesh
  const verts=leaf.geometry.getAttribute('position')
  let top=Infinity,left=Infinity,right=-Infinity
  const matrix=new T.Matrix4(),p=new T.Vector3()
  for(let i=0;i<leaf.count;i++){
    leaf.getMatrixAt(i,matrix)
    for(let j=0;j<verts.count;j++){
      p.fromBufferAttribute(verts,j).applyMatrix4(matrix)
      assert.ok(p.y>=front.root[1])
      p.project(eye)
      const x=(1+p.x)*644
      top=Math.min(top,(1-p.y)*432)
      left=Math.min(left,x)
      right=Math.max(right,x)
    }
  }
  console.log('Cycad left, tip, right', [left,top,right].map(Math.round))
  assert.ok(Math.abs(top-670)<25&&Math.abs(left-463)<39&&Math.abs(right-934)<58)
  release(root)
}

function canopy(root:T.Group,near:boolean){
  const leaf=root.getObjectByName('羽状叶') as T.Mesh
  const n=leaf instanceof T.InstancedMesh?leaf.count:1
  const verts=leaf.geometry.getAttribute('position')
  const m=new T.Matrix4(),p=new T.Vector3()
  let wall=Infinity,clearance=Infinity
  for(let i=0;i<n;i++){
    if(leaf instanceof T.InstancedMesh)leaf.getMatrixAt(i,m)
    for(let j=0;j<verts.count;j++){
      p.fromBufferAttribute(verts,j).applyMatrix4(m)
      const [u,v]=lawFront.local([p.x,p.z])
      assert.ok(u>32.4&&u<42.5)
      wall=Math.min(v-.75,wall)
      if(v>1.585)clearance=Math.min(clearance,p.y-lawHeight(p.x,p.z))
    }
  }
  console.log('Law ramp',near?'near':'far','leaves, clearance over paving / from wall',clearance.toFixed(2),wall.toFixed(2))
  assert.ok(clearance>=2.08&&wall>.06)
}

export function checkLaw(data:Campus,ground:Ground){
  const b=data.buildings.find(b=>b.id===spec.id)!
  const w=lawWater(b),a=lawFront
  const {low,high,ledge,flight}=spec
  assert.ok(b.height===high.height&&b.floors===7&&b.evidence.includes('估高'))
  const walls=new OrbitWalls(data)
  photo(w)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  cycad(mat)
  const down=new T.Vector3(0,-1,0)
  const normal=new T.Vector3(-Math.sin(w.yaw),0,-Math.cos(w.yaw))
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const letters:string[]=[]
    m.sign=s=>letters.push(s)
    colleges(m,b,detail)
    assert.equal(letters.join(''),detail?'法学院':'')
    const root=m.build('law')
    root.updateMatrixWorld()
    canopy(root,detail)
    let rays=0
    const hit=(p:Vec,d=down)=>{
      rays++
      const h=new T.Raycaster(new T.Vector3(...p),d,0,25).intersectObject(root,true)[0]
      assert.ok(h,'hole at '+p)
      return h
    }
    const height=(p:Vec)=>hit(p).point.y
    const near=(x:number,y:number,t=.004)=>assert.ok(Math.abs(x-y)<t,x+' vs '+y)
    const back=new T.Vector3(...a.p(0,0,0)).sub(new T.Vector3(...a.p(0,0,1))).normalize()
    for(let i=0;i<6;i++){
      const x=47.16+(i+.5)*(54.03-47.16)/6
      for(const y of [2.16,3.84]){
        const glass=hit(a.p(x,y,1),back)
        assert.equal(glass.object.name,'foyerGlass')
        near(glass.distance,1-spec.porch.glass)
        near(glass.uv!.x,x-50.595)
        near(glass.uv!.y,8*9+3.435)
      }
    }
    for(const x of spec.porch.lamps){
      const lamp=hit(a.p(x,4,spec.porch.depth),new T.Vector3(0,1,0))
      assert.match(lamp.object.name,/^opal/)
      near(lamp.point.y,6.023)
    }
    if(detail)for(const x of [46.67,54.52]){
      const lamp=hit(a.p(x,3.96,1),back)
      assert.match(lamp.object.name,/^opal/)
      near(lamp.distance,1.805)
    }
    for(const s of [low,high]){
      const span=s.last-s.first,n=s===high?4:3,base=4.95
      const floor=((n===4?20.56:16.44)-base)/n
      const mid=(s.left+s.right)/2
      near(height(w.p(mid,40,-spec.ridgeDepth)),s.ridge)
      assert(!walls.clear(w.p(mid,s.ridge-.275,-spec.ridgeDepth)))
      assert(walls.clear(w.p(mid,s.ridge+.95,-spec.ridgeDepth)))
      const both=[-spec.back+.71,s.over-.71]
      for(const v of both){
        near(height(w.p(mid,40,v)),s.height+.24,.19)
        assert(!walls.clear(w.p(mid,s.height,v)))
        assert(walls.clear(w.p(mid,s.height+2.4,v)))
      }
      for(let i=0;i<6;i++){
        const x=s.first+(i+.5)*span/6
        for(let j=0;j<n;j++)for(const d of [-1,1]){
          const y=base+(j+.46)*floor
          const p=hit(w.p(x+d*1.63,y,6),normal)
          assert.match(p.object.name,/^(?:glass|lit)/)
          near(p.distance,6-.196)
          const pier=hit(w.p(x,y,6),normal)
          assert.ok(p.distance-pier.distance>.26)
        }
      }
    }
    near(height(w.p(94,26,ledge.over-.72)),ledge.height+.096)
    near(height(w.p(135,40,-2)),spec.tower.height+.071)
    assert(!walls.clear(w.p(102,ledge.height,ledge.over-.1)))
    assert(walls.clear(w.p(102,ledge.height+1.35,ledge.over-.1)))
    for(const [j,t] of lawTreads.entries()){
      const delta=(flight.outside-flight.inner)/flight.count
      const turn=(flight.turn-flight.right)/flight.count
      for(const [u,v] of [[50,t.outer-delta*.5],[t.end-turn*.5,1.11],[t.end-turn*.5,t.outer-delta*.5]]){
        near(height(a.p(u,4.4,v)),t.top,.018)
        const pavement=ground.at(...a.q(u,v))
        assert.ok(pavement!==null)
        near(t.top,pavement,flight.rise/flight.count+.001)
      }
      if(j)near(lawTreads[j-1].base,t.top)
    }
    for(const u of [31,34,37,39,42]){
      const v=ground.at(...a.q(u,2))
      assert.ok(v!==null)
      near(height(a.p(u,3.2,2)),v,.036)
    }
    release(root)
    console.log('Law',detail?'near':'far',rays,'rays, 84 window openings, 3 stair directions')
  }
  mat.dispose()
  for(const {origin,yaw,level} of lawCycles){
    const {q}=frame(origin,yaw)
    for(const [x,z] of [[0,-.527],[0,.527],[-.194,-.144]]){
      const p=q(x,z)
      const top=data.areas.find(a=>(a.layer==='curb'||a.layer==='plaza')&&inside(p,a.plan))
      assert.ok(top&&level===pavingLevel[top.layer as keyof typeof pavingLevel])
      assert.equal(ground.at(...p),null)
    }
  }
  const routes:Point[][]=[
    [[50.56,8],[50.56,-1.95]],
    [[66,1.135],[58.8,1.135],[50.56,1.135],[50.56,-1.95]],
    [[29.4,2.17],[43.82,2.17],[43.82,.876],[50.56,.876],[50.56,-1.95]]
  ]
  const move=(p:Point,q:Point)=>ground.move(p,q[0]-p[0],q[1]-p[1])
  for(const path of routes)for(const route of [path,path.slice().reverse()]){
    let x=a.q(...route[0])
    for(const uv of route.slice(1)){
      const target=a.q(...uv)
      x=move(x,target)
      assert.ok(Math.hypot(x[0]-target[0],x[1]-target[1])<.001,'blocked at '+a.local(x))
    }
  }
  for(const v of [1.15,3.13]){
    assert.equal(ground.at(...a.q(31,v)),null)
    const rib=move(a.q(31,2.15),a.q(31,v===1.15?.5:4))
    const clearance=Math.abs(a.local(rib)[1]-v)
    assert.ok(clearance>.34&&clearance<.36)
  }
  const stop=move(a.q(50,6),a.q(50,-6))
  const [,v]=a.local(stop)
  assert.ok(v> -2.19&&v< -2.1)
  assert.equal(ground.at(...a.q(50,-2.55)),null)
  for(const x of [22,76,85,101,136]){
    assert.equal(ground.at(...w.q(x,.57)),null)
    assert.notEqual(ground.at(...w.q(x,1.25)),null)
  }
}
