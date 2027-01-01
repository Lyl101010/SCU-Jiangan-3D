import {views} from '../core/views'
import {researchVolumes} from '../model/research'
import {entranceSteps} from '../model/wingEntry'
import { Vector3 } from 'three'
import type { Campus, Polygon, Vec } from '../core/types'
import {gradeAt} from '../core/grades'
import {canalSite} from '../model/canalPlan'
import {track,trackAxes} from '../model/trackPlan'
import {riverSite} from '../model/riverPlan'
import { touches } from '../core/geometry'
import { sportsMasts,sportsMastVolumes } from '../model/sportsLamp'
import { arenaBarriers,arenaRoofVolumes,drum,gymRow,parkedBikes,stairLevel } from '../model/arenaPlan'
import { swimVolumes } from '../model/swimPlan'
import { tennisVolumes } from '../model/services'
import { qizhiVolumes } from '../model/qizhiPlan'
import {wingTopVolumes} from '../model/wings'
import { lakeLanding } from '../model/wingLanding'
import { terrace } from '../model/wingPaving'
import { serviceRun } from '../model/wingService'
import {caseBase,casePosts,caseHead,caseSill,cases} from '../model/qimingCasePlan'
import {islandCars} from '../model/islandParking'
import {canalDisplay} from '../model/canalDisplay'
import {approachHedges} from '../model/canalApproach'
import {screens} from '../model/qimingReturnPlan'
import {walkPosts} from '../model/qimingWalkPlan'
import { qimingBarriers } from '../model/qimingArcade'
import { hanyaVolumes } from '../model/hanya'
import { hydraulicsBarriers } from '../model/hydraulics'
import { recreationBarriers } from '../model/recreation'
import { lawHeight,lawVolumes } from '../model/lawPlan'
import { wenxiangBarriers,wenVolumes } from '../model/wenxiang'
import { diningBarriers } from '../model/youthPlan'
import {westBikeParts} from '../model/westBike'
import {gardenFixtures,panelBoxes} from '../model/westFixtures'
import {laneLamps} from '../model/westLamps'
import {laneBeds} from '../model/westLanePlan'
import {westOverhangs} from '../model/westTiles'
import {northwestRowOverhangs} from '../model/northwestRows'
import {eastTowerVolumes} from '../model/eastTowerPlan'
import {eastThirdOverhangs} from '../model/eastResidences'
import {blockVolumes} from '../core/buildingPlan'
import {sixSupports,eightSupports} from '../model/eastCourtPlan'
import { residenceDoor,newEast } from '../model/residencePlan'
import { eastSixGate } from '../model/eastTowerPlan'
import { eastEntry } from '../model/eastEntry'
import { eastGateVolumes } from '../model/axial'
import { southVolumes } from '../model/landscape'
import { marketVolumes } from '../model/market'
import { inStair } from '../model/libraryTerrace'
import { shoreHeight } from '../model/shore'
import { southLivingHeight } from '../model/southLiving'

/** Starting a view also runs OrbitControls.update(). All presets must fit
 * this range, including river walks and stepped areas below campus level. */
export const orbitRange={minDistance:4,maxDistance:3750,minPolarAngle:.02,maxPolarAngle:Math.PI*.85}
export function orbitMinimum(eye:Vector3,data:Campus){
  const h=gradeAt(riverSite(data).walkable,eye.x,eye.z)
  if(h!==undefined&&!data.areas.some(a=>a.layer==='bridge'&&touches([eye.x,eye.z],a.plan,.65)))
    return Math.max(-.82,h)+1.44
  // Low trackside tripod. Raise the orbit floor smoothly again when the
  // camera leaves the lanes. Walking still uses the regular eye height.
  if(eye.y<1.45){
    // Low photo tripods at the gallery and research porch. Blend
    // back to the normal floor outside each individual viewpoint.
    let minimum=1.44
    for(const {eye:[u,h,v]} of [views.galleryPath,views.galleryPane,views.researchPorch,views.researchPlaque]){
      const distance=Math.hypot(eye.x-u,eye.z-v)
      const floor=h-.046
      if(distance<2.1)minimum=Math.min(minimum,floor+(1.44-floor)*distance/2.1)
    }
    if(minimum<1.44)return minimum
    const [x,z]=trackAxes.local([eye.x,eye.z])
    const r=Math.hypot(x,Math.max(0,Math.abs(z)-track.straight))-track.inner
    const off=Math.max(0,-r,r-8*track.width)
    if(off<.7)return track.paintHeight+1+(1.44-track.paintHeight-1)*off/.7
  }
  // The panorama tripod on a low causeway was about 1.19 m above
  // paving. Leave the pedestrian eye height and other roads unchanged.
  if(eye.y<1.45&&canalSite(data).some(c=>touches([eye.x,eye.z],c.plan,.04)))return 1.25
  const bank=inStair(eye.x,eye.z)?shoreHeight(eye.x,eye.z):undefined
  return (bank??southLivingHeight(eye.x,eye.z)??lawHeight(eye.x,eye.z))+1.44
}

type Wall={shape:Polygon;left:number;right:number;rear:number;front:number;low:number;high:number}
const gap=.52

function contains(w:Wall,x:number,y:number,z:number){
  return y>=w.low&&y<=w.high&&x>=w.left&&x<=w.right&&z>=w.rear&&z<=w.front&&touches([x,z],w.shape,gap)
}

/** Estimate the inward contact normal at the last safe point, including
 * the rounded ends of short piers. A vertical hit belongs to a slab. */
function normalAt(w:Wall,x:number,y:number,z:number,n:Vector3){
  if(y>w.high||y<w.low){n.set(0,y>w.high?-1:1,0);return}
  let best=Infinity
  for(const ring of w.shape)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[j],[r,s]=ring[i]
    const dx=r-a,dz=s-b
    const k=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    const u=a+k*dx-x,v=b+k*dz-z,d=u*u+v*v
    if(d<best){best=d;n.set(u,0,v)}
  }
  n.normalize()
}

type Shelter={start:number;end:number;dy:number}
export type Arc={rise:number;lift:number;shelter?:Shelter}

/** Keep travelling horizontally below a shallow canopy. Ease the
 * change of vertical velocity at the eave, including on the way back. */
function vertical(k:number,s?:Shelter){
  if(!s)return k
  const t=Math.max(0,Math.min(1,(k-s.start)/(s.end-s.start)))
  const ease=(x:number)=>x*x*(10-25*x)
  if(s.start>0&&t<.2)return ease(t)
  if(s.end<1&&t>.8)return 1-ease(1-t)
  return t
}
export function arcHeight(path:Arc,k:number){
  const t=vertical(k,path.shelter)
  const s=4*t*(1-t)
  return (t-k)*(path.shelter?.dy??0)+s*path.rise+Math.sqrt(s)*path.lift
}

/** Manual orbit, dolly and pan are allowed off the footpaths, over water
 * and above roofs. Keep only structural volumes, independent of mesh LOD.
 * The lower walls of a portico need not match its upper storeys. */
export class OrbitWalls {
  private walls:Wall[]=[]
  private highest=0
  private normal=new Vector3()
  private contact=new Vector3()
  constructor(data:Campus){
    const {buildings}=data
    const add=(shape:Polygon,bottom:number,top:number)=>{
      const x=shape[0].map(p=>p[0]),z=shape[0].map(p=>p[1])
      this.walls.push({shape,left:Math.min(...x)-gap,right:Math.max(...x)+gap,
        rear:Math.min(...z)-gap,front:Math.max(...z)+gap,low:bottom-gap,high:top+gap})
      this.highest=Math.max(this.highest,top+gap)
    }
    for(const part of Object.values(gardenFixtures))add(part.shape,part.base,part.top)
    for(const part of westBikeParts)add(part.shape,0,part.top)
    for(const car of islandCars(data))add(car.footprint,0,car.top)
    approachHedges({detail:false,volume:add})
    canalDisplay({detail:false,volume:add})
    for(const arm of panelBoxes)add(arm.shape,arm.low,arm.high)
    for(const bed of laneBeds)add(bed.shape,0,bed.top)
    for(const {plinth,shade,top} of laneLamps){
      add(plinth,0,top-.4)
      add(shade,top-.5,top)
    }
    for(const b of buildings){
      const {id,kind,height,plan}=b
      const lower=(parts:Polygon[],ceiling:number)=>{
        for(const p of parts)add(p,0,ceiling)
        add(plan,ceiling,height)
      }
      if(kind==='arena'||kind==='aquatic')sportsMastVolumes(sportsMasts[kind],add)
      if(id==='w599562724')tennisVolumes(b,add)
      else if(kind==='arena'){
        const [hall,annex,stair,...rest]=arenaBarriers()
        arenaRoofVolumes(add)
        add(stair,0,stairLevel(7)+1.21)
        add(hall,0,gymRow.lintel)
        add(annex,0,gymRow.rim)
        for(const post of rest.slice(parkedBikes.length))add(post,0,gymRow.lintel)
        add([drum(.04,.04,6)],gymRow.lintel,gymRow.ledge)
        add([drum(0,-3.25,6)],gymRow.ledge,gymRow.head)
        add([drum(.28,.28,6)],gymRow.head,gymRow.cap)
      }else if(kind==='aquatic')swimVolumes(height,add)
      else if(kind==='qizhi')qizhiVolumes(b,add)
      else if(kind==='qiming'){
        lower(qimingBarriers(),3.87)
        for(const {plan} of screens)add(plan,0,1.734)
        for(const {plan,low,top} of [caseBase,...cases,...casePosts,caseHead,caseSill])add(plan,low,top)
        for(const {plan,top} of walkPosts)add(plan,0,top)
      }
      else if(kind==='art')hanyaVolumes(add)
      else if(kind==='law')lawVolumes(b,add)
      else if(id==='w599652565')add(hydraulicsBarriers([b])[0],0,height)
      else if(id==='w599640332')lower(recreationBarriers([b]),3.79)
      else if(id==='w604433538'||id==='w604433541'||id==='w604433542')wenVolumes(b,add)
      else if(id==='w604433537'){
        const [main,...piers]=wenxiangBarriers([b]).slice(2)
        add(main,0,height)
        for(const p of piers)add(p,0,10.49)
        add(plan,4.02,10.49)
      }else{
        blockVolumes(b,(shape,h)=>add(shape,0,h))
        eastThirdOverhangs(b,add)
        westOverhangs(b,add)
        northwestRowOverhangs(b,add)
        eastTowerVolumes(b,add)
        if(kind==='wing')wingTopVolumes(b,add)
        if(id==='w604436543'){
          for(const step of entranceSteps(plan[0]))add(step.plan,0,step.height)
          const landing=lakeLanding(plan[0])
          for(const {shape,top} of landing.guards)add(shape,0,top)
          for(const {shape} of landing.walks)add(shape,0,.85)
          const court=terrace(plan[0])
          const {base,loop}=serviceRun(plan[0])
          for(let i=1;i<base.length;i++){
            const strip=[base[i-1],base[i],loop[i+1],loop[i]]
            add([strip],0,2.067+Math.max(...strip.map(court.riseAt)))
          }
          for(const {shape,top} of court.guards)add(shape,0,top)
          for(const {shape,at} of court.walks)add(shape,0,Math.max(...shape[0].map(at)))
        }
        const gate=residenceDoor(b)
        if(gate?.surround){
          add(gate.surround,0,eastSixGate.top+.068)
          for(const t of id===newEast?sixSupports():eightSupports())add([t.outline],0,t.h+.085)
        }
        if(gate?.panel)add(gate.panel,0,gate.facade?3.88:3.14)
        if(gate?.canopy)add(gate.canopy,gate.canopyFloor,gate.canopyTop)
        if(gate?.eave)add(gate.eave,3.62,3.88)
        if(gate?.facade)add(gate.facade,0,height)
        if(id==='w599571305'){
          const [rotunda,...doors]=diningBarriers()
          add(rotunda,0,height)
          for(const p of doors)add(p,0,4)
        }
      }
    }
    researchVolumes(buildings,add)
    marketVolumes(buildings,add)
    eastGateVolumes(add)
    eastEntry({detail:false,volume:add})
    southVolumes(data,add)
  }
  clear([x,y,z]:readonly number[]){
    return y>this.highest||!this.walls.some(w=>contains(w,x,y,z))
  }
  /** Keep the north-facing azimuth even when its normal resting point is
   * on the other side of a roof. Raise only an obstructed destination. */
  north(eye:Vector3,target:Vector3):Vec{
    const d=Math.max(22,Math.min(3600,eye.distanceTo(target)))
    const h=Math.max(.52*d,eye.y-target.y)
    const x=target.x,z=target.z+Math.sqrt(Math.max(1,d*d-h*h))
    let y=target.y+h
    if(!this.clear([x,y,z])){
      for(const w of this.walls)if(w.high>y&&contains(w,x,w.high,z))y=w.high+2
    }
    return [x,y,z]
  }
  /** Plan the height once per transition. Retain the original sightline
   * whenever possible. An extra half ellipse rises more steeply near the
   * two ends than the default parabola. Allow a level approach to a short
   * awning. Keep a direct cut for deep roofs or obstructed approaches. */
  arc(from:Vector3,to:Vector3):Arc|null{
    const d=from.distanceTo(to)
    const rise=Math.min(260,d*.29)*Math.max(.1,1-Math.min(from.y,to.y)/490)
    const path:Arc={rise,lift:0}
    if(Math.min(from.y,to.y)>this.highest)return path
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
    const steps=Math.max(2,Math.ceil(Math.hypot(dx,dz)/.24))
    const left=Math.min(from.x,to.x),right=Math.max(from.x,to.x)
    const rear=Math.min(from.z,to.z),front=Math.max(from.z,to.z)
    const near=this.walls.filter(w=>w.left<=right&&w.right>=left&&w.front>=rear&&w.rear<=front)
    const open=(eye:Vector3,dir:number)=>{
      for(let i=0;i<=Math.min(25,steps*.25);i++){
        const k=i*dir/steps,x=eye.x+dx*k,z=eye.z+dz*k
        if(!near.some(w=>w.high>=eye.y&&contains(w,x,w.high,z)))return i/steps
        if(near.some(w=>contains(w,x,eye.y,z)))break
      }
      return -1
    }
    const start=open(from,1),finish=open(to,-1)
    if(start<0||finish<0)return null
    if(start||finish)path.shelter={start,end:1-finish,dy}
    // The half ellipse is steepest at departure and arrival. A view
    // just outside an eave can pass through its vertical margin before
    // the first 24 cm sample. Use 2 cm spacing over the first/last
    // three intervals, starting where any level approach ends.
    const first=Math.round(start*steps),last=steps-Math.round(finish*steps)
    const maxLift=Math.max(45,d*.66)
    for(let i=first;i<last;i++){
      const count=i-first<3||last-i<=3?12:1
      for(let j=1;j<=count;j++){
        const k=(i+j/count)/steps,t=vertical(k,path.shelter),s=4*t*(1-t)
        if(s<=0)continue
        const base=from.y+t*dy+rise*s
        if(base>this.highest)continue
        const x=from.x+k*dx,z=from.z+k*dz
        for(const w of near){
          if(w.high<base||!contains(w,x,w.high,z))continue
          path.lift=Math.max(path.lift,(w.high+1.5-base)/Math.sqrt(s))
          if(path.lift>maxLift)return null
        }
      }
    }
    return path
  }
  /** Return the safe fraction of the entire pending move. Controls can
   * dispatch several updates between rendered frames on slower devices. */
  limit(from:Vector3,to:Vector3,normal?:Vector3){
    const bottom=Math.min(from.y,to.y)
    if(bottom>this.highest||from.equals(to))return 1
    const top=Math.max(from.y,to.y)
    const left=Math.min(from.x,to.x),right=Math.max(from.x,to.x)
    const rear=Math.min(from.z,to.z),front=Math.max(from.z,to.z)
    const size=Math.max(right-left,front-rear,top-bottom)
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
    let end=1
    for(const w of this.walls){
      if(bottom>w.high||top<w.low||left>w.right||right<w.left||front<w.rear||rear>w.front)continue
      const hit=(t:number)=>contains(w,from.x+t*dx,from.y+t*dy,from.z+t*dz)
      // Interrupting a cinematic transition can start inside the margin.
      // Allow escape from that volume without disabling neighbouring ones.
      if(hit(0))continue
      const steps=Math.max(1,Math.ceil(size*end/.18))
      for(let i=1;i<=steps;i++){
        let high=end*i/steps
        if(!hit(high))continue
        let low=end*(i-1)/steps
        for(let j=0;j<10;j++){
          const mid=(high+low)/2
          if(hit(mid))high=mid
          else low=mid
        }
        if(normal)normalAt(w,from.x+dx*low,from.y+dy*low,from.z+dz*low,normal)
        end=low
        if(end===0)return 0
        break
      }
    }
    return end
  }
  /** Slide a glancing movement along the wall and check the resulting
   * segment as well. A near-perpendicular pan should stay put at contact.
   * Button dolly animates a single straight line, so check its chord too. */
  move(from:Vector3,to:Vector3,allowLift=false,straight=false){
    const {normal,contact}=this
    const fraction=this.limit(from,to,normal)
    if(fraction===1)return 1
    contact.lerpVectors(from,to,fraction)
    to.sub(contact)
    const depth=to.dot(normal)
    if(depth*depth<.78*to.lengthSq())to.addScaledVector(normal,-depth)
    else to.set(0,allowLift&&normal.y===0?Math.max(0,to.y):0,0)
    to.add(contact)
    to.lerpVectors(contact,to,this.limit(contact,to))
    if(straight)to.lerpVectors(from,to,this.limit(from,to))
    return fraction
  }
}
