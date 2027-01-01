/**
 * CPU-only probe for scripts/geo/landings.py. It constructs no WebGL context
 * and writes no files. The controller methods, collision index and current
 * geometry generators come from the application under test.
 */
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {Navigator} from '../src/navigation/controller'
import {Ground, eyeLevel} from '../src/navigation/ground'
import {catalog, walkPoint, popular, stops, type Place} from '../src/navigation/places'
import {views} from '../src/core/views'
import type {Campus, Point, Polygon} from '../src/core/types'
import {broadFace, facadeDetail} from '../src/model/facade'
import {frame} from '../src/model/api'
import {Batch} from '../src/model/batch'
import {bridgeFrame, eastGate, longBridge} from '../src/model/axial'
import {plots, corners} from '../src/model/bridgeBeds'
import {eastEntry} from '../src/model/eastEntry'
import {archTree,archDistance} from '../src/model/archGardenPlan'
import {eastTree} from '../src/model/eastCourtPlan'
import {gateGarden} from '../src/model/gateGarden'
import {hillGarden} from '../src/model/hillGarden'
import {riverBulbs,riverside} from '../src/model/riverGarden'
import {riverSite,along} from '../src/model/riverPlan'
import {causewayBlocks} from '../src/model/canalGardenPlan'
import {canalGarden} from '../src/model/canalGarden'
import {canalSite} from '../src/model/canalPlan'
import {canalSurfaces} from '../src/model/canalSurface'
import {riverMeshes} from '../src/model/riverSurface'
import {bankGeometry} from '../src/model/bankSurface'
import {shoreline,shoreSlopes} from '../src/model/shore'
import {publicPlaces} from '../src/model/landscape'
import {library} from '../src/model/library'
import {qiming, mingyuan} from '../src/model/teaching'
import {teachingWing} from '../src/model/wings'
import {northOffice} from '../src/model/northOffice'
import {northwestLab} from '../src/model/northwestLabs'
import {northwestRow} from '../src/model/northwestRows'
import {eastService} from '../src/model/eastServices'
import {lowRoof} from '../src/model/lowRoofs'
import {qizhi, shuiming, shuimingArc} from '../src/model/labs'
import {hanya} from '../src/model/hanya'
import { arena } from '../src/model/arena'
import { aquatic } from '../src/model/aquatic'
import {canteen} from '../src/model/commons'
import {colleges} from '../src/model/colleges'
import {residence} from '../src/model/residence'
import {family} from '../src/model/registry'
import {southBlock} from '../src/model/south'
import {market} from '../src/model/market'
import {courts} from '../src/model/courts'
import {broadHeight,broadView,lakeCoverage,lakeView,lakeWidth} from '../src/world/libraryGrove'
import {plantRoots,crownScale} from '../src/world/planting'
import { research } from '../src/model/research'
import { workshop } from '../src/model/workshops'
import { artsCenter } from '../src/model/artsCenter'
import { mechanics } from '../src/model/mechanics'
import { energy } from '../src/model/energy'
import { mailSite } from '../src/model/mail'
import { westCourt } from '../src/model/westCourts'
import { northHall } from '../src/model/northHalls'
import { recreation } from '../src/model/recreation'
import { eastSite } from '../src/model/eastSites'
import { hydraulics } from '../src/model/hydraulics'
import { westHall } from '../src/model/westHalls'
import {eastResidence} from '../src/model/eastResidences'
import {southLiving} from '../src/model/southLiving'
import {wenxiang} from '../src/model/wenxiang'
import {serviceBlock} from '../src/model/services'
import {wayfinding} from '../src/model/wayfinding'
import {knowledgePlaza} from '../src/model/plaza'
import type {Materials} from '../src/world/materials'

type Settings={
  routes?:Record<string,Point[]>
  overrides?:Record<string,Partial<Pick<Place,'look'|'walk'>>>
  rays?:boolean
  foliage?:{leaves:Alpha,trees:Alpha,lake:Alpha}
}
type Alpha={w:number,h:number,bits:string}
const options:Settings=(globalThis as {landings?:Settings}).landings??{}
const load=(name:string)=>JSON.parse(readFileSync('public/data/'+name+'.json','utf8'))
const data:Campus=load('layout')
const trees=load('canopy')
const plantBase=plantRoots(data)
const ground=new Ground(data,[trees])
const places=catalog(data).map(p=>({...p,...options.overrides?.[p.id]}))
const dist=([x,z]:Point,[u,v]:Point)=>Math.hypot(x-u,z-v)

// Walk() and updateWalk() are used directly. The only controls we replace
// are browser-specific orbit, pointer lock and notification integration.
function controller(){
  const nav=Object.create(Navigator.prototype) as Navigator
  Object.defineProperty(nav,'locked',{value:false})
  Object.assign(nav,{
    camera:new T.PerspectiveCamera(69,16/9,.15,5200),ground,mode:'walk',
    orbit:{target:new T.Vector3(),update(){}},keys:new Set(),motion:[0,0],
    lastEye:new T.Vector3(),lastAim:new T.Vector3(),
    heading:0,speed:0,reduced:true,change(){},message(){}
  })
  return nav
}
function measure(p:Place){
  const nav=controller(),want=walkPoint(p),raw=ground.at(...want),nearest=ground.nearest(want)
  if(!nearest||!nav.walk(p))throw Error('No landing for '+p.id)
  const start=nav.position,y=ground.at(...start)
  if(y===null||dist(start,nearest)>1e-5||Math.abs(nav.camera.position.y-y-eyeLevel)>1e-5)
    throw Error('Controller disagrees with Ground at '+p.id)
  const look=p.look??p.point,len=dist(start,look)
  const dx=Math.sin(nav.heading),dz=-Math.cos(nav.heading)
  const end=ground.move(start,dx*4,dz*4,y)
  const forward=(end[0]-start[0])*dx+(end[1]-start[1])*dz
  const side=Math.abs((end[0]-start[0])*dz-(end[1]-start[1])*dx)
  // Use the real key state and acceleration at 20 Hz for 2.45 seconds.
  // This advances just over four metres at the default walking speed.
  const input=nav as unknown as {keys:Set<string>,updateWalk(dt:number):void}
  input.keys.add('KeyW')
  for(let k=0;k<49;k++)input.updateWalk(.05)
  const walked=(nav.position[0]-start[0])*dx+(nav.position[1]-start[1])*dz
  return {id:p.id,name:p.name,rank:p.rank,popular:popular.includes(p.id),stop:stops.includes(p.id),
    block:p.block?.kind,walk:p.walk,point:p.point,face:p.block?broadFace(p.block):undefined,
    want,raw,nearest,start,shift:dist(start,want),y,look,len,dx,dz,forward,side,end,walked,
    pitch:nav.camera.rotation.x}
}
type Landing=ReturnType<typeof measure>

// Verify each proposed escape from start to road with the same micro-steps,
// height limit and wall sliding as the application. The last leg cannot
// succeed merely because the start and end coordinates are individually free.
function replay(paths:Record<string,Point[]>){
  const result:Record<string,{ok:boolean,reach:Point,leg:number,drift:number}>={}
  for(const [id,points] of Object.entries(paths)){
    let reach=points[0],y=ground.at(...reach),drift=0,j=1
    if(y===null)throw Error('Blocked route start '+id)
    for(;j<points.length;j++){
      const [u,v]=points[j]
      const n=Math.max(1,Math.ceil(dist(reach,[u,v])/.95))
      const [x,z]=reach
      for(let i=1;i<=n;i++){
        const goal:Point=[x+(u-x)*i/n,z+(v-z)*i/n]
        reach=ground.move(reach,goal[0]-reach[0],goal[1]-reach[1],y)
        drift=Math.max(drift,dist(goal,reach))
        const next=ground.at(...reach,y)
        if(next===null){drift=Infinity;break}
        y=next
        if(drift>.02)break
      }
      if(drift>.02)break
    }
    result[id]={ok:drift<=.02,reach,leg:j,drift}
  }
  return result
}

// The model only uses this material for geometric ray tests. Text glyphs
// require a canvas and are not opaque walls, so skip them in this process.
const directions=[-.12,-.05,0,.05,.12]
function visibility(rows:Landing[]){
  Batch.prototype.sign=()=>{}
  const neutral=new T.MeshBasicMaterial({side:T.DoubleSide})
  const finish={floor:()=>neutral,use:()=>neutral} as unknown as Materials
  const rays=new T.Raycaster()
  rays.layers.enableAll()
  const samples=rows.map(r=>directions.map(offset=>{
    const a=Math.atan2(r.dx,-r.dz)+offset
    return {r, eye:new T.Vector3(r.start[0],r.y+eyeLevel,r.start[1]),
      aim:new T.Vector3(Math.sin(a),Math.tan(r.pitch),-Math.cos(a)).normalize(),
      far:Math.max(55,Math.min(260,r.len+35)),hit:''}
  }))
  function cast(id:string,node:T.Group){
    node.updateMatrixWorld()
    const box=new T.Box3().setFromObject(node).expandByScalar(.02),p=new T.Vector3()
    if(box.isEmpty())return
    for(const group of samples)for(const ray of group){
      rays.set(ray.eye,ray.aim)
      rays.near=.15;rays.far=ray.far
      if(box.distanceToPoint(ray.eye)>ray.far||!rays.ray.intersectBox(box,p))continue
      const [hit]=rays.intersectObject(node,true)
      if(hit&&hit.distance<ray.far){ray.far=hit.distance;ray.hit=id}
    }
  }
  function add(id:string,draw:(m:Batch)=>void){
    const m=new Batch(finish)
    draw(m)
    cast(id,m.build(id))
  }
  const shops=data.buildings.filter(b=>family(b)==='market')
  const special={library,wings:teachingWing,qiming,mingyuan,arena,aquatic,qizhi,shuiming,'shuiming-arc':shuimingArc,
    hanya,colleges,commons:canteen,'homes-east':residence,'homes-west':residence,
    'research':research,
    'workshops':workshop,
    'arts-center':artsCenter,
    'mechanics':mechanics,
    'energy':energy,
    'mail':mailSite,
    'west-courts':westCourt,
    'north-halls':northHall,
    'recreation':recreation,
    'east-sites':eastSite,
    'hydraulics':hydraulics,
    'west-halls':westHall,
    'north-office':northOffice,
    'northwest-labs':northwestLab,
    'northwest-rows':northwestRow,
    'east-services':eastService,
    'low-roofs':lowRoof,
    'east-residences':eastResidence,wenxiang,'south-living':southLiving,scupi:southBlock,idmr:southBlock,clinic:serviceBlock,tennis:serviceBlock}
  for(const b of data.buildings){
    const kind=family(b)
    if(kind==='market')continue
    if(kind!=='facade')add(b.id,m=>special[kind](m,b,true))
    else{
      // Generic blocks have vertical exterior walls with holes and a roof.
      // Keep the footprint and the near facade geometry without a texture atlas.
      add(b.id,m=>m.prism(b.plan,0,b.height,0))
      cast(b.id,facadeDetail([b],finish))
    }
  }
  add('market',m=>market(m,shops,true))
  add('east',m=>{eastGate(m,true);gateGarden(m,true)})
  add('east-entrance',m=>eastEntry({m,detail:true}))
  add('long',m=>longBridge(m,true))
  for(const k of ['south','youth','white','canal'] as const)
    add(k,m=>publicPlaces(m,data,true,k))
  for(const k of ['library','island','canal','quay'] as const)
    add('shore-'+k,m=>shoreline(m,data,true,k))
  for(const s of shoreSlopes(data)){
    const group=new T.Group()
    group.add(new T.Mesh(bankGeometry(s,data.areas),neutral))
    cast('shore-'+s.profile.zone,group)
  }
  for(const block of causewayBlocks)add(block.id,m=>canalGarden({m,detail:true},block))
  const pool=canalSurfaces(data)
  const causeway=new T.Group()
  causeway.add(new T.Mesh(pool.stone.bake(),neutral),new T.Mesh(pool.benches.bake(),neutral))
  cast('causeway',causeway)
  const {stone,lawn}=riverMeshes(data)
  const river=new T.Group()
  river.add(new T.Mesh(lawn.bake(),neutral),new T.Mesh(stone.bake(),neutral))
  cast('river',river)
  add('hill',m=>hillGarden(m,true))
  add('riverside',m=>riverside(m,data,true))
  add('courts',m=>courts(m,data))
  add('plaza',m=>knowledgePlaza(m,data,true))
  add('wayfinding',m=>{for(const cell of load('cells'))wayfinding(m,data,cell)})
  return Object.fromEntries(samples.map((group,i)=>[rows[i].id,
    group.map(ray=>[ray.hit,ray.hit?+ray.far.toFixed(2):null])]))
}

function alphaLookup({w,h,bits}:Alpha) {
  const values=Buffer.from(bits,'base64')
  return (u:number,v:number)=>{
    const x=Math.max(0,Math.min(w-1,Math.floor(u*w)))
    const y=Math.max(0,Math.min(h-1,Math.floor((1-v)*h)))
    const i=y*w+x
    return (values[i>>3]&(128>>(i&7)))!==0
  }
}

// Optional static sightline approximation. Use the current branch geometry
// and the actual cutout thresholds, without wind, mipmaps or billboarding
// toward the sky. The latter only matters for overhead views.
async function treesInView(rows:Landing[],rays:ReturnType<typeof visibility>,angles=directions){
  const {Grove}=await import('../src/world/grove')
  const grove=new Grove({env:{}} as Materials,trees,plantBase)
  await (grove as unknown as {prepare(f:()=>void):Promise<void>}).prepare(()=>{})
  const {leaves,trees:atlas,lake}=options.foliage!
  const leafAlpha=alphaLookup(leaves),cardAlpha=alphaLookup(atlas),lakeAlpha=alphaLookup(lake)
  const cam=new T.PerspectiveCamera(),test=new T.Raycaster()
  test.layers.enableAll()
  const result:Record<string,(null|[string,number])[]>={}
  for(const r of rows){
    const [x,z]=r.start,y=r.y+eyeLevel
    cam.position.set(x,y,z)
    grove.tick(cam,'medium',false,()=>{})
    const range=grove.region.value.w
    if(range<=0)throw Error('Near grove not prepared')
    result[r.id]=angles.map((offset,i)=>{
      const far=Number(rays[r.id][i][1])||Math.max(55,Math.min(260,r.len+35))
      const slope=Math.tan(r.pitch),angle=Math.atan2(r.dx,-r.dz)+offset
      test.set(cam.position,new T.Vector3(Math.sin(angle),slope,-Math.cos(angle)).normalize())
      test.near=.15;test.far=far
      let kind='',distance=far
      for(const hit of test.intersectObject(grove.root,true)){
        const leaf=(hit.object as T.Mesh<T.BufferGeometry,T.ShaderMaterial>).material.defines.LEAF
        if(!leaf||hit.distance>.82&&hit.uv&&leafAlpha(hit.uv.x,hit.uv.y)){
          kind=leaf?'leaf':'trunk';distance=hit.distance;break
        }
      }
      const cap=Math.cos(offset),lateral=Math.tan(offset)
      for(const [tx,tz,h,k] of trees){
        const u=tx-x,v=tz-z,d=u*r.dx+v*r.dz
        if(d<=0||d>=distance||Math.abs(u)>distance+12||Math.abs(v)>distance+12)continue
        const base=plantBase(tx,tz)
        // Use the same near-tree cutoffs as the moving and still forests.
        const factor=archTree(tx,tz)?.tall?archDistance:eastTree(tx,tz)?.distance??1
        if((u*u+v*v+(base+h*.47-y)**2)*factor<range)continue
        const width=h*crownScale(tx,tz)*(k===2?.433:k===3?1.15:k===4?.78:k>=6?1.48:.965)
        const txu=.5+(lateral*d+u*r.dz-v*r.dx)/width,ty=(y-base+d*slope/cap)/h
        if(txu<0||txu>=1||ty<0||ty>=1)continue
        const depth=d*Math.sqrt(1+slope*slope)/cap
        const opaque=(v:number)=>cardAlpha((k%4+txu)/4,(1-Math.floor(k/4)+v)/2)
        const broad=broadView(tx,tz)
        const cover=broad!==undefined?lakeAlpha((broad+txu)/3,ty*broadHeight):
          lakeWidth(tx,tz)?lakeCoverage(txu,ty,v=>lakeAlpha((lakeView(tx,tz)+txu)/4,broadHeight+v*(1-broadHeight))):opaque(ty)
        if(depth<distance&&cover){
          kind='card';distance=depth
        }
      }
      return kind?[kind,+distance.toFixed(2)]:null
    })
  }
  return result
}

// The last sample uses the named shore camera on the terrace. The preceding ones
// follow the actual heading from the selected walk origin.
async function lakeStudy(rows:Landing[]){
  const lake=rows.find(r=>r.id==='r9454822')
  if(!lake)return []
  const angles=[-.24,-.18,-.12,-.06,0,.06,.12,.18,.24]
  const pitches=[-.12,-.06,0,.06,.12,.18,.24]
  const steps=[0,.75,1.5,2.25,3,3.75,4,null]
  const lines:Landing[]=[]
  for(const [i,d] of steps.entries()){
    const {eye,aim}=views.shore
    const start:Point=d===null?[eye[0],eye[2]]:
      [lake.start[0]+d*lake.dx,lake.start[1]+d*lake.dz]
    const look:Point=d===null?[aim[0],aim[2]]:lake.look
    const y=d===null?eye[1]-eyeLevel:ground.at(...start),len=dist(start,look)
    if(y===null||len===0)return []
    const dx=(look[0]-start[0])/len,dz=(look[1]-start[1])/len
    const tilt=d===null?Math.atan2(aim[1]-eye[1],len):lake.pitch
    pitches.forEach((pitch,j)=>lines.push({...lake,id:i+'_'+j,start,y,len,dx,dz,pitch:pitch+tilt}))
  }
  const limits=Object.fromEntries(lines.map(r=>[r.id,angles.map(()=>['',12])]))
  const counts=await treesInView(lines,limits,angles)
  return steps.map((d,i)=>{
    const tests=pitches.map((_,j)=>counts[i+'_'+j])
    const middle=tests.slice(1,4).flatMap(group=>group.slice(3,6))
    const {start,y}=lines[i*pitches.length]
    return {d,start,y,blocked:tests.flat().filter(Boolean).length,central:middle.filter(Boolean).length}
  })
}

// The telephoto camera on the opposite bank can be above dry
// ground yet look through willow branches. Sample the rays separately
// from the wider view of the lake and count only foreground obstacles.
async function northStudy(row:Landing){
  const {eye,aim}=views.libraryNorth
  const start:Point=[eye[0],eye[2]],look:Point=[aim[0],aim[2]]
  const foot=ground.at(...start)
  if(foot===null)throw Error('Unsafe bank at libraryNorth')
  const len=dist(start,look),dx=(look[0]-start[0])/len,dz=(look[1]-start[1])/len
  const angles=[-.12,-.078,-.039,0,.039,.078,.12]
  const rows=[-.052,-.003,.031,.067,.089].map((s,i)=>({
    ...row,id:'north'+i,start,look,len,dx,dz,pitch:Math.atan(s),y:eye[1]-eyeLevel
  }))
  const limits=Object.fromEntries(rows.map(r=>[r.id,angles.map(()=>['',70])]))
  const samples=Object.values(await treesInView(rows,limits,angles)).flat()
  return {height:eye[1]-foot,total:samples.length,blocked:samples.filter(Boolean).length}
}

// Check the opening behind the willow independently of the window fit.
// The 85 m cut-off excludes the more distant foliage across the river.
async function researchStudy(row:Landing){
  const {eye:[x,y,z]}=views.researchPhoto
  const foot=ground.at(x,z)
  if(foot===null)throw Error('Unsafe bank at researchPhoto')
  const start:Point=[x,z],look:Point=[-844,-396],len=dist(start,look)
  const dx=(look[0]-x)/len,dz=(look[1]-z)/len
  const angles=Array.from({length:9},(_,i)=>(i-5)*.036)
  const poses=[.202,.157,.113,.086,.05].map((s,i)=>({
    ...row,id:'research'+i,start,look,len,dx,dz,y:y-eyeLevel,pitch:Math.atan(s*190/len)
  }))
  const limits=Object.fromEntries(poses.map(r=>[r.id,angles.map(()=>['',85])]))
  const samples=Object.values(await treesInView(poses,limits,angles)).flat()
  return {height:y-foot,total:samples.length,blocked:samples.filter(Boolean).length}
}

// Focus on the distant library and both groves from a walkable point.
// A clear trunk collision test alone still allows low willow branches
// to obscure the facade. Keep this independent from camera fitting.
async function summerStudy(row:Landing){
  const {eye:[x,,z],aim:[a,,b]}=views.lakeBend
  const start:Point=[x,z],look:Point=[a,b],len=dist(start,look)
  const y=ground.at(x,z)
  if(y===null)throw Error('Unsafe lakeBend starting point')
  const angles=Array.from({length:35},(_,i)=>.56*(i/34-.5))
  const poses=Array.from({length:25},(_,i)=>({
    ...row,id:'bend'+i,start,look,len,y,dx:(a-x)/len,dz:(b-z)/len,pitch:.014*i-.112
  }))
  const limits=Object.fromEntries(poses.map(r=>[r.id,angles.map(()=>['',25])]))
  const rays=await treesInView(poses,limits,angles)
  const hits=Object.values(rays).flat()
  return {start,blocked:hits.filter(Boolean).length,total:hits.length}
}

// Look at two lamp globes from named viewpoints and along the usable
// pavement. Restrict each ray to its own target on the near shore.
async function riverStudy(row:Landing){
  const bulbs=riverBulbs(data),rows:Landing[]=[],limits:Record<string,[string,number][]>={}
  const ray=(id:string,eye:number[],target:number[])=>{
    const start:Point=[eye[0],eye[2]],look:Point=[target[0],target[2]]
    const len=dist(start,look),dx=(look[0]-start[0])/len,dz=(look[1]-start[1])/len
    const pitch=Math.atan2(target[1]-eye[1],len)
    rows.push({...row,id,start,look,len,dx,dz,pitch,y:eye[1]-eyeLevel})
    limits[id]=[['',Math.hypot(len,target[1]-eye[1])]]
  }
  for(const [j,id] of [[1,'riverEntry'],[7,'riverLamp']] as const){
    const eye=views[id].eye,[x,y,z]=bulbs[j]
    const yaw=Math.atan2(x-eye[0],z-eye[2])
    const f=frame([x,z],yaw)
    for(let k=-3;k<=3;k++)for(let h=-2;h<=2;h++)
      ray(id+k+'_'+h,eye,f.p(k*.039,y+h*.04,0))
  }
  for(const {walk,north} of riverSite(data).banks)for(let s=1;s+3<walk.length;s+=2){
    const [x,z]=along(walk,s,4.5).p,[x1,z1]=along(walk,s+3,4.5).p
    ray((north?'N':'S')+s,[x,.825,z],[x1,.825,z1])
  }
  const hits=await treesInView(rows,limits,[0])
  return Object.fromEntries(['riverEntry','riverLamp','N','S'].map(id=>{
    const ids=Object.keys(hits).filter(k=>k.startsWith(id))
    return [id,{total:ids.length,blocked:ids.filter(k=>!!hits[k][0]).length}]
  }))
}

async function inspect(){
  const rows=places.map(measure)
  // Use the actual indexed ground shapes, including the gallery stair walls,
  // sports equipment and the adjusted corner under the lecture hall.
  const cells=(ground as unknown as {cells:Map<number,{kind:string,shape:Polygon}[]>}).cells
  const walls=new Set<Polygon>()
  for(const entries of cells.values())for(const entry of entries)
    if(entry.kind==='building')walls.add(entry.shape)
  // bridgeBlocked() checks these triangles directly before using the
  // spatial grid. Avoid planning through a bed on the way off the plaza.
  for(const bed of plots)
    walls.add([corners(bed).map(([u,v])=>bridgeFrame.q(u,v))])
  const pi=frame([738.5,94.5],Math.atan2(-59,45))
  const bridgeExits:Record<string,Point[]>={}
  for(const r of rows){
    if(r.id==='long'||r.id==='hall'){
      const [u,v]=bridgeFrame.local(r.start)
      if(u>=-379&&u<0&&Math.abs(v)>3.2){
        const side=v>0?8.5:-8.5
        bridgeExits[r.id]=[bridgeFrame.q(u,side),bridgeFrame.q(18,side),
          bridgeFrame.q(26,-3.4),bridgeFrame.q(35,-3.4)]
      }
    }
    if(r.id==='e-south-bridge'&&r.y>1.2)
      bridgeExits[r.id]=[pi.q(38,0)]
  }
  const rays=options.rays?visibility(rows):{}
  const foliage=options.foliage?await treesInView(rows,rays):{}
  const lake=options.foliage?await lakeStudy(rows):[]
  const north=options.foliage?await northStudy(rows[0]):null
  const researchBank=options.foliage?await researchStudy(rows[0]):null
  const summer=options.foliage?await summerStudy(rows[0]):null
  const river=options.foliage?await riverStudy(rows[0]):{}
  const decks=canalSite(data).map(pool=>pool.plan)
  return {rows,walls:[...walls],decks,bridgeExits,rays,foliage,lake,north,researchBank,summer,river}
}
process.stdout.write(JSON.stringify(options.routes?replay(options.routes):await inspect()))
