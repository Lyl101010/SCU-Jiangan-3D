import {qimingCases} from './qimingCases'
import {qimingReturn} from './qimingReturn'
import {backProfile} from './qimingReturnPlan'
import {qimingWalk} from './qimingWalk'
import {classroomEndWall,qimingRoof,qimingRoofLevel} from './qimingRoof'
import {skyway} from './mingyuanLink'
import { frame } from './api'
import { hallReturn } from './hallReturn'
import { hallYaw,northEnd,returnWall,waterLobby } from './auditoriumPlan'
import { hallRoom,hollowCorner } from './hallRoom'
import { hallEntry } from './hallEntry'
import { qimingHall } from './qimingHall'
import { backAt as back,bay,clayBays,clayPitch,classroomPier,classroomRails,classroomRib,classroomShift,steppedFloors,cornerDepth,end,goldEnd,grid,qimingStorey as floor,notchFraction,notchHeight,qimingArcade,slotL,slotR,start } from './qimingArcade'
import { lobbyHeight,officeOrigin,officeYaw,towerLobby } from './mingyuanPlaza'
import type { Model, Surface } from './api'
import type { Building, Point, Vec } from '../core/types'

const wall = 0xd4d2c8
const edge = 0xe7e5da
const concrete = 0xa4a398
const sill = 0xc5c5be
const graphite = 0x374550
const clay = 0xf47c54
const paleGlass = 0x72909c
const blueGlass = 0x4e707f
const darkGlass = 0x334d58

/** Match control points by proximity, independent of the GeoJSON ring direction. */
function control(b: Building, seed: Point): Point {
  let found = seed, tolerance = 4
  for (const pt of b.plan[0]) {
    const d = Math.hypot(pt[0] - seed[0], pt[1] - seed[1])
    if (d < tolerance) { tolerance = d; found = pt }
  }
  return found
}

/** Reusable coordinates within one building, +Z points out of its front elevation. */
function site(m: Model, origin: Point, yaw: number) {
  const { p, q } = frame(origin, yaw)
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number,
    color: number, surface: Surface = 'stone') =>
    m.box(p((x0+x1)/2, (y0+y1)/2, (z0+z1)/2), [x1-x0, y1-y0, z1-z0], color, yaw, surface)
  const prism = (points: Point[], y0: number, y1: number, color: number, surface: Surface = 'stone') =>
    m.prism([points.map(([x,z]) => q(x,z))], y0, y1-y0, color, surface)
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec, color: number, surface: Surface = 'stone') =>
    m.quad(p(...a), p(...b), p(...c), p(...d), color, surface)
  const beam = (a: Vec, b: Vec, w: number, h: number, color: number, surface: Surface = 'metal') =>
    m.beam(p(...a), p(...b), w, h, color, surface)
  return { m, p, q, box, prism, quad, beam, yaw }
}
export type Site = ReturnType<typeof site>

/** A strip of connected curtain wall, optionally divided into panes. */
function glazing(s: Site, detail: boolean, x0: number, x1: number, y0: number, y1: number,
  z: number, nx: number, ny: number, glass: number = darkGlass, trim: number = graphite) {
  s.box(x0,x1,y0,y1,z-.19,z,glass,'glass')
  if (detail) {
    for (let i=0; i<=nx; i++) {
      const x = x0+(x1-x0)*i/nx
      s.box(x-.046,x+.046,y0,y1,z-.015,z+.088,trim,'metal')
    }
  }
  for (let j=1; j<ny; j++) {
    const y = y0+(y1-y0)*j/ny
    s.box(x0,x1,y-.08,y+.08,z-.018,z+.06,trim,'metal')
    if (detail) s.box(x0,x1,y-.39,y-.08,z-.028,z+.018,0x44535b,'metal')
  }
}

/** Build around the recessed two-storey opening. Its soffit, return walls and floor are real faces. */
function qimingShell(s: Site, detail: boolean) {
  const { prism, box, beam, m, yaw } = s
  const front = -.42
  const section = (l: number, r: number, v: number, y0: number, y1: number) => {
    const plan: Point[] = [[l,v],[r,v],...backProfile(Math.max(l,12.5),r)]
    if (l < 12.5) plan.push([12.5,-5.23],[l,-5.23])
    prism(plan,y0,y1,wall,'plaster')
  }
  section(start,slotL,-3.2,0,floor)
  section(start,slotL,front,floor,25.54)
  section(slotL,slotR,front,0,12.77)
  section(slotL,slotR,front,20.44,25.54)
  section(slotR,end,front,0,17.02)
  section(slotR,end-.28,front,17.02,25.54)
  classroomEndWall(s,detail)
  prism([[.17,cornerDepth],[start,cornerDepth],[start,.01],[end,.01],[end,back(end)-.22],[9.36,-23.32]],25.54,qimingRoofLevel,0x515658,'roof')

  // The short golden return projects out in front of the darker corner.
  const {u,v,span:l,face}=goldEnd
  const head=site(m,s.q(u,v),yaw+goldEnd.yaw)
  const notch=l*notchFraction
  const cornice=notchHeight
  prism([[.19,cornerDepth-.37],[start+.11,cornerDepth-.37],[start+.11,-5.23],
    [12.55,-5.23],[12.55,-23.16],[8.55,-12.32],[5.78,-13.53]],0,25.64,concrete)
  // A single L profile. The front and back share the same diagonal.
  // There is no divider or T junction above the recessed curtain wall.
  const outline:Point[]=[[-.08,cornice],[notch,cornice],[notch,.05],[l+.04,.05],[l+.04,26.08],[-.08,26.08]]
  const plane=(z:number)=>outline.map(([x,y])=>head.p(x,y,z))
  const skin=plane(face),lining=plane(-.39)
  const panel=(a:Vec,b:Vec,c:Vec,d:Vec)=>m.quad(a,b,c,d,0xffde81,'facingPanel')
  for(const [a,b,c,d] of [[0,1,4,5],[1,2,3,4]]){
    panel(skin[a],skin[b],skin[c],skin[d])
    panel(lining[d],lining[c],lining[b],lining[a])
  }
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length
    panel(skin[i],lining[i],lining[j],skin[j])
  }
  head.box(-.08,notch,cornice-.33,cornice,-3.45,.019,0xa59269,'metal')
  head.box(notch-.08,notch+.02,.03,cornice,-3.45,.044,0xddbd6b,'facingPanel')
  glazing(head,detail,-1.19,notch,0,cornice-.32,-3.03,7,4,paleGlass)
  head.box(-1.24,-1.01,0,cornice-.33,-3.37,-2.95,graphite,'metal')
  // The frame closes inside the return, behind the exposed folded edge.
  const jamb=.39
  glazing(s,detail,jamb,start-.04,.02,26.028,cornerDepth,5,6,0x374f51,0x273234)
  // A full-height yellow reveal faces the plaza beside the arcade.
  box(start-.12,start+.03,.08,26.08,cornerDepth-.08,.047,0xf4d373,'facingPanel')
  box(.026,start,26.028,26.094,cornerDepth-.29,cornerDepth+.043,0x71684e,'metal')
  if(detail){
    for(let j=1;j<25;j++){
      if(j%4===0)continue
      const h=j*26/24
      box(jamb,start-.08,h-.021,h+.021,cornerDepth-.018,cornerDepth+.042,0x2f3b35,'metal')
    }
    for(let j=1;j<12;j++){
      if(j%3===0)continue
      const h=j*(cornice-.32)/12
      head.box(-1.19,notch,h-.028,h+.028,-3.07,-2.982,0x939f9f,'metal')
    }
    head.box(notch,l,.01,.35,.049,.126,0x827760)
  }
  qimingArcade(s,detail)

  // Recessed curtain wall leaves the far side of the terrace open to the courtyard.
  box(slotL,slotR,12.77,12.95,-5.81,.28,0x928776,'paving')
  box(slotL,slotR,12.95,13.65,-.36,.24,clay,'brick')
  box(slotL,slotR,20.36,20.45,-8,.1,0x686c69)
  box(slotL,slotR,20.42,21.21,-.41,.135,0xbabbb6)
  for (const x of [slotL,slotR-.09])
    box(x,x+.09,12.94,20.37,-10,-.51,0x7b7d78)
  glazing(s,detail,slotL,slotR-4.9,12.78,20.36,-7.4,6,2,0x63868a)
  if (detail) {
    beam([slotL,14.05,.05],[slotR,14.05,.05],.075,.075,0x4e514c)
    for (let i=0; i<=8; i++) {
      const x = slotL+(slotR-slotL)*i/8
      box(x-.035,x+.035,13.65,14.06,.011,.087,0x6c716c,'metal')
    }
    for (const x of [slotL,slotR-.16])
      box(x,x+.16,12.97,20.36,-7.5,-.34,concrete)
  }
  qimingRoof(s,detail)
  box(start,end,25.22,26.08,-.47,.23,edge)
  box(start,end,26.08,26.18,-.48,.27,sill,'metal')
}

/** Lake elevation, read from the 40421 telephoto and the plaza angle.
 * The first opening is narrow. Two courses stop at the open terrace.
 * The red wall below the long transom has its own rhythm of paired slots. */
function qimingFacade(s:Site,detail:boolean){
  const {box,quad}=s
  const split=grid(16),{left:terra,right:away,grille}=clayBays
  const strip=(l:number,r:number,y:number,h:number,z:number,c:number)=>{
    quad([l,y,z],[r,y,z],[r,y+h,z],[l,y+h,z],c,'metal')
  }
  const band=(a:number,b:number,f:number)=>{
    const x0=grid(a),x1=grid(b),y=f*floor
    const half=classroomPier*.5
    const offset=steppedFloors.includes(f)?classroomShift:0
    const cuts=[{x:x0,l:x0,r:x0+half}]
    const pier=(x:number)=>{
      const last=cuts[cuts.length-1]
      // Clip the shifted end bays against the jambs. At the yellow
      // return the first short opening becomes a continuous wall.
      const l=x-half,r=Math.min(x+half,x1)
      if(l-last.r<.18){
        last.r=Math.max(last.r,r)
        last.x=x
      }else cuts.push({x,l,r})
    }
    for(let i=.5;i<=b;i++)if(i>a)pier(grid(i)-offset)
    pier(x1)
    // Deep reveals hide most of the glass from Knowledge Square.
    // The lower edge of each top-hung vent stays within the jamb.
    const z=f?-.048:-.304
    const [low,high]=f?classroomRails:[1.383,3.088]
    const rim=f?0xfffef4:0xabaeaa,joint=f?0x91938e:0x55605f
    const railHeight=f?(detail?.112:.122):(detail?.066:.075)
    if(!detail)box(x0,x1,y+.518,y+3.73,z-.164,z,blueGlass,'glass')
    for(const [i,{x,l:left,r:right}] of cuts.entries()){
      const edge=i===0||i===cuts.length-1
      box(left,right,y+.067,y+floor-.08,-.44,.042,f?0xc2c1ba:0xd0cfc9,'plaster')
      if(i===cuts.length-1)continue
      const l=right+.043,r=cuts[i+1].l-.037
      // Preserve the transoms and centre mullion in the distant model.
      for(const h of [low,high]){
        const bottom=y+h-railHeight/2
        strip(l,r,bottom,railHeight,z+.068,rim)
        if(detail&&f)strip(l,r,bottom-.039,.039,z+.045,0x484b49)
      }
      if(!detail){
        if(r-l>1.62)strip((l+r)/2-.055,(l+r)/2+.055,y+.544,3.162,z+.09,rim)
        continue
      }
      const id=Math.round((x-start)/bay+.5)
      const rng=(id*37+f*19+f*id)%29
      const c=[0x586876,0x536b7d,0x465967,0x6b7981,0x506576][rng%5]
      box(l-.06,r+.05,y+.556,y+3.764,-.496,z,c,rng<9?'lit':'glass')
      // Return, transom and a projecting metal sill. Thin intermediate
      // mullions share the glass bay rather than crossing the solid piers.
      strip(l-.043,r+.043,y+.535,.094,z+.096,joint)
      strip(l-.043,r+.043,y+3.607,.116,z+.086,joint)
      for(const u of [l,r])strip(u-.045,u+.045,y+.583,3.088,z+.074,rim)
      box(l-.122,r+.122,y+.478,y+.577,z-.128,f?.088:.114,0xb6b4af)
      const center=(l+r)/2
      if(r-l>1.62){
        box(center-.042,center+.042,y+.544,y+3.706,z-.048,z+.09,rim,'metal')
        if(rng===11||rng===15||rng===27){
          // A top-hung vent opening slightly out of its reveal.
          const lo=y+low+(f?.077:.048),hi=y+high-.076
          const base=f?.026:.006,hinge=z+(f?.018:.058)
          quad([l,lo,base],[center-.045,lo,base],[center-.045,hi,hinge],
             [l,hi,hinge],0x2c444f,'darkGlass')
          box(l,center-.054,lo-.031,lo+.029,-.041,.035,joint,'metal')
        }
      }
      if(id>=1&&id<=2&&f<3){
        // Lighter bands behind the two classroom windows beside the corner.
        for(const h of [.76,1.60,2.01,2.43,3.22]){
          strip(l,r,y+h-.037,.037,z+.009,0xa3a29c)
          strip(l,r,y+h,.061,z+.013,0xfff9e7)
        }
      }
      if(!edge)strip(x-.402,x+.402,y+2.29,.02,.049,0xb7b7b3)
    }
    box(x0,x1,y+.031,y+.486,-.443,.066,wall)
    box(x0,x1,y+3.737,y+4.242,-.451,.097,0xd8d7d0)
    if(detail)box(x0,x1,y+3.719,y+3.773,-.392,.063,0x767971,'metal')
  }
  for(let f=0;f<6;f++){
    if(f===5)band(0,37.5,f)
    else if(f===4){band(0,6.5,f);band(10.5,37.5,f)}
    else if(f===3){band(0,6.5,f);band(10.5,16,f)}
    else band(f===0?6.5:0,16,f)
  }
  // Centre a narrow raised strip inside the common part of both
  // piers. Stop at the terrace, the portico and the red elevation.
  const rib=(x:number,y:number,h:number)=>{
    const {width,face}=classroomRib
    const l=x-width*.5,r=x+width*.5
    if(detail)box(l,r,y,h,.021,face,0xdbdbd6,'plaster')
    else quad([l,y,face],[r,y,face],[r,h,face],[l,h,face],0xdbdbd6,'plaster')
  }
  for(let i=.5;i<=37.5;i++){
    const x=grid(i)-classroomShift*.5
    if(x>slotL&&x<slotR){
      rib(x,floor+.06,12.77)
      rib(x,20.45,25.22)
    }else rib(x,x<split?floor+.06:17.084,25.22)
  }
  const pitch=clayPitch
  const clayWall=0xe56e49
  box(terra,away,.06,12.81,-.456,-.236,clayWall,'brick')
  for(let i=0;i<clayBays.count;i++){
    const x=terra+pitch*i
    const l=x+clayBays.first,r=l+clayBays.wide
    // SCU 40421 has one blank bay and a single broad opening against
    // the stairwell jamb. A narrow slot there would run into the jamb.
    const paired=i<clayBays.count-1
    const second=x+pitch-(paired?clayBays.narrow:0)
    const c=[0xff9469,0xf3774e,0xed6d47,0xfc8459][i%4]
    if(i===clayBays.blind){
      box(x,x+pitch,.06,12.795,-.283,.126,0xef794d,'brick')
      continue
    }
    box(x,l,.06,12.795,-.283,.126,c,'brick')
    box(r,second,.08,12.782,-.289,.125,c,'brick')
    for(let f=0;f<3;f++){
      const y=f*floor
      const key=(i*37+f*13)%11<4?'lit':'darkGlass'
      box(l,r,y+.63,y+3.676,-.287,-.088,0x4b565c,key)
      if(paired)box(second,x+pitch,y+.56,y+3.67,-.244,-.094,0x35434b,'darkGlass')
      for(const v of [1.44,3.123])strip(l,r,y+v,.077,-.026,0x7a7168)
      strip((l+r)*.5-.032,(l+r)*.5+.032,y+.641,2.99,-.029,0x80776c)
      if(!detail)continue
      box(l-.011,r+.01,y+.54,y+.665,-.205,.181,0x9d4f3c)
      for(const u of [l+.052,r-.052])strip(u-.051,u+.051,y+.637,3.038,-.017,0x693929)
    }
  }
  for(let i=0;i<=3;i++){
    const y=i*floor
    box(terra,away,Math.max(.04,y-.45),y+(i===3?.254:.546),-.326,.056,0xf67a51,'brick')
    if(detail)box(terra,away,y+.232,y+.282,.049,.116,0x994b3a,'metal')
  }
  for(const [l,r] of [[split,terra],[away,end]]){
    glazing(s,detail,l,r,.049,16.78,-.199,4,4,0x344c59,0x6f8182)
    for(const x of [l,r])box(x-.103,x+.103,.02,16.83,-.433,.197,concrete)
    if(detail)for(let j=1;j<=3;j++){
      const y=j*floor
      box(l+.11,r-.11,y-.427,y+.034,-.219,-.086,0x879493,'metal')
      for(let i=1;i<=3;i++){
        const u=l+(r-l)*i/4
        box(u-.037,u+.037,y-.424,y+.035,-.109,-.054,0x4c5555,'metal')
      }
    }
  }
  // The continuous fourth floor follows the upper classroom grid,
  // four narrow panes per bay. It doesn't follow the red piers below.
  const reveal=terra+.06,step=(away-terra-.12)/grille
  glazing(s,false,reveal,away-.06,12.851,16.65,-.244,grille,1,0x43525b,0x949995)
  for(let j=1;j<grille;j++){
    const x=reveal+j*step,post=j%4===0
    const half=post?.079:.046,hue=post?sill:0x949995
    if(detail)box(x-half,x+half,12.851,16.65,-.271,post?.074:-.156,hue,'metal')
    else strip(x-half,x+half,12.851,3.799,post?.074:-.156,hue)
  }
  for(const y of [13.62,16.01]){
    if(detail)box(terra,away,y,y+.071,-.254,-.143,0x9d9d94,'metal')
    else strip(reveal,away-.06,y,.071,-.143,0x9d9d94)
  }
  box(terra-.14,terra+.19,.04,16.77,-.39,.213,clay,'brick')
  box(away-.22,away+.103,.04,16.77,-.397,.224,clay,'brick')
  box(split,end,16.63,17.084,-.45,.18,edge)
  box(slotL,end,.02,.379,-.464,.158,0x777874)
}

/** The glazing runs behind the folded hall, with small upper lights.
 * Keep the vertical bars at walking height in the distant model too. */
function lobbyCurtain(s:Site,detail:boolean){
  const {face,trim,start,pitch,bars}=waterLobby
  const {inner,rail}=returnWall
  const {box}=s
  box(end,inner,.06,rail,face-.19,face,0x456069,'glass')
  for(let j=-1;j<=19;j++){
    const x=j<0?end:start+j*pitch
    box(x-.044,x+.044,.06,detail?rail:bars[2]+.043,face-.017,face+trim,graphite,'metal')
  }
  for(const y of bars)
    box(end,inner,y-.039,y+.039,face-.02,face+.048,graphite,'metal')
  for(const y of [8.365,12.5175]){
    box(end,inner,y-.08,y+.08,face-.018,face+.06,graphite,'metal')
    if(detail)box(end,inner,y-.39,y-.08,face-.028,face+.018,0x44535b,'metal')
  }
  box(end,inner,0,.13,face-.22,face+.052,0x55534c)
}

/** Lake auditorium. Its vertical sides meet a rising soffit and an outward-raked window. */
function auditorium(s: Site, detail: boolean) {
  const { m, prism } = s
  const {inner,side}=returnWall
  // Turn under the gold return and meet the existing glass corner.
  const plan: Point[] = [[end,-1.68],[inner+.19,-1.68],[inner+.19,side-.1],
    [171.14,-10.04],[178.36,-27.24],[end,back(end)]]
  prism(hollowCorner(plan),0,16.74,0x9f9d92)
  hallRoom(m,detail)
  prism(plan,16.74,17.06,0x685f53,'roof')
  lobbyCurtain(s,detail)
  hallReturn(s,detail)
  hallEntry(m,detail)
  const rear = site(m,s.q(178.36,-27.24),s.yaw+Math.PI+Math.atan(.0364))
  glazing(rear,detail,9.52,40.9,.24,16.51,.12,18,4,0x5d7e89)
  if (detail) {
    for (let j=1; j<12; j++) {
      if (j%3===0) continue
      const y = .16+j*16.37/12
      rear.box(9.52,40.9,y-.046,y+.046,.085,.178,graphite,'metal')
    }
  }

  qimingHall(s,detail)
}

/** Qiming A (w604436540), including the over-water lecture room but excluding B/C/D. */
export function qiming(m: Model, b: Building, detail: boolean) {
  const o = control(b,northEnd)
  const s = site(m,o,hallYaw)
  qimingShell(s,detail)
  qimingFacade(s,detail)
  qimingReturn(m,detail)
  qimingWalk(m,detail)
  qimingCases(m,detail)
  auditorium(s,detail)
}

const basalt = 0x707d90
const charcoal = 0x403f43
const windowSilver = 0x92a7ae
const steel = 0x34424b
const towerW = 30.71
const towerD = 29.89
type FloorLevel = (index:number) => number

/**
 * Sixteen vertical bays. The front is read from the plaza, clockwise around
 * the model. The corner loggia has no inter-floor fascia across its glass.
 */
function towerFace(s: Site, side: number, length: number, detail: boolean, level: FloorLevel) {
  const { box } = s
  const module = (length-.48)/16
  const axis = (i:number) => .24+i*module
  function region(j: number): [number,number] {
    if (j<2) {
      if (side===0) return [8,16] // stair hall
      if (side===1) return [0,10] // service entrance at rear
      if (side===2) return [5,16]
    }
    if (j===6 || j===7) {
      if (side===0) return [0,12]
      if (side===1) return [4,16]
    }
    return [0,16]
  }
  // Continuous piers, split only at the edges of an opening.
  for (let i=0; i<=16; i++) {
    const x = axis(i)
    const pier = (lo: number, hi: number) => {
      const from = Math.max(.008,x-.438), to = Math.min(length-.008,x+.438)
      box(from,to,lo,hi,-1.23,0,i%3===1 ? 0x748192 : basalt)
    }
    let lo: number|undefined
    for (let j=-1; j<=10; j++) {
      const [a,b] = region(j)
      const yes = j < 10 && i>=a && i<=b
      if (yes && lo===undefined) lo = j===-1?0:level(j)
      if (!yes && lo!==undefined) { pier(lo,level(j)); lo = undefined }
    }
  }
  for (let j=-1; j<10; j++) {
    const y = j===-1 ? 0 : level(j)
    const h = level(j+1)
    const [i0,i1] = region(j)
    const left = axis(i0), right = axis(i1)
    const base = j===-1 ? 0 : y+.37
    if (detail) {
      box(left,right,h-.16,h+.018,-1.25,.024,0x687788)
      if (j!==-1) box(left,right,y+.012,base,-1.27,.037,basalt)
    } else {
      box(left,right,h-.16,h+(j<9 ? .37 : .018),-1.27,.037,basalt)
    }
    const seed = side*7+j*13
    if (detail) {
      for (let i=i0; i<i1; i++) {
        const x = axis(i+.5)
        const k = Math.abs(i*17+seed)%9
        const panes = [0x638099,0x657e8c,0x6f828d,0x82a3af,0x52768a,0x647887,0x7d9096,0x69899e,0x536674]
        box(x-module/2+.36,x+module/2-.36,base,h-.158,-.53,-.215,panes[k],k===3||k===6?'lit':'glass')
        if (j===-1) continue
        if ((i+j+side)%4!==0)
          box(x-.021,x+.021,y+1.43,h-.22,-.243,-.169,0x97a6b3,'metal')
        box(x-.015,x+.015,y+.373,y+1.372,-.234,-.153,0x698496,'metal')
      }
      if (j!==-1) {
        box(left,right,y+1.365,y+1.444,-.27,-.092,0x536879,'metal')
        box(left,right,h-.94,h-.895,-.266,-.14,0x8496a5,'metal')
        box(left,right,h-.346,h-.16,-.31,-.081,0x4d545d,'metal')
      }
    } else {
      box(left,right,base,h-.15,-.66,-.185,j%2 ? 0x758c99 : 0x6a8392,'glass')
    }
  }
  if (side===0 || side===1) {
    // The upper recess wraps around the same physical corner on both sides.
    const a = side===0 ? axis(12)+.35 : 1.03
    const b = side===0 ? length-1.02 : axis(4)-.35
    const y0 = level(6), y1 = level(8)
    box(a,b,y0,y1,-1.22,-1.014,0x70a1b2,'glass')
    // The glass stops a metre short of the corner. The red soffit and
    // lower sill turn the exterior corner, spanning the full recess.
    const u0=side===0?a-.035:1.33,u1=side===0?length+.061:b+.035
    box(u0,u1,y0-.26,y0,-1.33,.061,basalt)
    box(u0,u1,y1-.285,y1,-1.33,.061,0x974336,'metal')
    for (let j=0; j<=6; j++) {
      const x = a+(b-a)*j/6
      box(x-.045,x+.045,y0,y1,-1.08,-.765,0x677d8e,'metal')
    }
    if (detail) for (const y of [y0+1.15,level(7)-.27,level(7)+1.04,y1-1.09])
      box(a,b,y,y+.063,-1.08,-.93,0x576f84,'metal')
  }
  if (side===1 || side===2) {
    const a = side===1 ? axis(10)+.34 : .36
    const b = side===1 ? length-.36 : axis(5)-.34
    glazing(s,detail,a,b,0,level(2),-.32,8,4,0x6092a0,steel)
    box(a,b,level(2)-.25,level(2),-.95,.05,charcoal)
    if (detail && side===2) {
      box(1.56,6.82,.1,2.9,-.3,-.12,0x476676,'darkGlass')
      box(1.33,7.08,3,3.23,-.36,2.51,0x61747d,'metal')
      for (const x of [1.6,2.9,4.2,5.5,6.8])
        box(x-.06,x+.06,.06,2.94,-.21,0,windowSilver,'metal')
    }
  }
  const crown = level(10)+.99
  box(.002,length-.002,level(10)+.01,crown-.1,-1.56,.037,basalt)
  if (detail) {
    box(.002,length-.002,crown-.1,crown,-.55,.1,0x87817c,'metal')
    // A discreet perimeter gutter where the paving abuts the dark facade.
    box(.04,length-.04,0,.09,-.16,.44,0x595c5b,'paving')
  }
}

/** Mingyuan Hall (w604461376). +Z points southwest to Mingyuan Square. */
export function mingyuan(m: Model, b: Building, detail: boolean) {
  const o = officeOrigin, yaw = officeYaw
  const s = site(m,o,yaw)
  const { box, q } = s
  // Ten complete window rows sit above the raised entrance and exposed low strip.
  const crown = b.height || 37.6
  const level = (i:number) => lobbyHeight + i*(crown-.99-lobbyHeight)/10
  box(1.19,towerW-1.19,0,crown-.69,-towerD+1.19,-1.19,charcoal)
  const corners = [q(0,0),q(towerW,0),q(towerW,-towerD),q(0,-towerD)]
  corners.forEach((pt,i) =>
    towerFace(site(m,pt,yaw+i*Math.PI/2),i,i%2?towerD:towerW,detail,level))
  box(.13,towerW-.13,crown-.70,crown-.52,-towerD+.13,-.13,0xada9a0,'roof')
  box(8.81,20.26,crown-.52,crown+1.08,-21.43,-15.43,0xb6b6ad)
  box(8.68,20.39,crown+1.08,crown+1.3,-21.59,-15.27,0x939593,'roof')
  if (detail) {
    for (const x of [10.32,12.44,14.56,16.68,18.8]) {
      box(x-.64,x+.64,crown-.13,crown+.66,-15.61,-15.36,0x565f61,'metal')
      for (let j=0;j<3;j++) box(x-.66,x+.66,crown-.04+j*.22,crown+.01+j*.22,-15.41,-15.28,sill,'metal')
    }
  }
  towerLobby(s,detail,level)
  skyway(s,detail)
}
