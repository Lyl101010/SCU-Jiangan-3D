import assert from 'node:assert/strict'
import * as T from 'three'
import {Batch,release} from '../src/model/batch'
import {frame} from '../src/model/api'
import {wenxiang} from '../src/model/wenxiang'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'
import type {Campus,Vec} from '../src/core/types'
import {views} from '../src/core/views'
import obs from '../data/wenxiang-study.json'
import {tall} from '../data/wenxiang.json'

/** Fix the cameras before comparing the model. The browser is level.
 * Small residuals remain where the panorama had a slight roll. */
function compare(name:keyof typeof views,points:Vec[],pixels:number[][],bound:number){
  const v=views[name]
  const cam=new T.PerspectiveCamera(v.fov,1288/864,.1,4600)
  cam.position.fromArray(v.eye)
  cam.lookAt(...v.aim)
  cam.updateMatrixWorld()
  const err=points.map((x,i)=>{
    const p=new T.Vector3(...x).project(cam)
    return Math.hypot((1+p.x)*644-pixels[i][0],(1-p.y)*432-pixels[i][1])
  })
  const max=Math.max(...err)
  console.log(name,err.length,'marks, mean/max px',(err.reduce((a,b)=>a+b)/err.length).toFixed(2),max.toFixed(2))
  assert.ok(max<bound)
}

export function checkWenWater(data:Campus,ground:Ground){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const walls=new OrbitWalls(data)
  const b=data.buildings.find(b=>b.id===tall.id)!
  const [,start,end]=b.plan[0]
  const yaw=Math.atan2(start[1]-end[1],end[0]-start[0])
  const {p,q}=frame(start,yaw)
  const {first,last,left,right,over,height:h,ledge,tower}=tall
  assert.ok(b.floors===7&&b.height===h)
  const piers=Array.from({length:7},(_,i)=>p(first+(last-first)*i/6,20.87,.728))
  compare('wenBridge',piers,obs.columns.double,7)
  compare('wenJoin',piers.slice(0,5),obs.columns.gateDouble,17)
  compare('wenBridge',[
    p(0,tower.height,.516),p(tower.width,tower.height,.516),
    p(left,h+.1,over),p(right,h+.1,over),
    p(ledge.left,ledge.height+.08,ledge.over),p(ledge.right,ledge.height+.08,ledge.over)
  ],[...obs.double.frame,...obs.double.eaves,...obs.double.lower],16)
  const down=new T.Vector3(0,-1,0)
  const forward=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw))
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const text:string[]=[]
    m.sign=name=>text.push(name)
    wenxiang(m,b,detail)
    assert.equal(text.join('').replaceAll('\n',''),detail?'文学院':'')
    const root=m.build('wen')
    root.updateMatrixWorld()
    let count=0
    const hit=(x:number,y:number,v:number,n=down)=>{
      const a=new T.Raycaster(new T.Vector3(...p(x,y,v)),n,0,30).intersectObject(root,true)[0]
      assert(a,'missing surface at '+[x,y,v])
      count++
      return a
    }
    const near=(x:number,y:number,d=.006)=>assert.ok(Math.abs(x-y)<d,x+' vs '+y)
    const above=(x:number,z:number,y:number,error=.006)=>{
      near(hit(x,42,z).point.y,y,error)
      assert.ok(!walls.clear(p(x,y-.12,z))&&walls.clear(p(x,y+1.81,z)))
    }
    above(3,-4,tower.height+.071)
    above(31,-tall.ridgeDepth,tall.ridge)
    above(33,over-.32,h+.03,.09)
    near(hit(30,27,ledge.over-.32).point.y,ledge.height+.176)
    near(hit(30,27,ledge.over-.86).point.y,ledge.height+.096)
    assert(!walls.clear(p(30,ledge.height,ledge.over-.32)))
    assert(walls.clear(p(30,ledge.height+1.41,ledge.over-.32)))
    for(let i=0;i<6;i++){
      const x=first+(i+.5)*(last-first)/6
      assert.equal(ground.at(...q(x,.57)),null)
      assert.notEqual(ground.at(...q(x,1.18)),null)
      for(let j=0;j<4;j++){
        const y=4.95+(20.56-4.95)*(j+.46)/4
        const pier=hit(x,y,6,forward)
        for(const d of [-1,1]){
          const win=hit(x+1.63*d,y,6,forward)
          near(win.distance,6-.196)
          assert.match(win.object.name,/^(glass|lit)/)
          assert.ok(win.distance-pier.distance>.25)
        }
      }
    }
    release(root)
    console.log('Wen double eave',detail?'near':'far',count,'rays, 48 upper windows')
  }
  mat.dispose()
}
