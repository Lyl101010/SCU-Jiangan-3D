import {strict as assert} from 'node:assert'
import * as T from 'three'
import rail from '../data/mingyuan-rail.json'
import survey from '../data/mingyuan-link.json'
import study from '../data/mingyuan.json'
import {heights,signedWidths} from '../data/mingyuan-court.json'
import {officeCourt,officeProfile} from '../src/model/officeCourt'
import {officeStepCorners} from '../src/model/mingyuanPlaza'
import {Triangles,inside,signedArea} from '../src/core/geometry'
import type {Campus,Point,Vec} from '../src/core/types'
import {frameView,views} from '../src/core/views'
import {shiftLens} from '../src/core/lens'
import {scenicFrame} from '../src/navigation/scenic'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {colleges} from '../src/model/colleges'
import {mingyuan} from '../src/model/teaching'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'

type Part={a:number,b:number,lo:number,hi:number,v:number,w:number,key:string}
const f=frame([113.62,343.66],Math.atan2(-24.45,18.58))
const {q,p}=f
const vector=(xyz:Vec)=>new T.Vector3(...xyz)

// A gallery crop can be adjusted for the UI. The measured photo,
// station and direction of the walk must stay unchanged.
function galleryFrame(width:number,height:number,dock:number){
  const ratio=width/height
  const ref=views.mingyuanPhoto
  const v=scenicFrame('mingyuanPhoto',ratio,height,dock)??ref
  assert.deepEqual(v.eye,ref.eye)
  assert.deepEqual(v.aim,ref.aim)
  const camera=new T.PerspectiveCamera(v.fov,ratio,.13,4700)
  camera.position.fromArray(v.eye)
  camera.lookAt(...v.aim)
  shiftLens(camera,v.shift)
  camera.updateMatrixWorld()
  return (pt:T.Vector3)=>{
    const v=pt.clone().project(camera)
    assert.ok(Math.abs(v.z)<1)
    return [(1+v.x)*width/2,(1-v.y)*height/2]
  }
}
const gallerySizes=[
  [320,1000,23],[320,897,23],[390,844,23],[390,844,57],[412,915,23],
  [360,480,21],[320,568,23],[375,667,23],[768,1024,28],[1024,992,28],
  [568,320,21],[640,360,21],[844,390,42],[740,511,42],[480,390,21],[960,540,44],
]

/** Collect the actual front corners of the generated walls, stair blocks and
 * fasciae. No optimizer or Python runtime is used by the regression test. */
function reprojection(parts:Part[]){
  const head=(b:Part)=>[p(b.a,b.hi,b.w),p(b.b,b.hi,b.w)]
  const base=(b:Part)=>[p(b.a,b.lo,b.w),p(b.b,b.lo,b.w)]
  const span=(u:Part)=>u.b-u.a
  const roof=parts.filter(b=>span(b)>30&&b.w>0).sort((a,b)=>b.hi-a.hi)[0]
  const hall=parts.filter(b=>b.key==='glass'&&b.w>-.15&&span(b)>15)[0]
  const cut=parts.filter(b=>b.a>22&&b.b>29&&b.w>0&&b.hi>22&&b.hi<31&&span(b)>5)
    .sort((a,b)=>a.hi-b.hi)
  const cornice=parts.filter(b=>span(b)>29&&b.w>0&&b.hi>21&&b.hi<24).sort((a,b)=>b.hi-a.hi)[0]
  const bottom=parts.find(b=>b.a>29.8&&b.lo<.01&&b.w>-.01&&b.w<.01)!
  const edge=parts.filter(b=>b.w>0&&b.lo<1.9&&b.lo>1.65&&b.b>30&&span(b)>12)[0]
  const shade=parts.filter(b=>b.w>5.7&&b.hi>6.7&&span(b)>12)[0]
  const doors=parts.filter(b=>b.key==='darkGlass'&&b.w>0&&span(b)>3).sort((a,b)=>a.a-b.a)
  const stairs=parts.filter(b=>b.key==='paving'&&b.v>3.5&&span(b)>13).sort((a,b)=>a.v-b.v)
  const landing=parts.find(b=>b.key==='paving'&&b.a<0&&b.b>15&&b.w>3)!
  assert.equal(stairs.length,11)
  assert.equal(doors.length,2)
  assert.equal(cut.length,2)
  const measured:Record<keyof typeof study.marks,Vec>={
    topLeft:head(roof)[0],topRight:head(roof)[1],
    cutTopInner:head(cut[1])[0],cutTopOuter:head(cut[1])[1],
    cutBaseInner:head(cut[0])[0],cutBaseOuter:head(cut[0])[1],levelSix:head(cornice)[0],
    lobbyTopLeft:head(hall)[0],lobbyTopRight:head(hall)[1],
    lobbyLeft:base(hall)[0],lobbyRight:base(hall)[1],baseRight:head(edge)[1],groundRight:base(bottom)[1],
    canopyLeft:head(shade)[0],canopyRight:head(shade)[1],
    stairFootLeft:base(stairs[10])[0],stairFootRight:base(stairs[10])[1],
    stairHeadLeft:head(landing)[0],stairHeadRight:p(stairs[0].b,stairs[0].hi,stairs[0].v),
    doorOneLeft:head(doors[0])[0],doorOneRight:head(doors[0])[1],
    doorTwoLeft:head(doors[1])[0],doorTwoRight:head(doors[1])[1],
  }
  const corners=officeStepCorners()
  assert.ok(vector(corners[0]).distanceTo(vector(measured.stairFootLeft))<.001)
  assert.ok(vector(corners[1]).distanceTo(vector(measured.stairFootRight))<.001)
  for(const [w,h,dock] of gallerySizes){
    const project=galleryFrame(w,h,dock)
    for(const key of ['topLeft','topRight','cutTopOuter','cutBaseOuter','canopyLeft','canopyRight',
      'stairHeadLeft','stairHeadRight','stairFootRight','doorOneLeft','doorTwoRight'] as const){
      const [x,y]=project(vector(measured[key]))
      const top=h<=560?(w/h>=1.6?15:55):72
      assert.ok(x>.01*w&&x<.99*w&&y>top&&y<h-dock-114,'Mingyuan on screen '+[key,w,h,x,y])
    }
  }
  assert.equal(scenicFrame('mingyuanPhoto',1.6,600),undefined)
  return study.views.map((name,i)=>{
    const v=views[name],[w,h]=study.viewport
    const camera=new T.PerspectiveCamera(v.fov,w/h,.1,800)
    camera.position.fromArray(v.eye)
    camera.lookAt(...v.aim)
    camera.updateMatrixWorld()
    const errors:number[]=[]
    for(const key of Object.keys(measured) as (keyof typeof measured)[]){
      const target=study.marks[key][i]
      if(!target)continue
      const xy=vector(measured[key]).project(camera)
      const distance=Math.hypot(w*.5*(1+xy.x)-target[0],h*.5*(1-xy.y)-target[1])
      assert.ok(distance<14,name+' '+key+' '+distance+' px')
      errors.push(distance)
    }
    assert.equal(errors.length,[22,7,10][i])
    const mean=errors.reduce((a,b)=>a+b,0)/errors.length
    assert.ok(mean<6)
    return mean.toFixed(2)+'/'+Math.max(...errors).toFixed(2)
  })
}

/** Reproject the actual outer face of the modelled steel posts onto the
 * same horizontal scan line at both headings of the panorama. */
function skywayStudy(parts:Part[],scene:T.Group,ground:Ground){
  const [w,h]=survey.viewport,[left,top]=survey.offset
  const posts=parts.filter(b=>b.key==='metal'&&b.a<0&&b.lo>4&&b.hi-b.lo>4&&b.w< -5&&b.w> -7)
    .sort((a,b)=>a.a-b.a)
  assert.equal(posts.length,11)
  const [wall]=parts.filter(b=>b.key==='glass'&&b.b-b.a>20&&b.w< -5)
  assert.ok(wall&&wall.w<posts[0].w&&wall.w>posts[0].v)
  const report:string[]=[]
  for(const mark of survey.views){
    const shot=views[mark.name]
    assert.deepEqual(shot.eye,survey.eye)
    assert.deepEqual(shot.aim,mark.aim)
    assert.equal(shot.fov,survey.fov)
    const eye=new T.PerspectiveCamera(shot.fov,w/h,.1,800)
    eye.position.fromArray(shot.eye)
    eye.lookAt(...shot.aim)
    eye.updateMatrixWorld()
    const dx=mark.postsX.flatMap((x,i)=>{
      if(x===null)return []
      const b=posts[i]
      const pt=(y:number)=>vector(p((b.a+b.b)/2,y,b.w)).project(eye)
      const low=pt(b.lo),high=pt(b.hi)
      const fraction=(1-2*(mark.postsY-top)/h-low.y)/(high.y-low.y)
      assert.ok(fraction>0&&fraction<1)
      return [Math.abs(x-left-w*(low.x+(high.x-low.x)*fraction+1)*.5)]
    })
    const mean=dx.reduce((a,b)=>a+b,0)/dx.length
    assert.ok(mean<1.1&&Math.max(...dx)<2.1,mark.name+' posts '+dx)
    report.push(dx.length+' posts '+mean.toFixed(2)+'/'+Math.max(...dx).toFixed(2)+' px')
  }
  // Probe from the actual pedestrian plane. The soffit must stay clear
  // even at the cross beams, under the entrance and below both edges.
  const ray=new T.Raycaster(),up=new T.Vector3(0,1,0)
  let clearance=Infinity
  for(const post of posts.slice(0,-1))for(const z of [wall.v,wall.w,(wall.v+wall.w)*.5]){
    const x=(post.a+post.b)*.5
    const y=ground.at(...q(x,z))
    assert.notEqual(y,null,'blocked walkway '+x+' '+z)
    ray.set(vector(p(x,y!,z)),up)
    const hit=ray.intersectObject(scene)[0]
    assert.ok(hit&&hit.distance>4&&hit.distance<4.4,'unexpected underside '+hit?.distance)
    clearance=Math.min(clearance,hit.distance)
  }
  console.log('Skyway',report.join(', '),'30 clearances, minimum',clearance.toFixed(3))
}

/** A ray through each row and column of the new contact area must reach
 * the inner wall, not a shade fin or projecting shelf. */
function skywayOpening(root:T.Group){
  const ray=new T.Raycaster()
  const across=vector(p(-21,0,0)).sub(vector(p(-19,0,0))).normalize()
  let checked=0
  for(let i=0;i<=32;i++)for(const y of [4.28,5.276,6.54,8.46]){
    const z=-6.5-3.74*i/32
    ray.set(vector(p(-19,y,z)),across)
    const hit=ray.intersectObject(root)[0]
    assert.ok(hit&&hit.distance>1.55&&hit.distance<2.08,'screen protrudes into skyway at '+[z,y,hit?.distance])
    checked++
  }
  console.log('Skyway to Yiming, clear of fins and shelves',checked)
}

function coveredRail(root:T.Group){
  const [w,h]=survey.viewport,[left,top]=survey.offset
  const cloth=root.getObjectByName('plaster') as T.Mesh
  assert.ok(cloth&&!('isInstancedMesh' in cloth))
  const {position,color}=cloth.geometry.attributes
  const pts:T.Vector3[]=[]
  for(let i=0;i<position.count;i++){
    if(color.getX(i)<.04||color.getX(i)<8*Math.max(color.getY(i),color.getZ(i)))continue
    const v=new T.Vector3().fromBufferAttribute(position,i)
    const [u,z]=f.local([v.x,v.z])
    if(u< -1||u>.3||z< -.2||z>4.1)continue
    assert.ok(v.y>1.91&&v.y<3.04&&u>=-.89&&u<=.08&&z>0&&z<3.71)
    assert.ok(u<-.696||z<.222,'rail trim encroaches on landing')
    pts.push(v)
  }
  assert.ok(pts.length>=40)
  for(const [w,h,dock] of gallerySizes){
    const project=galleryFrame(w,h,dock)
    for(const pt of pts){
      const [x,y]=project(pt)
      assert.ok(x>.018*w&&x<.49*w&&y<h-dock-115,'Hidden red cover '+[w,h,x,y])
    }
  }
  const ray=new T.Raycaster()
  for(const z of [.41,1.22,2.14,3.57])for(const y of [2.32,2.86]){
    const a=vector(p(-.3,y,z)),end=vector(p(-.797,y,z))
    ray.set(a,end.sub(a).normalize())
    ray.far=.50
    const hit=ray.intersectObject(cloth,false)[0]
    assert.ok(hit&&hit.distance>.40&&hit.distance<.45,'rail cover at '+z)
  }
  for(const ref of rail.views){
    const shot=views[ref.name]
    const eye=new T.PerspectiveCamera(shot.fov,w/h,.1,800)
    eye.position.fromArray(shot.eye)
    eye.lookAt(...shot.aim)
    eye.updateMatrixWorld()
    const screen=pts.map(v=>{
      const pos=v.clone().project(eye)
      return [left+(1+pos.x)*w/2,top+(1-pos.y)*h/2]
    })
    const gaps=ref.corners.map(([x,y])=>Math.min(...screen.map(([u,v])=>Math.hypot(x-u,y-v))))
    const x=screen.map(p=>p[0]),y=screen.map(p=>p[1])
    const bounds=[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]
    const delta=bounds.map((v,i)=>v-ref.extent[i])
    console.log(ref.name,'cover bounds shift',delta.map(d=>+d.toFixed(1)),'max corner gap',Math.max(...gaps).toFixed(2))
    assert.ok(delta.every(d=>Math.abs(d)<11))
    assert.ok(Math.max(...gaps)<12)
  }
}

function walk(ground:Ground,scene:T.Group) {
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  const surface=scene.children.filter(el=>['paving','stone','metal-instances'].includes(el.name))
  const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  let worst=0
  for(const x of [.07,5.02,8.16,10.74,12.51]){
    const foot=q(x,9.56),door=q(x,.56)
    let here=foot
    for(const there of [door,foot]){
      const got=ground.move(here,there[0]-here[0],there[1]-here[1])
      assert.ok(dist(got,there)<.001,'blocked '+x)
      here=got
    }
    for(let j=0;j<=148;j++){
      const z=.56+.05*j
      const y=ground.at(...q(x,z))
      assert.ok(y!==null)
      ray.set(vector(p(x,2.22,z)),down)
      ray.far=2.24
      const hit=ray.intersectObjects(surface)[0]
      if(z<7.96)assert.ok(hit,'missing step')
      worst=Math.max(worst,Math.abs((hit?.point.y??.056)-y))
    }
  }
  assert.ok(worst<.108,'walk != steps by '+worst+' m')
  for(const [u,z] of [[-.81,5],[13,7.86],[14,3.66],[15.3,1.2],[14,7],[16.6,8.54],[-5,7.43],[-4.14,8.5]]){
    assert.equal(ground.at(...q(u,z)),null,'walk through rail or garden')
  }
  for(const x of [-14,-10,-6])assert.notEqual(ground.at(...q(x,-6)),null)
  return worst
}

/** Verify the actual holes in the exported courtyard against the actual
 * trunk positions. Walk the transverse and longitudinal paths, including
 * both door aprons. Camera heights are approximate and in metres. */
export function checkOfficeCourt(data:Campus,ground:Ground,trees:[number,number,number,number][]){
  const area=data.areas.find(a=>a.id==='mingyuan-court')!
  const {plan}=area
  assert.equal(area.layer,'plaza')
  assert.equal(plan.length,22)
  const paved=plan.reduce((sum,ring,i)=>sum+(i?-1:1)*Math.abs(signedArea(ring)),0)
  assert(Math.abs(paved-2316.90)<.1)
  const groups=[new Triangles(),new Triangles(),new Triangles()] as const
  officeCourt(plan,...groups)
  const material=new T.MeshBasicMaterial()
  const meshes=groups.map(g=>new T.Mesh(g.bake(),material))
  const ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0),0,1.2)
  const cast=(site:Point,k:number,h:number)=>{
    ray.ray.origin.set(site[0],1,site[1])
    const hits=ray.intersectObjects(meshes)
    assert(hits.length&&hits.every(hit=>hit.object===meshes[k]&&Math.abs(hit.point.y-h)<.001),
      'court surface at '+site)
  }
  const stems=trees.filter(([x,z])=>inside([x,z],[plan[0]]))
  assert.equal(stems.length,21)
  const profiles=stems.map(([x,z,h])=>[h,officeProfile(x,z)])
  assert.deepEqual(profiles,heights.flat().map((h,i)=>[h,signedWidths.flat()[i]]))
  assert.equal(new Set(profiles.map(([h])=>h)).size,stems.length)
  assert.equal(trees.filter(([x,z])=>officeProfile(x,z)!==undefined).length,21)
  assert(!officeProfile(stems[0][0]+.2,stems[0][1]))
  let gap=Infinity,offset=0
  for(const ring of plan.slice(1)){
    const [tree,...extra]=stems.filter(([x,z])=>inside([x,z],[ring]))
    assert(tree&&!extra.length,'expected one tree per well')
    const [x,z,h]=tree
    assert(h>5.3&&h<7)
    const centre:Point=ring.reduce(([a,b],[s,t])=>[a+s/4,b+t/4] as Point,[0,0] as Point)
    offset=Math.max(offset,Math.hypot(x-centre[0],z-centre[1]))
    assert.equal(ground.at(x,z),null,'trunk did not stop a walker')
    cast([x,z],2,.026)
    for(const [a,b] of ring){
      const side=(t:number):Point=>[centre[0]+(a-centre[0])*t,centre[1]+(b-centre[1])*t]
      cast(side(.91),1,.082)
      cast(side(1.11),0,.056)
    }
    for(const other of stems)if(other!==tree)gap=Math.min(gap,Math.hypot(other[0]-x,other[1]-z))
  }
  assert(gap>5.2&&offset<.078)
  let samples=0
  const through=(a:number,b:number,c:number,d:number)=>{
    const start=q(a,b),end=q(c,d)
    const steps=Math.ceil(Math.hypot(c-a,d-b)/.12)
    for(let i=0;i<=steps;i++){
      const here=q(a+(c-a)*i/steps,b+(d-b)*i/steps)
      assert(inside(here,plan),'crossed a tree well '+here)
      assert.equal(ground.at(...here),.07)
      ++samples
    }
    const reach=ground.move(start,end[0]-start[0],end[1]-start[1])
    assert(Math.hypot(end[0]-reach[0],end[1]-reach[1])<.001,'blocked aisle')
  }
  for(const off of [-.5,0,.5]){
    for(const v of [-66,-58.775,-53.375,-43,-34])through(31,v+off,-13.8,v+off)
    for(const u of [-9.4,4.72,11.78,18.82,25.88])through(u+off,-32.7,u+off,-67)
    through(-11+off,-1,-11+off,-36)
  }
  for(const mesh of meshes)mesh.geometry.dispose()
  material.dispose()
  console.log('Office court',paved.toFixed(2),'m², min tree spacing',gap.toFixed(3),'max offset',
    offset.toFixed(3),'m,',samples,'paving samples')
}

function checkOfficeGround(data:Campus,ground:Ground) {
  const apron=data.areas.find(b=>b.id==='mingyuan-apron')!
  const drive=data.areas.find(b=>b.id==='mingyuan-drive')!
  const lane=data.ways.find(b=>b.id==='w604463300')!
  assert.equal(drive.layer,'road')
  assert.equal(apron.layer,'plaza')
  assert.equal(lane.width,8.8)
  // The shader uses positive local v for the warm flecks and finer
  // joints. Only the plaza and its shared drive may enter that branch.
  for(const id of ['mingyuan-court','qizhi-joint','shuiming-apron']){
    const plots=data.areas.filter(a=>a.id===id)
    assert.ok(plots.length>0,id)
    for(const a of plots)for(const ring of a.plan)for(const pt of ring)
      assert.ok(f.local(pt)[1]<0,id+' inside Mingyuan front finish')
  }
  for(const pt of drive.plan[0])assert.ok(f.local(pt)[1]>5,'partial front finish across drive')
  const shared=apron.plan[0].filter(a=>drive.plan[0].some(b=>a[0]===b[0]&&a[1]===b[1]))
  assert.equal(shared.length,2)
  assert.ok(Math.hypot(shared[1][0]-shared[0][0],shared[1][1]-shared[0][1])>44)
  assert.equal(drive.plan.length,1)
  assert.equal(apron.plan.length,1)
  assert.ok(Math.abs(Math.abs(signedArea(drive.plan[0]))-390.36)<.07)
  assert.ok(Math.abs(Math.abs(signedArea(apron.plan[0]))-846.56)<.07)
  for(let u=-11;u<=31;u+=.5)for(let v=10;v<19.74;v+=.3){
    const xz=q(u,v)
    assert.notEqual(inside(xz,drive.plan),inside(xz,apron.plan),'gap or overlap '+xz)
    assert.notEqual(ground.at(...xz),null,'blocked '+xz)
  }
  for(const [u,v] of [[.45,16.67],[5.57,17.13],[2.24,12.4]])assert.ok(inside(q(u,v),drive.plan))
  for(const [x,z,a,b] of data.paint){
    if(Math.max(x,a)<87||Math.min(x,a)>124||Math.max(z,b)<340||Math.min(z,b)>382)continue
    for(let j=0;j<=20;j++)assert.ok(!inside([x+(a-x)*j/20,z+(b-z)*j/20],drive.plan),'paint over stone')
  }
}

export function checkMingyuan(data:Campus,ground:Ground){
  checkOfficeGround(data,ground)
  const building=data.buildings.find(b=>b.id==='w604461376')!
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const detail of [false,true]){
    const model=new Batch({use:()=>material,floor:()=>material} as unknown as Materials)
    const front:Part[]=[]
    let signs=0
    model.sign=()=>{signs++}
    const box=model.box.bind(model)
    model.box=(at,size,c,yaw=0,key='stone')=>{
      if(Math.abs(yaw-Math.atan2(-24.45,18.58))<.001){
        const [x,z]=f.local([at[0],at[2]])
        front.push({a:x-size[0]/2,b:x+size[0]/2,lo:at[1]-size[1]/2,
          hi:at[1]+size[1]/2,v:z-size[2]/2,w:z+size[2]/2,key})
      }
      box(at,size,c,yaw,key)
    }
    mingyuan(model,building,detail)
    const root=model.build(building.id)
    root.updateMatrixWorld(true)
    const shade=root.getObjectByName('skylight') as T.Mesh
    assert.equal(shade.geometry.index?.count,6)
    assert.equal(shade.castShadow,false)
    let triangles=signs*2
    for(const obj of root.children){
      const geo=(obj as T.Mesh).geometry
      triangles+=geo.index!.count/3*(obj instanceof T.InstancedMesh?obj.count:1)
      const n=geo.attributes.normal
      for(let i=0;i<n.count;i++)assert.ok(new T.Vector3().fromBufferAttribute(n,i).lengthSq()>.98,obj.name)
    }
    coveredRail(root)
    skywayStudy(front,root,ground)
    const errors=reprojection(front)
    const off=walk(ground,root)
    console.log('Mingyuan',detail?'near':'far',triangles,'triangles, steps',off.toFixed(3),'m, 39 marks',errors.join(' '),'px')
    release(root)
  }
  material.dispose()
}

export function checkYiming(data:Campus,ground:Ground){
  const b=data.buildings.find(b=>b.id==='w604461377')!
  assert.equal(b.floors,5)
  const s=frame([101.4,326.64],Math.atan2(36.47,49.02))
  const stairs=frame([87.2,307.73],Math.atan2(-18.91,14.2))
  // Before the phone composition the door was at 5% of the width and
  // the foot of the stairs was outside the viewport. Keep both in view.
  for(const aspect of [320/844,390/844,9/16,3/4,1.07]){
    const v=frameView('yimingWalk',aspect)!
    const eye=new T.PerspectiveCamera(v.fov,aspect,.1,1800)
    eye.position.fromArray(v.eye)
    eye.lookAt(...v.aim)
    eye.updateMatrixWorld()
    const project=(point:Vec)=>{
      const q=vector(point).project(eye)
      return [(1+q.x)/2,(1-q.y)/2]
    }
    const [x,y]=project(stairs.p(11.815,2.88,.4))
    assert(x>.34&&x<.52&&y>.54&&y<.67,'Yiming phone door '+[aspect,x,y])
    for(const mark of [stairs.p(11.82,0,6.1),stairs.p(11.82,20.26,.1),s.p(7.3,6.2,.87)]){
      const [a,b]=project(mark)
      assert(a>.14&&a<.96&&b>.17&&b<.74,'Yiming staircase, roof or link '+[aspect,a,b])
    }
  }
  const from=stairs.q(11.81,8.9),top=stairs.q(11.81,.82)
  const end=ground.move(from,top[0]-from[0],top[1]-from[1])
  assert.ok(Math.abs(ground.at(...end)!-1.65)<.02)
  for(const x of [1,4.47,8,17,33,47]){
    assert.equal(ground.at(...s.q(x,.747)),null)
    assert.notEqual(ground.at(...s.q(x,1.53)),null)
  }
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const model=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
  const box=model.box.bind(model)
  const fins:number[]=[],levels:number[]=[]
  model.sign=()=>{}
  model.box=(xyz,size,col,...rest)=>{
    const [x,z]=s.local([xyz[0],xyz[2]])
    if(x>0&&x<3.2&&z>.29&&z<.84&&size[1]>18&&size[0]<.086)fins.push(x)
    if(col===0xece3cf&&z>.33&&z<.63&&x>0&&x<32&&(x-size[0]/2)<.01)
      levels.push(xyz[1]-size[1]/2+.106)
    box(xyz,size,col,...rest)
  }
  colleges(model,b,true)
  assert.equal(levels.length,6)
  let max=0
  const bands=[1.67,5.25,8.83,12.43,16.06,19.73]
  for(const [i,h] of levels.entries())max=Math.max(max,Math.abs(h-bands[i]))
  assert.ok(max<.12,'incorrect shelf position '+max)
  assert.ok(fins.length>=8)
  for(let i=1;i<fins.length;i++)assert.ok(Math.abs(fins[i]-fins[i-1]-.36)<.005)
  const root=model.build(b.id)
  root.updateMatrixWorld(true)
  skywayOpening(root)
  const tri=root.children.reduce((sum,el)=>{
    const mesh=el as T.Mesh
    return sum+mesh.geometry.index!.count/3*(mesh instanceof T.InstancedMesh?mesh.count:1)
  },2)
  console.log('Yiming near',tri,'triangles, six bands, max delta',max.toFixed(3),'m, spacing',(fins[1]-fins[0]).toFixed(3))
  release(root)
  mat.dispose()
}
