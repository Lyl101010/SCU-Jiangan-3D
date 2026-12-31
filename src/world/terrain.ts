import {paveLab} from './labApron'
import {layStrip,layStripJoints} from '../model/plazaStrips'
import {parkEdging} from '../model/parkEdging'
import {gradeShoulder,islandProfile,islandShoulder,roadGrade} from '../model/plazaIsland'
import {eightWall} from '../model/eastCourtPlan'
import {thirdId} from '../core/eastThirdPlan'
import {eastSlabs,eightLips,sixSlabs,thirdSlabs} from './eastSlabs'
import {westBike} from '../model/westBike'
import {westTurf} from '../model/westTurf'
import {turfBase} from '../core/groundCover'
import { lakeLevel,pavingLevel,poolIds } from '../core/elevation'
import * as T from 'three'
import type { Campus, Polygon, Layer, Point } from '../core/types'
import {walkApron,paveEdge} from '../model/qimingWalkEdge'
import {walkPoint as avenuePoint} from '../model/qimingWalkPlan'
import { Triangles,inside } from '../core/geometry'
import { Batch } from '../model/batch'
import { frame } from '../model/api'
import {whitePlan} from '../model/whitePlan'
import {southLevel,southStone} from '../model/southGatePlan'
import type { Materials } from './materials'
import { courts } from '../model/courts'
import {track} from '../model/trackPlan'
import { officeCourt } from '../model/officeCourt'
import { bankGeometry,continuousBanks } from '../model/bankSurface'
import {history} from '../model/canalGardenPlan'
import {canalSurfaces} from '../model/canalSurface'
import { riverMeshes } from '../model/riverSurface'
import { shoreSlopes } from '../model/shore'
import { hill } from './planting'
import { groundPlane } from './riverCut'
import {paving as entryLevel} from '../../data/east-entrance.json'
import {hillLawn,hillPavers} from '../model/hillSurface'

const roadStyle:Partial<Record<Layer,[number,number,'paving'|'grass'|'road'|'stone'|'plaster'|'asphalt',number]>>={
  road:[roadGrade.drive,0x686e75,'road',-4],path:[.074,0xccb59e,'paving',-5],curb:[pavingLevel.curb,0xd5cebd,'paving',-3],
  paving:[.092,0xe7ddd0,'stone',-7],plaza:[pavingLevel.plaza,0xb5a99b,'paving',-2],wood:[.014,turfBase.wood,'grass',-1],
  grass:[.011,turfBase.grass,'grass',-1],sport:[.086,0xb86753,'plaster',0],
  bridge:[.125,0xb7b7b4,'stone',-2]
}
function addMesh(group:T.Group,g:Triangles|T.BufferGeometry,m:T.Material,name:string,ground=false) {
  if(g instanceof Triangles&&!g.indices.length)return
  const mesh=new T.Mesh(g instanceof Triangles?g.bake():g,m)
  mesh.name=name
  // Several metres of walkway may belong to a kerb polygon. Keep it in
  // the moving frustum stream or bare grass shows between road and door.
  if(name==='路面标识')mesh.userData.stationary=true
  mesh.receiveShadow=true
  if(ground)mesh.layers.set(1)
  group.add(mesh)
  return mesh
}
export function terrain(data:Campus,earth:Polygon[],m:Materials){
  const group=new T.Group(),features=new T.Group(),bank=new Triangles()
  const island=islandProfile(data),shoulder=island&&islandShoulder(data,island)
  group.name='草地、道路与岸线'
  for(const g of earth) {
    bank.sides(g,lakeLevel-.42,0,0x8b805e,.54)
  }
  const field=addMesh(group,groundPlane(earth),m.floor('grass'),'草坪',true)!
  addMesh(group,bank,m.use('stone'),'湖岸')
  const canal=canalSurfaces(data),granite=m.use('plaster','causeway')
  addMesh(group,canal.stone,granite,'历史文化长廊 · 石桥与两级水岸')
  addMesh(group,canal.lawns,m.floor('grass',-3),'历史文化长廊 · 树池',true)
  const seats=new T.Mesh(canal.benches.bake(),granite)
  seats.name='历史文化长廊 · 两排方石'
  seats.castShadow=seats.receiveShadow=true
  group.add(seats)
  const river=riverMeshes(data)
  addMesh(group,river.lawn,m.floor('grass'),'江安河 · 草坡')
  addMesh(group,river.stone,m.use('plaster','revetment'),'白石桥 · 河岸步道和护坡')
  for(const strip of continuousBanks(shoreSlopes(data))){
    const {zone,seed}=strip.profile
    addMesh(group,bankGeometry(strip,data.areas),m.floor('grass',0,seed===1?'library-bank':''),'湖边草坡 · '+zone+' '+seed)
  }
  const apronEast=new Triangles()
  const square=new Triangles(),east=new Triangles(),qizhi=new Triangles(),south=new Triangles()
  const entry=new Triangles(),strips=new Triangles()
  const mats=new Map<string,Triangles>()
  const apron=walkApron(data.areas)
  const areas=data.areas.slice().sort((a,b)=>Number(a.layer==='grass')-Number(b.layer==='grass'))
  for(const a of areas){
    const style=roadStyle[a.layer]
    if(!style||a.id==='canal-shoulder'||canal.aprons.has(a)||a.id==='long'||a.id==='e-south-bridge'||a.id==='library-apron')continue
    const [y,c]=style
    if(a.id==='third-lane'||a.id==='third-aisle'||a.id==='third-apron')continue
    const front=a.id==='eight-front'||a.id==='eight-edge'||a.id==='eight-strip'
    if(front||a.id==='east-setts'||a.id==='east-lane'||a.id==='east-band'||a.id==='east-border'||a.id==='east-rim'){
      // East 6 is west of the detached court between 4 and 5.
      if(a.plan[0][0][0]>=156){eastSlabs(apronEast,a);continue}
      if(!front){sixSlabs(east,a);continue}
      const start=east.uvs.length
      const tone=a.id==='eight-edge'?0xb0aba2:a.id==='eight-strip'?0xc0b7ad:0xdce0e5
      east.face(a.plan,.056,tone)
      for(let i=start;i<east.uvs.length;i+=2){
        const [s,t]=eightWall.local([east.uvs[i],east.uvs[i+1]])
        east.uvs[i]=s*.48
        east.uvs[i+1]=t*.48
      }
      continue
    }
    if(a.id==='w599640325'){
      const stadium=new Triangles()
      stadium.face(a.plan,track.paintHeight,0xffffff)
      addMesh(group,stadium,m.floor('asphalt',0,'running-track'),'二号运动场 · 田径场',true)
      continue
    }
    if(a.id==='east-return'){
      if(!mats.has('road'))mats.set('road',new Triangles())
      mats.get('road')!.face(a.plan,.045,0x686e75)
      continue
    }
    if(a.id==='east-entrance'||a.id==='east-sidewalk'){
      entry.face(a.plan,entryLevel,0xd6caba)
      continue
    }
    if(a.id==='mingyuan-court'){
      if(!mats.has('paving'))mats.set('paving',new Triangles())
      if(!mats.has('grass'))mats.set('grass',new Triangles())
      officeCourt(a.plan,square,mats.get('paving')!,mats.get('grass')!)
      continue
    }
    if(a.id==='mingyuan-apron'||a.id==='mingyuan-drive'){
      square.face(a.plan,pavingLevel.plaza,0xffffff)
      continue
    }
    if(a.id==='swim-apron'||a.id==='arena-apron'){
      const gym=a.id==='arena-apron'
      const slabs=new Triangles()
      slabs.face(a.plan,y,0xffffff)
      addMesh(group,slabs,m.floor(gym?'arenaPaving':'swimPaving',-2),gym?'体育馆 · 折线铺地':'游泳馆 · 门前广场',true)
      continue
    }
    if(southStone(a.id)){
      south.face(a.plan,southLevel,0xffffff)
      continue
    }
    if(a.id==='wing-plaza'||a.id==='square'&&a.layer==='plaza'&&inside(avenuePoint(65,5),a.plan)){
      const court=new Triangles()
      court.face(a.plan,y,c)
      if(apron&&a===apron.parts[1].area)paveEdge(court,apron.parts[1],c)
      addMesh(group,court,m.floor('paving',-2,'avenue'),'启明楼 · 银杏树下',true)
      continue
    }
    if(a.id==='zigzag'){
      layStrip(strips,a.plan,y)
      continue
    }
    if(a.id==='knowledge'){
      const pavers=new Triangles()
      pavers.face(a.plan,y,0xffffff)
      if(apron&&a===apron.parts[0].area)paveEdge(pavers,apron.parts[0],0xffffff)
      addMesh(group,pavers,m.floor('knowledgePaving',-2),'知识广场 · 斜铺小砖',true)
      continue
    }
    if(a.id==='west-yard'||a.id==='west-lane'){
      const paving=new Triangles(),front=a.id==='west-yard'
      paving.face(a.plan,y,front?0xccc7c4:0xd0cac8)
      addMesh(group,paving,m.floor(front?'westYard':'westBlock',-5),a.id,true)
      continue
    }
    if(a.id==='west-entry-8'||a.id==='west-entry-10'){
      const paving=new Triangles()
      paving.face(a.plan,y,0xffffff)
      addMesh(group,paving,m.floor('residencePaving',-5),a.id,true)
      continue
    }
    if(a.id==='qizhi-lane'||a.id==='qizhi-clay'){
      qizhi.face(a.plan,y,a.id==='qizhi-lane'?0xb7c0c3:0xffffff)
      continue
    }
    if(a.id==='qizhi-joint'){
      square.face(a.plan,y,0xf5f3eb)
      continue
    }
    if(a.id==='shuiming-apron'){
      const apron=new Triangles()
      paveLab(apron,a.plan,y)
      addMesh(group,apron,m.floor('officePaving',-2),'水明楼 · 正门广场',true)
      continue
    }
    if(a.id==='east-lab-court'){
      const court=new Triangles()
      court.face(a.plan,y,0xffffff)
      addMesh(group,court,m.floor('courtPaving',-2),'水明楼 · 院内分格铺地',true)
      continue
    }
    if(!mats.has(a.layer))mats.set(a.layer,new Triangles())
    const g=mats.get(a.layer)!
    if(a.id==='shuiming-kerb'){
      g.face(a.plan,y,c)
      g.sides(a.plan,.008,y,0xafa595)
      continue
    }
    if(a.id==='shuiming-threshold'){
      // A single flush strip between the kerbs. Cap the small steps
      // down to the street and entrance paving on the other two edges.
      g.face(a.plan,pavingLevel.curb,c)
      g.sides(a.plan,.033,pavingLevel.curb,0x998e7a)
      continue
    }
    if(apron&&a===apron.curb){
      g.face([apron.front],y,c)
      continue
    }
    if(a.id==='canal-edging'){
      parkEdging(g,a.plan)
      continue
    }
    if(a.id==='west-turf'){
      if(inside(westBike.origin,a.plan)){
        const parking=new Triangles()
        westTurf(parking,a.plan)
        addMesh(group,parking,m.floor('grass',-1,'west-park'),'西园六舍 · 蓝门旁草地',true)
      }else westTurf(g,a.plan)
      continue
    }
    if(a.id==='qiming-lawn'){
      g.face(a.plan,.176,0x7d9944)
      continue
    }
    if(a.id==='qiming-rim'){
      g.face(a.plan,.218,0xada293)
      g.sides(a.plan,.042,.218,0x88796c)
      continue
    }
    const tints:Record<string,number>={
      'qiming-light':0xc0c0bc,'qiming-dark':0x7a7270,
      w599562720:0xd3c7b6,w599562722:0x4a8a73,w599640324:0x648d83,
      w953475815:0x5e923e,w599640330:0x64968b,w604464166:0xa75e4c,'grass-circle':0x88a451,
      'library-lane':0xa49f94,'library-band':0xae654b,'library-link':0xbdbdc1,'library-trim':0x907970}
    const tint=tints[a.id]??(a.layer==='sport'?0x648d83:c)
    if(a.deck){
      if(!mats.has('road'))mats.set('road',new Triangles())
      const tint=a.deck.way===whitePlan.way?0x918b83:roadStyle.road![1]
      for(const p of a.deck.road)mats.get('road')!.face(p,y,tint)
      if(a.deck.way!==history.road)for(const p of a.deck.stone)g.face(p,y,tint)
    }else if(a.id==='w681334505'){
      // The sharp notch in the mapped forest sits in an open clearing.
      // Keep its outline for the map and feather only the colour here.
      const start=g.positions.length
      g.face(a.plan,y,tint)
      const base=new T.Color(turfBase.plain),paint=new T.Color()
      for(let i=start;i<g.positions.length;i+=3){
        const r=Math.hypot(g.positions[i]+613,g.positions[i+2]+95)
        paint.setHex(tint).lerp(base,1-T.MathUtils.smoothstep(r,38,79)).toArray(g.colors,i)
      }
    }else if(a.layer==='road'&&island&&shoulder&&a.plan.includes(shoulder[0])){
      m.island.value.set(island.x,island.z,island.radius)
      gradeShoulder(g,a.plan,island,shoulder,y,tint)
    }else g.face(a.plan,y,tint)
    if(a.layer==='bridge'){
      g.sides(a.plan,-.42,y,0x9a9a98)
      g.face(a.plan,-.42,0x65696a,true)
    }
  }
  layStripJoints(strips,data.areas.filter(a=>a.id==='zigzag').map(a=>a.plan),roadStyle.paving![0])
  addMesh(group,strips,m.floor('inlayPaving',-7),'知识广场 · 浅色双线',true)
  addMesh(group,entry,m.floor('archPaving',-2),'东大门 · 门前铺地',true)
  const third=data.buildings.find(b=>b.id===thirdId)
  if(third&&mats.has('road'))thirdSlabs(mats.get('road')!,apronEast,areas,third.plan[0])
  eightLips(east,areas)
  addMesh(group,east,m.floor('residencePaving',-5),'东园 · 六舍和八舍门前',true)
  addMesh(group,apronEast,m.floor('eastPaving',-5),'东园 · 楼间石板与花池边',true)
  addMesh(group,qizhi,m.floor('labPaving',-2),'启智楼 · 侧院人字砖',true)
  addMesh(group,south,m.floor('southPaving',-2),'南大门 · 广场和横向车道',true)
  addMesh(group,square,m.floor('officePaving',-2),'明远楼石板和启智楼院内石带',true)
  for(const [k,g] of mats) {
    const [, ,name,offset]=roadStyle[k as Layer]!
    // Keep detailed turf in motion on the mapped patches only. The
    // underlying ground plane and forests cover much larger surfaces.
    addMesh(group,g,m.floor(name,offset,k==='grass'?'mapped-lawn':''),k,true)
  }
  const entrance=hillPavers()
  addMesh(group,hillLawn(),m.floor('grass',0,'hill-lawn'),'不高山 · 石前草坡',true)
  addMesh(group,entrance.beds,m.floor('grass',-6,'hill-lawn'),'不高山 · 树穴',true)
  addMesh(group,entrance.floor,m.use('plaster','hill-paving'),'不高山 · 入口砖道',true)
  const mound=new T.PlaneGeometry(192,112,32,20)
  mound.rotateX(-Math.PI/2);mound.translate(-733,0,-180)
  const pos=mound.attributes.position as T.BufferAttribute
  const colors=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    pos.setY(i,hill(x,z)-.04)
    mound.attributes.uv.setXY(i,x,z)
    colors.push(.226,.347,.09)
  }
  mound.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mound.computeVertexNormals()
  const hump=new T.Mesh(mound,m.floor('grass'))
  hump.name='不高山 · 简化地形'
  hump.layers.set(1)
  group.add(hump)
  const paint=new Triangles()
  const rect=(a:Point,b:Point,w:number,y:number,color=0xeee6d4)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],k=w/(2*Math.hypot(dx,dz))
    if(!Number.isFinite(k))return
    const x=dz*k,z=-dx*k
    paint.quad([a[0]-x,y,a[1]-z],[b[0]-x,y,b[1]-z],[b[0]+x,y,b[1]+z],[a[0]+x,y,a[1]+z],color)
  }
  for(const [x,z,u,v,style] of data.paint){
    const kind=style%3
    rect([x,z],[u,v],kind===2?.49:kind===1?.143:.12,style>=3?.144:.061,kind===1?0xf3ce72:0xeee6d4)
  }
  const marking=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1.2,polygonOffsetUnits:-7})
  addMesh(group,paint,marking,'路面标识',true)
  const facilities=new Batch(m)
  courts(facilities,data)
  const sports=facilities.build('运动场地与设备')
  for(const part of sports.children)if(part instanceof T.InstancedMesh)part.userData.stationary=true
  sports.traverse(o=>o.layers.set(1))
  group.add(sports)
  const fixtures=new Batch(m)
  for(const a of data.areas.filter(a=>a.layer==='water')){
    const stream=a.id==='streams'
    if(stream||poolIds.includes(a.id)||a.id==='w291753948'||a.id==='w291753949')continue
    for(const r of a.plan)for(let i=0;i<r.length;i++){
      const [x,z]=r[i], [e,n]=r[(i+1)%r.length]
      if(Math.hypot(x-e,z-n)<.65)continue
      if(a.id==='r9454822'&&(r!==a.plan[0]||x<-194&&z<205||i>=175&&i<181||i>=190&&i<=241))continue
      fixtures.beam([x,-.195,z],[e,-.195,n],.42,.53,0xb4a98d,'stone')
    }
  }
  const pi=frame([738.5,94.5],Math.atan2(-59,45))
  for(let j=-37;j<37;j++){
    const h=.12+5.84*Math.min(1,(37-Math.abs(j+.5))/16)
    fixtures.box(pi.p(j+.5,h-.19,0),[1.03,.38,6],0xc4c6c0,-.919,'stone')
    if(j%2===0)for(const d of [-2.87,2.87])fixtures.box(pi.p(j+.5,h+.59,d),[.11,1.2,.11],0x747d80,0,'metal')
    for(const d of [-2.87,2.87]){
      const top=(u:number)=>1.27+5.84*Math.min(1,(37-Math.abs(u))/16)
      fixtures.beam(pi.p(j,top(j),d),pi.p(j+1,top(j+1),d),.105,.11,0x859393,'metal')
    }
  }
  for(const u of [-17,17])fixtures.cylinder(pi.p(u,2.8,0),.65,5.6,0xaaa7a0,'stone',1.05)
  features.add(fixtures.build('校门、护岸与南区天桥'))
  group.add(features)
  return {land:group,field}
}
