import { frame } from './api'
import type { Model, Surface } from './api'
import type { Building, Point, Vec } from '../core/types'

const wall = 0xd4d2c8
const edge = 0xe7e5da
const concrete = 0xa4a398
const sill = 0xc5c5be
const graphite = 0x374550
const yellow = 0xf1cc6a
const copper = 0xb95236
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
type Site = ReturnType<typeof site>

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

/** Entrance forecourt and slightly recessed doors, sized in the local facade plane. */
function entry(s: Site, detail: boolean, a: number, b: number, z: number, text: string) {
  const { box, m, p, yaw } = s
  const c = (a+b)/2
  glazing(s,detail,a,b,.32,3.91,z,Math.ceil((b-a)/1.3),1,blueGlass)
  box(a-.35,b+.35,3.03,3.84,z+.1,z+.46,graphite,'metal')
  box(a-.48,b+.48,3.84,4.04,z-.12,z+1.95,concrete,'metal')
  box(a-.48,b+.48,3.91,4.085,z+1.94,z+2.04,edge,'metal')
  if (detail) {
    m.sign(text,p(c,3.46,z+.49),4.4,.62,yaw,0xf6dfa5)
    box(a-.6,b+.6,0,.36,z-.3,z+1.55,0xaaa79e,'paving')
    for (let i=0; i<3; i++)
      box(a-.6,b+.6,.01,.36-i*.12,z+1.55+.38*i,z+1.93+.38*i,0xcac9c1,'paving')
    box(a,b,2.48,2.55,z,z+.1,0x9da8aa,'metal')
    for (const x of [c-2.9,c,c+2.9]) {
      box(x-1.36,x+1.36,.39,2.48,z+.10,z+.145,0x547680,'darkGlass')
      for (const dx of [-1.36,0,1.36])
        box(x+dx-.035,x+dx+.035,.38,2.5,z+.11,z+.2,0xa2afae,'metal')
      for (const dx of [-.16,.16]) {
        box(x+dx-.017,x+dx+.017,1.02,1.81,z+.16,z+.31,0xd1ccc0,'metal')
      }
    }
  }
}

const floor = 4.2
const end = 136.48
const start = 5.2
const bay = (end-start)/38
const grid = (i: number) => start + i*bay
const slotL = grid(6)
const slotR = grid(10)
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
  section(slotL,slotR,front,20.92,25.54)
  section(slotR,end,front,0,25.54)
  prism([[.17,-.12],[start,-.12],[start,.01],[end,.01],[end,back(end)-.22],[9.36,-23.32]],25.54,26,0xb0aea3,'roof')

  // The pale yellow gable, with the bottom of its back corner set into glass.
  const l = Math.hypot(9.08,23.13)
  // This local frame runs from the back to the lake. +Z faces the plaza.
  const head = site(m,s.q(9.08,-23.13),yaw+Math.atan2(-23.13,-9.08))
  const notch = l*.41
  const cornice = 15.88
  prism([[1.79,-1.12],[5.3,-1.12],[5.3,-5.23],[12.55,-5.23],[12.55,-23.16],[8.55,-12.32],[5.78,-13.53]],0,25.64,concrete)
  head.box(-.08,l+.05,cornice,26.08,-.39,.16,yellow,'plaster')
  head.box(notch,l+.05,0,cornice,-.39,.16,yellow,'plaster')
  head.box(-.08,notch,cornice-.33,cornice,-3.45,.16,0xa09a83,'metal')
  head.box(notch-.08,notch+.02,0,cornice,-3.45,.14,0xc5a657,'metal')
  glazing(head,detail,-1.19,notch,0,cornice-.32,-3.03,7,4,paleGlass)
  head.box(-1.24,-1.01,0,cornice-.33,-3.37,-2.95,graphite,'metal')
  glazing(s,detail,.08,4.29,.02,25.96,-.13,4,6,0x344f54)
  box(4.29,5.3,0,26,-1.14,.05,yellow,'plaster')
  box(.15,4.29,25.94,26,-1.12,-.12,concrete,'roof')
  if (detail) {
    for (let j=1; j<26; j++) {
      const x = j<cornice ? notch : 0
      head.box(x,l,j-.02,j+.02,.158,.18,0xb89655,'metal')
    }
    for (let i=1; i<18; i++) {
      const x = l*i/18
      head.box(x-.02,x+.02,x<notch ? cornice : .1,26,.162,.182,0xc3a154,'metal')
    }
    for (let j=1; j<23; j++)
      box(.05,4.27,j*1.1,j*1.1+.05,-.139,-.078,graphite,'metal')
  }

  // A shaded entrance facing the long bridge, with a continuous arcade above.
  box(start,slotL,3.92,4.26,-3.25,.32,concrete)
  entry(s,detail,7,24,-3.02,'启明楼  A')
  for (let i=0; i<=6; i++) {
    const x = grid(i)
    box(x-.29,x+.29,0,4.03,-1.15,-.54,0xc2c2bb)
    if (detail) box(x-.33,x+.33,0,.34,-1.18,-.51,0x676866)
  }

  // Recessed curtain wall leaves the far side of the terrace open to the courtyard.
  box(slotL,slotR,12.77,12.95,-5.81,.28,0x928776,'paving')
  box(slotL,slotR,12.95,13.65,-.36,.24,clay,'brick')
  box(slotL,slotR,20.83,20.93,-8,.1,0x686c69)
  for (const x of [slotL,slotR-.09])
    box(x,x+.09,12.94,20.85,-10,-.51,0x7b7d78)
  glazing(s,detail,slotL,slotR-4.9,12.78,20.92,-7.4,6,2,0x63868a)
  if (detail) {
    beam([slotL,14.05,.05],[slotR,14.05,.05],.075,.075,0x4e514c)
    for (let i=0; i<=8; i++) {
      const x = slotL+(slotR-slotL)*i/8
      box(x-.035,x+.035,13.65,14.06,.011,.087,0x6c716c,'metal')
    }
    for (const x of [slotL,slotR-.16])
      box(x,x+.16,12.97,20.84,-7.5,-.34,concrete)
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

/** Front elevation. A continuous bay rhythm wraps the different cladding zones. */
function qimingFacade(s: Site, detail: boolean) {
  const { box } = s
  const band = (a: number, b: number, f: number, color: number, terracotta = false) => {
    const x0 = grid(a), x1 = grid(b)
    const y = f*floor
    if (terracotta) box(x0,x1,y,y+floor,-.45,-.19,color,'brick')
    const z = terracotta ? -.125 : -.285
    const count = b-a
    if (!detail) {
      box(x0,x1,y+.59,y+3.6,z-.17,z,terracotta ? darkGlass : blueGlass,'glass')
      return
    }
    for (let i=0; i<count; i++) {
      const x = x0+bay*(i+.5)
      const panes = ((i+a)*3+f*13)%17
      const shade = panes < 3 ? 0x405866 : panes < 10 ? 0x597281 : 0x6b838b
      const lit = ((Math.floor((i+a)/2)*17+f*11)%13)<4
      box(x-1.112,x+1.112,y+.62,y+3.54,z-.2,z,shade,lit ? 'lit' : 'glass')
      const width = terracotta ? .13 : .052
      box(x-width,x+width,y+.61,y+3.56,z-.05,z+.079,terracotta?color:sill,terracotta?'brick':'metal')
    }
    for (const h of [1.37,3.03]) box(x0,x1,y+h-.04,y+h+.04,z-.02,z+.058,terracotta?0x796861:0xb5b9b5,'metal')
    box(x0,x1,y+.48,y+.645,z-.17,z+.146,terracotta?0xa14d37:sill)
  }
  for (let f=0; f<6; f++) {
    if (f===5) band(0,38,f,wall)
    else if (f===4) { band(0,6,f,wall); band(10,38,f,wall) }
    else if (f===3) { band(0,6,f,wall); band(10,16,f,wall) }
    else {
      band(f===0?6:0,16,f,wall)
      band(18,36,f,copper,true)
    }
  }
  // Rib spacing and mullion subdivisions remain legible at both levels of detail.
  for (let i=0; i<=38; i++) {
    const x = grid(i)
    const y0 = i<=6 ? floor : i>16 ? 4*floor : 0
    const rib = (a:number,b:number) => box(x-.56,x+.56,a,b,-.46,.032,wall,'plaster')
    if (i>6 && i<10) { rib(y0,12.77); rib(20.92,25.34) }
    else rib(y0,25.34)
    if (i>=18 && i<=36)
      box(x-.51,x+.51,0,12.62,-.29,.196,i%3===1?clay:0xc45d40,'brick')
  }
  const ledge = (a:number,b:number,y:number,c=wall) =>
    box(grid(a),grid(b),y-.24,y+.27,-.43,.18,c)
  for (const j of [1,2,3,4,5]) {
    if (j===4) { ledge(0,6,floor*j); ledge(10,16,floor*j) }
    else if (j===5) ledge(0,38,floor*j)
    else ledge(0,16,floor*j)
    if (j<4) ledge(18,36,floor*j,0xbd593e)
  }
  glazing(s,detail,grid(16)+.32,grid(18)-.25,.05,16.77,-.22,4,4,0x375863,0x979f9d)
  glazing(s,detail,grid(36)+.14,grid(38),.05,16.77,-.23,4,4,0x435d68,0x9da39f)
  glazing(s,detail,grid(18),grid(36),12.84,16.65,-.15,47,1,0x43525b,0xa4a6a3)
  box(grid(18)-.36,grid(18)+.14,.04,16.77,-.4,.17,clay,'brick')
  box(grid(36)-.28,grid(36)+.13,.04,16.77,-.4,.18,clay,'brick')
  box(grid(16),grid(38),16.63,17.08,-.45,.18,edge)
  if (detail) {
    for (let i=0; i<=10; i++) {
      const x = grid(18)+.3+(grid(36)-grid(18)-.6)*i/10
      box(x-.096,x+.096,12.78,16.67,-.34,.2,sill,'metal')
    }
    for (const y of [13.53,15.99]) box(grid(18),grid(36),y,y+.076,-.19,-.04,0x939793,'metal')
    for (const x of [grid(16),grid(38)]) box(x-.15,x+.15,0,16.87,-.35,.27,concrete)
    box(slotL,end,.02,.44,-.44,.146,0x87847d)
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

const basalt = 0x555051
const charcoal = 0x403f43
const windowSilver = 0x92a7ae
const glazingBlue = 0x548799
const steel = 0x34424b
const towerW = 30.71
const towerD = 29.89
const lobbyHeight = 1.65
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
      box(from,to,lo,hi,-1.23,0,i%3===1 ? 0x585356 : basalt)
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
      box(left,right,h-.16,h+.018,-1.25,.024,0x4f4a4a)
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
        if ((i+j+side)%3!==0)
          box(x-.028,x+.028,y+1.44,h-.16,-.239,-.169,0x5f6970,'metal')
        if (k%2===0)
          box(x-.56,x+.56,y+.41,y+1.4,-.204,-.145,0x508395,'glass')
      }
      if (j!==-1) {
        box(left,right,y+1.38,y+1.47,-.27,-.092,0x313540,'metal')
        box(left,right,h-.94,h-.884,-.266,-.14,0x657379,'metal')
        box(left,right,h-.38,h-.16,-.31,-.081,0x38393c,'metal')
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
    box(a-.02,b+.02,y0-.26,y0,-1.33,.024,basalt)
    box(a-.02,b+.02,y1-.22,y1,-1.33,.024,0x85403b,'metal')
    for (let j=0; j<=6; j++) {
      const x = a+(b-a)*j/6
      box(x-.069,x+.069,y0,y1,-1.08,-.765,steel,'metal')
    }
    if (detail) for (const y of [y0+1.15,level(7)-.27,level(7)+1.04,y1-1.09])
      box(a,b,y,y+.087,-1.08,-.93,steel,'metal')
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

function towerLobby(s: Site, detail: boolean, level: FloorLevel) {
  const { box, p, m, beam, yaw } = s
  // The entrance is offset by half a building width. One threshold shared by
  // the two doors sits above ten steps, beside the partly exposed lower floor.
  box(.02,15.43,0,lobbyHeight,-1.3,2.18,0xa49e95,'paving')
  glazing(s,detail,.032,15.4,1.63,level(2),-.11,16,5,glazingBlue,0x314857)
  for (const x of [5.02,10.74]) {
    box(x-1.92,x+1.92,1.66,4.22,-.16,.046,0x324a51,'darkGlass')
    box(x-1.96,x+1.96,4.17,4.31,-.19,.35,0x64686b,'metal')
    if (detail) {
      for (const dx of [-1.9,-.92,0,.92,1.9])
        box(x+dx-.028,x+dx+.028,1.67,4.19,.012,.106,steel,'metal')
      for (const dx of [-.24,.24])
        box(x+dx-.025,x+dx+.025,2.27,3.47,.077,.203,0xdbc99f,'metal')
      if (x>9) for (const dx of [-.94,.94]) {
        box(x+dx-.68,x+dx+.68,4.42,4.94,-.083,.05,0x205386,'metal')
        m.sign(dx<0?'出 口':'入 口',p(x+dx,4.68,.066),1.03,.36,yaw,0xf3f8f4)
      }
    }
  }
  for (let i=0; i<10; i++) {
    const z = 2.18+i*.39
    const y = 1.65-i*.165
    box(.03,15.38,0,y,z,z+.39,i%2?0xb6b2ac:0xbdbbb3,'paving')
    if (detail) box(.02,15.39,y-.055,y+.008,z+.364,z+.413,0x888b8c,'stone')
  }
  // Steel-framed canopy, fixed to the wall by four diagonal tie rods.
  box(2.14,14.66,6.22,6.34,-.11,5.35,0x80a9ad,'glass')
  box(2.14,14.66,6.05,6.27,5.26,5.42,steel,'metal')
  for (let i=0; i<=8; i++) {
    const x = 2.24+i*1.54
    box(x-.09,x+.09,5.92,6.23,-.42,5.47,steel,'metal')
  }
  for (const x of [3.78,6.86,9.94,13.02])
    beam([x,level(2)+.76,-.18],[x,6.21,4.89],.084,.084,0xa5aba9)
  if (!detail) return
  for (let i=1; i<=5; i++) {
    const z = i*.962
    box(2.14,14.66,6.11,6.37,z-.05,z+.05,steel,'metal')
  }
  for (const x of [.18,15.21]) {
    for (let i=-1; i<=5; i++) {
      const z = i<0 ? .44 : 2.18+i*.748
      const y = 1.65-Math.max(0,i)*.307
      box(x-.037,x+.037,y-.09,y+1.07,z-.037,z+.037,0x919ea2,'metal')
    }
    for (const h of [.27,.52,.77,1.04]) {
      const w = h>1 ? .078 : .039
      beam([x,1.65+h,.31],[x,1.65+h,2.2],w,w,windowSilver)
      beam([x,1.65+h,2.2],[x,.07+h,6.03],w,w,windowSilver)
    }
  }
  box(7.12,8.45,2.18,3.93,.03,.143,0x276293,'metal')
  m.sign('明远楼',p(7.785,3.41,.167),1.11,.374,yaw,0xefeeeb)
  for (let i=0; i<3; i++) box(7.26,8.33,2.53+i*.179,2.56+i*.179,.141,.16,0x95b7d4,'metal')
  for (const x of [18.01,23.04,28.07]) {
    box(x-2.46,x+2.46,.09,.46,.9,2.42,0x777772,'stone')
    box(x-2.4,x+2.4,.43,1.27,.98,2.34,0x507747,'plaster')
    box(x-.17,x+.17,.03,.41,2.6,3.01,0x666a67,'metal')
    box(x-.29,x+.29,.37,.82,2.49,2.91,0xc6c8c1,'metal')
    box(x-.23,x+.23,.81,.884,2.53,2.87,0xdbd0b0,'lit')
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
  const o = control(b,[113.62,343.66])
  const r = control(b,[132.20,368.11])
  const yaw = Math.atan2(o[1]-r[1],r[0]-o[0])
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
