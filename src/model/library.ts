import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import {wingBays,wingSashes,wingStation} from './librarySashes'
import {gardenBeacons,westElevation,westLibraryBarriers} from './libraryWest'
import { frame, type Model, type Surface } from './api'

const sill=1.5, halfWidth=43.575, stairRun=3.6
function riserFront(x: number) {
  return 6 - 2.05*(x/halfWidth)**2
}
function entranceFrame(left: Point, right: Point) {
  const yaw=Math.atan2(left[1]-right[1], right[0]-left[0])
  return {yaw, ...frame([(left[0]+right[0])*.5, (left[1]+right[1])*.5],yaw)}
}
// Use the current OSM datum before the first model tile is streamed in.
let entrance=entranceFrame([-138.86,118.54],[-76.14,57.91])
const planter: Ring=[[-42.6,6.09],[-26.4,6.09],[-26.4,9.01],[-42.6,9.01]]

export const libraryLights=()=>gardenBeacons(entrance)
export function librarySide():Polygon[]{
  return westLibraryBarriers(entrance)
}

/** The planter stands in front of the steps, clear of the principal approach. */
export function libraryBed(): Polygon {
  return [planter.map(([u,v])=>entrance.q(u,v))]
}

// A small table and sunshade stand against the curved right-hand reveal.
// This is movable furniture in the photographs. Position is approximate.
const deskU=7.59,deskV=.97
export function libraryDesk():Polygon {
  return [[[-.88,-.53],[.87,-.53],[.87,.54],[-.88,.54]].map(([x,z])=>entrance.q(deskU+x,deskV+z))]
}

/** A continuous ramp under the nine steps keeps walking free of camera jumps. */
export function librarySteps(x:number, z:number): number {
  if (Math.abs(x+107.5)>42 || Math.abs(z-88.225)>42) return 0
  const [u,v]=entrance.local([x,z])
  if (Math.abs(u)>halfWidth || v<-.5 || v>6) return 0
  return sill*Math.min(1,Math.max(0,(riserFront(u)-v)/stairRun))
}

/**
 * Jiang'an Library. The longest edge of the OSM podium fixes the entrance,
 * so both levels of detail share one horizontal datum and never overlap.
 * See docs/LIBRARY.md for the views used to infer the elevations.
 */
export function library(m: Model, b: Building, detail: boolean) {
  const outline = b.plan[0]
  let left = outline[0], right = outline[1], longest = 0
  for (let i = 0; i < outline.length; ++i) {
    const a = outline[i], end = outline[(i + 1) % outline.length]
    const length = Math.hypot(end[0] - a[0], end[1] - a[1])
    if (length > longest) {
      longest = length
      ;[left, right] = a[0] < end[0] ? [a, end] : [end, a]
    }
  }
  entrance = entranceFrame(left,right)
  const { p, q, yaw } = entrance

  const stone = 0xd8b293, pale = 0xe5c8a7, granite = 0x9c9084
  const coping = 0xc5b4a4, recess = 0x62594e, roof = 0x958f86
  const mullion = 0x52616a, trim = 0x859195, glass = 0x94b7cb
  const box = (x: number, y: number, z: number, width: number, height: number, depth: number,
               color: number, surface: Surface = 'stone') =>
    m.box(p(x, y, z), [width, height, depth], color, yaw, surface)
  const slab = (ring: Ring, bottom: number, height: number, color: number, surface: Surface = 'stone') =>
    m.prism([ring.map(([x, z]) => q(x, z))], bottom, height, color, surface)

  // A station describes the front of a curtain wall, its top and the rear
  // fixing point. Stations follow the skin from the viewer's left to right.
  type Station = [x: number, z: number, top: number, anchorX: number, anchorZ: number]
  const sample = (count: number, point: (t: number) => Station) =>
    Array.from({ length: count + 1 }, (_, i) => point(i / count))

  function curtain(points: Station[], base: number, hue: number, bright: boolean, major = false) {
    const start = points[0], end = points[points.length - 1]
    const edge = ([x,z,h,u,v]: Station, first: boolean) => {
      const a = p(x,base,z), c = p(u,h,v), d = p(u,base,v), e = p(x,h,z)
      if (first) m.quad(d,a,e,c,0x7193a6,'darkGlass')
      else m.quad(a,d,c,e,0x7193a6,'darkGlass')
      if (detail && major) {
        m.beam(a,e,.118,.118,0x30444f,'metal')
        m.beam(d,c,.11,.11,0x374e59,'metal')
        for (let j=0;j<=10;j++) {
          const y=sill+2.375*j
          if (base<y && y<h) m.beam(p(x,y,z),p(u,y,v),.083,.067,mullion,'metal')
        }
      }
    }
    edge(start, true)
    edge(end, false)
    for (let i = 1; i < points.length; i++) {
      const [x,z,top,u,v] = points[i - 1], [X,Z,high,U,V] = points[i]
      const dx = X - x, dz = Z - z, length = Math.hypot(dx,dz)
      const surfacePoint = (t: number, h: number, d: number): Vec =>
        p(x + dx*t - d*dz/length,h,z + dz*t + d*dx/length)
      const band = (lo: number, hi: number, d: number, color: number, surface: Surface) => {
        if (lo >= Math.min(top, high) || hi <= base) return
        const y0 = Math.max(base, lo)
        m.quad(surfacePoint(0,y0,d), surfacePoint(1,y0,d),
          surfacePoint(1,Math.min(high,hi),d), surfacePoint(0,Math.min(top,hi),d), color, surface)
      }

      // A continuous glass sheet and folded top/soffit keep all sight lines closed.
      const middleX = (x+X)*.5
      const front = z > -20 && Z > -20
      // The right-hand reading rooms, low atrium band and patches on
      // the lake side are darker in the university's night photographs.
      if (front && bright && middleX>8.6) {
        band(base,20.5,0,hue,'glass')
        band(20.5,40,0,hue,'lit')
      } else if (front && bright && base>7.6) {
        band(base,11,0,hue,'glass')
        band(11,40,0,hue,'lit')
      } else if (!front && major && bright && i%3!==0 && Math.min(top,high)>16) {
        band(base,15.75,0,hue,'lit')
        band(15.75,40,0,hue,'glass')
      } else {
        band(base,40,0,hue,bright ? 'lit' : 'glass')
      }
      m.quad(p(x,top,z),p(X,high,Z),p(U,high,V),p(u,top,v),roof,'roof')
      if (base > 2 || detail) m.quad(p(u,base,v),p(U,base,V),p(X,base,Z),p(x,base,z),recess,'metal')
      if (!detail) {
        if (major) {
          for (const level of [11.1,15.8,20.5]) band(level - .48,level + .2,.05,0x66889b,'darkGlass')
        }
        continue
      }

      // The warm glazing is broken up by cool spandrels and fine metal rails.
      for (let row = 0; row <= 5; row++) {
        const y = sill + 4.75 * row
        if (front && major) band(y-.185,y+.217,.021,0x92abba,'darkGlass')
        else band(y-.61,y+.39,.021,0x718fa1,'darkGlass')
        band(y + .35,y + (front?.413:.44),.042,mullion,'metal')
        band(y + 2.36,y + 2.42,.038,mullion,'metal')
        if (major) band(y + 4.016,y + 4.072,.04,0x677884,'metal')
      }
      // Narrow raised mullions conform to the bowed wall, including the sloped lintels.
      const count = Math.max(1,Math.round(length / 1.4))
      const w = (front&&major?.049:.073) / length
      for (let j = 0; j < count; j++) {
        const a = j / count, c = a + w
        m.quad(surfacePoint(a,base,.056),surfacePoint(c,base,.056),
          surfacePoint(c,top + (high-top)*c,.056),surfacePoint(a,top + (high-top)*a,.056),
          mullion,'metal')
        if(front&&major&&base>9){
          if(!j)wingSashes(m,middleX< -3.4?0:1,i,length,surfacePoint)
        }else if (major && (i*5+j)%6===1 && length/count>1.05) {
          // A few outward-tilted top-hung vents visible from the plaza.
          const e = (j + 1) / count
          const y = 12.0 + (i % 3) * 4.75
          if (y <= base || y + 1.5 > Math.min(top,high)) continue
          m.quad(surfacePoint(a,y,.3),surfacePoint(e,y,.3),surfacePoint(e,y+1.43,.07),
            surfacePoint(a,y+1.43,.07),0x7198ae,'glass')
          m.quad(surfacePoint(a,y,.07),surfacePoint(e,y,.07),surfacePoint(e,y,.3),
            surfacePoint(a,y,.3),mullion,'metal')
          m.beam(surfacePoint(a,y,.3),surfacePoint(e,y,.3),.063,.08,mullion,'metal')
          m.beam(surfacePoint(e,y,.3),surfacePoint(e,y+1.43,.07),.073,.055,mullion,'metal')
        }
      }
      m.beam(p(x,top,z),p(X,high,Z),.13,.12,mullion,'metal')
    }
  }

  // The upper block recedes by about 19 m from the line of the low podium.
  const core: Ring = [[-35.8,-20.9],[-34.48,-19.3],[26.15,-19.3],[26.15,-56.2],[23.2,-66],
    [16.6,-72.1],[6.9,-78.8],[-10.2,-80.4],[-29.75,-73.8],[-35.8,-68.4]]
  slab(core,0,25.7,stone)
  // Seat the roof just inside the parapet rather than duplicating the
  // entire top face of the stone core.
  slab(core.map(([x,z])=>[x*.9993,z*.9993-.035]),25.674,.116,0x746c65,'roof')
  if (detail) {
    for (let i = 0; i < core.length; i++) {
      const [x,z] = core[i], [u,v] = core[(i+1) % core.length]
      m.beam(p(x,25.87,z),p(u,25.87,v),.38,.36,pale,'stone')
    }
  }

  // Two successive waves flank the taller, recessed central atrium.
  box(-6.07,26.72,-26.9,18.69,2.64,14.74,pale)
  // The front parapet falls to the right in both university views.
  // Close the sloping coping and both returns, leaving the atrium exposed.
  const parapet=(x:number)=>27.65-1.21*(x+34.42)/24.96
  const lip=(x:number,z:number)=>p(x,parapet(x),z)
  for(const z of [-19.17,-22.99]){
    m.quad(p(-34.42,25.56,z),p(-9.46,25.56,z),lip(-9.46,z),lip(-34.42,z),stone,'stone')
  }
  for(const x of [-34.42,-9.46]){
    m.quad(p(x,25.56,-19.17),p(x,25.56,-22.99),lip(x,-22.99),lip(x,-19.17),stone,'stone')
  }
  m.quad(lip(-34.42,-19.17),lip(-9.46,-19.17),lip(-9.46,-22.99),lip(-34.42,-22.99),pale,'stone')
  if(detail){
    for(let i=0;i<=18;i++){
      const x=-34.42+24.96*i/18
      m.beam(p(x,25.62,-19.152),lip(x,-19.152),.024,.024,0x886e59,'metal')
    }
    m.beam(lip(-34.42,-19.17),lip(-9.46,-19.17),.18,.088,0xc9a388,'stone')
  }
  curtain(sample(detail ? 7 : 3, t => [-15.42+18.68*t, -18.97+.69*Math.sin(Math.PI*t),
    28.16 + 1.53*t-.36*Math.sin(2*Math.PI*t),-15.42+18.68*t,-19.63]), 7.45,0xa8c2d0,true,true)
  for (const side of [-1,1]) {
    const [x0,x1] = side < 0 ? [-28.63,-6.24] : [-.845,21.94]
    curtain(sample(detail ? wingBays[side<0?0:1] : 6, s => {
      const t=detail?wingStation(s):s
      const x = x0 + t*(x1-x0)
      const theta = (side < 0 ? t : 1-t)*Math.PI*2
      const z = -16.18 - 1.43*Math.sin(theta+.12) - .24*Math.cos(theta)
      const top = side < 0 ? 24.62-1.61*t-.21*Math.sin(theta) : 23.68+.18*t+.18*Math.sin(theta)
      return [x,z,top,x,-19.47]
    }), side<0 ? 10.06:9.32, side < 0 ? glass : 0x9abed2,true,true)
  }
  box(-31.5,16.42,-19.29,5.84,19.68,.45,stone)
  box(24.02,16.1,-19.29,4.18,19.2,.45,stone)
  if(detail)for(const [x0,x1] of [[-34.42,-28.58],[21.93,26.11]]){
    for(let i=1;i<=(x1-x0)/1.43;i++)box(x0+i*1.43,16.26,-19.053,.023,18.81,.02,0x96785f,'metal')
    for(let i=0;i<14;i++)box((x0+x1)*.5,7.06+i*1.424,-19.05,x1-x0,.026,.025,0x977b64,'metal')
  }

  // Northeast return. The lower projecting box sits in front of a grid of flat windows.
  curtain([[26.56,-29,23.7,26,-29],[26.56,-53.75,23.7,26,-53.75]],1.9,0x809fab,false)
  if (detail) {
    for (let i=0;i<6;i++) box(26.59,12.97,-29.2-4.82*i,.28,22.26,.89,stone)
    for (let i=1;i<5;i++) box(26.59,1.5 + 4.75*i,-41.2,.26,.78,24.55,stone)
    box(26.18,12.9,-20.25,.23,21.4,1.24,0x6a879b,'darkGlass')
    box(25.1,14.13,-59,4.6,23.9,4.15,stone)
    box(27.36,13.4,-59,.27,23.3,2.95,glass,'glass')
    for(let i=1;i<6;i++) box(27.51,1.5+i*4.75,-59,.07,.22,3.0,mullion,'metal')
  }
  curtain([[27.72,-26.2,20.45,25.98,-26.2],[27.72,-41.38,20.45,25.98,-41.38]],1.38,0x87adbf,true)
  curtain([[28.13,-48.3,27.65,25.8,-48.3],[28.13,-57,25.96,25.8,-57]],1.6,glass,true)

  // The lakeside has a high, sinuous corner and a separate, sloping glazed bay.
  curtain(sample(detail ? 7 : 3,t => {
    const x=27-10.4*t+1.01*Math.sin(Math.PI*t)
    const z=-59.93-13.4*t-1.35*Math.sin(Math.PI*t)
    return [x,z,24.15,x-2.91,z+3.6]
  }), 2.08,0x7fa8bc,false)
  curtain(sample(detail ? 8 : 4,t => {
    const x=16-34*t, z=-74.3-6.63*Math.sin(Math.PI*t)-5*t
    return [x,z,25.75,x,z+5.75]
  }),1.42,0x91b2bb,true,true)
  const corner: Ring = [[-18.9,-80.3],[-21.5,-79.84],[-24.6,-78.5],[-28.6,-77.1],
    [-31.6,-75.2],[-34.7,-71.9],[-36.4,-68.3],[-36.75,-64.9],[-36.6,-61.7]]
  curtain(corner.map(([x,z],i):Station=>[x,z,28.13-2.3*i/8,x+4.1,z+4.5])
    .filter((_,i) => detail || i%2===0),1.86,glass,true,true)
  westElevation(m,entrance,detail)

  // The rooftop ring seen in the university's aerial view sits on short posts.
  // A glazed strip runs across its open centre, perpendicular to the entrance axis.
  const cx=-5.04, cz=-46.86, rimDepth=17.64, peak=37, shoulder=34.68
  const rim=(angle:number, h:number, inset=0) =>
    p(cx+(20.6-inset)*Math.sin(angle),h,cz+(rimDepth-inset)*Math.cos(angle))
  const steps = detail ? 22 : 10
  for (const dir of [-1,1]) {
    // The shorter left cheek stands nearly vertical at its outer end.
    // The right side continues as a broader, uninterrupted arc.
    const capHeight = (t: number) => dir<0
      ? t>.232?28.55:shoulder-2.13*(t/.232)**1.05
      : 28.55+(peak-28.55)*Math.max(0,1-(2.49*t)**1.31)
    const stop=detail?5:2
    const sweep=(i:number)=>dir>0?i/steps:i<=stop?.224*i/stop:.234+.766*(i-stop-1)/(steps-stop-1)
    for (let i=0;i<steps;i++) {
      const a = sweep(i), c = sweep(i+1)
      const A = a*dir*Math.PI, C = c*dir*Math.PI, high = capHeight(a), low = capHeight(c)
      const one = rim(A,high), two = rim(C,low), from=rim(A,27.14), to=rim(C,27.14)
      m.quad(from,to,two,one,pale,'stone')
      m.quad(one,two,rim(C,low,.46),rim(A,high,.46),coping,'metal')
      if ((i>0 || dir>0)&&(dir>0||i!==stop)) m.cylinder(rim(A,26.47,.24),.23,1.44,coping,'stone',.21,6)
      if (detail) {
        m.quad(rim(C,27.14,.46),rim(A,27.14,.46),rim(A,high,.46),rim(C,low,.46),stone,'stone')
        if (i>0 || dir>0) m.beam(one,from,.055,.055,0xa18e75,'metal')
        m.beam(from,to,.15,.12,0xab997d,'metal')
        for (const y of [30.27,32.58,34.89]) {
          if (y>=low-.08) continue
          m.beam(rim(A,y,-.02),rim(C,y,-.02),.04,.052,0x998770,'metal')
        }
        if (i===0 && dir>0) m.quad(rim(A,shoulder,.46),rim(A,shoulder),one,rim(A,high,.46),stone,'stone')
      }
    }
  }
  m.cylinder(rim(Math.PI,26.47,.24),.23,1.44,coping,'stone',.21,6)
  m.cylinder(p(cx,peak+1.24,cz+rimDepth-.21),.062,2.89,mullion,'metal',.031,8)
  box(cx,26.2,cz,22.55,1.24,9.15,0x455a63,'metal')
  box(cx,26.84,cz,22.08,.18,8.72,0x577d95,'glass')
  for (const side of [-1,1]) {
    box(cx+side*13.44,27.18,cz,4.85,2.8,7.63,coping)
    box(cx+side*13.44,28.63,cz,4.9,.2,7.81,0x827971,'roof')
    box(cx+side*8.5,26.14,cz-6.54,5.04,.81,3.53,0x718fa1,'metal')
    box(cx+side*8.5,26.55,cz-6.54,5.14,.14,3.58,0x51799f,'metal')
    box(cx+side*21.9,26.31,cz+15.4,4.7,1.09,6.62,0xbdb5a5,'metal')
    box(cx+side*21.9,26.91,cz+15.4,4.97,.18,6.76,0x7397be,'metal')
  }
  if (detail) {
    for(let i=-7;i<=7;i++) box(cx+1.54*i,26.98,cz,.095,.12,8.73,0x475e69,'metal')
    for(let i=-2;i<=2;i++) box(cx,26.99,cz+i*2.13,22.01,.11,.118,0x384e59,'metal')
  }

  // Granite entrance and nine risers. The glass doors sit behind the deep reveal.
  const segments = detail ? 22 : 10
  const arc = (setback:number): Ring => Array.from({length:segments+1},(_,i) => {
    const x=halfWidth*(2*i/segments-1)
    return [x,riserFront(x)-setback]
  })
  slab([...arc(stairRun),[halfWidth,-20.18],[-halfWidth,-20.18]],.012,sill-.012,granite)
  const risers = 9
  for (let i=0;i<risers;i++) {
    const h = sill*(i+1)/risers, front = stairRun*i/risers
    slab([...arc(front),...arc(front+stairRun/risers).reverse()],0,h,
      i%2 ? 0x918679 : 0x94887a,'paving')
    if (detail) slab([...arc(front-.025),...arc(front+.075).reverse()],h-.036,.044,0xb1a597,'paving')
  }
  // The entrance is clad in staggered courses of granite. A dark
  // continuous backing closes the joints even at a grazing viewing angle.
  // Each end of a course follows the local parapet height, so the upper
  // joints fall gently toward the inset middle of the facade.
  const courses = (line:Ring, y:number, top:number | number[], rows:number,
                   lift:Point, hue:number, soldier=-1) => {
    let distance=0
    for (let i=1;i<line.length;i++) {
      const [x,z]=line[i-1], [u,v]=line[i], span=Math.hypot(u-x,v-z)
      const a=typeof top==='number' ? top:top[i-1], b=typeof top==='number' ? top:top[i]
      const pos=(t:number,h:number,d:number) =>
        p(x+(u-x)*t+d*lift[0],h,z+(v-z)*t+d*lift[1])
      // On the coarse stone a negative V measures courses above the
      // sill. U continues in metres around each turn in the same run.
      m.quad(pos(0,y,0),pos(1,y,0),pos(1,b,0),pos(0,a,0),
        detail ? 0x695f55:hue,detail ? 'plaster':'stone',
        detail?undefined:[distance,0,distance+span,-rows])
      if (!detail) continue
      for (let j=0;j<rows;j++) {
        const pitch=j===soldier ? 1.02:2.08, shift=(j%2)*pitch*.5
        const seam=.016, gap=.014
        const from=Math.floor((distance+shift)/pitch)
        for (let k=from;k*pitch<distance+span+shift;k++) {
          const t=Math.max(0,(k*pitch-shift-distance+gap)/span)
          const r=Math.min(1,((k+1)*pitch-shift-distance-gap)/span)
          if ((r-t)*span<.018) continue
          const lower=(s:number)=>y+(a-y+(b-a)*s)*j/rows+seam
          const upper=(s:number)=>y+(a-y+(b-a)*s)*(j+1)/rows-seam
          const tone=((k*5+j*7+Math.floor(distance*3))%13-6)*0x010101
          m.quad(pos(t,lower(t),.028),pos(r,lower(r),.028),
            pos(r,upper(r),.028),pos(t,upper(t),.028),hue+tone,'plaster')
        }
      }
      distance+=span
    }
  }
  const fascia=0xafa49a, pearl=0xb9aea2, soffit=6.64, crown=11.13
  const brow:Ring=[[-19.5,-.42],[-17.09,-.33],[-14.76,-.4],[-11.44,-.7],[-8.62,-1.03],
    [-6.32,-1.36],[-3.56,-1.67],[0,-1.86],[3.56,-1.67],[6.32,-1.24],
    [8.62,-.94],[10.24,-.91],[11.89,-1.19],[13.02,-2.16]]
  const crest=[11.05,11.09,11.01,10.86,10.67,10.51,10.36,10.25,10.23,10.35,10.49,10.55,10.53,10.38]
  const faceLift:Point=[0,1]
  courses(brow,soffit,crest,4,faceLift,pearl)
  courses(brow.slice(0,6),sill,soffit,6,faceLift,fascia,5)
  // Curved returns shade the glass without filling the mouth of the portal.
  const jamb: Ring=[[6.48,-5.22],[6.55,-3.44],[6.82,-2.06],[7.31,-1.13],[8.62,-.16]]
  courses([[-6.32,-1.36],[-6.32,-5.22]],sill,soffit,6,[1,0],0x756961)
  courses(jamb,sill,soffit,6,[-.89,.46],0x6b5e57)
  courses([[-19.5,-6.8],[-19.5,-.42]],sill,soffit,6,[-1,0],0x8d8278,5)
  slab([...brow,[13.02,-6.82],[-19.5,-6.82]],soffit-.105,.105,0x50483f,'metal')
  for (let i=1;i<brow.length;i++) {
    const [x,z]=brow[i-1], [u,v]=brow[i]
    m.quad(p(x,crest[i-1],z),p(u,crest[i],v),p(u,crown,-6.82),p(x,crown,-6.82),coping,'roof')
    if (detail) {
      m.beam(p(x,crest[i-1],z),p(u,crest[i],v),.104,.078,coping,'metal')
      if (i>4 && i<=11) m.beam(p(x,soffit-.047,z+.08),p(u,soffit-.047,v+.08),.18,.16,0xc7bca9,'metal')
    }
  }
  m.quad(p(13.02,soffit,-2.16),p(13.02,soffit,-6.82),
    p(13.02,crown,-6.82),p(13.02,crest[13],-2.16),granite,'stone')
  if (detail) m.sign('图书馆',p(-.493,8.404,-1.551),6.64,1.91,yaw,0x725438,'serif')
  m.sign('图书馆',p(-.558,8.48,-1.511),6.64,1.91,yaw,0xffd77a,'serif')

  // Left colonnade, return glazing and the skylight behind the curved brow.
  box(-30.78,3.64,-13.02,26.72,4.28,12.85,0x4e6976,'darkGlass')
  box(-31.09,6.18,-11.61,27.2,1.09,15.85,coping)
  box(-3.23,8.84,-12.96,32.36,4.58,12.28,0x776a5d,'roof')
  box(-3.05,crown+.045,-12.82,23.9,.12,12.19,0x6592a7,'glass')
  const canopy: Ring=[[-19.5,-19.24],[-19.5,-6.82],[-19.5,-.42]]
  for (let i=1;i<canopy.length;i++) {
    const [,a]=canopy[i-1], [,b]=canopy[i], h=i===2 ? crest[0]:crown
    m.quad(p(-19.5,soffit,a),p(-19.5,soffit,b),p(-19.5,h,b),p(-19.5,crown,a),0x4c6571,'darkGlass')
    if (detail) {
      for (const y of [6.76,8.18,9.62,11.06]) {
        m.beam(p(-19.56,y,a),p(-19.56,y,b),.074,.071,0x445461,'metal')
      }
      const count=i===1 ? 7:4
      for (let j=0;j<=count;j++) {
        if (i===2 && j===0) continue
        const v=a+(b-a)*j/count
        m.beam(p(-19.56,soffit,v),p(-19.56,crown+(h-crown)*j/count,v),.1,.088,mullion,'metal')
      }
    }
  }
  // The glazed cover falls away toward the colonnade. Its diagonal front
  // edge meets the roof of the terrace just behind the stone parapet.
  const cover = (t:number,v:number):Vec => {
    const front=-3.98+3.46*t
    return p(-23.93+4.32*t,7.48+(3.88-.21*v)*t,front+(-13.71-front)*v)
  }
  const nose = (t:number,s:number) =>
    p(-23.93+4.32*t,6.78+s*(.7+3.88*t),-3.98+3.46*t)
  m.quad(nose(0,0),nose(1,0),nose(1,1),nose(0,1),0x5c7280,'darkGlass')
  m.quad(cover(0,0),cover(1,0),cover(1,1),cover(0,1),0x628496,'glass')
  m.quad(cover(0,1),p(-23.93,6.78,-13.71),nose(0,0),cover(0,0),0x475962,'darkGlass')
  m.quad(nose(0,0),p(-23.93,6.78,-13.71),p(-19.61,6.78,-13.71),nose(1,0),0x504b45,'metal')
  if (detail) {
    for (const t of [0,.33,.66,1]) {
      m.beam(nose(t,0),nose(t,1),.085,.086,mullion,'metal')
      m.beam(cover(t,0),cover(t,1),.091,.092,trim,'metal')
    }
    for (const v of [0,.2,.4,.6,.8,1]) m.beam(cover(0,v),cover(1,v),.082,.096,mullion,'metal')
    for (const s of [0,.43,.74]) m.beam(nose(0,s),nose(1,s),.078,.086,mullion,'metal')
    box(-23.96,7.1,-8.84,.101,.13,9.81,trim,'metal')
  }
  // The set-back glazed doors remain darker than the exposed reading rooms.
  const door=-5.19, lintel=4.19, frameColor=0xb6ada0
  box(.08,4.08,-6.06,12.82,5.16,1.69,0x26363c,'lit')
  box(.08,lintel,door+.09,12.76,.18,.26,frameColor,'metal')
  box(.08,1.54,door+.07,12.79,.08,.27,0x908677,'metal')
  box(.08,6.47,door+.067,12.8,.14,.19,0x716a60,'metal')
  for (let j=0;j<=8;j++) {
    const x=-6.24+j*1.58
    if (!detail && j%2) continue
    box(x,j%2 ? 2.87:4.03,door+.032,.089,j%2 ? 2.66:4.98,.126,frameColor,'metal')
  }
  // The right-hand stone wing has its own roofline. A deep niche separates
  // the straight wall with four lights from the second bowed return.
  box(12.25,3.68,-14.1,60.74,4.38,11.2,granite)
  box(12.08,6.2,-13.83,61.45,1.1,11.87,roof,'roof')
  courses([[8.62,-.16],[23.03,-.16]],sill,7.99,7,faceLift,pearl,5)
  courses([[23.03,-.16],[23.03,-3.84]],sill,7.99,7,[1,0],0x998c80,5)
  courses([[8.62,-.94],[8.62,-.16]],soffit,7.99,1,[-1,0],0xb0a69a)
  box(15.825,7.905,-4.995,14.39,.17,9.61,0xa39b8d,'roof')
  box(17.98,7.25,-9.73,10.09,1.31,.133,granite)
  box(24.08,3.57,-4.49,2.27,4.16,1.32,0x292c2e,'darkGlass')
  box(24.28,6.78,-4.83,2.53,2.42,6.5,granite)
  const wall:Ring=[[25.51,-1.59],[28.41,-1.86],[31.16,-1.71],[33.67,-1.23],
    [36.05,-.67],[39.18,-.21],[43.24,-.2]]
  courses(wall,sill,8.01,7,faceLift,0xafa497,6)
  courses([[25.51,-3.86],[25.51,-1.59]],sill,8.01,7,[-1,0],0x82766c,6)
  slab([...wall.map(([x,z]):Point=>[x,z-.025]),[43.23,-18.77],[25.52,-18.77]],7.88,.13,0xa29686,'roof')
  box(43.14,4.72,-9.49,.2,6.45,18.56,granite)
  box(34.36,7.26,-18.66,17.51,1.34,.19,granite)
  box(25.605,7.25,-11.33,.183,1.32,14.82,granite)
  box(-44.04,.753,-9.52,1.16,1.494,17.18,granite)

  // A small octagonal cloth umbrella and a folding desk. Keep the canopy
  // clear of the reveal and the desk on the flat part of the top landing.
  const tx=deskU-.18,tz=deskV-.156
  const fabric=(theta:number,r:number,y:number)=>p(tx+1.36*r*Math.cos(theta),y,tz+1.02*r*Math.sin(theta))
  const shadeTop=4.06,shadeEdge=3.67
  m.cylinder(p(tx,2.796,tz),.026,2.592,0x9f937f,'metal',.021,8)
  m.cylinder(p(tx,1.547,tz),.251,.094,0x665f57,'metal',.227,10)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,end=a+Math.PI/4
    const A=fabric(a,1,shadeEdge),B=fabric(end,1,shadeEdge)
    const C=fabric(end,.07,shadeTop),D=fabric(a,.07,shadeTop)
    m.quad(A,B,C,D,i%2?0xca9641:0xdda947,'plaster')
    if(detail){
      m.quad(A,fabric(a,1,shadeEdge-.097),fabric(end,1,shadeEdge-.097),B,0xb78136,'plaster')
      m.beam(A,D,.013,.019,0x796847,'metal')
      m.beam(fabric(a,.56,3.818),p(tx,3.565,tz),.016,.021,0xad9a75,'metal')
    }
  }
  m.cylinder(p(tx,4.068,tz),.111,.045,0x805f32,'metal',.04,8)
  box(deskU,2.269,deskV+.219,1.733,.065,.596,0x7b7c7e,'metal')
  for(const dir of [-1,1]){
    const x=deskU+.727*dir
    const fore=deskV+.461,back=deskV-.04
    m.beam(p(x,sill,fore),p(x,2.244,back),.034,.032,0x8b8d89,'metal')
    m.beam(p(x,sill,back),p(x,2.244,fore),.034,.032,0xb4b6a8,'metal')
  }
  if(detail){
    box(deskU,2.088,deskV+.524,1.694,.342,.021,0x364c63,'plaster')
    box(deskU,1.933,deskV+.539,1.691,.021,.012,0xc59858,'plaster')
    box(deskU+.376,2.324,deskV+.231,.35,.038,.232,0xd7d3c9,'plaster')
    box(deskU+.379,2.353,deskV+.228,.336,.014,.223,0x7a4951,'plaster')
    m.cylinder(p(deskU-.56,2.437,deskV+.254),.047,.273,0x908c77,'metal',.053,8)
    m.cylinder(p(deskU-.56,2.59,deskV+.254),.056,.041,0x343836,'metal',.056,8)
    box(deskU+.403,1.945,deskV-.269,.474,.058,.439,0x335779,'plaster')
    box(deskU+.403,2.216,deskV-.476,.467,.293,.048,0x476888,'plaster')
    for(const dir of [-1,1]){
      const x=deskU+.4+.192*dir
      box(x,1.929,deskV-.458,.029,.858,.03,0x888886,'metal')
      box(x,1.725,deskV-.091,.027,.45,.031,0x888886,'metal')
    }
  }

  // The high bed in front of the west terrace shares a tree with the
  // campus planting layer. Keep the adjacent plaza and the stair arc free.
  slab(planter,.04,.68,0x796658)
  const soil:Ring=planter.map(([x,z])=>[x< -35 ? x+.23:x-.23,z<7 ? z+.23:z-.23])
  m.prism([planter,soil].map(line=>line.map(([x,z])=>q(x,z))),.72,.115,0xaf9882,'stone')
  slab(soil,.71,.163,0x675442,'plaster')
  box(-34.5,.963,7.55,15.51,.214,2.28,0x526a38,'plaster')
  if (!detail) return
  for (let i=0;i<17;i++) {
    const x=-41.81+.914*i
    for (const z of [6.91,8.16]) {
      const h=.26+.046*Math.sin(i*5.2+z)
      const tint=(i+z<16 ? 0x6d803a:0x61723d)+(i%4)*0x030301
      m.cylinder(p(x,1.019,z),.577,h,tint,'plaster',.46,7)
    }
    if (i%5!==3) m.cylinder(p(x+.12,1.186,8.24),.356,.145,i%3 ? 0xa94f38:0x964331,'plaster',.28,6)
  }
  for (const y of [.265,.486]) box(-34.5,y,9.022,16.21,.024,.024,0x55493f,'metal')
  for (let i=0;i<=16;i++) box(-15+i*1.49,crown+.14,-12.82,.092,.118,12.23,mullion,'metal')
  for (let i=0;i<=6;i++) box(-3.06,crown+.14,-18.86+i*2.02,23.91,.118,.094,mullion,'metal')

  // Four pairs of entrance leaves with a common transom and safety stripe.
  for (let j=0;j<8;j++) {
    const x=-6.24+1.58*j
    for (const [a,b] of [[1.585,4.088],[4.28,6.395]]) {
      if (a>2 && j%2) continue
      const color=a<2 ? [0x263e42,0x25434d,0x29464a,0x20393d][j%4]:j===2?0x52666c:0x3b5259
      const end=x+(a<2 ? 1.536:3.116)
      m.quad(p(x+.044,a,door),p(end,a,door),p(end,b,door),p(x+.044,b,door),color,'lit')
    }
    box(x+.79,2.82,door+.033,1.49,.067,.018,0xab4335,'metal')
    box(x+.79,1.625,door+.034,1.49,.092,.033,0x908f8a,'metal')
    const u=x+(j%2 ? .16:1.42)
    box(u,2.65,door+.162,.043,.73,.061,0xe4cf9d,'metal')
    for (const y of [2.32,2.98]) box(u,y,door+.109,.064,.061,.148,0xbeb197,'metal')
  }
  // Narrow recessed expansion joints and returns finish the stone corners.
  for (const [x,z,h] of [[-19.494,-.396,11.4],[-6.297,-1.354,6.55],[8.643,-.127,7.92],
    [23.044,-.148,7.99],[25.503,-1.58,7.98],[43.22,-.183,7.96]]) {
    m.beam(p(x,sill,z),p(x,h,z),.069,.067,0x63584e,'metal')
  }
  for (const x of [-6.135,6.295]) {
    box(x,4.028,-4.93,.18,5.056,.43,0x3c3b35,'metal')
    box(x,4.045,-4.709,.123,4.955,.039,0x918778,'metal')
  }
  box(.08,lintel+.02,-4.94,12.61,.091,.095,0xd5c8b5,'metal')
  box(.08,6.402,-4.954,12.55,.112,.16,0x4f4a43,'metal')
  for (let i=0;i<=5;i++) {
    const x=-5.6+2.24*i
    box(x,6.505,-3.414,.065,.069,2.86,0x5c534a,'metal')
  }
  box(.1,1.513,-4.35,8.28,.026,1.26,0x913a38,'plaster')
  for (let i=-2;i<=2;i++) {
    box(i*2.24,6.496,-3.41,.53,.036,.24,0xffdfa3,'lit')
    box(i*2.24,6.521,-3.41,.67,.031,.33,0x6e6556,'metal')
  }
  // Two free-standing notice boards stay in the recess beyond the walkable
  // landing. Graphic bars suggest the notices without inventing written text.
  for (const x of [-1.35,3.68]) {
    box(x,1.555,-3.56,.95,.11,.46,0x606467,'metal')
    box(x,2.41,-3.56,.092,1.72,.085,0x747878,'metal')
    box(x,3.08,-3.56,.92,1.64,.115,0x545c61,'metal')
    box(x,3.08,-3.489,.846,1.56,.032,0xe4e0d4,'plaster')
    box(x,3.735,-3.46,.855,.25,.046,0xb73b31,'metal')
    for (const y of [3.36,3.23,3.1]) box(x-.056,y,-3.46,.561,.046,.03,0x8c9795,'metal')
    box(x,2.727,-3.465,.749,.41,.027,0x73969b,'metal')
  }
  for (let i=0;i<4;i++) {
    const x=12.36+3.406*i
    box(x,6.33,-.067,.45,1.24,.145,0x62594c,'metal')
    box(x,6.36,.04,.243,.979,.128,0xf3e7ce,'lit')
    for (const h of [5.815,6.90]) box(x,h,.042,.34,.098,.176,0x716858,'metal')
  }
  // Glazing bars and a continuous open balustrade on the southwest terrace.
  box(-30.96,6.72,-11.49,26.74,.075,14.86,0x958b83,'roof')
  box(-30.96,6.87,-3.82,27.29,.37,.27,coping)
  box(-44.52,6.87,-11.46,.28,.36,15.47,coping)
  // West return of the terrace. The exposed end faces the lake.
  box(-43.99,.76,-12.69,.94,1.49,13.61,granite)
  m.quad(p(-44.16,1.51,-19.42),p(-44.16,1.51,-6.61),p(-44.16,5.62,-6.61),
    p(-44.16,5.62,-19.42),0x7894a3,'glass')
  for(let i=0;i<=8;i++)box(-44.19,3.57,-19.42+1.6*i,.091,4.12,.074,trim,'metal')
  for(const y of [1.68,4.68,5.56])box(-44.22,y,-13.025,.086,.074,12.77,trim,'metal')
  for (let x=-41.9;x<-19;x+=1.72) box(x,3.58,-6.51,.071,4.19,.122,trim,'metal')
  for (const y of [4.31,5.58]) box(-31.35,y,-6.53,23.92,.094,.126,trim,'metal')
  for (let i=0;i<5;i++) {
    const x=-42.5+5.58*i
    m.cylinder(p(x,3.57,-4.66),.25,4.14,coping,'stone',.25,10)
    box(x,3.55,-6.55,.1,4.13,.24,trim,'metal')
  }
  const rail = (a:Point,c:Point,n:number,skipStart=false) => {
    for (let i=skipStart ? 1:0;i<=n;i++) {
      const x=a[0]+(c[0]-a[0])*i/n, z=a[1]+(c[1]-a[1])*i/n
      box(x,2.07,z,.075,1.14,.075,trim,'metal')
    }
    for (let j=0;j<5;j++) {
      const y=1.7+.236*j, w=j===4 ? .092:.041
      m.beam(p(a[0],y,a[1]),p(c[0],y,c[1]),w,w,0xb9c4c0,'metal')
    }
  }
  rail([-44.39,-19.21],[-44.39,-1.4],12)
  rail([-44.39,-1.4],[-19.74,-1.4],16,true)
}
