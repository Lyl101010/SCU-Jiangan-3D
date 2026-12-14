import type { Building, Point, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// Campus paving has a small clearance around each map polygon. Continue
// it underneath the sheltered colonnades and overlap the clearance at grade.
function apron(m: Model, b: Building) {
  const [u,v]=b.center
  const edge: Ring=b.plan[0].map(([x,z])=>[x+.008*(x-u),z+.008*(z-v)])
  m.prism([edge],0,.094,0xc4bdaf,'paving')
}

/** The arena's elliptical drum and triangular canopy have different axes.
 * The fitted drum centre is 9 m west of the centroid of their union.
 * See docs/ARENA.md for the observations and unmeasured dimensions. */
export function arena(m: Model, b: Building, detail: boolean) {
  const yaw = -2.43728
  const { p, q, local } = frame([424.1457, -93.3143], yaw)
  const silver = 0xb7c6d0, panel = 0x9aafbf, white = 0xe1e4e1
  const joint = 0x536979, jamb = 0x354b5d, shade = 0x6b808e, oxblood = 0xb13d44
  const box = (x: number, y: number, z: number, w: number, h: number, d: number,
               color: number, surface: Surface = 'metal') =>
    m.box(p(x,y,z), [w,h,d], color, yaw, surface)

  // One station per pier. The recessed balcony spans the two central bays.
  const count = 22, div = detail ? 3 : 2
  const angle = (i: number) => i * 2 * Math.PI / count
  const ellipse = (i: number, d = 0): Point =>
    [(37.864 + d)*Math.sin(angle(i)), (48.956 + d)*Math.cos(angle(i))]
  const pos = (i: number, y: number, d = 0): Vec => {
    const [u,v] = ellipse(i,d)
    return p(u,y,v)
  }
  const ring = (d: number) =>
    Array.from({length: count*div}, (_,k) => q(...ellipse(k/div,d)))
  const strip = (i: number, j: number, low: number, high: number, d: number,
                 color: number, surface: Surface = 'metal') =>
    m.quad(pos(i,low,d), pos(j,low,d), pos(j,high,d), pos(i,high,d), color, surface)

  apron(m,b)
  m.prism([ring(-.55)], .08,.18, jamb,'stone')
  m.prism([ring(-.85)], .26,3.34, 0x405766,'darkGlass')
  m.prism([ring(.04)], 3.6,1.96, silver,'metal')
  const opening = (i: number) => Math.abs(i - Math.round(i/count)*count) < 1
  const gallery: Ring = []
  for (let k=0; k<count*div; k++) {
    const i = k/div
    const d0 = opening(i-.02) ? -3.25 : 0, d1 = opening(i+.02) ? -3.25 : 0
    gallery.push(q(...ellipse(i,d0)))
    if (d0 !== d1) gallery.push(q(...ellipse(i,d1)))
  }
  m.prism([gallery], 5.56,3.56, panel,'metal')
  m.prism([ring(0)], 9.12,6.42, 0xafc1ce,'metal')
  m.prism([ring(.08)], 15.54,.38, shade,'metal')
  m.prism([ring(-.08)], 15.92,.12, 0xb7504d,'roof')

  // The narrow curved rim stands free of the shallow drum roof. Its
  // supports follow the normals of an ellipse, not a concentric circle.
  m.prism([ring(.28),ring(-.91)], 18.13,1.16, panel,'metal')
  m.prism([ring(.33),ring(-.94)], 19.29,.07, oxblood,'metal')
  for (let n=0; n<count; n++) {
    if (n>=9 && n<17) continue // buried in the service wing
    const theta = angle(n)
    const turn = yaw + Math.atan2(48.956*Math.sin(theta),37.864*Math.cos(theta))
    m.box(pos(n,9.11,-.21), [.64,18.14,1.06], silver,turn,'metal')
    m.beam(pos(n,17.96,.1),pos(n,17.96,-2.78), .54,.46,silver)
    m.box(pos(n,17,-2.63), [.44,2.08,.49],silver,turn,'metal')
    if (detail) {
      m.box(pos(n,11.82,.355), [.29,12.33,.10],0xc4d2da,turn,'metal')
      m.box(pos(n,.23,-.22), [.76,.3,1.22],joint,turn,'metal')
    }

    for (let j=0; j<div; j++) {
      const a = n+j/div, c = n+(j+1)/div, mid = (a+c)*.5
      const recessed = opening(mid)
      // Each visible band uses the same chord endpoints as the cladding.
      if (recessed) {
        strip(a,c,5.565,9.08,-3.21,0x557485,'lit')
        const rails = detail ? 5 : 2
        for (let r=1; r<=rails; r++) {
          const y = 5.57 + r/rails*1.05
          m.beam(pos(a,y,-.18),pos(c,y,-.18),.058,r===rails ? .078 : .045,0x778e9d)
        }
        m.beam(pos(a,5.54,-.18),pos(a,6.63,-.18),.068,.068,silver)
        if (detail) {
          m.beam(pos(mid,5.54,-.18),pos(mid,6.63,-.18),.045,.05,joint)
          m.beam(pos(a,8.98,-.05),pos(a,8.98,-3.26),.18,.29,shade)
          strip(a,c,7.68,7.75,-3.16,jamb)
          m.beam(pos(mid,5.57,-3.17),pos(mid,9.1,-3.17),.077,.07,jamb)
          m.beam(pos(a,5.57,-3.17),pos(a,9.1,-3.17),.077,.07,jamb)
          strip(a,c,.28,2.75,-.8,0x4d6872,'lit')
        }
      }
      // Discontinuous clerestory with a shorter band above the entrance.
      if (recessed ? Math.min(mid,count-mid)<.37 : j!==0 || !detail) {
        strip(a,c,11.78,12.93,.047,0x365b76,'darkGlass')
        if (detail) {
          m.beam(pos(mid,11.78,.064),pos(mid,12.93,.064),.06,.05,joint)
          if ((n+j)%3===1) {
            m.quad(pos(a,11.86,.37),pos(mid,11.86,.37),
              pos(mid,12.91,.067),pos(a,12.91,.067),0x34627e,'glass')
            m.beam(pos(a,11.86,.37),pos(mid,11.86,.37),.08,.073,jamb)
          }
        }
      }
      if (!detail) continue
      for (const y of [4.66,6.45,7.77,9.12,10.44,11.78,12.93,14.26,15.46,18.42,19.05]) {
        if (recessed && y>5.56 && y<9.12) continue
        const d = y<5.56 ? .061 : y>18 ? .304 : .024
        strip(a,c,y,y+(y===9.12 ? .09 : .035),d,joint)
      }
      strip(a,c,2.73,2.82,-.755,0x899ca5)
      for (const f of [a,mid]) {
        m.beam(pos(f,.24,-.735),pos(f,3.6,-.735),.086,.08,0x8396a0)
        if (recessed) {
          const pull=f+(f===a ? .143 : .023)
          m.beam(pos(pull,.98,-.62),pos(pull,1.79,-.62),.055,.055,silver)
        }
      }
      if (j!==0) {
        m.beam(pos(a,recessed ? 9.12 : 5.57,.025),pos(a,15.82,.025),.032,.041,shade)
        m.beam(pos(a,3.61,.059),pos(a,5.55,.059),.032,.041,shade)
        m.beam(pos(a,18.13,.305),pos(a,19.27,.305),.036,.041,joint)
      }
    }
  }

  // Pick the three canopy tips independently of OSM winding and start index.
  const outline = b.plan[0].map(local)
  const north = outline.reduce((a,b) => a[0]<b[0] ? a : b)
  const south = outline.reduce((a,b) => a[0]>b[0] ? a : b)
  const east = outline.reduce((a,b) => a[1]<b[1] ? a : b)
  const wing = [north,south,east]
  m.prism([wing.map(pt=>q(...pt))],18.06,1.31,silver,'metal')
  m.prism([wing.map(pt=>q(...pt))],19.37,.13,oxblood,'roof')
  for (let i=0; i<3; i++) {
    const [a,c] = wing[i], [u,v] = wing[(i+1)%3]
    m.beam(p(a,18.39,c),p(u,18.39,v),.13,.13,joint)
    if (detail) {
      const steps = Math.round(Math.hypot(u-a,v-c)/2.4)
      for (let j=1; j<steps; j++) {
        const x=a+(u-a)*j/steps, z=c+(v-c)*j/steps
        m.beam(p(x,18.06,z),p(x,19.37,z),.07,.07,shade)
      }
    }
  }

  // A shallow service wing under the roof leaves both pointed ends open.
  const service: Ring = [[-45,16.8],[-28,16.8],[29,-35],[29,-48.5],[-43,-52.7]]
  const plan = service.map(pt=>q(...pt))
  m.prism([plan], .08,3.61,0x4b6677,'darkGlass')
  m.prism([plan], 3.69,6.9,0xa9bbc7,'metal')
  m.prism([plan], 10.59,2.33,0x607f91,'glass')
  m.prism([plan], 12.92,5.16,silver,'metal')
  for (const [i,j] of [[0,1],[2,3],[3,4],[4,0]]) {
    const [x,z]=service[i], [u,v]=service[j]
    const bays=Math.ceil(Math.hypot(u-x,v-z)/(detail ? 5.9 : 10.5))
    for (let k=0; k<bays; k++) {
      const a=x+(u-x)*k/bays, c=z+(v-z)*k/bays
      box(a,9.07,c,.57,18,.57,white)
    }
    if (detail) for (const y of [1,3.68,5.56,8.12,10.57,11.83,12.98,15.5]) {
      m.beam(p(x,y,z),p(u,y,v),.14,.088,shade)
    }
  }
  for (const [x,z,w,d] of [[-50.2,40.4,7.45,2.85],[44.6,-46,3.1,5.55],[-45.8,-51.6,2.68,2.91]]) {
    box(x,1.23,z,w+.09,2.35,d+.09,joint,'stone')
    box(x,10.24,z,w,15.74,d,panel)
    if (detail) for (let k=0; k<10; k++) box(x,2.49+1.53*k,z,w+.045,.045,d+.045,shade)
  }

  // Six returning flights, on alternating runs, with a continuous landing
  // across both runs. The stair is visible in silhouette through the canopy.
  box(-42.54,8.11,17.02,.44,16.1,.56,white)
  for (let i=0; i<6; i++) {
    const y0=.24+2.64*i, y1=y0+2.64, z=i%2 ? 18.24 : 20.94
    const x0=i%2 ? -41.22 : -35.05, x1=i%2 ? -35.05 : -41.22
    const side=Math.sign(x1-x0)
    m.beam(p(x0,y0-.08,z),p(x1,y1-.08,z),2.6,.32,white)
    box(x1+side*.88,y1-.16,19.59,1.81,.32,5.35,white)
    m.beam(p(x0,y0+.93,z+1.28),p(x1,y1+.93,z+1.28),.073,.074,joint)
    if (detail) {
      for (let k=0; k<16; k++) {
        const t=(k+.5)/16
        box(x0+(x1-x0)*t,y0+2.64*t+.025,z,.397,.14,2.57,white,'stone')
      }
      for (let k=0; k<=4; k++) {
        box(x0+(x1-x0)*k/4,y0+.66*k+.47,z+1.28,.057,.95,.054,joint)
      }
      m.beam(p(x1,y1+.93,22.2),p(x1+1.74*side,y1+.93,22.2),.06,.06,joint)
      box(x1+1.74*side,y1+.47,22.2,.057,.95,.057,joint)
      m.beam(p(x1+1.74*side,y1+.93,16.97),p(x1+1.74*side,y1+.93,22.2),.06,.06,joint)
    }
  }
  // Standing seams stop at the respective edges of the two roofs.
  if (detail) {
    const line = (x:number, a:Point, c:Point) =>
      a[1]+(c[1]-a[1])*(x-a[0])/(c[0]-a[0])
    for (let x=Math.ceil(north[0])+1; x<south[0]-1; x+=1.6) {
      const z0=line(x,east,x>east[0] ? south : north), z1=line(x,north,south)
      if (z1-z0>1.1) m.beam(p(x,19.507,z0+.19),p(x,19.507,z1-.19),.056,.055,0x983c3f)
      if (Math.abs(x)>37.3) continue
      const z2=48.83*Math.sqrt(1-(x/37.61)**2)
      if (z2>z1+.65) m.beam(p(x,16.047,z1+.1),p(x,16.047,z2-.24),.058,.056,0x9e4040)
    }
  }
  // Short raised roof lights visible on the university's oblique map.
  for (let i=0; i<4; i++) for (let j=0; j<4; j++) {
    const x=-23+13*i, z=7-12*j
    if (x+1.1*z > -7 || (x/34)**2+(z/42)**2 > .96) continue
    box(x,19.69,z,7.6,.43,2.42,jamb)
    box(x,19.94,z,7.51,.1,2.32,0x678598,'glass')
    if (detail) for (const dx of [-1.9,0,1.9]) box(x+dx,20,z,.078,.075,2.4,silver)
  }
}

/** Future Swimming Center. The mapped sports parcel is an approximate
 * envelope. Centre it on the parcel, with the facade parallel to the road. */
export function aquatic(m: Model, b: Building, detail: boolean) {
  const yaw = -.938
  const { p, q } = frame(b.center, yaw)
  const pearl = 0xf1f0e9, porcelain = 0xe7e8e4, reveal = 0x8b979c, vent = 0x475e65
  const blue = 0x789bac, handrail = 0xc1cfd0, oxide = [0x915246,0x9d5b4e,0xa56453,0x914d43]
  const box = (x: number, y: number, z: number, w: number, h: number, d: number,
               color: number, surface: Surface = 'metal') =>
    m.box(p(x,y,z), [w,h,d], color, yaw, surface)
  const halfW=37.5, halfD=36.35
  const left=-32.6, right=37.5, front=38.6, rear=-34.8
  const entrance=left+10*(right-left)/16
  const eaves = b.height-1.72
  apron(m,b)

  // The lower glazing is set well back on the northwest side. The white
  // terrace and roof each turn all four corners with a curved cross section.
  box(2.45,.16,1.9,70.4,.32,73.7,0xa6a9a5,'stone')
  box(2.45,2.44,1.9,right-left,4.32,front-rear,0x688d99,'glass')
  box(0,4.61,0,83.6,.17,81.3,porcelain)
  box(0,6.01,0,82.2,.14,79.9,0xc5c8c4,'paving')
  box(0,(6.04+eaves)/2,0,2*halfW,eaves-6.04,2*halfD,blue,'glass')
  box(0,b.height-.068,0,83.6,.136,81.3,0xd4d5d0,'roof')

  // All four facades below use +x to the viewer's right, +z outwards.
  const sides = [
    [left,right,front,16], [-front,-rear,right,16],
    [-right,-left,-rear,16], [rear,front,-left,16]
  ]
  for (let side=0; side<4; side++) {
    const rot=yaw+side*Math.PI/2, f=frame(b.center,rot)
    const w=side%2 ? halfD : halfW, d=side%2 ? halfW : halfD
    const panel = (x: number, y: number, z: number, width: number,
                   height: number, depth: number, color: number, surface: Surface='metal') =>
      m.box(f.p(x,y,z),[width,height,depth],color,rot,surface)
    const sweep = (profile: Point[]) => {
      for (let i=1; i<profile.length; i++) {
        const [a,y0]=profile[i-1], [c,y1]=profile[i]
        m.quad(f.p(-w-a,y0,d+a),f.p(w+a,y0,d+a),
          f.p(w+c,y1,d+c),f.p(-w-c,y1,d+c),pearl,'metal')
      }
    }
    const steps=detail ? 8 : 3
    const arc = (fn: (t: number) => Point) =>
      Array.from({length:steps+1},(_,i)=>fn(i*Math.PI/(2*steps)))
    sweep(arc(t=>[4.3*Math.sin(t),eaves+1.6*(1-Math.cos(t))]))
    sweep(arc(t=>[3.6+.7*Math.cos(t),4.68+1.33*Math.sin(t)]))
    panel(0,b.height-.073,d+4.32,2*w+8.6,.133,.087,pearl)
    panel(0,4.645,d+4.31,2*w+8.6,.045,.05,reveal)

    // A glazed guard and thin cap sit on the outer edge of the terrace.
    panel(0,6.54,d+3.5,2*w+7,1.04,.055,0xa4b9bf,'glass')
    panel(0,7.076,d+3.5,2*w+7.09,.084,.115,handrail)
    if (detail) {
      const posts=Math.round((w+3.5)/1.05)
      for (let k=0;k<posts;k++) {
        panel((w+3.5)*(2*k/posts-1),6.55,d+3.5,.055,1.11,.115,porcelain)
      }
      for (const y of [7.92,9.53,11.35,eaves-.78]) {
        panel(0,y,d+.016,2*w,.055,.061,0x485d67)
      }
    }
    // The notches in the projecting red-brown fins trace two waves across
    // the glass, so their depth changes as one walks past the corner.
    const fins=detail ? (side%2 ? 70 : 72) : 34
    const pitch=2*w/fins
    for (let i=1; i<fins; i++) {
      const x=i*pitch-w
      const hue=oxide[(i+side)%4]
      if (!detail) {
        panel(x,(6.05+eaves-.78)/2,d+.4,.34,eaves-6.83,.8,hue)
        continue
      }
      const phase=i*2*Math.PI/fins
      const centre=9.8+1.08*Math.sin(phase*1.63+side*1.4+.6)
      const span=.86+.46*Math.cos(phase*1.8+side)
      const a=centre-span, c=centre+span, top=eaves-.78
      panel(x,(6.05+a)/2,d+.38,.156,a-6.05,.76,hue)
      panel(x,centre,d+.16,.156,c-a,.32,hue)
      panel(x,(top+c)/2,d+.38,.156,top-c,.76,hue)
      panel(x,eaves-.39,d+.07,.087,.78,.145,porcelain)
      if (i%12===3) panel(x+pitch/2,8.73,d+.031,pitch-.09,5.19,.025,blue,'lit')
    }

    // The main door bay interrupts the ground-floor window grid.
    const [start,end,depth,bays]=sides[side]
    const unit=(end-start)/bays, width=end-start, cx=(end+start)/2
    panel(cx,4.06,depth+.04,width,1.02,.12,vent)
    if (detail) {
      for (let i=0; i<8; i++) panel(cx,3.62+.123*i,depth+.136,width,.069,.092,porcelain)
      for (const y of [.94,2.74,3.56]) {
        panel(cx,y,depth+.087,width,.091,.102,porcelain)
      }
    }
    for (let i=0; i<=bays; i++) {
      const x=start+i*unit
      if (side===0 && i===10) continue
      if (detail || i%2===0) {
        panel(x,2.29,depth+.08,i%4===0 ? .73 : .4,4.53,.42,porcelain,'plaster')
      }
      if (!detail || i===bays || (side===0 && i===9)) continue
      for (const offset of [1/3,2/3]) {
        panel(x+offset*unit,1.934,depth+.095,.084,3.24,.114,pearl)
      }
      if ((i+side)%5===2) {
        panel(x+unit/2,1.93,depth+.024,unit-.42,3.22,.027,0x728f9a,'lit')
      }
    }
  }

  // Wide exposed colonnade on the side nearest the campus axis.
  for (let i=0; i<8; i++) {
    box(-39.72,2.31,38.83-8.86*i,1.28,4.58,1.27,pearl,'plaster')
    if (detail) box(-36.04,4.43,38.83-8.86*i,8.09,.31,.44,porcelain)
  }
  box(-39.68,4.41,5.94,.78,.31,67.21,porcelain)
  // White returned end walls frame the screened facades at both far corners.
  for (const end of [-1,1]) {
    box(39.03,10.63,end*35.06,3.06,9.22,9.46,porcelain,'plaster')
    box(end*35.96,10.62,-37.64,8.22,9.18,2.63,porcelain,'plaster')
  }
  if (detail) {
    for (let i=-19;i<=19;i++) {
      box(2.11*i,b.height+.005,0,.06,.03,80.91,0xbabdbb)
    }
  }

  // The end cheek of the upper volume folds down beside the outside stair.
  const rise=6.01, run=12.66
  m.beam(p(-38.94,.2,-38.99),p(-38.94,rise,-38.99+run),4.52,.43,porcelain)
  m.quad(p(-41.32,.035,-39.8),p(-41.32,.035,-26.1),
    p(-41.32,6.56,-26.1),p(-41.32,.8,-39.8),pearl,'plaster')
  m.beam(p(-41.28,.67,-39.66),p(-41.28,6.5,-26.14),.52,.52,pearl)
  if (detail) for (let i=1; i<=34; i++) {
    box(-38.94,rise*i/34,-38.99+(i-.5)*run/34,4.48,.174,run/34+.014,pearl,'stone')
  }
  // The low elliptical eyebrow behind the terrace is separate from
  // the flat glass door canopy beneath it.
  const arch=(t:number)=>p(entrance+12.1*t,6.6+1.76*(1-t*t),38.23)
  const sections=detail ? 22 : 8
  for (let i=0; i<sections; i++) {
    const a=2*i/sections-1,c=2*(i+1)/sections-1
    m.beam(arch(a),arch(c),1.87,.25,pearl)
    if (detail) {
      m.quad(p(entrance+12.1*a,6.04,38.19),p(entrance+12.1*c,6.04,38.19),
        arch(c),arch(a),0x99b5be,'glass')
      m.beam(p(entrance+12.1*a,6.03,38.24),arch(a),.083,.07,pearl)
    }
  }

  box(entrance,2.03,38.87,8.43,3.06,.13,0x496275,'lit')
  box(entrance,3.61,40.21,9.58,.17,3.6,porcelain)
  box(entrance,2.79,38.991,8.58,.135,.136,pearl)
  for (let i=-4;i<=4;i++) {
    box(entrance+1.054*i,2,38.99,.096,3.12,.124,pearl)
  }
  if (detail) for (const dx of [-3.27,-3.05,-1.16,-.94,.94,1.16,3.05,3.27]) {
    box(entrance+dx,1.58,39.127,.051,.55,.084,handrail)
  }
  for (let i=0; i<4; i++) {
    const deep=3.88-i*.36
    box(entrance,.15+.12*i,38.66+deep/2,10.53,.125,deep,0xd2cec7,'stone')
  }
  for (const dx of [-5.04,0,5.04]) {
    m.beam(p(entrance+dx,1.47,39.57),p(entrance+dx,1.47,41.37),.065,.063,handrail)
    m.beam(p(entrance+dx,1.47,41.37),p(entrance+dx,1,42.51),.065,.063,handrail)
    if (detail) {
      for (const [z,y] of [[39.57,.56],[41.37,.5],[42.51,.12]]) {
        box(entrance+dx,y+.454,z,.059,.906,.058,handrail)
      }
    }
  }

  const signYaw=yaw-Math.PI/2, sign=frame(q(-38.42,27.52),signYaw)
  for (const [text,y,h] of [['未来游泳馆',12.5,1.77],['FUTURE SWIMMING CENTER',11.25,.56]] as const) {
    if (detail) {
      m.box(sign.p(0,y,-.107),[10.28,.093,.153],0x5f403a,signYaw,'metal')
    }
    m.sign(text,sign.p(0,y,0),10.2,h,signYaw,0xfffdf7,'sans-serif')
  }
}
