import { frame } from './api'
import wingRoofs from '../../data/shuiming-wing-roofs.json'
import { qizhiGarden } from './qizhiGarden'
import { orient, qizhiPlan } from './qizhiPlan'
import { shuimingGarden } from './shuimingGarden'
import type { Model, Surface } from './api'
import type { Building, Point, Ring, Vec } from '../core/types'

const ivory = 0xe5e2d9
const chalk = 0xf0ede1
const stone = 0xcac6bc
const charcoal = 0x5c5858
const tile = 0x736f6d
const sill = 0xadafa9
const metal = 0x717b7e
const dark = 0x414950
const glass = 0x45606a
const roof = 0xabadac
const mustard = 0xefd057

/** Local +Z points out from a facade. Use the same metric frame for both LODs. */
function plane(m: Model, detail: boolean, origin: Point, yaw: number) {
  const { p, q } = frame(origin,yaw)
  const box = (a:number,b:number,y:number,h:number,u:number,v:number,c:number,key:Surface='stone') =>
    m.box(p((a+b)/2,(y+h)/2,(u+v)/2),[b-a,h-y,v-u],c,yaw,key)
  const beam = (a:Vec,b:Vec,width:number,height:number,c=metal,key:Surface='metal') =>
    m.beam(p(...a),p(...b),width,height,c,key)
  const round = (x:number,z:number,y0:number,y1:number,r:number,c:number,key:Surface='stone',n=16) =>
    m.cylinder(p(x,(y0+y1)/2,z),r,y1-y0,c,key,r,detail?n:Math.min(12,n))
  const sign = (name:string,x:number,y:number,z:number,w:number,h:number,c:number) => {
    if (detail) m.sign(name,p(x,y,z),w,h,yaw,c)
  }
  return {m,detail,p,q,yaw,box,beam,round,sign}
}
type Plane = ReturnType<typeof plane>

function edge(m:Model,detail:boolean,a:Point,b:Point) {
  const w = Math.hypot(b[0]-a[0],b[1]-a[1])
  return {...plane(m,detail,a,Math.atan2(a[1]-b[1],b[0]-a[0])),w}
}
function offset(s:Plane,x:number,z:number,turn=0) {
  return plane(s.m,s.detail,s.q(x,z),s.yaw+turn)
}
/** Open gallery on Qizhi and glazed bays on Shuiming. Piers and slab edges
 * project beyond the glass so each floor can cast a real shadow. */
function bays(s:Plane,w:number,h:number,n:number,type:'gallery'|'lab'|'court'|'red'|'gable',first=0) {
  const {box,detail} = s
  const gallery = type==='gallery', red = type==='red', gable = type==='gable'
  const floors = gallery||gable ? 4 : 5
  const step = (h-.31)/floors, width = w/n
  const depth = gallery ? 1.49 : red ? .53 : gable ? .39 : .31
  const color = gallery ? ivory : red ? 0xb76d55 : gable ? tile : stone
  const trim = gallery ? chalk : red ? 0xc67a60 : gable ? charcoal : ivory
  const stride = detail || n<3 ? 1 : 2
  const shadow = gallery ? 0x344952 : red ? 0x4b616f : gable ? 0x3e4f57 : 0x506e79
  const base = first*step
  box(.08,w-.08,base+.23,h-.13,-.12,.083,shadow,'glass')
  for (let j=first; j<floors; j++) {
    const y = step*j
    const height = j===0 ? .45 : gallery ? .9 : gable ? 1.05 : 1.14
    if (detail || j!==0) box(.01,w-.01,y,y+height,-.07,depth,color,'plaster')
    if (detail) {
      const top = y+step
      box(.08,w-.08,top-.26,top,-.04,depth*.68+.05,trim)
      if (type!=='court') box(.08,w-.08,top-.83,top-.75,.08,.19,metal,'metal')
      if (gallery && j>0) {
        box(.09,w-.09,y+.46,y+.55,depth-.08,depth+.03,0x828680,'metal')
        box(.08,w-.08,y+1.16,y+1.24,depth-.15,depth-.035,metal,'metal')
      }
      for (let i=0; i<n; i++) {
        const key = (i*19+j*11+n*3)%17
        if (key>4) continue
        const x = width*(i+.5)
        box(x-width*.38,x+width*.38,y+height,top-.26,.068,.11,
          key<3 ? 0x647b81 : 0x3d5563,key<3 ? 'lit' : 'glass')
      }
    }
  }
  const rib = (i:number) => {
    const x = width*i
    const r = gallery ? .37 : red ? .23 : gable ? .53 : .29
    box(Math.max(.005,x-r),Math.min(w-.005,x+r),base+.01,h,-.09,depth+.041,trim,'plaster')
    if (!detail || i===n) return
    const parts = gallery ? width>6 ? 4 : 2 : width>4 && type!=='court' ? 3 : 2
    for (let k=1; k<parts; k++) {
      const cx = x+width*k/parts, wide = gallery && k===parts/2
      const r = wide ? .11 : .046
      box(cx-r,cx+r,base+.29,h-.21,.073,wide ? .34 : .185,wide ? sill : metal,'metal')
    }
  }
  for (let i=detail ? 0 : 1; i<n; i+=stride) rib(i)
  if (detail) rib(n)
  if (detail || type!=='court') box(-.06,w+.06,h-.39,h+.024,-.11,depth+.14,trim)
}

/** Glass behind recessed public doors, including transoms, handles and lintel. */
function doors(s:Plane,x0:number,x1:number,y:number,z:number,n:number,entry=false) {
  const {box,detail} = s
  const w = (x1-x0)/n
  if(entry)labPane(s,x0,x1,y,y+3.09,z)
  else box(x0,x1,y,y+3.09,z-.16,z,0x324e59,'darkGlass')
  box(x0-.15,x1+.15,y+3.08,y+3.39,z-.1,z+.33,dark,'metal')
  if (!detail) return
  box(x0,x1,y+2.37,y+2.49,z-.05,z+.085,metal,'metal')
  for (let i=0;i<=n*2;i++) {
    const x = x0+i*w*.5
    box(x-.041,x+.041,y,y+3.08,z-.04,z+.062,sill,'metal')
    if (i%2) for (const d of [-.16,.16])
      box(x+d-.022,x+d+.022,y+.74,y+1.62,z+.03,z+.185,0xcac5a9,'metal')
  }
}

/** Ten risers in front of the chemistry wing, five in front of the second lab. */
function approach(s:Plane,a:number,b:number,back:number,edgeZ:number,rise:number,count:number,run:number) {
  const { box,detail } = s
  const depth = run/count, pitch = rise/count
  const z0 = edgeZ-run
  box(a,b,0,rise,back,z0,0xa5a29c,'paving')
  for (let i=0; i<count; i++) {
    const z = z0+i*depth
    const h = rise-pitch*i
    box(a,b,0,h,z,z+depth,i%2 ? stone : 0xbdb9b4,'paving')
    if (detail) box(a-.008,b+.008,h-.053,h+.012,z+depth-.066,z+depth+.014,0x898782)
  }
}

/** Twin rows of actual openings in the long sunshades above Qizhi. */
function trellis(s:Plane,x0:number,x1:number,z0:number,z1:number,h:number) {
  const {box,detail,q,m} = s
  const rect = (a:number,b:number,c:number,d:number):Ring=>[q(a,c),q(b,c),q(b,d),q(a,d)]
  const mid = (z1+z0)/2
  const outline = rect(x0,x1,z0,z1)
  const cuts = [rect(x0+2,x1-2,z0+2.1,mid-1.9),rect(x0+2,x1-2,mid+1.9,z1-2.1)]
  m.prism([outline,...cuts],h-.39,.39,ivory,'plaster')
  const count = Math.round((x1-x0)/(detail?2.28:6.24))
  for (let i=1;i<count;i++) {
    const x = x0+(x1-x0)*i/count
    const d = detail ? .35 : .76
    box(x-d,x+d,h-.3,h-.042,z0+1.99,z1-1.99,stone,'plaster')
  }
  const spans = Math.max(2,Math.round((x1-x0)/10.2))
  for (let i=0;i<=spans;i++) {
    const x = x0+2.2+(x1-x0-4.4)*i/spans
    if (!detail && i%2 && i<spans) continue
    for (const z of [z0+2,z1-2]) box(x-.28,x+.28,h-3.6,h-.38,z-.31,z+.31,stone)
    if (detail) box(x-.16,x+.16,h-.69,h-.38,z0+.71,z1-.71,0xb7b5ac)
  }
  if (detail) for (const z of [z0,z1])
    box(x0,x1,h-.14,h+.042,z-.073,z+.073,0x92938e,'metal')
}

/** Painted and tiled cylindrical stair enclosures, partly let into the wall. */
function drum(s:Plane,x:number,z:number,r:number,h:number,light:boolean) {
  const {round,detail,box} = s
  const body = light ? mustard : 0x626467
  round(x,z,0,h,r,body,light?'plaster':'stone',20)
  // Keep the silhouette of the cap at both distances. A twelve-sided
  // rim at this radius can pull over 10 cm inside the outline.
  s.m.cylinder(s.p(x,h+.105,z),r+.15,.37,sill,'metal',r+.15,20)
  for (let i=1;i<=6;i++) {
    if (!detail && i%2) continue
    const y = 1.12+i*(h-1.8)/7
    round(x,z,y,y+(light ? .12 : .32),r+.06,light ? 0xffdf78 : 0xbec2ba,'metal',20)
  }
  if (detail && !light) {
    for (let i=0;i<5;i++) {
      const y = h-2.81+.38*i
      round(x,z,y,y+.16,r+.049,0x4a5559,'metal',20)
    }
    box(x-1.1,x+1.1,0,2.91,z-r-.06,z-r+.22,dark,'metal')
  }
}

/** The top platform in the SW view is above the wing roof. The gallery
 * is on its right when viewed from the side court looking along +U. */
function endTower(s:Plane) {
  const {box,round,detail}=s
  const tower=0x777277,edge=0x514d50,lining=0xbcb8b3,paint=0xaaa9a3
  box(1.58,7.54,.01,39.57,58.36,61.84,tower)
  box(1.54,7.58,39.57,39.7,58.33,61.89,0x989697,'metal')
  box(1.72,3.06,.03,35.56,61.82,63.62,0x68676a)
  box(1.698,3.09,35.55,35.73,61.8,63.65,0x8b8988,'metal')
  const side = offset(s,2.56,58.76,-Math.PI/2)
  side.box(3.05,17.96,0,17.81,-.18,.25,0x646266)
  side.box(2.93,4.84,.14,17.72,-.08,.41,0xa19e9a)
  side.box(7.96,17.96,17.78,17.99,.04,.434,0x848182,'metal')
  side.box(4.76,8.21,.04,17.95,-.06,.29,0x615e60)
  // Window reveals in the opaque return next to the tiny platforms.
  for(let col=0;col<2;col++){
    const x=10.34+col*4.25
    for(let i=0;i<4;i++){
      const a=.89+i*4.28
      side.box(x-1.01,x+1.01,a,a+2.98,.24,.33,0x364b58,'darkGlass')
      if(!detail)continue
      for(const dx of [-1.07,1.07])
        side.box(x+dx-.074,x+dx+.074,a-.14,a+3.11,.225,.51,sill,'plaster')
      for(const y of [a-.14,a+2.98])side.box(x-1.14,x+1.14,y,y+.14,.21,.52,ivory,'plaster')
      side.box(x-.05,x+.05,a,a+2.98,.304,.387,metal,'metal')
      side.box(x-1.01,x+1.01,a+2.23,a+2.31,.319,.4,metal,'metal')
    }
  }
  side.box(3.58,7.6,17.68,20.92,-1.2,.26,0x625d62)
  side.box(3.54,7.66,20.86,21.03,-1.23,.32,0x807e79,'metal')
  // Slabs, returns, railings and door recesses. Retain all three openings
  // during movement and use the same deck elevations in both models.
  for(const [i,h] of [9.14,13.68,18.25].entries()){
    side.box(4.38,7.6,h-.235,h,.096,1.48,0x858382)
    side.box(7.36,7.6,h,h+1.21,.23,1.48,0xd3d0ca,'plaster')
    side.box(6.4,7.59,h,h+1.023,1.367,1.48,i===2?paint:0xcac7c1,'plaster')
    side.box(3.58,7.52,h,h+2.62,-.788,.292,0x5b5557)
    side.box(4.78,6.28,h,h+2.35,.27,.324,0x253442,'darkGlass')
    for(const y of (detail?[.27,.55,.79,1.041]:[1.041]))
      side.box(4.44,6.57,h+y-.02,h+y+.02,1.359,1.424,0x444850,'metal')
    for(let j=0;j<=3;j++)
      side.box(4.435+j*.668,4.486+j*.668,h,h+1.058,1.355,1.425,dark,'metal')
    if(!detail)continue
    side.box(4.33,7.64,h-.07,h+.01,1.427,1.509,0x9a9592,'metal')
    side.box(6.38,7.63,h+1.013,h+1.072,1.31,1.51,sill,'metal')
    for(const y of [.27,.55,.79,1.041])side.box(4.439,4.49,h+y-.022,h+y+.022,.34,1.41,edge,'metal')
    for(const x of [4.71,6.28])side.box(x,x+.067,h,h+2.41,.293,.403,sill,'metal')
    side.box(4.71,6.34,h+2.32,h+2.43,.297,.43,sill,'metal')
    side.box(4.91,4.954,h+.91,h+1.19,.32,.412,sill,'metal')
  }
  // Facing the camera, top and bottom courses shadow the inset glazing.
  const gallery=offset(s,24.2,58.8,Math.PI)
  gallery.box(0,16.78,.12,17.73,-.13,.075,0x334651,'darkGlass')
  gallery.box(-.18,1.04,.02,17.88,-.15,1.24,0x666068)
  gallery.box(15.31,16.85,0,17.89,-.11,1.25,tower)
  const bars=[.12,3.29,7.22,11.16,15.05,17.94]
  for(let j=0;j<5;j++){
    const y=bars[j]
    const end=bars[j+1]
    gallery.box(-.14,16.8,y,j===4?end:y+(j===0?.36:1.9),-.09,1.19,tower)
    if(j===4)continue
    if(j>0){
      gallery.box(.88,15.37,y+1.86,y+1.98,.29,1.22,0x999491)
      for(const d of detail?[2.1,2.39,2.68]:[2.68])
        gallery.box(.92,15.35,y+d-.021,y+d+.021,1.065,1.12,paint,'metal')
      for(let k=0;k<=8;k++)gallery.box(1.05+k*1.77,1.108+k*1.77,y+1.91,y+2.72,1.034,1.11,metal,'metal')
      for(const x of [5.83,10.62])gallery.box(x-.23,x+.23,y+1.81,end,.056,.624,lining,'plaster')
    }
    if(!detail)continue
    gallery.box(.9,15.31,end-.125,end,.05,1.04,0x918d89)
    for(let i=0;i<15;i++){
      const x=1.05+1.014*i
      gallery.box(x-.048,x+.048,y,end,.046,.21,metal,'metal')
      if(j===0)gallery.box(x, x+.071,.49,end,.21,.29,sill,'metal')
    }
    if(j===0)gallery.box(.87,15.4,2.18,2.27,.052,.286,metal,'metal')
    gallery.box(.99,15.32,y+.02,y+.067,1.172,1.217,edge,'metal')
  }
  if (!detail) return
  round(2.39,59.56,39.65,41.65,.044,metal,'metal',8)
  round(2.39,59.56,39.65,39.91,.143,metal,'metal',8)
  box(1.55,7.55,.05,.46,58.315,58.43,edge)
  for(let i=0;i<16;i++){
    const y=i*2.434+.77
    box(1.56,7.51,y,y+.022,58.338,58.41,edge,'metal')
    box(1.568,1.61,y,y+.023,58.36,61.83,edge,'metal')
  }
  for(let i=1;i<5;i++){
    const u=1.58+1.19*i
    box(u,u+.021,.42,39.57,58.337,58.364,edge,'metal')
  }
}

/** Short white two-bay return and cantilever above the first round stair.
 * U decreases from the drum towards the tower. The main wing continues
 * behind it, so the recessed panels stop at its existing face. */
function whiteReturn(s:Plane) {
  const {box,detail}=s
  const first=23.14,last=40.82,mid=31.96
  box(first+.12,25.41,.04,17.56,51.25,58.03,0x75717a)
  box(first+.09,25.38,17.55,17.74,51.22,58.12,0x86868a,'roof')
  box(first+.22,last,.16,17.01,51.916,52.26,0x314956,'darkGlass')
  for(let j=0;j<4;j++){
    const y=j*4.22
    const rail=j===0?.52:1.46
    box(first,last,y,y+rail,50.44,52.17,ivory,'plaster')
    box(first,last,y+4.07,y+4.23,50.63,52.18,sill)
    for(const centre of [27.54,36.36]){
      const left=centre-3.83,right=centre+3.83
      if(j>0){
        // Narrow slot at each parapet and a slender handrail above.
        box(left,right,y+.58,y+.87,50.415,50.45,0x363d3e,'metal')
        box(left,right,y+.55,y+.59,50.371,50.45,sill,'metal')
        for(const t of detail?[1.59,1.79]:[1.79])
          box(left-.25,right+.25,y+t,y+t+.047,50.65,50.716,metal,'metal')
      }
      if(!detail)continue
      for(let i=0;i<7;i++){
        const x=left+i*(right-left)/6
        box(x-.034,x+.037,y+rail,y+4.12,51.77,51.947,metal,'metal')
        if(j>0)box(x-.027,x+.027,y+1.435,y+1.817,50.65,50.731,metal,'metal')
      }
      box(left,right,y+3.26,y+3.36,51.721,51.974,sill,'metal')
      box(left+.08,right-.08,y+3.97,y+4.08,51.42,52.17,0x75716f)
    }
  }
  for(const u of [first+.43,mid,last-.43]){
    const w=u===mid?.47:.43
    box(u-w,u+w,.04,17.51,50.29,52.21,chalk,'plaster')
    box(u-.28,u+.28,17.2,20.34,51.17,51.8,ivory,'plaster')
    if(detail)box(u-w,u+w,.01,.66,50.253,51.9,0x716966)
  }
  box(first,last,16.51,17.51,50.37,52.19,ivory,'plaster')
  // Narrow outer fascia, solid cap near the stair, open louvres near the tower.
  box(24.23,44.71,20.19,20.6,48.25,48.79,stone)
  box(24.23,25.03,20.19,20.6,48.79,50.75,stone)
  box(39.35,44.71,20.19,20.6,48.79,50.67,stone)
  box(24.21,44.72,20.47,20.652,48.18,48.32,0x84928e,'metal')
  for(let i=0;i<12;i++){
    const x=25.52+i*1.21
    box(x-.135,x+.135,20.24,20.56,48.76,50.81,ivory,'plaster')
  }
  if(detail){
    box(23.1,23.33,.1,17.52,51.18,51.98,0x9c999e,'metal')
    box(23.03,23.27,17.43,17.62,51.19,58.03,sill,'metal')
    for(let i=0;i<8;i++){
      const v=51.92+.749*i
      box(23.245,23.28,.17,17.49,v,v+.018,0x605f64,'metal')
    }
  }
}

/** Curved gallery, half landings and return flights in the open chemistry entrance. */
function chemistryPorch(s:Plane) {
  const {box,round,beam,sign,detail} = s
  const cx = 107.83, cz = 70.26, radius = 5.71
  const floor = 4.08
  box(94.4,117.2,0,1.5,64.83,76.8,stone,'paving')
  approach(s,96,106.5,76.8,82.35,1.5,10,3.6)
  for (const [l,r] of [[93.56,96],[106.5,113.05]]) {
    box(l,r,0,2.13,76.38,82.39,0x594a48)
    box(l-.046,r+.046,2.13,2.26,76.31,82.46,0x403b3a)
    if (detail) {
      box(l+.16,r-.16,2.25,2.31,76.47,82.23,0x4f5141)
      for (const z of [77.35,78.65,79.95,81.25]) {
        const n = Math.floor((r-l)/1.25)
        for (let i=0;i<n;i++) {
          const x = l+(i+.5)*(r-l)/n
          s.m.cylinder(s.p(x,2.54,z),.61,.47,(i+n)%2 ? 0x577543 : 0x658047,'plaster',.44,8)
        }
      }
    }
  }
  sign('启智楼',109.69,1.25,82.42,3.31,.79,0xf2dba3)
  doors(s,97.2,108.6,1.51,65.23,4)
  round(cx,cz,1.4,19.89,3.72,mustard,'plaster',28)
  round(cx,cz,19.86,20.36,3.86,sill,'metal',28)
  for (const x of [94.82,116.76]) {
    round(x,76.73,.06,20.42,.75,chalk,'metal',20)
    if (detail) for (let i=1;i<14;i++) {
      const y = i*1.41
      round(x,76.73,y,y+.045,.774,0x8b8a87,'metal',20)
    }
  }
  box(112.11,117.26,1.46,17.27,65.1,74.98,0xc2b7a7)
  sign('化学工程学院',114.48,12.24,75.013,4.37,.69,0xf0d8ab)
  sign('江安实验楼',114.48,11.24,75.013,3.91,.58,0xf0d8ab)
  if (detail) {
    for (let j=0;j<5;j++) for (let i=0;i<5;i++)
      box(112.35+i*.87,113.09+i*.87,4.62+j*.48,5.01+j*.48,74.97,75.03,0xad8e56,'metal')
    for (let i=1;i<9;i++) {
      const y = 1.5+i*2.04
      round(cx,cz,y,y+.028,3.741,0xb9973d,'metal',28)
    }
  }
  const arc = (t:number,y:number):Vec =>
    [cx+radius*Math.cos(t),y,cz+radius*Math.sin(t)]
  for (let j=0;j<3;j++) {
    const y = 1.5+floor*j
    const top = y+floor, mid = y+floor*.5
    round(cx,cz,top-.74,top+.08,radius,ivory,'plaster',28)
    round(cx,cz,top-.93,top-.74,radius+.036,chalk,'metal',28)
    round(97.58,71.46,mid-.45,mid,2.26,ivory,'plaster',20)
    box(101.36,106.21,top-.41,top,68.71,74.14,ivory)
    for (let k=0;k<2;k++) {
      const z = 70.29+2.31*k
      const low = k===0 ? mid : y
      const dir = k===0 ? 1 : -1
      const x = k===0 ? 97.58 : 101.97
      beam([x,low-.2,z],[x+dir*4.39,low+1.85,z],2.31,.41,ivory,'stone')
      if (!detail) continue
      for (let i=0; i<12; i++) {
        const u = x+dir*(i+.5)*4.39/12
        const h = low+(i+1)*floor/24
        box(u-.184,u+.184,h-.37,h,z-1.15,z+1.15,stone,'paving')
      }
      for (const h of [.55,1.04])
        beam([x,low+h,z+1.09],[x+dir*4.39,low+h+floor/2,z+1.09],.056,.056,sill)
      for (let i=0;i<=3;i++) {
        const u = x+dir*i*4.39/3
        box(u-.033,u+.033,low+i*floor/6,low+i*floor/6+1.05,z+1.063,z+1.128,metal,'metal')
      }
    }
    if (!detail) continue
    box(96.07,103.22,top,top+2.81,64.82,65.07,glass,'darkGlass')
    for (let i=0;i<5;i++)
      box(96.04+1.78*i,96.13+1.78*i,top,top+2.82,65.04,65.17,sill,'metal')
    const bend = (i:number,y:number):Vec => {
      const angle = Math.PI*(.5+i/8)
      return [97.58+Math.cos(angle)*2.18,y,71.46+Math.sin(angle)*2.18]
    }
    for (let i=0;i<=8;i++) {
      if (i%2===0) beam(bend(i,mid),bend(i,mid+1.06),.056,.056,metal)
      if (i<8) for (const d of [.56,1.04]) beam(bend(i,mid+d),bend(i+1,mid+d),.055,.055,sill)
    }
    for (let i=0;i<=14;i++) {
      const t = .29+2.59*i/14
      const [x,,z] = arc(t,top)
      box(x-.038,x+.038,top,top+1.09,z-.038,z+.038,metal,'metal')
      if (i===14) break
      for (const d of [.38,.73,1.08]) beam(arc(t,top+d),arc(t+2.59/14,top+d),.056,.056,sill)
    }
  }
}

/** Qizhi, OSM w604461378. The northwest and southeast bars surround two
 * separate courts. Only the southeast entrance is locally recessed. */
export function qizhi(m:Model,b:Building,detail:boolean) {
  const {r,outline} = qizhiPlan(b)
  const s = edge(m,detail,r[0],r[39])
  const {box} = s
  const crown = b.height, h = crown-3.48
  m.prism([outline],0,h-.24,0x797372)
  m.prism([outline],h-.24,.24,roof,'roof')

  // Southwest end of the inner court, including the dark overhanging walkway.
  endTower(s)
  qizhiGarden(m,detail)
  const wing = (i:number,a:number,b:number,n:number,profile:'gallery'|'gable') => {
    const side = edge(m,detail,r[i],r[(i+1)%r.length])
    const end = b || side.w
    bays(offset(side,a,0),end-a,h,n,profile)
  }
  wing(5,0,41.4,5,'gallery')
  whiteReturn(s)
  // The white return already includes the final two bays by the drum.
  drum(s,43.74,51.05,3.07,21.86,false)
  // White grid around the otherwise recessed gallery of the southeast wing.
  const front = edge(m,detail,r[9],r[10])
  for (const [a,c,n] of [[3.41,47.36,9],[47.42,94.29,9],[117.31,153.88,7],[162.4,206.41,9]])
    bays(offset(front,a-2.65,0),c-a,h,n,'gallery')
  drum(s,158,76.07,3.17,17.84,true)
  for (const x of [154.25,161.82]) box(x-.38,x+.38,0,h,76.05,78.31,ivory)
  chemistryPorch(s)

  // The smaller courts have the same recessed window rhythm, with dark returns.
  wing(3,.3,0,12,'gallery')
  wing(4,.2,0,5,'gable')
  wing(17,.19,0,6,'gallery')
  wing(21,.2,0,4,'gallery')
  wing(22,.1,0,2,'gable')
  wing(27,.2,0,5,'gallery')
  wing(31,.1,0,3,'gallery')
  wing(33,.08,0,5,'gallery')
  drum(s,51.4,19.5,2.77,19.18,false)
  drum(s,180.8,20.36,2.64,18.69,false)
  // Northwest exterior and the short return visible from the sports ground.
  wing(39,.13,80.2,10,'gallery')
  wing(39,80.28,0,10,'gallery')
  wing(35,.1,0,9,'gable')
  wing(34,.16,0,4,'gable')
  wing(14,.12,0,7,'gable')
  wing(15,.15,0,4,'gable')
  wing(16,.12,0,4,'gable')
  for (const i of [2,13,23,24,37]) {
    const f = edge(m,detail,r[i],r[i+1])
    bays(f,f.w,h,2,'gable')
  }
  const side = offset(s,88,29,-Math.PI/2)
  doors(side,.45,11.72,.19,1.01,4)
  side.box(.03,12.08,3.52,3.78,-.1,3.2,0x9a9d97,'metal')
  trellis(s,-.48,126.2,-1.19,20.96,crown)
  trellis(s,24.23,208.22,50.63,78.68,crown)
  for (const x of [37,84,144,187]) {
    box(x,x+4.97,h-.14,crown+.78,60.66,66.97,stone)
    if (detail) {
      box(x-.12,x+5.09,crown+.78,crown+.97,60.54,67.09,0x89918e,'roof')
      for (let i=0;i<4;i++)
        box(x+.31,x+4.73,h+.61+i*.47,h+.81+i*.47,66.92,67.04,metal,'metal')
    }
  }
  box(207.01,232.77,h-.21,h+1.68,57.5,72.6,0xb9b4ac,'roof')
  box(215.3,220.47,h+1.68,h+3.44,63.01,70.99,sill)
}

// A single solid with a lit front, darker soffit and shaded reveals.
// The return under the upper floor shades the head of the lower panels.
// Vertex weights share the existing wall finish in every weather and LOD.
function enamel({m,p}:Plane,a:number,b:number,y:number,h:number,back:number,front:number,
                colour:number,low:number,high:number){
  const face=(x:number,k:number)=>p(x,k,front)
  const base=(x:number,k:number)=>p(x,k,back)
  const width=b-a,height=h-y,depth=front-back
  const A=face(a,y),B=face(b,y),C=face(b,h),D=face(a,h)
  const E=base(a,y),F=base(b,y),G=base(b,h),H=base(a,h)
  m.quad(A,B,C,D,colour,'plaster',[a,y,b,h],[low,low,high,high])
  m.quad(F,E,H,G,colour,'plaster',[0,0,width,height])
  const side:[number,number,number,number]=[.68,.68,.89,.89]
  m.quad(E,A,D,H,colour,'plaster',[0,0,depth,height],side)
  m.quad(B,F,G,C,colour,'plaster',[0,0,depth,height],side)
  m.quad(D,C,G,H,colour,'plaster',[0,0,width,depth])
  m.quad(E,F,B,A,colour,'plaster',[0,0,width,depth],[.52,.52,.71,.71])
}

// The face coordinates follow the measured frame in shuimingPlan, in metres.
// One pane per actual opening above and a continuous strip on the three
// floors below. The mullions of the near model sit outside the strips.
function labPane({m,p}:Plane,a:number,b:number,y:number,h:number,v:number){
  m.quad(p(a,y,v),p(b,y,v),p(b,h,v),p(a,h,v),0x344655,'labGlass',[a,y,b,h])
}

/** The six pairs in the orange fascia do not span the full
 * column grid. Both levels of detail have cut-outs with glass behind
 * the front plane. In the close view the aluminium returns frame them. */
function upperWindows(f:Plane) {
  const {box,detail}=f
  const left=6.84,right=38.1,bottom=14.75,top=18.64
  const sillY=16.21,headY=17.45
  const first=11.52,step=4.4,offset=.94
  box(left-.035,right+.035,bottom-.212,bottom,-.13,2.24,0x776055)
  enamel(f,left,right,bottom,sillY,-.07,2.16,0xff985e,2.24,1.21)
  enamel(f,left,right,headY,top,-.07,2.16,0xf49463,1.78,.81)
  const darkEdge=0x8a492e
  let edge=left
  for(let i=0;i<6;i++)for(const side of [-1,1]){
    const x=first+step*i+offset*side
    const a=x-.632,b=x+.632
    enamel(f,edge,a,sillY,headY,-.07,2.16,i%2?0xf49260:0xfe9962,1.56,1.38)
    edge=b
    labPane(f,a,b,sillY,headY,2.02)
    if(!detail)continue
    box(a,a+.051,sillY,headY,2.017,2.218,darkEdge,'metal')
    box(b-.051,b,sillY,headY,2.017,2.218,darkEdge,'metal')
    box(a,b,sillY,sillY+.063,2.017,2.26,0xbc7350)
    box(a,b,headY-.057,headY,2.017,2.225,0x773e2c,'metal')
    box(a+.051,b-.051,sillY+.226,sillY+.249,2.011,2.064,0x817678,'metal')
  }
  enamel(f,edge,right,sillY,headY,-.07,2.16,0xfe9e62,1.53,1.38)
  if(!detail)return
  // Alternate wide and narrow panels at the sides of each pair. Keep
  // the middle course entirely clear of the recessed glazing.
  const joints=[left+.034,left+1.58]
  for(let i=0;i<6;i++){
    const x=first+step*i
    joints.push(x-1.74,x,x+1.74)
    if(i<5)joints.push(x+step/2)
  }
  joints.push(right-1.58,right-.034)
  for(const x of joints)box(x-.021,x+.021,bottom,top,2.156,2.19,0xaa572f,'metal')
  for(const y of [sillY-.081,headY+.071])
    box(left,right,y-.035,y+.035,2.153,2.204,0x974d2d,'metal')
  box(left,right,bottom,bottom+.054,2.156,2.211,darkEdge,'metal')
}

/** The five-storey entrance to the second lab faces southwest across the plaza. */
function orangePorch(f:Plane,w:number,crown:number) {
  const {box,detail,sign,beam} = f
  const l = 8.16, r = 40.96
  const module = (r-l)/4
  const slot = 14.85, top = 18.64
  box(.04,w-.04,.3,top,-.09,.061,0x324754,'glass')
  // The three bands of yellow enamel are interrupted at each white column.
  for (let j=0;j<3;j++) {
    const y = 4.23+j*3.54
    const upper=j===2
    labPane(f,l,r,y+1.47,y+(upper?3.15:2.85),.118)
    enamel(f,.02,w-.02,y-.15,y+1.47,-.05,.48,0xf0efea,1.54,upper ? .86 : 1.8)
    enamel(f,l,r,y+.43,y+1.38,.46,.55,j===0 ? 0xfbea69 : 0xffeb78,upper ? .87 : 1.50,upper ? .46 : 2.13)
    if(upper)box(.02,w-.02,y+3.15,y+3.52,-.04,.42,0x6f706d)
    else enamel(f,.02,w-.02,y+2.85,y+3.52,-.04,.42,0xf0f2f2,1.17,2.48)
    if (!detail) continue
    box(l,r,y+.43,y+.49,.54,.576,0xbfaf76,'metal')
    box(.06,w-.06,y+2.68,y+2.79,.05,.213,0x303638,'metal')
    if(!upper){
      // A slim transom separates a dark top light from the larger pane.
      const mid=y+(j===0 ? 2.554 : 2.478)
      enamel(f,l,r,mid-.087,mid+.087,.122,.242,0xdde6e6,1.42,1.88)
      box(.06,w-.06,y+2.82,y+2.91,.34,.48,0xa7afb1,'metal')
    }
    for (let k=0;k<24;k++) {
      const x = l+(k+.5)*(r-l)/24
      box(x+.622,x+.739,y+1.44,y+2.92,.045,.217,upper?0x768182:0xc2c9c9,'metal')
      if (k%2) box(x+.655,x+.689,y-.12,y+1.38,.463,.57,0xb2aa8b,'metal')
    }
  }
  box(l-.39,r+.39,3.81,4.28,-.05,1.74,ivory)
  for (let i=0;i<=8;i++) {
    const x = l+i*module*.5
    if (i%2===0) {
      enamel(f,x-.34,x+.34,.02,slot,-.08,1.26,0xfffef4,2.86,.93)
      if (detail) {
        box(x-.4,x+.4,0,1.17,.02,1.32,0x665d54)
        box(x+.34,x+.39,1.23,slot,.014,1.25,0xb6b8b2,'metal')
      }
    } else {
      enamel(f,x-.23,x+.23,4.22,slot,-.09,.81,0xeae9e2,2.19,.93)
    }
  }
  for (const [a,b] of [[.24,l],[r,w-.24]]) {
    box(a,b,14.62,15.27,.05,.52,ivory)
    box(a,b,18.25,top,.02,.41,stone)
    box(a,b,crown-.28,crown-.04,-5.36,1.25,stone)
    if (!detail) continue
    for (let i=0;i<=6;i++) {
      const x = a+i*(b-a)/6
      if (i%3===0) box(x-.17,x+.17,.09,top,-.02,.63,sill,'stone')
      else box(x-.043,x+.043,.12,top,.046,.166,metal,'metal')
    }
    box(a,b,17.84,17.93,.062,.17,metal,'metal')
  }
  if (detail) for (const a of [l,l+3*module]) {
    box(a,a+module,.04,.41,.01,.18,0x5a5e61)
    box(a,a+module,2.96,3.08,.05,.172,metal,'metal')
    for (let i=1;i<6;i++) {
      const x = a+i*module/6
      box(x-.042,x+.042,.16,3.96,.04,.176,sill,'metal')
    }
  }
  // The door steps stop short of the slim service passage on either side.
  approach(f,15.7,33.5,-.05,3.8,.8,5,1.9)
  for (const x of [16.86,25.06]) doors(f,x,x+7.18,.81,.26,3,true)
  for (const x of [15.08,34.12]) {
    box(x-.57,x+.57,.04,1.03,.56,3.8,0x716c61)
    if (detail) box(x-.61,x+.61,1.02,1.13,.57,3.82,0x595853)
  }
  sign('水明楼',24.54,4.04,1.768,2.55,.39,0x734531)
  upperWindows(f)
  // Open strip of roof behind the projecting parapet.
  box(.12,w-.12,top,top+.13,-5.37,2.2,0xafa89c)
  box(1.14,w-1.14,top+.11,crown-.4,-5.43,-5.16,0x415564,'glass')
  box(-.24,w+.22,crown-1.63,crown-.42,1.17,2.31,0xb7b8b4,'metal')
  box(-.43,w+.41,crown-.43,crown,-.44,2.51,0xc0c4bf,'metal')
  box(-.42,w+.42,crown-.13,crown+.08,2.42,2.58,0x758e89,'metal')
  for (let i=0;i<=4;i++) {
    const x = l+module*i
    box(x-.34,x+.34,top+.06,crown-.39,1.22,2.08,ivory)
    if (i===4) continue
    const n = detail ? 13 : 4
    for (let j=0;j<n;j++) {
      const k = x+(j+.5)*module/n
      beam([k,crown-1.17,1.48],[k,crown-.81,-5.23],.19,.25,0x707575)
    }
  }
  if (detail) {
    for (let i=0;i<=24;i++) {
      const x = 1.02+i*(w-2.04)/24
      box(x-.074,x+.074,top+.11,crown-.43,-5.22,-5.04,metal,'metal')
      box(x-.02,x+.02,crown-1.61,crown-.42,2.29,2.351,0x92968e,'metal')
    }
    for (const [a,b] of [[.14,l-.41],[r+.41,w-.16]]) {
      for (const y of [.38,.69,1.08]) box(a,b,top+y,top+y+.073,1.31,1.4,metal,'metal')
      for (let i=0;i<=4;i++) {
        const x = a+(b-a)*i/4
        box(x-.04,x+.04,top,top+1.14,1.28,1.39,metal,'metal')
      }
    }
  }
}

/** Solid yellow returns, end galleries and a full-height blue glass corner. */
function stairEnd(f:Plane,w:number,h:number,left:boolean) {
  const {box,detail} = f
  const split = left ? w*.5 : w*.56
  const accent = left ? mustard : 0xf1cf52
  box(.01,w-.01,0,h+.43,-.29,.17,accent,'plaster')
  if (left) {
    box(-.08,split,.04,h+.77,-.08,.39,stone)
    box(split+.15,w-.07,h+.26,h+1.16,-.08,.24,accent,'plaster')
  } else {
    box(split,w+.02,.2,h,-.01,.32,0x375969,'glass')
    for (let i=0;i<5;i++) {
      const y = h*i/5
      box(.66,split-.58,y+.78,y+h/5-.69,.14,.28,0x40515b,'darkGlass')
      box(-.06,w+.06,y+.12,y+.34,-.06,.71,sill,'metal')
    }
    if (detail) {
      for (let j=0;j<=3;j++) {
        const x = split+j*(w-split)/3
        box(x-.041,x+.041,.18,h,.29,.44,dark,'metal')
      }
      for (let j=1;j<15;j++) {
        const y = h*j/15
        box(split,w,y-.043,y+.043,.293,.45,metal,'metal')
      }
    }
  }
  if (detail) {
    const a = left ? split : .02, b = left ? w-.05 : split
    for (let j=1;j<18;j++) {
      const y = h*j/18
      box(a,b,y-.017,y+.017,.155,.198,0xba9952,'metal')
    }
    for (let j=1;j<5;j++) {
      const x = a+(b-a)*j/5
      box(x-.017,x+.017,.11,h,.154,.202,0xd0ad5c,'metal')
    }
    if (left) for (let j=0;j<5;j++) {
      const y = h*j/5
      box(split+.89,split+1.72,y+1.08,y+3.07,.14,.24,glass,'darkGlass')
    }
  }
}

/** Pale stair cores interrupt the long terracotta ranges on the canal side. */
function serviceCore(s:Plane,w:number,h:number) {
  const {box,detail} = s
  box(0,w,.02,h-.08,-.4,1.19,stone)
  box(0,w,h-.08,h,0,1.19,sill)
  for (let i=0;i<5;i++) {
    const y = h*i/5+1.91
    for (const x of [w*.32,w*.68]) {
      box(x-.73,x+.73,y-.51,y+.53,1.16,1.28,dark,'darkGlass')
      if (detail) box(x-.048,x+.048,y-.51,y+.54,1.27,1.36,sill,'metal')
    }
  }
}

/** The covered footway is in the western court, away from the main plaza. */
function walkway(f:Plane,w:number) {
  const {box,round,beam,detail} = f
  const count = 9
  box(.3,w-.3,3.79,3.93,1.14,5.47,0xa8bfc3,'glass')
  for (const z of [1.29,5.31]) {
    box(.26,w-.26,3.64,3.92,z-.1,z+.1,dark,'metal')
    for (let i=0;i<=count;i++) {
      const x = .91+(w-1.82)*i/count
      round(x,z,.02,3.68,.117,0x536062,'metal',10)
      if (!detail) continue
      round(x,z,0,.16,.22,metal,'metal',10)
      if ((i===0||i===count-1) && z<2) {
        const u = x+(w-1.82)/count
        beam([x,.22,z],[u,3.68,z],.05,.05,dark)
        beam([x,3.68,z],[u,.22,z],.05,.05,dark)
      }
    }
  }
  if (detail) for (let i=0;i<=count*6;i++) {
    const x = .91+(w-1.82)*i/(count*6)
    box(x-.071,x+.071,i%6 ? 3.76 : 3.6,3.94,1.17,5.4,i%6 ? sill : dark,'metal')
    if (i%6===3) {
      round(x,3.24,3.41,3.78,.041,dark,'metal',8)
      round(x,3.24,3.29,3.43,.197,0xe0d2b3,'lit',12)
    }
  }
}

// The campus axonometric shows a dark inset top on six light volumes.
// Only the nearer two faces have an identifiable narrow dark mark.
// Locations are in the normalized outer ring frame, see docs/LABS.md.
function wingRoofRoom({box,detail}:Plane,w:number,d:number,h:number,mark?:number){
  const top=h+wingRoofs.height, deck=top-.46, colour=0xf6efdd
  if(mark===undefined){
    box(0,w,h,deck-.09,0,d,colour)
  }else{
    const k=d*mark,a=k-.47,b=k+.47
    box(.19,w,h,deck-.09,0,d,colour)
    box(0,.19,h,deck-.09,0,a,colour)
    box(0,.19,h,deck-.09,b,d,colour)
    box(0,.19,h+1.84,deck-.09,a,b,colour)
    box(0,.19,h,h+.084,a,b,sill)
    box(.14,.19,h+.084,h+1.84,a,b,0x454545,'metal')
    if(detail){
      for(const z of [a,b-.055])box(.058,.14,h+.084,h+1.84,z,z+.055,metal,'metal')
      box(.058,.14,h+1.77,h+1.84,a+.055,b-.055,metal,'metal')
      box(-.12,0,h,h+.084,a-.05,b+.05,sill)
    }
  }
  box(0,w,deck-.09,deck,0,d,0x8c8986)
  // The rim meets at the corners, leaving the recessed top in shadow.
  const rim=(low:number,high:number,o:number,t:number,c:number)=>{
    for(const x of [-o,w-t])box(x,x+t+o,low,high,-o,d+o,c)
    for(const z of [-o,d-t])box(t,w-t,low,high,z,z+t+o,c)
  }
  rim(deck,detail?top-.085:top,0,.23,colour)
  if(detail)rim(top-.085,top,.045,.27,ivory)
}

// The eight dark openings are visible above the orange band in the
// university's aerial view. Their use and interior are uncertain.
// See data/shuiming-roof.json for the measured spacing and limitations.
function porchRoofRoom({box,detail}:Plane,h:number) {
  const x = 14.52, start = 33, end = start+20.41
  const finish = 0xd7d2c3
  const base = h+.54, head = h+2.1
  box(x+.21,x+5.8,h,h+2.61,start,end,finish)
  box(x,x+.21,h,base,start,end,finish)
  box(x,x+.21,head,h+2.61,start,end,finish)
  // One continuous backing, with actual recessed returns on each side.
  box(x+.16,x+.21,base,head,start+.08,end-.08,0x35424a,'metal')
  for(const u of [start,end-.08])box(x+.16,x+.21,base,head,u,u+.08,finish)
  let last = start
  for(let i=0;i<8;i++) {
    const z = 35.05+2.15*i
    const a = z-.4, b = z+.4
    box(x,x+.16,base,head,last,a,finish)
    last = b
    if(detail) {
      box(x-.072,x+.16,base-.072,base+.021,a-.068,b+.068,0xbab6a9)
      box(x+.099,x+.16,head-.048,head,a,b,dark,'metal')
      for(const u of [a,b-.046])
        box(x+.099,x+.16,base+.021,head-.048,u,u+.046,metal,'metal')
    }
  }
  box(x,x+.16,base,head,last,end,finish)
  box(x-.17,x+5.97,h+2.61,h+2.88,start-.17,end+.17,sill)
  if(detail) {
    box(x-.045,x+.06,h+2.45,h+2.61,start-.045,end+.045,stone)
    box(x-.19,x-.13,h+2.82,h+2.89,start-.17,end+.17,metal,'metal')
  }
}

/** Shuiming, OSM r9454823. Both inner rings are retained through all floors. */
export function shuiming(m:Model,b:Building,detail:boolean) {
  const r = orient(b.plan[0],[-6.43,11.59],[-3.46,10.3])
  const f = edge(m,detail,r[23],r[0])
  const s = edge(m,detail,r[19],r[18])
  const h = b.height
  const upper = [...r,f.q(.89,-5.29),f.q(f.w-.89,-5.29)]
  const upperPlan = [upper,...b.plan.slice(1)]
  m.prism(b.plan,0,18.64,0xb9b2a8)
  m.prism(upperPlan,18.64,h-18.94,stone)
  m.prism(upperPlan,h-.3,.3,0x8e8579,'labRoof')
  orangePorch(f,f.w,h)
  shuimingGarden(m,detail)

  const wall = (i:number) => edge(m,detail,r[i],r[i+1])
  const left = wall(19), right = wall(1)
  stairEnd(left,left.w,h,true)
  stairEnd(right,right.w,h,false)
  bays(wall(21),wall(21).w,h,1,'lab')
  for (const i of [2,3]) {
    const f = wall(i)
    f.box(-.02,f.w+.02,.23,h,-.13,.11,0x395362,'glass')
    if (detail) {
      for (let j=1;j<15;j++)
        f.box(0,f.w,j*h/15-.066,j*h/15+.066,.077,.18,metal,'metal')
      for (const x of [.05,f.w/2,f.w-.05])
        f.box(x-.054,x+.054,.22,h,.08,.22,dark,'metal')
    }
  }
  for (const i of [4,8]) {
    const face = wall(i)
    const x = i===4 ? face.w-7.2 : 0
    serviceCore(offset(face,x,0),7.2,h)
    bays(offset(face,i===4 ? .01 : 7.26,0),face.w-7.35,h,i===4 ? 15 : 13,'red')
  }
  bays(wall(6),wall(6).w,h,6,'red')
  for (const i of [9,11,13,14,18]) {
    const side = wall(i)
    bays(side,side.w,h,Math.round(side.w/4.65),'lab')
  }
  // Additional yellow wall returns at the far end of the two wings.
  for (const [x,z] of [[179.11,73.83],[180.45,2.19]]) {
    s.box(x-.64,x+.64,.01,h+1.05,z,z+6.76,0xf0cf69,'plaster')
    s.box(x-.78,x+.78,h+1.05,h+1.29,z-.11,z+6.87,stone)
  }
  for (const hole of b.plan.slice(1)) {
    const area = hole.reduce((v,[x,z],i) => {
      const [x1,z1] = hole[(i+1)%hole.length]
      return v+x*z1-x1*z
    },0)
    for (let i=0;i<hole.length;i++) {
      const a = hole[i], end = hole[(i+1)%hole.length]
      const face = area>0 ? edge(m,detail,a,end) : edge(m,detail,end,a)
      if (face.w<=6.5) continue
      const touches = (x:number,z:number) =>
        Math.min(Math.hypot(a[0]-x,a[1]-z),Math.hypot(end[0]-x,end[1]-z))<.6
      // The curved three-storey annex w681334496 has its own footprint.
      // Keep windows and projecting sills above the roof of this neighbour.
      const shared = touches(88.89,-125.99) && touches(113.91,-94.7)
      const trim = touches(85.2,-122.95) || touches(109.63,-91.29) ? .32 : 0
      bays(offset(face,trim,0),face.w-2*trim,h,Math.max(1,Math.round(face.w/5.3)),'court',shared ? 3 : 0)
      if (touches(-23.18,-41.82) && face.w>45) walkway(face,face.w)
    }
  }
  for(const {edge:i,x,z,w,d,mark} of wingRoofs.rooms){
    const f=i===19?s:wall(i)
    wingRoofRoom(offset(f,x<0?f.w+x:x,z),w,d,h,mark)
  }
  // Keep the previous estimates on the two interior crossbars.
  porchRoofRoom(s,h)
  for (const [x,z,d] of [[76.21,28.49,12.05],[170.39,43.08,9.61]]) {
    const {box} = s
    box(x,x+5.8,h,h+2.61,z,z+d,0xc9c6ba)
    box(x-.17,x+5.97,h+2.61,h+2.88,z-.17,z+d+.17,sill)
    if (detail) {
      const count = Math.round(d/2.29)
      for (let j=0;j<count;j++) {
        const v = z+(j+.5)*d/count
        box(x-.09,x+.03,h+.45,h+2.11,v-.38,v+.38,0x52616a,'metal')
        box(x-.14,x-.03,h+.48,h+.57,v-.41,v+.41,stone,'metal')
      }
    }
  }
}

/** The east court at Shuiming. Only the ten free edges receive a facade.
 * Preserve the seven mapped arc vertices and the three shared edges.
 * Approximate finishes and number of floors are documented in LABS.md. */
export function shuimingArc(m:Model,b:Building,detail:boolean) {
  const r=orient(b.plan[0],[85.2,-122.95],[91.68,-114.62])
  const h=b.height,deck=h-.43
  const front=r.slice(0,11)
  const faces=front.slice(1).map((q,i)=>edge(m,detail,front[i],q))
  m.prism([r],0,deck-.17,0xc5bfb2,'plaster')
  m.prism([r],deck-.17,.17,0xaba9a1,'roof')

  // Intersect the offsets of adjacent facets. The end offsets stop just
  // short of the taller walls, so no cornice extends over a shared edge.
  const normals:Point[]=faces.map(f=>[Math.sin(f.yaw),Math.cos(f.yaw)])
  const offsets=front.map(([x,z],i)=>{
    const [nx,nz]=normals[Math.max(i-1,0)]
    const [mx,mz]=normals[Math.min(i,normals.length-1)]
    const k=1/(1+nx*mx+nz*mz)
    const retreat=i===0?.41:i===front.length-1?-.41:0
    return (y:number,d:number):Vec=>[
      x+retreat*nz+(nx+mx)*k*d,y,z-retreat*nx+(nz+mz)*k*d
    ]
  })
  const ribbon=(low:number,top:number,inset:number,out:number,c:number,cover=false)=>{
    for(let i=0;i<faces.length;i++){
      const a=offsets[i],b=offsets[i+1]
      m.quad(a(low,out),b(low,out),b(top,out),a(top,out),c,'stone')
      m.quad(a(top,out),b(top,out),b(top,inset),a(top,inset),c,'stone')
      if(cover)m.quad(b(low,inset),a(low,inset),a(top,inset),b(top,inset),0x9e9990,'stone')
      if(detail)m.quad(a(low,inset),b(low,inset),b(low,out),a(low,out),0xa8a69e,'plaster')
      if(cover&&i===0)m.quad(a(low,inset),a(low,out),a(top,out),a(top,inset),c)
      if(cover&&i===faces.length-1)m.quad(b(low,out),b(low,inset),b(top,inset),b(top,out),c)
    }
  }
  ribbon(.04,.57,-.02,.115,0x807d77)
  ribbon(deck-.38,deck+.315,-.198,.079,0xc9c6bc,true)
  ribbon(deck+.315,h,-.24,.136,0xedeae2,true)
  if(detail)ribbon(deck-.44,deck-.38,-.023,.126,0x908b82)
  // Recessed sash groups turn with the individual mapped facets.
  const step=(deck-.16)/3
  for(let floor=0;floor<3;floor++){
    const y=floor*step
    if(floor>0)ribbon(y-.16,y+.065,-.03,.178,0xdad6cd)
    for(const [i,{box,w}] of faces.entries()){
      const count=Math.max(1,Math.round(w/3.42))
      const margin=i===0||i===9?.69:.22
      const width=(w-2*margin)/count
      for(let j=0;j<count;j++){
        const x=margin+width*(j+.5),r=(width-.45)*.5
        const bottom=y+1.03,top=y+step-.625
        const key=(i*19+j*3+floor*17)%9
        box(x-r,x+r,bottom,top,-.02,.038,key<2?0x697c80:0x415a66,key===1?'lit':'glass')
        if(!detail)continue
        for(const dx of [-r,r])box(x+dx-.061,x+dx+.061,bottom-.02,top+.081,-.015,.17,0xdcd9ce,'plaster')
        box(x-r-.102,x+r+.102,bottom-.094,bottom,-.01,.217,0xa7a69d)
        box(x-r,x+r,top-.037,top+.081,-.016,.142,0xc3c0b8)
        box(x-r,x+r,top-.54,top-.477,.037,.103,metal,'metal')
        const panes=r>1.47?3:2
        for(let k=1;k<panes;k++){
          const u=x-r+2*r*k/panes
          box(u-.036,u+.036,bottom+.006,top-.034,.031,.092,dark,'metal')
        }
      }
    }
  }
}
