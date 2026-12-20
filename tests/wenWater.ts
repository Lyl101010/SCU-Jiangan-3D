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
import outer from '../data/wenxiang-return.json'
import obs from '../data/wenxiang-study.json'
import {wenDoor} from '../src/model/wenWater'
import sideStudy from '../data/wenxiang-side.json'
import {tall,short,side as third} from '../data/wenxiang.json'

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
  for(const part of [tall,short])checkWing(data,ground,part)
  checkSide(data,ground)
}

function checkWing(data:Campus,ground:Ground,part:typeof tall|typeof short){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const walls=new OrbitWalls(data)
  const b=data.buildings.find(b=>b.id===part.id)!
  const [,start,end]=b.plan[0]
  const yaw=Math.atan2(start[1]-end[1],end[0]-start[0])
  const {p,q,local}=frame(start,yaw)
  const {first,last,left,right,over,height:h}=part
  const single='glass' in part
  const shift=single?part.front:0
  const base=single?part.base:0
  assert.ok(b.floors===(single?6:7)&&b.height===h)
  const piers=Array.from({length:7},(_,i)=>p(first+(last-first)*i/6,20.87,.728+shift))
  if(single){
    const {glass:g,entry}=part
    const eaves=[left,right].map(u=>p(u,h+.26,over))
    const corners=[g.right,g.left].map(x=>p(x,g.height,g.lip))
    const marks=[eaves[1],...corners,p(wenDoor(),.099,base+.71)]
    const end=g.right-.691,skin=g.lip-.757,back=g.lip-g.depth
    // The top corner fixes the comparison origin. The rear extent, the
    // beam thickness and the visible corner joints are checked separately.
    const sidePoints=[
      p(g.right,g.height,back),p(g.right,g.beam,g.lip),p(g.right,g.beam,back),
      p(end,g.beam,skin),p(g.left+1.35,g.beam,skin),p(g.right-1.18,g.sill,g.lip),
      p(g.right,g.sill,skin),p(end+.38,g.rail,back+1.06),
      p(g.right,g.sill,-g.clad),p(end+.38,g.rail,skin),
    ]
    compare('wenReturn',sidePoints,outer.recess.return.slice(1),12)
    compare('wenApproach',sidePoints,outer.recess.curbRight.slice(1),9)
    compare('wenBridge',piers,obs.columns.single,11)
    compare('wenBridge',[...eaves,...corners],[...obs.single.eaves,...obs.single.glass],9)
    compare('wenCorner',marks,obs.single.outer,34)
    compare('wenGate',marks,obs.single.wing,43)
    // Walk three strips of paving all the way to the door. Approaches
    // begin on the asphalt, cross the joining path, then reverse.
    const c=wenDoor()
    for(const dx of [-1.72,0,1.72]){
      for(let j=0;j<107;j++){
        const v=1.44+j*.1,y=ground.at(...q(c+dx,v))
        assert.ok(y!==null&&y>.034&&y<.1)
        if(v<9.12)assert.equal(y,.075)
      }
      const start=q(c+dx,entry.reach),end=q(c,1.42)
      const du=end[0]-start[0],dv=end[1]-start[1]
      let pos=start
      for(let i=0;i<100;i++)pos=ground.move(pos,du/100,dv/100)
      assert.ok(Math.hypot(pos[0]-end[0],pos[1]-end[1])<.01)
      const stop=ground.move(pos,-Math.sin(yaw)*2,-Math.cos(yaw)*2)
      const [u,v]=local(stop)
      assert.ok(Math.abs(u-c)<.005&&v>1.31&&v<1.334)
      pos=ground.move(stop,start[0]-stop[0],start[1]-stop[1])
      assert.ok(Math.hypot(pos[0]-start[0],pos[1]-start[1])<.01)
    }
  }else{
    const {ledge,tower}=part
    compare('wenBridge',piers,obs.columns.double,7)
    compare('wenJoin',piers.slice(0,5),obs.columns.gateDouble,17)
    compare('wenBridge',[
      p(0,tower.height,.516),p(tower.width,tower.height,.516),
      p(left,h+.1,over),p(right,h+.1,over),
      p(ledge.left,ledge.height+.08,ledge.over),p(ledge.right,ledge.height+.08,ledge.over)
    ],[...obs.double.frame,...obs.double.eaves,...obs.double.lower],16)
  }
  const down=new T.Vector3(0,-1,0)
  const forward=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw))
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const text:string[]=[]
    m.sign=name=>text.push(name)
    wenxiang(m,b,detail)
    assert.equal(text.join('').replaceAll('\n',''),detail&&!single?'文学院':'')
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
    above(31,-part.ridgeDepth,part.ridge)
    above(33,over-.32,h+.03,.09)
    if(single){
      const {glass:g}=part
      above(51,1.77,g.height+.036)
      above(55.85,1.72,g.height+.036)
      const side=new T.Vector3(-Math.cos(yaw),0,Math.sin(yaw))
      const end=g.right-.691
      for(const v of [-1.41,-3.4,-5.28,-6.86,-8.43,-10.35,-12.14]){
        above(55.87,v,g.height+.036)
        const lintel=hit(64,21,v,side)
        near(lintel.distance,64-g.right)
        const glass=hit(64,19.51,v,side)
        assert.match(glass.object.name,/^glass/)
        near(glass.distance,64-end-.021)
        const lowerPane=hit(64,17.71,v,side)
        assert.match(lowerPane.object.name,/^glass/)
        near(lowerPane.distance,64-end-.286)
        const lower=hit(64,14.54,v,side)
        assert.match(lower.object.name,v> -g.clad?/^brick/:/^glass/)
        near(lower.distance,64-(v> -g.clad?g.right:g.right-1.076))
      }
      const bar=-g.clad+(g.lip-g.depth+1.06+g.clad)*7/8
      const mullion=hit(64,14.54,bar,side)
      assert.match(mullion.object.name,detail?/^metal/:/^glass/)
      const east=frame(b.plan[0][2],yaw+Math.PI/2)
      for(let z=.06;z<17.9;z+=.16){
        assert.equal(ground.at(...east.q(z,.24)),null,'bottom edge')
        assert.notEqual(ground.at(...east.q(z,1.82)),null,'walk below coping')
      }
      for(const x of [50.16,50.82,52.38,53.62,54.18]){
        const pane=hit(x,11.31,7,forward)
        assert.match(pane.object.name,/^glass/)
        near(pane.distance,7-(g.lip-.757))
      }
      for(const d of [-1,1]){
        const center=wenDoor()+d*.444
        near(hit(center,1.36,6,forward).distance,6-(base+.256))
        near(hit(center,3.23,6,forward).distance,6-(base+(detail?.297:.276)))
      }
    }else{
      const {tower,ledge}=part
      above(3,-4,tower.height+.071)
      near(hit(30,27,ledge.over-.32).point.y,ledge.height+.176)
      near(hit(30,27,ledge.over-.86).point.y,ledge.height+.096)
      assert(!walls.clear(p(30,ledge.height,ledge.over-.32)))
      assert(walls.clear(p(30,ledge.height+1.41,ledge.over-.32)))
    }
    for(let i=0;i<6;i++){
      const x=first+(i+.5)*(last-first)/6
      assert.equal(ground.at(...q(x,.57+base)),null)
      assert.notEqual(ground.at(...q(x,1.18+base)),null)
      for(let j=0;j<4;j++){
        const y=4.95+(20.56-4.95)*(j+.46)/4
        const pier=hit(x,y,6,forward)
        for(const d of [-1,1]){
          const win=hit(x+1.63*d,y,6,forward)
          near(win.distance,6-.196-shift)
          assert.match(win.object.name,/^(glass|lit)/)
          assert.ok(win.distance-pier.distance>.25)
        }
      }
    }
    release(root)
    console.log(single?'Wen single eave':'Wen double eave',detail?'near':'far',count,'rays, 48 upper windows')
  }
  mat.dispose()
}

function checkSide(data:Campus,ground:Ground){
  const b=data.buildings.find(b=>b.id===third.id)!
  const [,,a,c]=b.plan[0]
  const yaw=Math.atan2(a[1]-c[1],c[0]-a[0])
  const {p,q}=frame(a,yaw)
  const {first,last,wall,height:h,ridge,over,left,right,ridgeDepth,setback}=third
  const ticks=Array.from({length:11},(_,i)=>first+(last-first)*i/10)
  const anchors=[
    p(left+setback-.41,ridge,-ridgeDepth),p(left,h,over),p(left-.46,h+.26,over),
    p(right,h,over),p(right+.46,h+.26,over),
    p(first,h-.45,.72),p(last,h-.45,.72),
    ...[first,last,...ticks.slice(1,-1)].map(u=>p(u,wall+.26,.79))
  ]
  assert.ok(b.floors===5&&b.height===h)
  compare('wenOuter',anchors,sideStudy.observations.return,18)
  compare('wenSide',anchors,sideStudy.observations.curbRight,18)
  // The nearest eave was clipped on approach. Check the whole cornice
  // and the two ends of the foot of the wall on the review cameras.
  for(const name of ['wenRoad','wenRow']){
    const v=views[name]
    const cam=new T.PerspectiveCamera(v.fov,1.5,.1,4600)
    cam.position.fromArray(v.eye)
    cam.lookAt(...v.aim)
    cam.updateMatrixWorld()
    for(const pt of [...anchors,p(0,0,.68),p(44,0,.68)]){
      const {x,y,z}=new T.Vector3(...pt).project(cam)
      assert.ok(z<1&&Math.abs(x)<.94&&Math.abs(y)<.9,name+' clips the elevation')
    }
  }

  const walls=new OrbitWalls(data)
  for(let x=.07;x<43.94;x+=.16){
    assert.equal(ground.at(...q(x,.61)),null)
    assert.notEqual(ground.at(...q(x,1.34)),null)
    assert(!walls.clear(p(x,h-.32,over-.14)))
    assert(walls.clear(p(x,h+2.36,over-.14)))
  }
  for(const z of [1.12,1.54]){
    const ends=[q(.16,z),q(43.83,z)]
    for(let j=0;j<2;j++){
      const start=ends[j],end=ends[1-j]
      const result=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert.ok(Math.hypot(result[0]-end[0],result[1]-end[1])<.001)
    }
  }

  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const down=new T.Vector3(0,-1,0)
  const forward=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw))
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    m.sign=()=>assert.fail('unverified sign')
    wenxiang(m,b,detail)
    const root=m.build('wenSide')
    root.updateMatrixWorld()
    let count=0
    function cast(x:number,y:number,z:number,d=forward){
      const hit=new T.Raycaster(new T.Vector3(...p(x,y,z)),d,0,28).intersectObject(root,true)[0]
      assert(hit,'third wing opening '+[x,y,z])
      count++
      return hit
    }
    for(let i=0;i<10;i++){
      const x=(ticks[i]+ticks[i+1])/2
      const upper=cast(x+.51,19.54,5)
      assert.match(upper.object.name,/^(glass|lit|darkGlass)/)
      const red=cast(x,20.797,5)
      assert.ok(upper.distance-red.distance>.25)
      assert.ok(upper.distance-cast(ticks[i],19.54,5).distance>.5)
      for(let j=0;j<3;j++){
        const u=ticks[i]+(i%2===0?2.64:1.64)
        const y=4.95+(wall-4.95)*(j+.45)/3
        const win=cast(u,y,5)
        assert.match(win.object.name,/^(glass|lit)/)
        assert.ok(Math.abs(win.distance-4.804)<.006)
        assert.ok(win.distance-cast(ticks[i-(i%2)],y,5).distance>.31)
      }
      assert.ok(Math.abs(cast(x,36,-ridgeDepth,down).point.y-ridge)<.003)
      const span=.26/(over+ridgeDepth)
      const top=h+span*(ridge-.21-h)*(.91+.09/(detail?8:3))
      assert.ok(Math.abs(cast(x,36,over-.26,down).point.y-top)<.002)
      assert.ok(!walls.clear(p(x,ridge-.06,-ridgeDepth)))
      assert.ok(walls.clear(p(x,ridge+1.6,-ridgeDepth)))
    }
    release(root)
    console.log('Wen side',detail?'near':'far',count,'rays, 10 screens, 30 windows')
  }
  mat.dispose()
}
