import { frame } from './api'
import { bay,cornerDepth,end,grid,notchFraction,notchHeight,qimingArcade,slotL,slotR,start } from './qimingArcade'
import { lobbyHeight,officeOrigin,officeYaw,towerLobby } from './mingyuanPlaza'
import type { Model, Surface } from './api'
import type { Building, Point, Vec } from '../core/types'

const wall = 0xd4d2c8
const edge = 0xe7e5da
const concrete = 0xa4a398
const sill = 0xc5c5be
const graphite = 0x374550
const yellow = 0xf1cc6a
const clay = 0xce6849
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

const floor=4.2
const back = (u: number) => -23.13 - (u-9.08)*.01925

/** Build around the recessed two-storey opening. Its soffit, return walls and floor are real faces. */
function qimingShell(s: Site, detail: boolean) {
  const { prism, box, beam, p, m, yaw } = s
  const front = -.42
  const section = (l: number, r: number, v: number, y0: number, y1: number) => {
    const plan: Point[] = [[l,v],[r,v],[r,back(r)],[Math.max(l,12.5),back(Math.max(l,12.5))]]
    if (l < 12.5) plan.push([12.5,-5.23],[l,-5.23])
    prism(plan,y0,y1,wall,'plaster')
  }
  section(start,slotL,-3.2,0,floor)
  section(start,slotL,front,floor,25.54)
  section(slotL,slotR,front,0,12.77)
  section(slotL,slotR,front,20.44,25.54)
  section(slotR,end,front,0,25.54)
  prism([[.17,cornerDepth],[start,cornerDepth],[start,.01],[end,.01],[end,back(end)-.22],[9.36,-23.32]],25.54,26,0xb0aea3,'roof')

  // The short golden return projects out in front of the darker corner.
  const reach=23.13+cornerDepth
  const l=Math.hypot(9.08,reach)
  const head=site(m,s.q(9.08,-23.13),yaw+Math.atan2(-reach,-9.08))
  const notch=l*notchFraction
  const cornice=notchHeight
  prism([[.19,cornerDepth-.37],[start+.11,cornerDepth-.37],[start+.11,-5.23],
    [12.55,-5.23],[12.55,-23.16],[8.55,-12.32],[5.78,-13.53]],0,25.64,concrete)
  // Use a full-height panel field at the corner. The upper rectangle
  // begins 24 horizontal courses above the plinth.
  head.box(-.08,notch,cornice,26.08,-.39,.047,0xffde81,'facingPanel')
  head.box(notch,l+.04,.05,26.08,-.39,.047,0xffde81,'facingPanel')
  head.box(-.08,notch,cornice-.33,cornice,-3.45,.019,0xa59269,'metal')
  head.box(notch-.08,notch+.02,.03,cornice,-3.45,.044,0xddbd6b,'facingPanel')
  glazing(head,detail,-1.19,notch,0,cornice-.32,-3.03,7,4,paleGlass)
  head.box(-1.24,-1.01,0,cornice-.33,-3.37,-2.95,graphite,'metal')
  glazing(s,detail,.045,start-.04,.02,26.028,cornerDepth,5,6,0x374f51,0x273234)
  // A full-height yellow reveal faces the plaza beside the arcade.
  box(start-.12,start+.03,.08,26.08,cornerDepth-.08,.047,0xf4d373,'facingPanel')
  box(.026,start,26.028,26.094,cornerDepth-.29,cornerDepth+.043,0x71684e,'metal')
  if(detail){
    for(let j=1;j<25;j++){
      if(j%4===0)continue
      const h=j*26/24
      box(.05,start-.08,h-.021,h+.021,cornerDepth-.018,cornerDepth+.042,0x2f3b35,'metal')
    }
    for(let j=1;j<12;j++){
      if(j%3===0)continue
      const h=j*(cornice-.32)/12
      head.box(-1.19,notch,h-.028,h+.028,-3.07,-2.982,0x939f9f,'metal')
    }
    head.box(notch,l,.01,.35,.049,.126,0x827760)
    // Short aerials fixed to the front return and the next roof bay.
    for(const x of [start+.11,grid(2.5)]){
      m.cylinder(p(x,27.24,-.51),.037,2.47,0x737975,'metal')
      box(x-.14,x+.14,26.99,28.04,-.69,-.52,0xc6c2b7,'metal')
    }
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
    for (const x of [23.4,54.8,125.5]) {
      const v = -15.3
      m.cylinder(p(x,28.86,v),.056,5.76,0x838980,'metal')
      for (const z of [-1,1]) beam([x,29.45,v],[x,26,v+z*2.06],.032,.032,0x848b83)
      box(x+.07,x+.3,30.29,31.6,v-.12,v+.12,0xbdbdb4,'metal')
    }
  }
  // Stair cores, low skylight rows and the parapet along the lake.
  for (const x of [31.4,65.5,129.6]) {
    box(x-2.3,x+2.3,25.96,28.5,-18,-11,wall)
    if (detail) {
      box(x-2.42,x+2.42,28.5,28.71,-18.16,-10.86,0xacaba2,'roof')
      box(x+.3,x+1.71,26.89,27.78,-11.03,-10.96,darkGlass,'darkGlass')
    }
  }
  for (const x of [86.1,100.8,115.5]) {
    box(x,x+12.85,26,26.29,-16.9,-12.2,0x4c5b63,'metal')
    if (detail) for (let j=1; j<8; j++) box(x+j*1.6,x+j*1.6+.06,26.29,26.38,-16.9,-12.2,sill,'metal')
  }
  box(start,end,25.22,26.08,-.47,.23,edge)
  box(start,end,26.08,26.18,-.48,.27,sill,'metal')
}

/** Lake elevation, read from the 40421 telephoto and the plaza angle.
 * The first opening is narrow. Two courses stop at the open terrace.
 * The red wall below the long transom has its own rhythm of paired slots. */
function qimingFacade(s:Site,detail:boolean){
  const {box,quad}=s
  const split=grid(16), terra=grid(17.5), away=grid(36)
  const rim=0xabaeaa, joint=0x55605f
  const strip=(l:number,r:number,y:number,h:number,z:number,c:number)=>{
    quad([l,y,z],[r,y,z],[r,y+h,z],[l,y+h,z],c,'metal')
  }
  const band=(a:number,b:number,f:number)=>{
    const x0=grid(a),x1=grid(b),y=f*floor
    const cuts=[x0]
    for(let i=.5;i<37.5;i++)if(i>a+.01&&i<b-.01)cuts.push(grid(i))
    cuts.push(x1)
    const z=-.304
    if(!detail)box(x0,x1,y+.518,y+3.73,z-.164,z,blueGlass,'glass')
    for(const [i,x] of cuts.entries()){
      // End piers meet their neighbours without closing the recessed terrace.
      const edge=i===0||i===cuts.length-1
      const left=i===0?x:x-.46, right=i===cuts.length-1?x:x+.46
      box(left,right,y+.067,y+floor-.08,-.44,.042,0xd0cfc9,'plaster')
      if(!detail||i===cuts.length-1)continue
      const l=right+.043,r=cuts[i+1]-.497
      const id=Math.round((x-start)/bay+.5)
      const rng=(id*37+f*19+f*id)%29
      const c=[0x586876,0x536b7d,0x465967,0x6b7981,0x506576][rng%5]
      box(l-.06,r+.05,y+.556,y+3.764,-.496,z,c,rng<9?'lit':'glass')
      // Return, transom and a projecting metal sill. Thin intermediate
      // mullions share the glass bay rather than crossing the solid piers.
      strip(l-.043,r+.043,y+.535,.094,z+.096,joint)
      strip(l-.043,r+.043,y+3.607,.116,z+.086,joint)
      for(const u of [l,r])strip(u-.045,u+.045,y+.583,3.088,z+.074,rim)
      for(const v of [1.35,3.055])strip(l,r,y+v,.066,z+.068,rim)
      box(l-.122,r+.122,y+.478,y+.577,z-.128,.114,0xb6b4af)
      const center=(l+r)/2
      if(r-l>1.62){
        box(center-.042,center+.042,y+.544,y+3.706,z-.048,z+.09,rim,'metal')
        if(rng===11||rng===15||rng===27){
          // A top-hung vent opening slightly out of its reveal.
          const lo=y+1.431,hi=y+3.012
          quad([l,lo,.006],[center-.045,lo,.006],[center-.045,hi,z+.058],
             [l,hi,z+.058],0x2c444f,'darkGlass')
          box(l,center-.054,lo-.031,lo+.029,-.041,.035,joint,'metal')
        }
      }
      if(!edge&&id<=3&&f<3){
        for(let j=0;j<7;j++)strip(l,r,y+.752+.404*j,.026,-.126,0xbbbcb6)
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
  const pitch=(away-terra)/19
  const clayWall=0xb75b40
  box(terra,away,.06,12.81,-.456,-.236,clayWall,'brick')
  for(let i=0;i<19;i++){
    const x=terra+pitch*(i+.5)
    const c=[0xd37557,0xc36045,0xbd5941,0xcc6b4b][i%4]
    const blind=i===17
    box(x-pitch/2,x-pitch/2+.436,.06,12.795,-.283,.126,c,'brick')
    if(blind){
      box(x-pitch/2+.43,x+pitch/2,.16,12.782,-.272,.106,0xc46042,'brick')
      continue
    }
    box(x+.518,x+1.203,.08,12.782,-.289,.125,c,'brick')
    for(let f=0;f<3;f++){
      const y=f*floor
      const l=x-pitch/2+.431,r=x+.523
      const key=(i*37+f*13)%11<4?'lit':'darkGlass'
      box(l,r,y+.63,y+3.676,-.287,-.088,0x4b565c,key)
      box(x+1.205,x+pitch/2+.011,y+.56,y+3.67,-.244,-.094,0x35434b,'darkGlass')
      if(!detail)continue
      for(const v of [1.44,3.123])strip(l,r,y+v,.077,-.026,0x7a7168)
      strip(x-.394,x-.33,y+.641,2.99,-.029,0x80776c)
      box(l-.011,r+.01,y+.54,y+.665,-.205,.181,0x9d4f3c)
      for(const u of [l+.052,r-.052])strip(u-.051,u+.051,y+.637,3.038,-.017,0x693929)
    }
  }
  for(let i=0;i<=3;i++){
    const y=i*floor
    box(terra,away,Math.max(.04,y-.45),y+(i===3?.254:.546),-.326,.056,0xc26043,'brick')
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
  glazing(s,detail,terra+.06,away-.06,12.851,16.65,-.244,74,1,0x43525b,0x949995)
  box(terra-.14,terra+.19,.04,16.77,-.39,.213,clay,'brick')
  box(away-.22,away+.103,.04,16.77,-.397,.224,clay,'brick')
  box(split,end,16.63,17.084,-.45,.18,edge)
  if(detail){
    for(let j=0;j<=19;j++){
      const x=terra+j*pitch
      box(x-.079,x+.079,12.795,16.674,-.326,.074,sill,'metal')
    }
    for(const y of [13.62,16.01])box(terra,away,y,y+.071,-.254,-.143,0x9d9d94,'metal')
    box(slotL,end,.02,.379,-.464,.158,0x777874)
  }
}

function courtyard(s: Site, detail: boolean) {
  // The rear face follows the second long edge of the OSM polygon.
  const a = site(s.m,s.q(end,back(end)),s.yaw+Math.PI+Math.atan(.01925))
  const len = end-12.53
  const w = len/36
  const glassStart = 29*w
  for (let j=0; j<6; j++) {
    const y = j*floor
    const limit = j<4 ? glassStart : len
    for (const [l,r] of j===3 || j===4 ? [[.15,end-slotR-.1],[end-slotL+.12,limit]] : [[.15,limit]]) {
      if (r<=l) continue
      if (detail) {
        for (let i=0; i<36; i++) {
          const x = (i+.5)*w
          if (x < l+1 || x > r-1) continue
          a.box(x-1.21,x+1.21,y+.78,y+3.31,-.13,.063,blueGlass,(i*13+j*3)%5===0?'lit':'glass')
          a.box(x-.048,x+.048,y+.78,y+3.31,.02,.113,sill,'metal')
        }
        a.box(l,r,y+2.63,y+2.717,.037,.107,0xb0b1ae,'metal')
      } else a.box(l,r,y+.77,y+3.34,-.12,.09,blueGlass,'glass')
      a.box(l,r,y+.5,y+.78,-.07,.26,sill)
    }
  }
  for (let i=0; i<=36; i++) {
    const x = i*w
    if (x > end-slotR && x < end-slotL) continue
    if (!detail && i%2 && i!==29) continue
    a.box(x-.42,x+.42,i>=29 ? 16.8 : .34,25.61,-.15,.17,i%12===0 ? 0xbebbac : wall,'plaster')
  }
  // The recessed glazing turns the corner below the two-storey stone fascia.
  glazing(a,detail,glassStart,len+.23,.12,15.56,.225,16,4,paleGlass)
  a.box(glassStart,len+3.53,15.55,16.81,-.31,.46,wall)
  a.box(len+.03,len+3.53,16.8,25.43,-.31,.16,wall)
  a.box(0,len+3.53,25.41,26.09,-.41,.32,edge)
  if (detail) for (let j=1; j<12; j++) {
    if (j%3===0) continue
    const y = .12+j*15.44/12
    a.box(glassStart,len+.23,y-.038,y+.038,.183,.283,graphite,'metal')
  }
  for (const x of [9.2,43.4,105.16]) {
    a.box(x-5.11,x+5.11,3.27,3.52,-.08,3.46,0x9a9e98,'metal')
    for (const dx of [-4.6,4.6]) a.box(x+dx-.1,x+dx+.1,0,3.29,2.73,2.93,graphite,'metal')
    if (detail) {
      a.box(x-4.62,x+4.62,.03,3.23,.15,.29,darkGlass,'glass')
      for (let i=-3; i<=3; i++)
        a.box(x+1.36*i-.044,x+1.36*i+.044,.03,3.23,.27,.37,0x929992,'metal')
    }
  }
}

/** Lake auditorium. Its vertical sides meet a rising soffit and an outward-raked window. */
function auditorium(s: Site, detail: boolean) {
  const { m, p, box, prism, quad, beam } = s
  const a = 136.94, b = 161.47
  const top = 15.1
  const deck = 7.38
  const nose = 22.06
  const lip = 23.08
  const elbow = 15.56
  const bottom = (z:number) => 4.09+Math.min(1,(z+1.6)/(elbow+1.6))*(deck-4.09)
  const glassZ = (y:number) => nose+(y-deck)*(lip-nose)/(top-deck)
  const panel = 0xeee9dc

  // Shorter transverse wing leading into the lecture room.
  const plan: Point[] = [[end,-1.68],[161.93,-1.84],[170.65,-2.5],[178.36,-27.24],[end,back(end)]]
  prism(plan,0,16.74,0x9f9d92)
  prism(plan,16.74,17.06,0xc4bfae,'roof')
  glazing(s,detail,end,163.8,.06,15.58,-1.43,15,4,0x456069)
  box(end,169.52,15.49,17.07,-2.48,-1.08,yellow,'plaster')
  box(161.76,167.82,0,17.85,-9.47,-1.09,yellow,'plaster')
  beam([end,16.84,-1.23],[162.4,17.62,-1.23],.72,.47,yellow,'plaster')
  box(168,170.62,.02,20.32,-8.95,-2.63,wall)
  box(167.88,170.76,20.32,20.57,-9.1,-2.48,edge,'roof')
  glazing(s,detail,167.86,170.45,.16,16.05,-2.36,2,1,0x384b52)
  const side = site(m,s.q(170.65,-2.5),s.yaw+Math.atan2(24.74,7.71))
  glazing(side,detail,1.96,25.67,.16,16.53,.09,14,4,0x415961)
  const rear = site(m,s.q(178.36,-27.24),s.yaw+Math.PI+Math.atan(.0364))
  glazing(rear,detail,.53,40.9,.24,16.51,.12,24,4,0x5d7e89)
  if (detail) {
    for (let j=1; j<12; j++) {
      if (j%3===0) continue
      const y = .16+j*16.37/12
      side.box(1.96,25.67,y-.046,y+.046,.06,.148,graphite,'metal')
      rear.box(.53,40.9,y-.046,y+.046,.085,.178,graphite,'metal')
    }
    side.box(2.16,14.42,0,.46,.08,1.43,concrete,'paving')
    for (let i=0; i<3; i++) {
      const z = 1.43+i*.38
      side.box(2.16,14.42,0,.46-i*.153,z,z+.38,sill,'paving')
    }
    for (const x of [2.34,8.29,14.24]) {
      for (const z of [.51,1.36,2.46]) {
        const y = z>2 ? .15 : .46
        side.box(x-.037,x+.037,y,y+1,z-.037,z+.037,windowSilver,'metal')
      }
      for (const h of [1,1.43]) {
        side.beam([x,h,.31],[x,h,1.42],.066,.066,windowSilver)
        side.beam([x,h,1.42],[x,h-.39,2.67],.066,.066,windowSilver)
      }
    }
    for (let j=0; j<4; j++)
      box(166.22,167.09,1.22+j*4.1,3.16+j*4.1,-1.17,-1.03,blueGlass,'darkGlass')
    for (let j=1; j<18; j++)
      box(161.77,167.81,j*.94,j*.94+.028,-1.1,-1.06,0xcaa450,'metal')
    for (let i=1; i<5; i++)
      box(161.76+1.22*i,161.79+1.22*i,0,17.1,-1.12,-1.06,0xc59e4f,'metal')
  }

  // The four columns descend through the water plane. Their heads follow the slab slope.
  for (const x of [140,157]) for (const z of [12,17]) {
    const h = bottom(z)
    m.cylinder(p(x,(h-1.28)/2,z),.79,h+1.28,0xd4cdbd,'stone',.76,detail?18:10)
    if (detail) {
      m.cylinder(p(x,-.43,z),.81,.12,0x7c8176,'metal',.81,18)
      m.cylinder(p(x,h-.41,z),.87,.16,concrete,'stone',.87,18)
    }
  }
  // Underslab, slab edge and the two side walls. The leading glass has a genuine tilt.
  for (const [z0,z1] of [[-1.65,elbow],[elbow,nose]]) {
    const y0 = bottom(z0), y1 = bottom(z1)
    quad([a,y0,z0],[b,y0,z0],[b,y1,z1],[a,y1,z1],0x817f74)
    for (const x of [a+.18,b-.18]) {
      beam([x,y0-.036,z0],[x,y1-.036,z1],.36,.36,0xc3bcae,'stone')
      if (detail) {
        const v = x<a+1 ? -.186 : .186
        beam([x+v,y0-.06,z0],[x+v,y1-.06,z1],.039,.075,0x6d6860)
      }
    }
    if (detail) for (const x of [140,148.5,157])
      beam([x,y0-.17,z0],[x,y1-.17,z1],.56,.35,0xada799,'stone')
  }
  for (const x of [a,b]) {
    const right = x===b
    const surface = (va:Vec,vb:Vec,vc:Vec,vd:Vec) => {
      if (right) quad(va,vb,vc,vd,panel,'plaster')
      else quad(vd,vc,vb,va,panel,'plaster')
    }
    surface([x,bottom(-1.65),-1.65],[x,top,-1.65],[x,top,elbow],[x,deck,elbow])
    surface([x,deck,elbow],[x,top,elbow],[x,top,lip],[x,deck,nose])
    const slots = [
      [1.12,12.8,1.38,.59],[3.5,7.41,.33,1.55],[3.76,9.36,1.97,.46],
      [6.26,12.41,1.87,.5],[7.21,8.31,.67,.69],[9.84,12.61,.19,1.71],
      [10.37,8.95,1.67,.53],[12.64,10.06,1.66,.49],[13.5,13.02,.85,.74],
      [15.62,9.19,.19,1.82],[17.79,12.33,1.83,.54],[17.61,9.94,.75,.72],
      [20.89,10.54,1.63,.46],[20.62,12.96,.95,.9]
    ]
    for (const [i,[u,y,w,h]] of slots.entries()) {
      if (!detail && i%3!==0) continue
      const lo = right ? x-.01 : x-.036
      box(lo,lo+.052,y-h/2,y+h/2,u-w/2,u+w/2,0x2d4149,i%4===2?'lit':'darkGlass')
      if (detail && w>1.2) box(lo-.025,lo+.067,y-h/2,y+h/2,u-.038,u+.038,0x9c9a8e,'metal')
    }
  }
  // A broad glazed elevation within the off-white edge of the window box.
  box(a,b,top-.09,top+.076,-1.71,lip,0xd4cfc3,'roof')
  quad([a,deck,nose],[b,deck,nose],[b,top,lip],[a,top,lip],0x40626a,'glass')
  for (const h of [deck+.24,top-.29]) {
    const z = glassZ(h)
    box(a,b,h-.285,h+.285,z-.28,z+.16,edge)
  }
  for (let i=0; i<=12; i++) {
    if (!detail && i%3) continue
    const x = a+.17+(b-a-.34)*i/12
    const jamb = i===0 || i===12
    beam([x,deck,nose+.05],[x,top,lip+.05],jamb ? .34 : .085,jamb ? .28 : .085,jamb?edge:graphite,jamb?'stone':'metal')
  }
  if (detail) {
    for (const y of [deck+1.36,top-2.44,top-1.45])
      beam([a,y,glassZ(y)+.07],[b,y,glassZ(y)+.07],.1,.1,0x38494b)
    for (const i of [2,3,6,7,10]) {
      const x = a+.17+(b-a-.34)*i/12
      const w = (b-a-.34)/12
      const y0 = deck+1.41, y1 = top-2.49
      quad([x,y0,glassZ(y0)+.016],[x+w,y0,glassZ(y0)+.016],
        [x+w,y1,glassZ(y1)+.016],[x,y1,glassZ(y1)+.016],0x526c70,'lit')
    }
    box(a+.21,b-.21,top+.02,top+.16,-1.5,lip-.28,0xadaeaa,'roof')
  }
}

/** The covered open-sided passage seen between A and B from the southwest. */
function classroomBridge(s: Site, detail: boolean) {
  const { box, beam } = s
  const left = 165.6, right = 169.1
  const near = -26.7, far = -40.75
  const roof = 7.97
  const metal = 0x5a6669
  box(left,right,4.4,4.84,far,near,0xbdbcb3)
  box(left-.13,right+.13,roof-.1,roof,far,near,0x92aaa5,'glass')
  for (const x of [left+.07,right-.07]) {
    box(x-.095,x+.095,roof-.25,roof+.1,far,near,metal,'metal')
    box(x-.059,x+.059,5.89,6.01,far,near,metal,'metal')
    for (let i=0; i<=6; i++) {
      if (!detail && i%3) continue
      const z = far+(near-far)*i/6
      box(x-.055,x+.055,4.82,roof,z-.054,z+.054,metal,'metal')
      if (detail && i<6) {
        const v = z+(near-far)/6
        beam([x,4.9,z],[x,roof-.16,v],.032,.032,metal)
        beam([x,4.9,v],[x,roof-.16,z],.032,.032,metal)
      }
    }
    if (detail) for (let j=1; j<6; j++) {
      const y = 4.85+.18*j
      box(x-.022,x+.022,y-.018,y+.018,far,near,0xa1aba9,'metal')
    }
  }
  if (detail) {
    for (let i=1; i<36; i++) {
      const z = far+(near-far)*i/36
      box(left,right,roof-(i%6 ? .13 : .25),roof+.01,z-.04,z+.04,metal,'metal')
      if (i%6===0) box(left,right,4.43,4.85,z-.046,z+.046,0x888c88,'metal')
    }
    for (const z of [near-.49,far+.67]) {
      box(left+.14,right-.14,4.85,7.58,z-.043,z+.043,darkGlass,'darkGlass')
      box(left+.14,right-.14,7.5,7.61,z-.083,z+.083,metal,'metal')
      for (let j=1; j<4; j++) {
        const x = left+.875*j
        box(x-.04,x+.04,4.85,7.57,z-.08,z+.08,metal,'metal')
      }
    }
  }
}

/** Qiming A (w604436540), including the over-water lecture room but excluding B/C/D. */
export function qiming(m: Model, b: Building, detail: boolean) {
  const o = control(b,[-62.49,197.81])
  const r = control(b,[-173.14,277.70])
  const s = site(m,o,Math.atan2(o[1]-r[1],r[0]-o[0]))
  qimingShell(s,detail)
  qimingFacade(s,detail)
  courtyard(s,detail)
  auditorium(s,detail)
  classroomBridge(s,detail)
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

/** Enclosed walkway to Yiming Hall on the northwest side. Street level is clear. */
function skyway(s: Site, detail: boolean) {
  const { box, beam } = s
  const a = -21.08, b = .22
  const l = -7.77, r = -4.15
  box(a,b,4.2,4.84,l,r,steel,'metal')
  box(a,b,8.17,8.36,l-.11,r+.11,0x74878b,'roof')
  box(a,b,4.82,8.22,l+.09,r-.09,0x5b929b,'glass')
  const count = detail ? 15 : 10
  for (let i=0; i<=count; i++) {
    const x = a+(b-a)*i/count
    box(x-.061,x+.061,4.27,8.42,l-.06,r+.06,steel,'metal')
  }
  if (!detail) return
  for (const z of [l,r]) {
    for (const y of [4.31,4.91,5.98,7.52,8.19])
      beam([a,y,z],[b,y,z],.079,.087,steel)
    box(a,b,4.21,4.66,z-.051,z+.051,0x556270,'metal')
  }
  for (let j=0; j<7; j++) {
    const x = a+1.7+j*2.91
    box(x-.65,x+.65,8.36,8.435,l+.14,r-.14,0x81a1a9,'glass')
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
