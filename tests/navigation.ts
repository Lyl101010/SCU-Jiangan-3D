import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {frameView,portraits,views} from '../src/core/views'
import { bridgeFrame,gateFrame } from '../src/model/axial'
import { researchBarriers } from '../src/model/research'
import { workshopBarriers } from '../src/model/workshops'
import { artsCenterBarriers } from '../src/model/artsCenter'
import { mechanicsBarriers } from '../src/model/mechanics'
import { energyBarriers } from '../src/model/energy'
import { mailBarriers } from '../src/model/mail'
import {checkDistrict} from './district'
import {checkHallView} from './hallView'
import {checkLibraryView,compareWindows} from './libraryView'
import {checkResearchView} from './researchView'
import {checkResearchPorch} from './researchPorch'
import {checkResearchGallery} from './researchGallery'
import {checkFootSlide} from './footSlide'
import {checkRoutes} from './routeSteps'
import {checkOrbitWalls} from './orbitWalls'
import {checkBanks} from './banks'
import {checkYouth} from './youth'
import {checkMarketEnd} from './marketEnd'
import {checkSportsMasts} from './sportsLamp'
import {checkArena} from './arena'
import {checkTrack} from './track'
import {checkAquatic} from './aquatic'
import {checkSwimRow} from './swimRow'
import {checkQuay} from './quay'
import {checkJingxing} from './jingxing'
import {checkQiming} from './qiming'
import {checkWings} from './wings'
import {canalHit} from '../src/model/canalPlan'
import {checkCanal} from './canal'
import {checkPanel} from './canalDisplay'
import {checkCanalLane} from './canalLane'
import {checkCanalWood} from './canalWood'
import {checkRiver} from './river'
import {checkHill} from './hill'
import {checkWhiteBridge} from './whiteBridge'
import {checkSurfaces} from './surfaces'
import {qizhiPlan} from '../src/model/qizhiPlan'
import {checkTreeLights} from './treeLights'
import {checkQizhi,checkQizhiCourt} from './qizhi'
import {checkSouthStone,checkSouthGate} from './southGate'
import {checkCycleShade} from './cycleShade'
import {checkShuiming,checkShuimingGarden} from './shuiming'
import {checkMingyuan,checkYiming,checkOfficeCourt} from './mingyuan'
import {checkLibrary,checkLibraryGarden,checkApron} from './library'
import {checkDriveSupport,checkIslandRoutes} from './islandCars'
import {checkRoofShapes} from './roofShapes'
import {checkDistance} from './distance'
import {checkRootShade} from './rootShade'
import {checkMotionLights} from './motionLights'
import {checkMotionResolution} from './motionResolution'
import {checkCoverage} from './sampleCoverage'
import {checkMirrorPrograms} from './mirrorPrograms'
import {checkWaterSight} from './waterSight'
import {checkLakeSnapshot} from './lakeSnapshot'
import {checkFountain} from './fountain'
import {checkBridge} from './bridge'
import {checkArchCrowns} from './archCrowns'
import {checkArchGarden} from './archGarden'
import {checkGateStone} from './gateStone'
import {checkDataRequest} from './dataRequest'
import {checkGarden} from './garden'
import {checkWestEntries,checkWestEntryTree} from './westEntry'
import {checkWestLane} from './westLane'
import {checkWestLow} from './westLow'
import {checkWestWindows} from './westWindows'
import { batchId } from '../src/model/registry'
import { westCourtBarriers,westCourtNumber,westCourtGateOwner,hasCourtGate } from '../src/model/westCourts'
import { northHallBarriers } from '../src/model/northHalls'
import { recreationBarriers } from '../src/model/recreation'
import { eastSiteBarriers } from '../src/model/eastSites'
import { hydraulicsBarriers } from '../src/model/hydraulics'
import { westHallBarriers } from '../src/model/westHalls'
import { eastResidenceBarriers } from '../src/model/eastResidences'
import { southLivingBarriers } from '../src/model/southLiving'
import { wenxiangBarriers } from '../src/model/wenxiang'
import { courtBarriers } from '../src/model/courts'
import { reeds } from '../src/model/reeds'
import { serviceBarriers } from '../src/model/services'
import { wayfindingBarriers } from '../src/model/wayfinding'
import { publicBarriers } from '../src/model/landscape'
import { hanyaBarriers,hanyaVolumes } from '../src/model/hanya'
import { directory } from '../src/navigation/directory'
import { catalog, search, walkPoint, stops, visit, placeId } from '../src/navigation/places'
import {checkEastGarden} from './eastGarden'
import {checkThirdWing} from './eastThirdWing'
import {checkStreetGlass} from './thirdGlass'
import {checkThirdWalk} from './eastThirdWalk'
import {checkEastTowers} from './eastTowers'
import {checkEastSeven} from './eastSeven'
import {checkEight,checkEightApproach} from './eastEight'
import {checkEastPairDoor} from './eastPairDoor'
import {checkRoofClearance} from './roofClearance'
import {checkGalleryGarden} from './artGalleryGarden'
import {checkArtGarden} from './artGarden'
import {checkHanyaTower} from './hanyaTower'
import {checkArtLetters} from './artLetters'
import {checkEastDining} from './eastDiningFront'
import {checkEastScreens} from './eastScreens'
import { checkNorthOffice } from './northOffice'
import { checkNorthwestRows } from './northwestRows'
import { checkVisitorShade } from './visitorShade'
import { checkHome,checkOverview } from './home'
import {checkFootprints} from './footprint'
import {checkEastApron} from './eastEntrance'
import {checkWenWater} from './wenWater'
import {checkLaw} from './law'
import { checkFurniture } from './furniture'
import { checkCrownShade } from './crownShade'
import { checkLight } from './lighting'
import {checkLabelOcclusion} from './labelOcclusion'
import { checkScenic } from './scenic'
import {checkGuide} from './guide'
import { Ground,eyeLevel } from '../src/navigation/ground'
import { approachPitch } from '../src/navigation/landings'
import { inside } from '../src/core/geometry'
import type { Campus,Point,Polygon } from '../src/core/types'
import { frame } from '../src/model/api'
const data:Campus=JSON.parse(readFileSync('public/data/layout.json','utf8'))
checkHome(data)
checkOverview(data)
checkFootprints(data)
checkSurfaces(data)
checkVisitorShade(data)
checkDistance(data)
checkBridge(data)
checkGateStone()
await checkDataRequest()
checkLakeSnapshot(data)
checkMirrorPrograms()
checkMotionLights()
checkMotionResolution()
checkCoverage()
checkFountain(data)
checkWestEntries(data)
const trees=JSON.parse(readFileSync('public/data/canopy.json','utf8'))
checkRootShade(data,trees)
await checkDistrict()
await checkHallView(data,trees)
await checkLibraryView(data,trees)
await checkResearchView(data,trees)
if(process.env.COMPARE_LIBRARY==='1')compareWindows(data,trees)
const ground=new Ground(data,[trees])
checkWestEntryTree(data,ground,trees)
checkFurniture(data,trees,ground)
checkLaw(data,ground)
checkWenWater(data,ground)
checkEastApron(data,ground)
checkArchGarden(ground,trees)
checkArchCrowns()
checkOrbitWalls(data)
checkFootSlide(ground)
checkNorthOffice(data,ground)
checkNorthwestRows(data,ground)
checkEastTowers(data,ground,trees)
checkEastPairDoor(data,ground)
checkRoofClearance(data)
checkHanyaTower(data,ground)
checkArtGarden(data,trees,ground)
checkGalleryGarden(ground)
checkArtLetters()
checkEastDining(data,ground)
checkEight(data,trees)
checkEightApproach(data,ground)
checkEastSeven(data,ground,trees)
checkEastGarden(data,trees)
checkThirdWing(data,ground)
checkStreetGlass(data,trees)
checkThirdWalk(data,ground,trees)
checkEastScreens(data)
checkWestWindows(data)
checkWestLow(data,ground)
checkWestLane(data,ground,trees)
checkLight()
checkCrownShade(data,trees)
checkScenic(ground,data)
let checked=0
function sample(p:Point,open:boolean,desc:string,y?:number){
  const h=ground.at(...p)
  checked++
  assert.equal(h!==null,open,desc+' @ '+p+' y='+h)
  if(y!==undefined)assert.ok(Math.abs(h!-y)<.03,desc+' expected y='+y+', got '+h)
}
const buildingIds=new Set(data.buildings.map(b=>b.id))
assert.equal(data.buildings.length,146)
checkRoofShapes(data.buildings)
checkApron(data)
checkDriveSupport(data)
await checkIslandRoutes(data,ground)
checkAquatic(data,ground)
checkSwimRow(data,ground,trees)
checkWhiteBridge(data,ground)
checkCanal(data,ground,trees)
checkCanalWood(data,ground,trees)
checkPanel(data,ground,trees)
checkCanalLane(data,ground)
checkRiver(data,ground,trees)
checkHill(data,ground,trees)
checkYouth(data,ground,trees)
checkMarketEnd(data,ground)
checkArena(data,ground)
checkTrack(data,ground)
checkSportsMasts(data,ground)
checkBanks(data,ground,trees)
checkMingyuan(data,ground)
checkOfficeCourt(data,ground,trees)
checkQiming(data,ground)
checkWings(data,ground)
checkJingxing(data,ground)
checkQizhi(data,ground)
checkQizhiCourt(data,ground,trees)
checkSouthStone(data,ground,trees)
checkSouthGate(data,ground)
checkTreeLights(data,trees)
checkShuiming(data)
checkCycleShade()
checkShuimingGarden(data,ground,trees)
checkQuay(data,ground)
checkYiming(data,ground)
checkLibrary(data.buildings.find(b=>b.id==='w599647565')!)
assert.equal(buildingIds.size,data.buildings.length)
assert(!buildingIds.has('e-south-dorm-a'))
assert.equal(placeId('e-south-dorm-a'),'e-south-dorm-b')
for(const key of buildingIds)assert.equal(placeId(key),key)
for(const a of data.areas)for(const r of a.plan)assert.ok(r.length>=3&&r.every(p=>p.every(Number.isFinite)),a.id)
for(const b of data.buildings){
  if(inside(b.center,b.plan)&&!['qiming','art'].includes(b.kind))sample(b.center,false,b.id+' building centre')
}
const mainLab=data.buildings.find(b=>b.id==='r9454823')!
const curved=data.buildings.find(b=>b.id==='w681334496')!
const shared=(p:Point)=>mainLab.plan.slice(1).some(r=>r.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.02))
assert.equal(mainLab.plan.length,3)
assert.equal(curved.plan[0].filter(shared).length,4)
assert.equal(curved.name,'')
assert.ok(curved.height<13.25)
sample([76.1,-89.12],true,'paving inside the east court',.056)
sample(curved.center,false,'low wing wall')
const lakeside=reeds(data),lakeArea=data.areas.find(a=>a.id==='r9454822')!
assert(lakeside.length>100)
console.log(lakeside.length,'reed clusters in the mapped lake')
for(const tuft of lakeside)assert(inside([tuft.x,tuft.z],lakeArea.plan),'emergent plants outside lake')
const places=catalog(data)
checkGuide(places)
checkLabelOcclusion(places)
await checkRoutes(ground,places)
// Only the walkthrough needs overrides for where to stand and where to look.
const visibleFields=({walk,look,...rest}:typeof places[number])=>rest
assert.deepEqual(directory(data).map(visibleFields),places.map(visibleFields),'map and walkthrough directory')
for(const key of ['易明楼A座','综合教学楼 B 座','综合楼C座'])assert.equal(search(places,key)[0]?.id,'w604461377')
for(const [id,names] of [
  ['culture-walk',['历史文化长廊','文化长廊','日历雕塑','水上斜桥']],
  ['culture-west',['西段斜桥','文化长廊西段','历史文化长廊西段']],
  ['corridor-bridge',['长廊桥','明远大道长廊桥','苏铁花池']]
] as const){
  const place=places.find(p=>p.id===id)!
  for(const label of names)assert.equal(search(places,label,'校园风光')[0]?.id,id)
  const origin=walkPoint(place)
  assert.equal(canalHit(data,place.point),id)
  assert.equal(canalHit(data,origin),id)
  for(const ratio of [.43,1,1.7]){
    const {eye:[x,y,z]}=visit(place,ratio)
    assert.ok(Math.hypot(x-origin[0],z-origin[1])<.65&&Math.abs(y-1.64-ground.at(x,z)!)<.0001)
    assert.equal(canalHit(data,[x,z]),id)
  }
  const dx=place.look![0]-origin[0],dz=place.look![1]-origin[1]
  for(const d of [-22,22]){
    const s=d/Math.hypot(dx,dz)
    const end=ground.move(origin,s*dx,s*dz)
    assert.ok(Math.hypot(end[0]-origin[0]-s*dx,end[1]-origin[1]-s*dz)<.001)
  }
}
assert.equal(search(places,'景观水道')[0].id,'w604526845')
assert.equal(search(places,'长桥')[0].id,'long')
for(const [id,title,view] of [
  ['w604433542','文襄楼','wenGlass'],['w604433538','文科楼一区','wenName'],
  ['w604433541','文科楼三区','wenRoad']
]){
  const place=search(places,title,'教学科研')[0]
  assert.equal(place.id,id)
  for(const ratio of [.46,1,1.49]){
    const target=visit(place,ratio)
    assert.deepEqual(target,frameView(view,ratio))
    assert.notEqual(ground.at(target.eye[0],target.eye[2]),null)
  }
  if(id==='w604433542'){
    const {eye,aim}=views.wenDoor
    assert.deepEqual(walkPoint(place),[eye[0],eye[2]])
    assert.deepEqual(place.look,[aim[0],aim[2]])
  }
}
const portals=places.filter(p=>hasCourtGate(p.id))
assert.equal(portals.length,19)
assert.equal(new Set(portals.map(p=>batchId(p.block!))).size,19)
for(const p of portals){
  const n=westCourtNumber(p.id)
  for(const alias of [p.name,...p.aliases.filter(a=>/^西园[一二三四五六七八九十]+舍$/.test(a))])
    assert.equal(search(places,alias)[0]?.id,p.id,alias+' gate search')
  const a=walkPoint(p),b=p.look!
  for(const wing of places.filter(w=>westCourtNumber(w.id)===n))
    assert.equal(westCourtGateOwner(wing.id,b),p.id,p.name+' gate pickup')
  const dx=b[0]-a[0],dz=b[1]-a[1],r=1+2.8/Math.hypot(dx,dz)
  const finish=ground.move(a,r*dx,r*dz,0)
  assert(Math.hypot(finish[0]-a[0]-r*dx,finish[1]-a[1]-r*dz)<.02,p.name+' obstructed gateway')
  sample(finish,true,p.name+' inside gate')
}
for(const alias of ['纳米医学技术实验楼','纳米楼','纳米医学实验楼'])
  assert.equal(search(places,alias)[0]?.id,'e-nw-annex')
assert.equal(search(places,'二号运动场办公楼','体育运动')[0]?.id,'w599640332')
assert.equal(search(places,'喜马拉雅研究中心')[0]?.id,'w923747041')
for(const id of ['e-east-grove-w','e-east-grove-e','e-east-annex','w599534384','w599534387'])
  assert.equal(places.find(p=>p.id===id)?.block?.certainty,'unnamed')
assert.equal(search(places,'科研楼附属用房')[0].id,'w1054316582')
assert.equal(search(places,'基础医学实验楼')[0].id,'w599534385')
for(const label of ['二号综合楼','水电实验基地','水利水电本科实验基地二号综合楼']){
  const p=search(places,label)[0]
  assert.equal(p.id,'w599652564')
  assert.equal(p.block?.certainty,'group')
}
assert.equal(search(places,'水利水电学院实验办公基地')[0].id,'w599652565')
assert.equal(hydraulicsBarriers(data.buildings).length,3)
assert.equal(westHallBarriers(data.buildings).length,4)
for(const [id,width,side] of [['w1490039901',5,true],['w604464169',6,false],
  ['w484339172',5.4,false],['w599652562',5.6,false]] as const){
  const street=data.ways.find(w=>w.id===id)!
  assert.equal(street.width,width)
  assert.equal(street.side,side)
}
const track=frame([-464.78,392.85],Math.atan2(9.83,27.45))
const piers=[8.023,11.524,13.951,16.356,20.768,23.376,25.985,28.862]
const pass=(p:Point,q:Point,name:string)=>{
  const end=ground.move(p,q[0]-p[0],q[1]-p[1])
  assert.ok(Math.hypot(end[0]-q[0],end[1]-q[1])<.02,name+' '+end)
}
// The archived market lane and the central south gate axis cross solids.
// Display only the approaches that can actually be followed on foot.
const marketPaths=data.ways.filter(w=>w.id.startsWith('w604500132'))
const gatePaths=data.ways.filter(w=>w.id.startsWith('w953475813-pass'))
assert.deepEqual(marketPaths.map(w=>[w.width,w.side]),[[7.2,false],[4.8,true],[3.2,true],[3.4,true],[7.2,false]])
assert.equal(gatePaths.length,4)
for(const {id,path} of [...marketPaths,...gatePaths]){
  for(let j=1;j<path.length;j++){
    pass(path[j-1],path[j],id)
    pass(path[j],path[j-1],id)
  }
}
for(const [x,z] of [[-748.02,411.95],[-730.51,434.38],[37.16,456.9]])
  assert.equal(ground.at(x,z),null,'The historic line is still obstructed')
const westShore=data.ways.find(w=>w.id==='w484339172')!.path.slice(1)
const eastShore=data.ways.find(w=>w.id==='w599652562')!.path
const halls:Point[]=[[-495.1,-479.5],[-498.6,-520.38],[-506.3,-556],[-511.4,-589.25]]
for(const line of [[[-467.146,-615.46] as Point,...westShore],eastShore,halls]){
  for(let i=1;i<line.length;i++){
    pass(line[i-1],line[i],'river approach')
    pass(line[i],line[i-1],'river approach reverse')
  }
}
// The north-east corner of the upper wing was removed from the
// rectangular OSM envelope. A pedestrian fits in the little notch.
const upper=data.buildings.find(b=>b.id==='w599652565')!
const notch=upper.plan[0].reduce((a,b)=>a[0]>b[0]?a:b)
const within:Point=[.93*notch[0]+.07*upper.center[0],.93*notch[1]+.07*upper.center[1]]
sample(within,true,'chamfered wall leaves free ground')
for(const [j,x] of piers.entries()){
  sample(track.q(x,-.27),false,'sports pier')
  if(j>0){
    const mid=(x+piers[j-1])/2
    pass(track.q(mid,4.5),track.q(mid,-1.54),'sports porch bay')
  }
}
pass(track.q(8.9,-1.54),track.q(29,-1.54),'sports gallery')
pass(track.q(29,-1.54),track.q(8.9,-1.54),'sports gallery reverse')
const courtApproach:Point[]=[[441.71,-515.35],[424.77,-501.72],[436.15,-487.58],[418.76,-473.59]]
for(let j=1;j<courtApproach.length;j++)pass(courtApproach[j-1],courtApproach[j],'culture centre')
const researchMain=places.find(p=>p.id==='e-nw-research')!
assert.ok(researchMain.aliases.includes('网安学院')&&researchMain.aliases.includes('网络空间安全学院'))
assert.ok(researchMain.rank>places.find(p=>p.id==='w914372357')!.rank)
for(const p of [[559.51,-285.16],[563.12,-280.37],[566.25,-276.22]] as Point[])sample(p,true,'arts court',.07)
sample([566.73,-275.58],false,'arts door')
sample([-874.42,-392.91],true,'research link underpass')
sample([-842.97,-394.52],false,'research front pillar')
checkResearchPorch(data,ground)
checkResearchGallery(data)
sample([-882.03,-398.22],true,'research side landing',.56)
for(const p of places){
  const loc=walkPoint(p)
  assert.ok(loc.every(Number.isFinite),p.name)
  const actual=ground.nearest(loc)
  assert.ok(actual,'landing for '+p.id+' '+p.name)
  sample(actual,true,p.name+' walkable')
  assert.deepEqual(actual,loc,p.name+' should not need automatic relocation')
  const target=p.look??p.point
  const dx=target[0]-loc[0],dz=target[1]-loc[1]
  const len=Math.hypot(dx,dz)
  assert.ok(len>.5,'initial heading '+p.id)
  if(p.block){
    const eye=ground.at(...loc)!+eyeLevel
    const tilt=approachPitch(p.block.height,eye,len)
    assert.ok(tilt>=0&&tilt<=.12)
    assert.ok(eye+len*Math.tan(tilt)<=Math.max(eye,p.block.height*.55)+.001,p.id+' initial focus')
  }
  const end=ground.move(loc,4*dx/len,4*dz/len,ground.at(...loc)!)
  assert.ok(((end[0]-loc[0])*dx+(end[1]-loc[1])*dz)/len>3.95,p.id+' first four metres')
  checked++
  for(const ratio of [.46,.95,1.8]){
    const v=visit(p,ratio)
    assert.ok(v.eye[1]>0&&v.eye.every(Number.isFinite)&&v.aim.every(Number.isFinite),p.name)
  }
}
// Room for the camera and near foreground above a neighboring roof.
// The Arts College is mapped with a single outer ring, including its
// open courts. Check all cameras against the individual wall, roof,
// stair and gallery volumes, including the marker above the main roof.
const artSolids:[Polygon,number,number][]=[]
hanyaVolumes((plan,bottom,top)=>artSolids.push([plan,bottom,top]))
const adjacent=JSON.parse(readFileSync('public/data/context.json','utf8')) as import('../src/world/neighbor').Adjacent
for(const group of [views,portraits])for(const [name,{eye:[x,y,z]}] of Object.entries(group)){
  for(const block of data.buildings){
    if(block.id==='w604434193'){
      for(const [shape,lo,hi] of artSolids)
        if(y>lo-.15&&y<hi+.15)assert(!inside([x,z],shape),name+' in Arts College structure')
      if(name==='artStairPhoto'||name==='artBridges'){
        assert(inside([x,z],block.plan),'camera should be in the open Arts College court')
        sample([x,z],true,name+' paving',.11)
        assert(y>=1.66&&y<2)
      }
      continue
    }
    if(block.kind==='tennis')continue // Designed interior gallery views
    if(name==='gymPass'&&block.kind==='arena'){
      sample([x,z],true,'covered arena passage',.094)
      assert(y>=1.7&&y<3.4)
      continue
    }
    if(name==='swimPorch'&&block.kind==='aquatic'){
      sample([x,z],true,'sheltered swim porch',.094)
      assert(y>=1.7&&y<4.6)
      continue
    }
    // The chemistry lab exterior is recessed by the porch depth.
    const plan=block.kind==='qizhi'?[qizhiPlan(block).outline]:block.plan
    if(y<block.height+.15)assert(!inside([x,z],plan),name+' inside '+block.id)
    if(name==='qizhiPorch'&&block.kind==='qizhi'){
      sample([x,z],true,'raised chemistry lab porch',1.5)
      assert(Math.abs(y-1.5-1.64)<.0001)
    }
  }
  for(const [height,ring] of adjacent.buildings)
    if(y<height+8)assert(!inside([x,z],[ring]),name+' blocked by neighboring roof')
}
for(const key of Object.keys(portraits)){
  assert.equal(frameView(key,1.5),views[key],key)
  const tablet=frameView(key,1.4)!
  if(key==='library'){
    // From 1.1 up to 1.5, the library retains its wide-screen position
    // and horizontal coverage. The vertical angle therefore increases.
    assert.deepEqual(tablet.eye,views[key].eye)
    assert.deepEqual(tablet.aim,views[key].aim)
    assert.ok(tablet.fov!>views[key].fov!)
  }else assert.equal(tablet,views[key],key)
  assert.deepEqual(frameView(key,.46)?.eye,portraits[key].eye,key)
}
assert.equal(frameView('__proto__',.46),undefined)
assert.equal(frameView('home',.5),views.mobile)
// A portrait view looks along the campus from the east. The old 3,200 m
// camera met an altitude threshold even though the campus occupied 15%.
// checkOverview above tests actual perimeter, roof and area coverage.
const full=frameView('overview',.47)!
assert.ok(full.eye[0]-full.aim[0]>4*Math.abs(full.eye[2]-full.aim[2]))
assert.ok(full.eye[1]>views.overview.eye[1]&&full.eye[1]<3000)
assert.equal(full.aim[1],0)
assert.equal(stops.length,new Set(stops).size)
assert.equal(stops[0],'east')
for(const id of ['culture-walk','w604433535','n8825322620','w953612114','w681334505'])assert.ok(stops.includes(id))
for(const id of stops)assert.ok(places.find(p=>p.id===id),'missing stop '+id)
for(const shape of wayfindingBarriers(data))sample(shape[0][0],false,'wayfinding')
for(const shape of serviceBarriers(data.buildings))sample(shape[0][0],false,'tennis or clinic fixture')
const tennis=data.buildings.find(b=>b.id==='w599562724')!
const [,t1,t2]=tennis.plan[0]
const pitch=frame(tennis.center,Math.atan2(t1[1]-t2[1],t2[0]-t1[0]))
for(let i=0;i<=320;i++)sample(pitch.q(-2.41,33.85-i*.2),true,'tennis through aisle')
for(const x of [-29.775,-9.925,9.925,29.775]){
  sample(pitch.q(x,0),false,'net')
  for(const v of [-12,12])sample(pitch.q(x,v),true,'indoor court',.09)
}
for(const shape of publicBarriers(data))sample(shape[0][0],false,'public fixture')
for(const shape of hanyaBarriers())sample(shape[0][0],false,'Hanya wall or pier')
sample([-556.95,136.67],true,'courtyard under art building')
sample([-567,185],true,'gallery forecourt')
for(let x=-539;x<-519.5;x+=.25){
  sample([x,175.6],false,'art river wing')
  sample([x,183.6],true,'roof above through passage',8.455)
  assert.equal(ground.at(x,183.6,.11),.119,'art through passage')
}
for(let z=247;z>=181;z-=.25)sample([-520.2,z],true,'outdoor roof walk')
sample([-520.2,197],true,'green roof',8.455)
const law=frame([213.35,-250.68],Math.atan2(-.79032114,.61269282))
const design=frame([-133.49,-170.94],Math.atan2(-.78859115,.61491788))
const yiming=frame([87.2,307.73],Math.atan2(-.79964465,.60047351))
sample(law.q(37,2),true,'wheelchair ramp',1.32*7/13)
sample(law.q(50,1),true,'law entrance',1.32)
sample(law.q(44,3.4),false,'law return wall')
sample(design.q(28,7.8),true,'design landing',2.1)
sample(design.q(28,1.8),true,'design top step',4.2)
sample(yiming.q(11.5,1.8),true,'yiming steps',1.65)
for(const [x,z] of trees){
  assert.ok(Math.abs(frame([738.5,94.5],Math.atan2(-59,45)).local([x,z])[1])>3.1||
    Math.hypot(x-738.5,z-94.5)>37.5,'tree in skybridge')
}
// Follow the mapped path continuously across the library end of the bridge.
const [entrance,exit]=data.ways.find(w=>w.id==='w484339154')!.path
let crossing:Point=entrance
for(let i=1;i<=850;i++){
  const x=entrance[0]+(exit[0]-entrance[0])*i/850,z=entrance[1]+(exit[1]-entrance[1])*i/850
  crossing=ground.move(crossing,x-crossing[0],z-crossing[1])
  assert.ok(Math.hypot(crossing[0]-x,crossing[1]-z)<.002,'footpath through Knowledge Square')
  sample(crossing,true,'cross the entire square')
}
const g=gateFrame.q,l=bridgeFrame.q
// Walk along the mapped quayside line between both ends of the brick
// landing. Follow its slight bends, including the crossing to the library.
// Navigation rounds plaza floors to 7 cm, the visible finish is at 5.6 cm.
const quay=data.ways.find(w=>w.id==='w604437740')!.path.map(p=>bridgeFrame.local(p))
for(const dir of [-1,1])for(const offset of [-.95,0,.95]){
  let prev:Point|undefined
  for(let step=0;step<=450;step++){
    const v=dir>0?-34.7+step*.15:32.8-step*.15
    const i=quay.findIndex(([_,z],k)=>k>0&&quay[k-1][1]>=v&&z<=v)
    assert.ok(i>0,'missing quayside line at '+v)
    const [a,b]=quay[i-1],[c,d]=quay[i]
    const pt=l(a+(c-a)*(v-b)/(d-b)+offset,v)
    assert.equal(ground.at(...pt),.07,'continuous stone landing at '+pt)
    if(prev){
      const next=ground.move(prev,pt[0]-prev[0],pt[1]-prev[1])
      assert.ok(Math.hypot(next[0]-pt[0],next[1]-pt[1])<.001,'quayside walk')
    }
    prev=pt
  }
}
for(const [start,end] of [[-34.8,-14],[14,28.1]]){
  for(let v=start;v<=end;v+=.25){
    sample(l(-.14,v),false,'stone rail still blocks access to water')
    assert.equal(ground.at(...l(.65,v)),.07,'dry landing inside rail '+v)
  }
}
for(const u of [-6.94,0,6.94])for(let z=-4;z<=4;z+=.2)sample(g(u,z),true,'arch')
for(const u of [-9.7,-3.44,3.44,9.7])sample(g(u,0),false,'pier')
for(const v of [8.5,-8.5])for(let u=-379;u<=0;u+=.4)sample(l(u,v),true,'deck',.18)
for(const u of [-376,-288.35,-201.9,-148.65,-118.45,-78.05,-39.2])for(let v=-8.5;v<8.5;v+=.2)sample(l(u,v),true,'crosslink',.18)
for(const u of [-316,-184,-91,-55,-11]){
  sample(l(u,0),false,'no crossing')
  sample(l(u,13.65),false,'rail')
}
for(let v=-8.5;v>=-19;v-=.1)sample(l(-288.9,v),true,'north lakeside exit')
checkGarden(ground)
checkLibraryGarden(data,ground)
sample([-261,84],false,'lake')
sample([-178.43,323.11],true,'A to B corridor')
sample([112.02,331.64],true,'office corridor')
const door=frame([-107.5,88.225],Math.atan2(60.63,62.72))
sample(door.q(0,1.65),true,'top step',1.5)
sample(door.q(0,4.2),true,'between fourth and fifth treads',.8721875)
sample(door.q(0,-4),false,'library closed')
for(let j=0;j<=106;j++){
  const z=-68.75+.43*j
  sample(door.q(-39.24,z),true,'curb beside library west glass')
}
for(const z of [-66.3,-65,-63.8,-55,-48,-43,-39.2])
  sample(door.q(-38.24,z),false,'projecting stone base at the lake')
for(let j=0;j<=36;j++)
  sample(door.q(-38.1,-33.8+j*.26),true,'under projecting curved windows')
sample(door.q(7.59,.97),false,'table below the sunshade')
for(let i=-12;i<=12;i++)sample(door.q(i*.46,1.25),true,'clear in front of the entrance',1.5)
for(let i=-30;i<=30;i++)sample(door.q(i*.45,1.98),true,'top landing in front of desk')
const view=door.q(0,11)
const end=ground.move(view,-20*Math.sin(.769),-20*Math.cos(.769))
assert.ok(door.local(end)[1]>=.30,'cannot traverse wall even at low FPS')
for(const shape of courtBarriers(data))sample(shape[0][0],false,'sports barrier')
// The sunken square should be visible through the two cut layers, with
// walkable stairs in both directions and no straight drop across a guard.
const court=frame([922.692,270.103],32*Math.PI/180)
const soil:Campus['buildings'][0]['plan'][]=JSON.parse(readFileSync('public/data/earth.json','utf8'))
checkWaterSight(data,soil)
const surfaces=soil.concat(data.areas.filter(a=>a.layer!=='campus').map(a=>a.plan))
for(const u of [-12,0,11])for(const v of [-5,0,5]){
  const p=court.q(u,v)
  assert(!surfaces.some(area=>inside(p,area)),'no roof over south square')
}
for(const poly of researchBarriers(data.buildings))sample(poly[0][0],false,'research entrance')
for(const poly of workshopBarriers(data.buildings))sample(poly[0][0],false,'workshops entrance')
for(const poly of artsCenterBarriers(data.buildings))sample(poly[0][0],false,'arts-center entrance')
for(const poly of mechanicsBarriers(data.buildings))sample(poly[0][0],false,'mechanics entrance')
for(const poly of energyBarriers(data.buildings))sample(poly[0][0],false,'energy entrance')
// Both ways up to the institute must reach the same unbroken landing.
const institute=frame([-773.98,-386.22],Math.atan2(11.29,57.53))
for(const stairs of [true,false]){
  const at=(k:number)=>stairs?institute.q(12.56,6.4-k*.05):institute.q(25.2-k*.10,1.12)
  let pos=at(0)
  let height=ground.at(...pos)!
  for(let i=1;i<=100;i++){
    const goal=at(i)
    pos=ground.move(pos,goal[0]-pos[0],goal[1]-pos[1],height)
    assert.ok(Math.hypot(pos[0]-goal[0],pos[1]-goal[1])<.002,'energy institute entry '+i)
    const next=ground.at(...pos,height)
    assert.ok(next!==null&&Math.abs(next-height)<(stairs?.19:.06),'step or ramp at '+i+' in '+pos)
    height=next
    sample(pos,true,'energy institute')
  }
  sample(pos,true,'energy platform',.67)
}
for(const poly of mailBarriers(data.buildings))sample(poly[0][0],false,'mail entrance')
for(const poly of westCourtBarriers(data.buildings))sample(poly[0][0],false,'west-courts entrance')
{
  const {q}=frame([-758.43,531.33],-76*Math.PI/180)
  // Through the opened leaves, then alongside the counter's projection.
  for(const u of [-1.42,0,1.42])for(let i=-14;i<=8;i++)sample(q(u,i*.25),true,'west 8 passage')
  for(const v of [-4.58,-4.1,-3.55,-3.02]){
    sample(q(2.03,v),true,'west 8 counter approach')
    sample(q(2.06,v),false,'west 8 counter edge')
  }
  sample(q(1.55,-2.47),true,'west 8 beside right leaf')
  sample(q(1.71,-2.47),false,'west 8 right leaf')
  sample(q(3.66,-.53),true,'west 8 outside booth')
  sample(q(3.66,-.61),false,'west 8 booth window')
  sample(q(3.66,-.735),false,'west 8 front wall')
}
for(const poly of northHallBarriers(data.buildings))sample(poly[0][0],false,'north-halls entrance')
for(const poly of recreationBarriers(data.buildings))sample(poly[0][0],false,'recreation entrance')
for(const poly of eastSiteBarriers(data.buildings))sample(poly[0][0],false,'east-sites entrance')
for(const poly of hydraulicsBarriers(data.buildings))sample(poly[0][0],false,'hydraulics entrance')
for(const poly of westHallBarriers(data.buildings))sample(poly[0][0],false,'west-halls entrance')
for(const poly of eastResidenceBarriers(data.buildings))sample(poly[0][0],false,'east residence entrance')
for(const poly of southLivingBarriers(data.buildings))sample(poly[0][0],false,'sunken terrace guard')
for(const poly of wenxiangBarriers(data.buildings))sample(poly[0][0],false,'courtyard pillar')
for(const side of [-1,1]){
  let p=court.q(0,side*6-2)
  let y=ground.at(...p)!
  for(let k=1;k<=120;k++){
    const q=court.q(0,side*(6-k*.1)-2)
    p=ground.move(p,q[0]-p[0],q[1]-p[1],y)
    assert(Math.hypot(p[0]-q[0],p[1]-q[1])<.005,'sunken terrace steps')
    const next=ground.at(...p,y)
    assert(next!==null&&Math.abs(next-y)<.06,`smooth ramp over steps ${side}, ${k}, ${y} to ${next} at ${p}`)
    y=next
    sample(p,true,'south stair')
  }
  sample(p,true,'south terrace',side===1?.056:-3.17)
}
for(const pt of [[347.39,-343.09],[437.84,-395.24],[416.5,-392.74]] as Point[])
  sample(pt,true,'through the Wenxiang galleries')
const south=frame([738.5,94.5],Math.atan2(-59,45))
for(let u=-36;u<37;u+=2)sample(south.q(u,0),true,'skybridge')
sample(south.q(0,0),true,'skybridge height',5.96)
for(let u=-9;u<=9;u+=2){
  const start=south.q(u,-9),end=south.q(u,9)
  const walk=ground.move(start,end[0]-start[0],end[1]-start[1],0)
  assert.ok(Math.hypot(walk[0]-end[0],walk[1]-end[1])<.01,'below overpass')
  for(let v=-5;v<=5;v+=.2){
    const y=ground.at(...south.q(u,v),0)
    assert.ok(y!==null&&y<.2,'road continues beneath the bridge')
    checked++
  }
}
for(const u of [-17,17])assert.equal(ground.at(...south.q(u,0),0),null,'bridge pier')
const climb=south.q(-39,0),alight=south.q(39,0)
const over=ground.move(climb,alight[0]-climb[0],alight[1]-climb[1])
assert.ok(Math.hypot(over[0]-alight[0],over[1]-alight[1])<.01,'walk the entire overpass')
assert.equal(ground.nearest([2000,0],20),null)
console.log('Verified '+checked+' navigation samples, '+data.buildings.length+' models, '+trees.length+' trees.')
