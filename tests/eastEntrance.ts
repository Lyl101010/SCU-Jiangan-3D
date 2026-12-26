import assert from 'node:assert/strict'
import * as T from 'three'
import {Batch,release} from '../src/model/batch'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import {directory,search} from '../src/navigation/directory'
import {eastEntry} from '../src/model/eastEntry'
import type {Materials} from '../src/world/materials'
import study from '../data/east-entrance-study.json'
import {compare} from './compare'
import type {Campus,Point,Polygon} from '../src/core/types'
import {inside,signedArea} from '../src/core/geometry'
import type {Ground} from '../src/navigation/ground'
import {gateFrame} from '../src/model/axialPlan'
import site from '../data/east-entrance.json'

const {p,q,local}=gateFrame

/** Sample the exported polygons, including their final centimetre rounding.
 * Keep the sidewalk in view without extending the playable area past OSM. */
export function checkEastApron(data:Campus,ground:Ground){
  const find=(id:string)=>{
    const matches=data.areas.filter(a=>a.id===id)
    assert.equal(matches.length,1,id)
    return matches[0].plan
  }
  const area=(poly:Polygon)=>poly.reduce((n,r,i)=>n+(i?-1:1)*Math.abs(signedArea(r)),0)
  const apron=find('east-entrance'),outside=find('east-sidewalk')
  assert.ok(Math.abs(area(apron)-2256.81)<.06&&Math.abs(area(outside)-296.73)<.06)
  for(let u=-9;u<=9;u+=.5){
    assert.ok(inside(q(u,75.5),apron))
    assert.ok(inside(q(u,77),outside))
    assert.equal(ground.at(...q(u,77)),null)
  }
  const spur=data.ways.find(w=>w.id==='w484339152')!
  const [a,c,d,b]=spur.path.slice(1,5).map(local)
  assert.ok(Math.hypot(c[0],c[1]-64)<.01&&Math.hypot(d[0],d[1]-52)<.01)
  const oldX=a[0]+(b[0]-a[0])*(57-a[1])/(b[1]-a[1])
  assert.equal(ground.at(...q(oldX,57)),null,'archived centreline crosses pavilion')
  assert.ok(Math.hypot(a[0]-4.7,a[1]-87.35)<.02&&Math.hypot(b[0]-6.17,b[1]-45.05)<.02)
  for(const [x,z,u,v] of data.paint){
    const left=local([x,z]),right=local([u,v])
    if(Math.min(left[1],right[1])>82||Math.max(left[1],right[1])<50)continue
    const n=Math.ceil(Math.hypot(x-u,z-v)/.24)
    for(let i=0;i<=n;i++){
      const pt:Point=[x+(u-x)*i/n,z+(v-z)*i/n]
      assert(!inside(pt,apron)&&!inside(pt,outside),'old road marking on entrance')
    }
  }
  let total=0
  const segment=(a:Point,b:Point)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dz)/.13)
    for(let i=0;i<=n;i++){
      const y=ground.at(a[0]+dx*i/n,a[1]+dz*i/n)
      assert.ok(y!==null&&y>.035&&y<.09,'interrupted entrance paving')
      total++
    }
    const end=ground.move(a,dx,dz)
    assert.ok(Math.hypot(end[0]-b[0],end[1]-b[1])<.002,'obstructed entrance')
  }
  // Stay inside the campus boundary at the east end of the shared apron.
  const start=q(c[0]+(a[0]-c[0])*(74-c[1])/(a[1]-c[1]),74)
  const axis=[start,...spur.path.slice(2,5)]
  for(let i=1;i<axis.length;i++){
    segment(axis[i-1],axis[i])
    segment(axis[i],axis[i-1])
  }
  const lane=data.ways.find(w=>w.id==='e-art-lane')!
  assert(lane.side)
  for(let i=1;i<=site.artPath.length+1;i++){
    const a=lane.path[i-1],b=lane.path[i]
    segment(a,b)
    segment(b,a)
  }
  for(let i=0;i<=120;i++)assert.equal(ground.at(...q(0,51+i*.2)),site.paving)
  for(let i=0;i<19;i++)assert.equal(ground.at(...q(0,40+i*.5)),.05)
  segment(q(0,74.98),q(0,-.12))
  segment(q(0,-.12),q(0,74.98))
  checkMarks()
  checkGate(data,ground)
  console.log('East entrance',area(apron).toFixed(2),'m², central walk and art path',total,'paving samples')
}

function checkMarks(){
  const {wall:w,panel,paving,stones,pavilions}=site
  const {post,outer}=panel
  const roof=(k:number,inner:boolean)=>{
    const {side:s,axis:u,near,far,height:h}=pavilions[k]
    const v=inner?near:far,z=v+(inner?post:-post)
    const marks=[p(s*u,h,near),p(s*u,h,far),p(s*outer,h,v),p(s*(u+post),paving,z)]
    if(inner||!k)marks.push(p(s*(outer-post),paving,z))
    if(!inner&&!k)marks.push(p(w.edge,paving,panel.stoneA),p(w.edge,paving,panel.window))
    return marks
  }
  compare('archLookOut',[...roof(0,true),...roof(1,true)],study.pavilion.frame,9,-1.57)
  compare('eastRight',roof(0,false),study.pavilion.rightWing,13,.249)
  compare('eastLeft',roof(1,false),study.pavilion.leftWing,16,1.477)
  const flank=(s:number)=>[p(s*w.turn,w.height,w.front),p(s*w.turn,w.height,w.lip),
    p(s*w.end,w.height,w.lip),...w.bays.flat().map(x=>p(s*x,w.crown,w.face))]
  compare('eastRight',flank(1),study.panels.rightWing,8,.249)
  compare('eastWall',flank(-1),study.panels.leftWall,8,1.282)
  const ball=([x,v]:number[])=>p(x,paving+stones.lift+.315,v)
  compare('eastRight',stones.right.slice(0,5).map(ball),study.stones.rightWing,3,.249)
  compare('eastWall',stones.left.slice(1,5).map(ball),study.stones.leftWall,3,1.282)
  compare('eastStreet',stones.right.slice(4).map(ball),study.stones.returnSide,34,-1.138)
}

function checkGate(data:Campus,ground:Ground){
  const {wall:w,panel,paving,stones,pavilions}=site
  const list=directory(data)
  for(const query of ['东门','东大门','东校门','江安东门'])assert.equal(search(list,query)[0].id,'east-entrance')
  for(const query of ['东门牌坊','仿古校门'])assert.equal(search(list,query)[0].id,'east')
  const walls=new OrbitWalls(data)
  const paths=[0,-4.44,4.44]
  for(const {axis,side:s,near,far} of pavilions){
    const i=axis+panel.post,o=panel.outer-panel.post,center=(i+o)*.5
    paths.push(s*(i+panel.inset+center)*.5,s*(center+o-panel.inset)*.5)
    for(const u of [i-.55,i+panel.inset,center,o-panel.inset,w.edge+.28]){
      assert.equal(ground.at(...q(u*s,(near+far)/2)),null)
      assert.ok(!walls.clear(p(u*s,.66,(near+far)/2)))
    }
  }
  for(const [u,v] of [...stones.right,...stones.left]){
    assert.equal(ground.at(...q(u,v)),null)
    assert.ok(!walls.clear(p(u,.51,v)))
  }
  for(const [u,v] of site.greenery.planters){
    assert.equal(ground.at(...q(u,v)),null)
    assert(!walls.clear(p(u,1.42,v)))
  }
  for(const s of [-1,1])for(const u of [15,20,28,48,56])assert.equal(ground.at(...q(s*u,57.89)),null)
  let total=0
  for(const u of paths){
    for(const offset of [-.13,0,.13]){
      const a=q(u+offset,52),b=q(u+offset,63),dx=b[0]-a[0],dz=b[1]-a[1]
      for(let i=0;i<=110;i++){
        const v=52+i*.1
        assert.equal(ground.at(...q(u+offset,v)),paving,'blocked at '+[u+offset,v])
        assert.ok(walls.clear(p(u+offset,1.71,v)),'orbit at '+[u+offset,v])
        total++
      }
      for(const [from,to,s] of [[a,b,1],[b,a,-1]] as const){
        const end=ground.move(from,s*dx,s*dz)
        assert.ok(Math.hypot(end[0]-to[0],end[1]-to[1])<.002)
      }
    }
  }
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const signs:string[]=[]
    m.sign=name=>signs.push(name)
    eastEntry({m,detail})
    assert.deepEqual(signs,detail?['出校通道','出校通道','进校通道','进校通道']:[])
    const root=m.build('east-entrance')
    root.updateMatrixWorld()
    let count=0
    const hit=(u:number,h:number,v:number,x=0,y=-1,z=0,limit=12)=>{
      count++
      const dir=new T.Vector3(...p(x,y,z)).sub(new T.Vector3(...p(0,0,0)))
      return new T.Raycaster(new T.Vector3(...p(u,h,v)),dir,0,limit).intersectObject(root,true)[0]
    }
    const near=(x:number,y:number)=>assert.ok(Math.abs(x-y)<.006,x+' vs '+y)
    for(const u of paths)assert(!hit(u,1.68,63,0,0,-1,11))
    for(const d of pavilions){
      const s=d.side
      for(const u of [d.axis+.056,(d.axis+panel.outer)/2,panel.outer-.134])
        for(const v of [d.near+.052,d.far-.052])near(hit(u*s,7,v).point.y,d.height)
      assert(!walls.clear(p(8*s,d.height-.07,57)))
      for(const [l,r] of w.bays){
        for(const u of [l+.17,r-.17,(l+r)*.5])near(hit(s*u,7,w.face-.18).point.y,w.crown)
        for(const u of [l+.18,(l+r)*.5,r-.18]){
          const x=hit(s*u,2.4,63,0,0,-1)
          near(local([x.point.x,x.point.z])[1],w.face-(u===(l+r)*.5?w.recess:0))
        }
      }
    }
    for(const [u,v] of [...stones.left,...stones.right])
      near(hit(u,1.83,v).point.y,paving+stones.lift+.611)
    for(const [u,v] of site.greenery.planters){
      const y=hit(u,3.5,v).point.y
      assert(y>1.64&&y<1.92)
    }
    console.log('Outer gate',detail?'near':'far',count,'rays,',total,'open samples')
    release(root)
    mat.dispose()
  }
}
