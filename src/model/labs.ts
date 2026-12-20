import { frame } from './api'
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
const yellow = 0xf3dc89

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
/** The outer rings start at a reference corner and run with the exterior to the right. */
function orient(ring:Ring,first:Point,second:Point): Ring {
  const dist = (p:Point,t:Point) => (p[0]-t[0])**2+(p[1]-t[1])**2
  const i = ring.reduce((best,v,j) => dist(v,first)<dist(ring[best],first) ? j : best,0)
  const at = (n:number) => ring[(i+n+ring.length)%ring.length]
  const dir = dist(at(1),second)<dist(at(-1),second) ? 1 : -1
  return ring.map((_,n)=>at(dir*n))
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
function doors(s:Plane,x0:number,x1:number,y:number,z:number,n:number) {
  const {box,detail} = s
  const w = (x1-x0)/n
  box(x0,x1,y,y+3.09,z-.16,z,0x324e59,'darkGlass')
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
  round(x,z,h-.08,h+.29,r+.15,sill,'metal',20)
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

/** The tall charcoal end wall is on the courtyard side of the southeast wing. */
function endTower(s:Plane) {
  const {box,round,detail} = s
  box(2.56,7.52,0,35.28,58.41,61.87,0x615d61,'stone')
  box(2.39,2.98,.12,33.46,61.77,63.54,charcoal)
  box(2.45,7.6,35.28,35.48,58.33,61.95,0x817f7d,'metal')
  const side = offset(s,2.56,58.76,-Math.PI/2)
  side.box(2.96,10.89,0,16.94,-.2,.19,0x4c4a4d)
  side.box(3.1,5.03,.14,16.87,-.08,.23,0x80817f)
  for (let i=1;i<=3;i++) {
    const h = i*4.15+.13
    side.box(4.7,9.46,h-.24,h,.01,1.19,0x858382)
    side.box(8.7,9.41,h,h+1.03,.05,1.23,stone)
    if (!detail) continue
    side.box(5.96,8.12,h,h+2.79,.14,.26,dark,'darkGlass')
    for (const y of [.33,.66,1.03]) side.box(4.79,8.74,h+y-.025,h+y+.025,1.12,1.17,metal,'metal')
    for (let j=0;j<5;j++) side.box(4.77+j,4.82+j,h,h+1.07,1.11,1.17,metal,'metal')
  }
  bays(offset(side,10.91,0),7.11,17.12,2,'gable')
  // A horizontal gallery against the tower, deeper than the window rows.
  const gallery = offset(s,25.27,58.8,Math.PI)
  gallery.box(0,17.67,.27,16.99,-.16,.064,0x354751,'darkGlass')
  for (let j=0;j<4;j++) {
    const y = 4.25*j
    gallery.box(0,17.72,y,y+1.18,-.07,1.22,charcoal)
    if (!detail) continue
    for (const d of [1.39,1.66,1.93]) gallery.box(.12,17.71,y+d,y+d+.051,1.08,1.17,sill,'metal')
    for (let k=0;k<7;k++) gallery.box(.71+k*2.69,.772+k*2.69,y+1.16,y+1.97,1.05,1.12,metal,'metal')
  }
  gallery.box(-.04,17.82,15.64,17.12,-.06,1.23,charcoal)
  for (const x of [.41,17.38]) gallery.box(x-.38,x+.38,0,17.1,-.11,1.24,charcoal)
  if (detail) for (let i=1;i<12;i++) {
    const x = i*1.47
    gallery.box(x-.038,x+.038,.13,16.76,.04,.13,metal,'metal')
  }
  if (!detail) return
  round(3.22,60.13,35.47,37.62,.047,metal,'metal',8)
  side.box(.15,2.91,17.31,30.48,.008,.174,0x57565a)
  for (let i=0;i<11;i++) {
    const h = i*3.03+1.07
    box(2.63,7.44,h,h+.029,58.385,58.43,0x4e4b4e,'metal')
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
  const r = orient(b.plan[0],[193.89,222.36],[199.56,229.6])
  const s = edge(m,detail,r[0],r[39])
  const {q,box} = s
  const crown = b.height, h = crown-3.48
  const notch = [q(94.4,76.8),q(94.4,64.93),q(117.2,64.93),q(117.2,76.76)]
  const outline = [...r.slice(0,10),...notch,...r.slice(10)]
  m.prism([outline],0,h-.24,0x797372)
  m.prism([outline],h-.24,.24,roof,'roof')

  // Southwest end of the inner court, including the dark overhanging walkway.
  endTower(s)
  const wing = (i:number,a:number,b:number,n:number,profile:'gallery'|'gable') => {
    const side = edge(m,detail,r[i],r[(i+1)%r.length])
    const end = b || side.w
    bays(offset(side,a,0),end-a,h,n,profile)
  }
  wing(5,0,41.4,5,'gallery')
  wing(5,48.9,0,2,'gallery')
  drum(s,43.74,51.05,3.07,21.76,false)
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

/** The six pairs in the orange fascia do not span the full
 * column grid. Both levels of detail have cut-outs with glass behind
 * the front plane. In the close view the aluminium returns frame them. */
function upperWindows({box,detail}:Plane) {
  const left=6.84,right=38.1,bottom=14.75,top=18.64
  const sillY=16.21,headY=17.45
  const first=11.52,step=4.4,offset=.94
  box(left-.035,right+.035,bottom-.212,bottom,-.13,2.24,0x776055)
  box(left,right,bottom,sillY,-.07,2.16,0xe68a4a,'plaster')
  box(left,right,headY,top,-.07,2.16,0xe38544,'plaster')
  const darkEdge=0x8a492e
  let edge=left
  for(let i=0;i<6;i++)for(const side of [-1,1]){
    const x=first+step*i+offset*side
    const a=x-.632,b=x+.632
    box(edge,a,sillY,headY,-.07,2.16,i%2?0xdf7f40:0xe98d49,'plaster')
    edge=b
    box(a,b,sillY,headY,1.84,2.02,0x393a3f,i===4?'lit':'darkGlass')
    if(!detail)continue
    box(a,a+.051,sillY,headY,2.017,2.218,darkEdge,'metal')
    box(b-.051,b,sillY,headY,2.017,2.218,darkEdge,'metal')
    box(a,b,sillY,sillY+.063,2.017,2.26,0xbc7350)
    box(a,b,headY-.057,headY,2.017,2.225,0x773e2c,'metal')
    box(a+.051,b-.051,sillY+.226,sillY+.249,2.011,2.064,0x817678,'metal')
  }
  box(edge,right,sillY,headY,-.07,2.16,0xe68a4a,'plaster')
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
  box(.04,w-.04,.3,top,-.09,.061,glass,'glass')
  // The three bands of yellow enamel are interrupted at each white column.
  for (let j=0;j<3;j++) {
    const y = 4.23+j*3.54
    box(.02,w-.02,y-.15,y+1.47,-.05,.48,ivory,'plaster')
    box(l,r,y+.43,y+1.38,.46,.55,yellow,'metal')
    box(.02,w-.02,y+3.15,y+3.52,-.04,.42,sill)
    if (!detail) continue
    box(l,r,y+.43,y+.49,.54,.576,0xbfaf76,'metal')
    box(.06,w-.06,y+2.89,y+2.98,.05,.177,metal,'metal')
    for (let k=0;k<24;k++) {
      const x = l+(k+.5)*(r-l)/24
      if ((k*5+7*j)%13<4)
        box(x-.59,x+.59,y+1.47,y+3.15,.04,.118,0x5f808a,'lit')
      box(x+.638,x+.721,y+1.35,y+3.15,.045,.217,0x798489,'metal')
      if (k%2) box(x+.655,x+.689,y-.12,y+1.38,.463,.57,0xb2aa8b,'metal')
    }
  }
  box(l-.39,r+.39,3.81,4.28,-.05,1.74,ivory)
  for (let i=0;i<=8;i++) {
    const x = l+i*module*.5
    if (i%2===0) {
      box(x-.34,x+.34,.02,slot,-.08,1.26,chalk,'plaster')
      if (detail) {
        box(x-.4,x+.4,0,1.17,.02,1.32,0x665d54)
        box(x+.34,x+.39,1.23,slot,.014,1.25,0xb6b8b2,'metal')
      }
    } else {
      box(x-.23,x+.23,4.22,slot,-.09,.81,stone)
    }
  }
  for (const [a,b] of [[.24,l],[r,w-.24]]) {
    box(a,b,14.62,15.27,.05,.52,ivory)
    box(a,b,18.25,top,.02,.41,stone)
    box(a,b,crown-.28,crown-.04,-5.36,1.25,stone,'roof')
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
  for (const x of [16.86,25.06]) doors(f,x,x+7.18,.81,.26,3)
  for (const x of [15.08,34.12]) {
    box(x-.57,x+.57,.04,1.03,.56,3.8,0x716c61)
    if (detail) box(x-.61,x+.61,1.02,1.13,.57,3.82,0x595853)
  }
  sign('水明楼',24.54,4.04,1.768,2.55,.39,0x734531)
  upperWindows(f)
  // Open strip of roof behind the projecting parapet.
  box(.12,w-.12,top,top+.13,-5.37,2.2,0xafa89c,'roof')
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
  box(0,w,.02,h+1.37,-.4,1.19,stone)
  box(-.14,w+.14,h+1.37,h+1.61,-.61,1.36,ivory,'roof')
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
  m.prism(upperPlan,h-.3,.3,roof,'roof')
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
    s.box(x-.78,x+.78,h+1.05,h+1.29,z-.11,z+6.87,stone,'roof')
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
  // Short, independently modelled equipment rooms sit on the solid strips only.
  for (const [x,z,d] of [[14.52,34.17,20.41],[76.21,28.49,12.05],[170.39,43.08,9.61]]) {
    const {box} = s
    box(x,x+5.8,h,h+2.61,z,z+d,0xc9c6ba)
    box(x-.17,x+5.97,h+2.61,h+2.88,z-.17,z+d+.17,sill,'roof')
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
