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
