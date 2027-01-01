import type { Campus, Point, Polygon } from '../core/types'
import { inside,touches } from '../core/geometry'
import {Footprint} from './footprint'
import { gradeAt,type Grades } from '../core/grades'
import {canalLevel,canalSite} from '../model/canalPlan'
import {hillBarriers} from '../model/hillGarden'
import { riverReservations } from '../model/riverGarden'
import { riverRails,riverSite } from '../model/riverPlan'
import { whiteLevel } from '../model/whitePlan'
import { gardenLevel } from '../model/bridgeBeds'
import { bridgeFrame, bridgeBlocked, bridgeHeight, gateBlocked } from '../model/axial'
import { frame } from '../model/api'
import { qizhiBarriers,qizhiFront } from '../model/qizhiPlan'
import { shuimingBarriers,shuimingFront } from '../model/shuimingPlan'
import { sportsMasts } from '../model/sportsLamp'
import { arenaApron,arenaBarriers } from '../model/arenaPlan'
import {poolStreetLevel} from '../model/swimDrive'
import { swimBarriers,swimHeight } from '../model/swimPlan'
import { yimingBarriers } from '../model/colleges'
import { jingxingBarriers } from '../model/jingxingPlan'
import { islandCars } from '../model/islandParking'
import { hedgeBarriers } from '../model/qimingGarden'
import {caseFeet} from '../model/qimingCasePlan'
import {screens} from '../model/qimingReturnPlan'
import {rampDepth,walkApron} from '../model/qimingWalkEdge'
import {avenueBeds,turfLevel,walkPosts} from '../model/qimingWalkPlan'
import { qimingBarriers,qimingHeight } from '../model/qimingArcade'
import { mingyuanBarriers,mingyuanHeight } from '../model/mingyuanPlaza'
import { serviceBarriers } from '../model/services'
import { wayfindingBarriers } from '../model/wayfinding'
import { entryBarriers } from '../model/eastEntry'
import { gateGardenBarriers } from '../model/gateGarden'
import { librarySteps,libraryBed,libraryDesk,librarySide } from '../model/library'
import {inStair} from '../model/libraryTerrace'
import { shoreHeight, shoreBarriers } from '../model/shore'
import { researchBarriers, researchHeight } from '../model/research'
import { workshopBarriers } from '../model/workshops'
import { artsCenterBarriers } from '../model/artsCenter'
import { mechanicsBarriers } from '../model/mechanics'
import { energyBarriers, energyHeight } from '../model/energy'
import { mailBarriers } from '../model/mail'
import {westGrates,westCovers} from '../model/westDrainage'
import {westBikeParts} from '../model/westBike'
import {gardenFixtures,panelBoxes} from '../model/westFixtures'
import {laneLamps} from '../model/westLamps'
import {laneMargins} from '../model/westMargins'
import {laneBeds,lawnGrade} from '../model/westLanePlan'
import { westCourtBarriers } from '../model/westCourts'
import { northHallBarriers } from '../model/northHalls'
import { recreationBarriers } from '../model/recreation'
import { eastSiteBarriers } from '../model/eastSites'
import { hydraulicsBarriers } from '../model/hydraulics'
import { westHallBarriers } from '../model/westHalls'
import {footprint} from '../core/buildingPlan'
import {eightId} from '../model/eastTowerPlan'
import {sixSupports,eightSupports} from '../model/eastCourtPlan'
import { residenceDoor,newEast } from '../model/residencePlan'
import {sixTreads} from '../model/sixSteps'
import { eastResidenceBarriers,eastSevenSteps } from '../model/eastResidences'
import { southLivingHeight,southLivingBarriers } from '../model/southLiving'
import { wenxiangBarriers,wenxiangHeight } from '../model/wenxiang'
import { southBarriers } from '../model/south'
import {southStone} from '../model/southGatePlan'
import { marketBarriers,marketHeight } from '../model/market'
import { courtBarriers } from '../model/courts'
import { lakeLanding } from '../model/wingLanding'
import { terrace } from '../model/wingPaving'
import { serviceRun } from '../model/wingService'
import {galleryBarriers} from '../model/wingGallery'
import {arrivalBlocks} from '../model/wingArrival'
import {wingArrival,wingGallery} from '../model/wings'
import { entranceSteps,entryLevel } from '../model/wingEntry'
import { diningBarriers,youthHeight } from '../model/youthPlan'
import {lawBarriers,lawHeight} from '../model/lawPlan'
import { publicBarriers } from '../model/landscape'
import {passageFloor} from '../model/artPassagePlan'
import {artStairFloor} from '../model/artStepPlan'
import { hanyaBarriers,hanyaHeight } from '../model/hanya'
import { furnitureObstacles } from '../model/streetFurniture'
import { hill } from '../world/planting'

export const eyeLevel=1.64
const radius=.315
export const overpass=frame([738.5,94.5],Math.atan2(-59,45))
const design=frame([-133.49,-170.94],Math.atan2(-.78859115,.61491788))
const yiming=frame([87.2,307.73],Math.atan2(-.79964465,.60047351))
const step=(x:number)=>Math.max(0,Math.min(1,x))
const surfaceHeight={stepLow:.15,stepHigh:.214,towerLow:.11,towerHigh:.1845,covered:.094,water:-1,river:-1,bridge:.13,building:-2,road:.05,path:.075,plaza:.07,curb:.08,sport:.09}
type Kind=keyof typeof surfaceHeight
type Entry={shape:Polygon;grade?:(p:Point)=>number;fast?:Footprint;kind:Kind;minX:number;minZ:number;maxX:number;maxZ:number}
const gridWidth=48
const tile=(x:number,z:number)=>Math.floor(x/gridWidth)+Math.floor(z/gridWidth)*4096
function level(x:number,z:number,bank:number) {
  let y=Math.max(energyHeight(x,z),researchHeight(x,z),wenxiangHeight(x,z),librarySteps(x,z),hill(x,z),hanyaHeight(x,z)??0,bank)
  const onStairs=(basis:ReturnType<typeof frame>,a:number,b:number,inside:number,outside:number,run:number,rise:number)=>{
    const [u,v]=basis.local([x,z])
    if(u>=a&&u<=b&&v>=inside&&v<=outside)y=Math.max(y,Math.min(1,(outside-v)/run)*rise)
  }
  y=Math.max(y,marketHeight(x,z),youthHeight(x,z),mingyuanHeight(x,z),qimingHeight(x,z),swimHeight(x,z),poolStreetLevel(x,z))
  onStairs(qizhiFront,96,106.5,76.8,82.35,3.6,1.5)
  const [a,b]=qizhiFront.local([x,z])
  if(a>=94.4&&a<=117.2&&b>=64.92&&b<=76.8)y=Math.max(y,1.5)
  onStairs(shuimingFront,15.7,33.5,0,3.8,1.9,.8)
  onStairs(yiming,9.3,14.34,0,6.1,3.9,1.65)
  y=Math.max(y,lawHeight(x,z))
  const [u,v]=design.local([x,z])
  if(u>=25.05&&u<=(v>7.11?34.45:32.4)&&v>=0&&v<=13.57)
    y=Math.max(y,2.1*(step((13.57-v)/4.76)+step((7.11-v)/4.76)))
  return y
}

/** The index is independent of which high-detail meshes have been streamed in.
 * A thin eye-level capsule slides along walls. Water is solid except where an
 * actual deck or one of the seven ladder-like connections crosses it. */
export class Ground {
  private readonly canal:ReturnType<typeof canalSite>
  private readonly river:Grades
  private campus:Footprint
  private cells=new Map<number,Entry[]>()
  private trunks=new Map<number,Point[]>()
  constructor(data:Campus,trees:Iterable<[number,number,number,number][]>,furnish=true) {
    this.canal=canalSite(data)
    this.river=riverSite(data).walkable
    this.campus=new Footprint(data.areas.find(a=>a.layer==='campus')!.plan)
    const insert=(shape:Polygon,kind:Kind,grade?:Entry['grade'])=>{
      const xs=shape[0].map(v=>v[0]),zs=shape[0].map(v=>v[1])
      const minX=Math.min(...xs)-radius,minZ=Math.min(...zs)-radius
      const maxX=Math.max(...xs)+radius,maxZ=Math.max(...zs)+radius
      const heavy=shape[0].length>48||shape.length>3
      const fast=heavy?new Footprint(shape,kind==='building'?radius:kind==='water'?.28:0):undefined
      const e={shape,kind,minX,minZ,maxX,maxZ,fast,grade}
      for(let i=Math.floor(minX/gridWidth);i<=Math.floor(maxX/gridWidth);i++)
        for(let j=Math.floor(minZ/gridWidth);j<=Math.floor(maxZ/gridWidth);j++){
          const k=i+j*4096
          if(!this.cells.has(k))this.cells.set(k,[])
          this.cells.get(k)!.push(e)
        }
    }
    for(const b of data.buildings){
      if(b.id==='w599652565')continue // Chamfered corner and walls in hydraulicsBarriers.
      if(b.id==='w604433537')continue // Keep the passage beneath the connecting gallery open.
      if(b.id==='w599640332')continue // recessed wall and individual piers below
      if(b.id==='w599562724'){insert(b.plan,'sport');continue}
      if(b.kind==='arena'||b.kind==='aquatic')insert(sportsMasts[b.kind].stand,'building')
      if(b.kind==='arena'){
        for(const shape of arenaBarriers())insert(shape,'building')
        insert([arenaApron(b)],'covered')
        continue
      }
      if(b.kind==='qizhi'){for(const shape of qizhiBarriers(b))insert(shape,'building');continue}
      if(b.kind==='aquatic'){for(const shape of swimBarriers())insert(shape,'building');continue}
      if(b.kind==='law'){for(const shape of lawBarriers(b))insert(shape,'building');continue}
      if(b.kind==='art'){for(const shape of hanyaBarriers(false))insert(shape,'building');continue}
      // The theatre projects over open water. The colonnade has a recessed
      // ground floor and independent piers, unlike the roof outline on OSM.
      if(b.kind==='qiming'){
        for(const shape of qimingBarriers())insert(shape,'building')
        for(const {plan} of screens)insert(plan,'building')
        for(const {plan} of caseFeet)insert(plan,'building')
        for(const {plan} of walkPosts)insert(plan,'building')
        for(const {plan} of avenueBeds)insert(plan,'plaza',()=>turfLevel)
        for(const {rim} of walkApron(data.areas)?.parts??[])insert([rim],'plaza',
          p=>surfaceHeight.curb+(surfaceHeight.plaza-surfaceHeight.curb)*rampDepth(rim,p))
        continue
      }
      insert(footprint(b),'building')
      if(b.kind==='wing'){
        const portal=wingArrival(b)
        for(const shape of arrivalBlocks(portal))insert(shape,'building')
        for(const {shape,top} of portal.treads)insert(shape,'plaza',()=>top)
        const gallery=wingGallery(b)
        for(const shape of galleryBarriers(gallery))insert(shape,'building')
        for(const floor of [gallery.floor,...gallery.joints])insert(floor,'plaza',()=>entryLevel)
        for(const step of gallery.steps)insert(step,'stepLow')
      }
      if(b.id==='w604436543'){
        insert(serviceRun(b.plan[0]).plan,'building')
        for(const {guards,walks} of [lakeLanding(b.plan[0]),terrace(b.plan[0])]){
          for(const {shape} of guards)insert(shape,'building')
          for(const {shape,at} of walks)insert(shape,'plaza',at)
        }
        for(const {plan,height} of entranceSteps(b.plan[0]))insert(plan,'plaza',()=>height)
      }
      const door=residenceDoor(b)
      if(door){
        if(b.id===newEast){
          for(const t of sixSupports())insert([t.outline],'building')
          for(const {plan,top} of sixTreads(door.f))insert(plan,'plaza',()=>top)
        }else{
          if(b.id===eightId)for(const t of eightSupports())insert([t.outline],'building')
          insert(door.first,door.tower?'towerLow':'stepLow')
          insert(door.second,door.tower?'towerHigh':'stepHigh')
        }
        if(door.panel)insert(door.panel,'building')
        if(door.facade)insert(door.facade,'building')
      }
      if(b.id==='w604461377')for(const fins of yimingBarriers(b))insert(fins,'building')
    }
    for(const shape of librarySide())insert(shape,'building')
    insert(libraryBed(),'building')
    insert(libraryDesk(),'building')
    for(const shape of shuimingBarriers())insert(shape,'building')
    for(const shape of mingyuanBarriers())insert(shape,'building')
    for(const shape of serviceBarriers(data.buildings))insert(shape,'building')
    for(const shape of wayfindingBarriers(data))insert(shape,'building')
    for(const shape of entryBarriers())insert(shape,'building')
    for(const shape of gateGardenBarriers())insert(shape,'building')
    for(const shape of shoreBarriers(data))insert(shape,'building')
    for(const shape of diningBarriers())insert(shape,'building')
    for(const shape of hillBarriers())insert(shape,'building')
    for(const shape of riverReservations(data))insert(shape,'building')
    for(const shape of riverRails(data))insert(shape,'building')
    for(const shape of publicBarriers(data))insert(shape,'building')
    for(const shape of researchBarriers(data.buildings))insert(shape,'building')
    for(const shape of workshopBarriers(data.buildings))insert(shape,'building')
    for(const shape of artsCenterBarriers(data.buildings))insert(shape,'building')
    for(const shape of mechanicsBarriers(data.buildings))insert(shape,'building')
    for(const shape of energyBarriers(data.buildings))insert(shape,'building')
    for(const shape of mailBarriers(data.buildings))insert(shape,'building')
    for(const {shape,height} of [...laneMargins,...westCovers,...westGrates])insert(shape,'plaza',()=>height)
    for(const bed of laneBeds)insert(bed.shape,'building')
    for(const part of [...Object.values(gardenFixtures),...panelBoxes,...westBikeParts])insert(part.shape,'building')
    for(const light of laneLamps)insert(light.plinth,'building')
    for(const shape of westCourtBarriers(data.buildings))insert(shape,'building')
    for(const shape of northHallBarriers(data.buildings))insert(shape,'building')
    for(const shape of recreationBarriers(data.buildings))insert(shape,'building')
    for(const shape of eastSiteBarriers(data.buildings))insert(shape,'building')
    for(const shape of hydraulicsBarriers(data.buildings))insert(shape,'building')
    for(const shape of westHallBarriers(data.buildings))insert(shape,'building')
    for(const shape of eastResidenceBarriers(data.buildings))insert(shape,'building')
    for(const {plan,top} of eastSevenSteps(data.buildings))insert(plan,'plaza',()=>top)
    for(const shape of southLivingBarriers(data.buildings))insert(shape,'building')
    for(const shape of wenxiangBarriers(data.buildings))insert(shape,'building')
    for(const shape of southBarriers(data.buildings))insert(shape,'building')
    for(const shape of marketBarriers(data.buildings))insert(shape,'building')
    if(furnish)for(const shape of furnitureObstacles())insert(shape,'building')
    for(const shape of courtBarriers(data))insert(shape,'building')
    for(const row of jingxingBarriers)insert(row,'building')
    for(const hedge of hedgeBarriers())insert(hedge,'building')
    for(const car of islandCars(data))insert(car.footprint,'building')
    for(const a of data.areas){
      if(a.id==='west-turf'){insert(a.plan,'plaza',lawnGrade);continue}
      // The short grass in each recessed bed is ringed in stone.
      // Like the east garden, walk around the rim rather than routing
      // through the planting as soon as the trunk is out of the way.
      if(a.id==='canal-grove'||a.id==='canal-mouth'){
        for(const pit of a.plan.slice(1))insert([pit],'building')
      }
      if(a.id==='east-rim'){insert([a.plan[0]],'building');continue}
      if(['east-setts','east-band','east-border','east-lane','eight-front','eight-edge','eight-strip'].includes(a.id)){
        insert(a.plan,'plaza',()=>.056)
        continue
      }
      if(a.id==='east-return'){insert(a.plan,'road',()=>.045);continue}
      if(a.id==='qiming-rim'){insert([a.plan[0]],'building');continue}
      if(a.id==='long'||a.id==='e-south-bridge'||!(a.layer in surfaceHeight))continue
      insert(a.plan,a.channel?'river':southStone(a.id)?'plaza':a.layer as Kind)
    }
    for(const row of trees)for(const [x,z] of row){
      const keys=new Set([tile(x-.52,z-.52),tile(x+.52,z-.52),tile(x-.52,z+.52),tile(x+.52,z+.52)])
      for(const key of keys){
        if(!this.trunks.has(key))this.trunks.set(key,[])
        this.trunks.get(key)!.push([x,z])
      }
    }
  }
  /** Returns the walkable ground level in metres, or null for a collision. */
  at(x:number,z:number,fromHeight?:number):number|null {
    const p:Point=[x,z]
    if(!Number.isFinite(x+z)||!this.campus.hit(x,z))return null
    if(gateBlocked(x,z)||bridgeBlocked(x,z))return null
    const deck=bridgeHeight(x,z)
    if(deck!==undefined)return deck
    const [u,v]=overpass.local(p)
    if(Math.abs(u)<37&&Math.abs(v)<3.22){
      const upper=.12+5.84*Math.min(1,(37-Math.abs(u))/16)
      // A visitor arriving along the road stays below the overpass. A
      // visitor ascending either ramp stays on the deck, behind its rails.
      if(fromHeight===undefined||fromHeight>1.25||upper<1.5){
        if(Math.abs(v)>2.48)return null
        return upper
      }
      if(upper<2.53||Math.hypot(Math.abs(u)-17,v)<1.15)return null
    }
    const index=tile(x,z)
    for(const [tx,tz] of this.trunks.get(index)||[])
      if((x-tx)**2+(z-tz)**2<.49**2)return null
    let water=false,banked=false,over=false,base=0
    for(const e of this.cells.get(index)||[]){
      if(x<e.minX||x>e.maxX||z<e.minZ||z>e.maxZ)continue
      if(e.kind==='building'){
        if(e.fast?e.fast.hit(x,z):touches(p,e.shape,radius))return null
      }else if(e.kind==='water'){
        if(e.fast?e.fast.hit(x,z):touches(p,e.shape,.28))water=true
      }else if(e.fast?e.fast.hit(x,z):inside(p,e.shape)){
        if(e.kind==='river')banked=true
        if(e.kind==='bridge')over=true
        base=Math.max(base,e.grade?e.grade(p):surfaceHeight[e.kind])
      }
    }
    const passage=passageFloor(x,z,fromHeight,radius)
    if(passage!==undefined)return passage
    const artStep=artStairFloor(x,z,fromHeight)
    if(artStep!==undefined)return artStep
    if(water&&!over)return canalLevel(p,this.canal)??null
    // Only the graded shoulder of the mapped channel is dry. The lower
    // wall, water, taper tips and other inaccessible parts stay closed.
    if(banked&&!over)return gradeAt(this.river,x,z)??null
    base=Math.max(base,whiteLevel(x,z))
    const bank=shoreHeight(x,z)??0
    // Follow the crown and shallow upper shoulder. Stop above the steep
    // drop to the lake. Keep the higher crossing surfaces independent.
    if(!over&&base===0&&bank<0)return bank<-.24&&!inStair(x,z,-.125)?null:bank
    if(x> -136&&x< -89&&z>110&&z<231)base=Math.max(base,gardenLevel(...bridgeFrame.local(p)))
    return southLivingHeight(x,z)??Math.max(base,level(x,z,bank))
  }
  nearest([x,z]:Point,max=145):Point|null{
    if(this.at(x,z)!==null)return [x,z]
    for(let r=.85;r<=max;r+=r<8?.9:2.7){
      const n=r<4?12:r<12?20:32
      for(let i=0;i<n;i++){
        const a=Math.PI*2*i/n
        const dx=x+r*Math.cos(a),dz=z+r*Math.sin(a)
        if(this.at(dx,dz)!==null)return [dx,dz]
      }
    }
    return null
  }
  move([x,z]:Point,dx:number,dz:number,atHeight?:number):Point{
    // Micro-steps cannot tunnel through a narrow railing on a slow device.
    const length=Math.hypot(dx,dz)
    if(!length)return [x,z]
    const n=Math.max(1,Math.ceil(length/.19))
    dx/=n;dz/=n
    let current=atHeight??this.at(x,z)??0
    const reach=(a:number,b:number)=>{
      const y=this.at(a,b,current)
      return y===null||Math.abs(y-current)>.46?null:y
    }
    for(let i=0;i<n;i++){
      const y=reach(x+dx,z+dz)
      if(y!==null){x+=dx;z+=dz;current=y;continue}

      // Stop at the first edge, irrespective of its bearing or step size.
      let low=0,high=1
      for(let j=0;j<12;j++){
        const t=(low+high)*.5
        const h=reach(x+t*dx,z+t*dz)
        if(h===null)high=t
        else low=t
      }
      x+=dx*low;z+=dz*low
      current=reach(x,z)??current
      const a=dx*(1-low),b=dz*(1-low)
      // At a head-on hit both sides are free. In a corner neither is.
      // In both cases holding forward must not create lateral motion.
      // Sample 16 mm on either side even when the previous fraction
      // left only a sliver. A full step could skip past a round corner.
      const probe=.016*n/length
      const left=reach(x-probe*dz,z+probe*dx)!==null
      const right=reach(x+probe*dz,z-probe*dx)!==null
      if(left===right)break
      // Search the half arc between the blocked heading and the open
      // side. Project only the remaining displacement onto the tangent.
      const turn=left?1:-1
      low=0;high=Math.PI/2
      for(let j=0;j<12;j++){
        const t=(low+high)*.5,c=Math.cos(t),s=turn*Math.sin(t)
        if(reach(x+c*(c*a-s*b),z+c*(c*b+s*a))===null)low=t
        else high=t
      }
      const c=Math.cos(high),s=turn*Math.sin(high)
      if(c<.005)break
      const u=x+c*(c*a-s*b),v=z+c*(c*b+s*a)
      const next=reach(u,v)
      if(next===null)break
      x=u;z=v;current=next
    }
    return [x,z]
  }
}
