import type { Building, Point, Ring, Vec } from '../core/types'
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
  const mullion = 0x3f5563, trim = 0x859195, glass = 0x94b7cb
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
        band(y - .61,y + .39,.021,0x718fa1,'darkGlass')
        band(y + .35,y + .44,.042,mullion,'metal')
        band(y + 2.36,y + 2.43,.038,mullion,'metal')
        if (major) band(y + 3.99,y + 4.08,.04,0x526777,'metal')
      }
      // Narrow raised mullions conform to the bowed wall, including the sloped lintels.
      const count = Math.max(1,Math.round(length / 1.4))
      const w = .073 / length
      for (let j = 0; j < count; j++) {
        const a = j / count, c = a + w
        m.quad(surfacePoint(a,base,.056),surfacePoint(c,base,.056),
          surfacePoint(c,top + (high-top)*c,.056),surfacePoint(a,top + (high-top)*a,.056),
          mullion,'metal')
        if (major && (i*5 + j) % 6 === 1 && length / count > 1.05) {
          // A few outward-tilted top-hung vents visible from the plaza.
          const e = (j + 1) / count
          const y = 12.0 + (i % 3) * 4.75
          if (y <= base || y + 1.5 > Math.min(top,high)) continue
          m.quad(surfacePoint(a,y,.3),surfacePoint(e,y,.3),surfacePoint(e,y+1.43,.07),
            surfacePoint(a,y+1.43,.07),0x7198ae,'glass')
          m.quad(surfacePoint(a,y,.07),surfacePoint(e,y,.07),surfacePoint(e,y,.3),
            surfacePoint(a,y,.3),mullion,'metal')
        }
      }
      m.beam(p(x,top,z),p(X,high,Z),.13,.12,mullion,'metal')
    }
  }

  // The upper block recedes by about 19 m from the line of the low podium.
  const core: Ring = [[-35.8,-19.3],[26.15,-19.3],[26.15,-56.2],[23.2,-66],
    [16.6,-72.1],[6.9,-78.8],[-10.2,-80.4],[-29.75,-73.8],[-35.8,-68.4]]
  slab(core,0,25.7,stone)
  slab(core,25.7,.09,0x746c65,'roof')
  if (detail) {
    for (let i = 0; i < core.length; i++) {
      const [x,z] = core[i], [u,v] = core[(i+1) % core.length]
      m.beam(p(x,25.87,z),p(u,25.87,v),.38,.36,pale,'stone')
    }
  }

  // Two successive waves flank the taller, recessed central atrium.
  box(-5.25,26.64,-26.9,19.62,2.75,14.74,pale)
  box(-22.71,26.05,-21,25.81,1.26,3.82,stone)
  curtain(sample(detail ? 6 : 2, t => [-14.95+19.15*t, -18.96+.7*Math.sin(Math.PI*t),
    27.29 + 1.78*t,-14.95+19.15*t,-19.63]), 7.45,0xa8c2d0,true,true)
  for (const side of [-1,1]) {
    const [x0,x1] = side < 0 ? [-31.65,-6.37] : [.05,22.9]
    curtain(sample(detail ? 10 : 5, t => {
      const x = x0 + t*(x1-x0)
      const theta = (side < 0 ? t : 1-t)*Math.PI*2
      const z = -16.37 - 1.23*Math.sin(theta+.22) - .28*Math.cos(theta)
      return [x,z,24.12-.41*(side<0 ? t : 1-t),x,-19.47]
    }), 8.58, side < 0 ? glass : 0x9abed2,true,true)
  }
  box(-33.78,16.1,-19.29,4.23,19.2,.45,stone)
  box(24.56,16.1,-19.29,3.1,19.2,.45,stone)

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
  box(-33.8,13.01,-59.9,4.22,25.99,4.92,stone)
  curtain([[-36.3,-61.3,24.8,-35.84,-61.3],[-36.3,-58.4,24.8,-35.84,-58.4]],1.8,glass,false)
  curtain([[-37.08,-56.3,23.13,-35.63,-56.3],[-37.08,-33.2,20.15,-35.63,-33.2]],1.56,0x9abcce,true,true)
  curtain(sample(detail ? 6 : 3,t => {
    const z=-30.95+8.51*t
    return [-36.02-1.38*Math.sin(Math.PI*t),z,24.73,-35.65,z]
  }),3.74,0x7fa6c0,false)
  if (detail) {
    box(-35.84,12.6,-20.17,.24,21.8,1.22,0x6e8c99,'darkGlass')
    box(-35.9,12.75,-32,.33,22,1.85,0x91afbd,'lit')
    for (let i=1;i<5;i++) box(-36.09,1.5+i*4.75,-32,.1,.93,1.86,stone)
  }

  // The rooftop ring seen in the university's aerial view sits on short posts.
  // A glazed strip runs across its open centre, perpendicular to the entrance axis.
  const cx=-4.1, cz=-49.8
  const rim=(angle:number, h:number, inset=0) =>
    p(cx+(20.6-inset)*Math.sin(angle),h,cz+(15.7-inset)*Math.cos(angle))
  const steps = detail ? 18 : 9
  for (const dir of [-1,1]) {
    const capHeight = (t: number) => 28.55 + (dir>0 ? 7.05 : 4.08)*Math.max(0,1-(3.73*t)**1.32)
    for (let i=0;i<steps;i++) {
      const a = i/steps, c = (i+1)/steps
      const A = a*dir*Math.PI, C = c*dir*Math.PI, high = capHeight(a), low = capHeight(c)
      const one = rim(A,high), two = rim(C,low), from=rim(A,27.14), to=rim(C,27.14)
      m.quad(from,to,two,one,pale,'stone')
      m.quad(one,two,rim(C,low,.46),rim(A,high,.46),coping,'metal')
      if (i>0 || dir>0) m.cylinder(rim(A,26.47,.24),.23,1.44,coping,'stone',.21,6)
      if (detail) {
        m.quad(rim(C,27.14,.46),rim(A,27.14,.46),rim(A,high,.46),rim(C,low,.46),stone,'stone')
        m.beam(one,from,.055,.055,0xa18e75,'metal')
        m.beam(from,to,.15,.12,0xab997d,'metal')
        if (i===0 && dir>0) m.quad(rim(A,32.63,.46),rim(A,32.63),one,rim(A,high,.46),stone,'stone')
      }
    }
  }
  m.cylinder(rim(Math.PI,26.47,.24),.23,1.44,coping,'stone',.21,6)
  m.cylinder(p(cx,36.84,cz+15.49),.062,2.89,trim,'metal',.031,8)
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
  const risers = detail ? 9 : 3
  for (let i=0;i<risers;i++) {
    const h = sill*(i+1)/risers, front = stairRun*i/risers
    slab([...arc(front),...arc(front+stairRun/risers).reverse()],0,h,
      i%2 ? 0xa29486 : 0xb6a896,'paving')
    if (detail) slab([...arc(front-.025),...arc(front+.075).reverse()],h-.057,.065,0xc8bdae,'paving')
  }
  box(-30.78,3.64,-13.02,26.72,4.28,12.85,0x597585,'darkGlass')
  box(-31.09,6.18,-11.61,27.2,1.09,15.85,coping)
  box(12.25,3.68,-14.1,60.74,4.38,11.2,granite)
  box(12.08,6.2,-13.83,61.45,1.1,11.87,roof,'roof')
  box(-13.26,6.48,-9.8,11.46,9.96,18.36,granite)
  box(10.28,6.48,-9.8,5.5,9.96,18.36,granite)
  box(0,9.39,-9.8,15.06,4.14,18.36,granite)
  box(0,7.3,-1.75,15.1,.12,2.51,trim,'metal')
  box(-3.05,11.52,-12.82,23.9,.21,12.19,0x6592a7,'glass')
  if (detail) {
    for (let i=0;i<=16;i++) box(-15+i*1.49,11.65,-12.82,.092,.118,12.23,mullion,'metal')
    for (let i=0;i<=6;i++) box(-3.06,11.65,-18.86+i*2.02,23.91,.118,.094,mullion,'metal')
  }
  box(0,4.41,-6.03,15.04,5.85,5.63,0x496371,'darkGlass')
  box(0,3.08,-3.14,11.78,3.16,.21,0x63909b,'lit')
  box(0,4.7,-3.03,12.7,.23,.35,0xc4bbb0,'metal')
  m.sign('图书馆',p(0,9.25,-.505),7.56,1.98,yaw,0xf5cf7d,'serif')
  box(14.89,4.95,-5.47,14.64,6.9,10.98,0xaba093)
  box(26.71,6.82,-4.22,14.66,2.42,6.35,granite)
  box(22.63,3.54,-4.42,2.23,4.15,1.15,0x393c3e,'darkGlass')
  const wall: Ring = [[23,-1.29],[26.1,-1.62],[29.22,-1.8],[32.8,-1.44],
    [36.05,-.67],[39.18,-.21],[43.24,-.2],[43.24,-18.77],[23,-18.77]]
  slab(wall,1.5,6.51,0xa69b8c)

  if (!detail) return
  // Door transom, handles, wall sconces and the open-side handrail.
  for(let i=-4;i<=4;i++) box(i*1.46,3.14,-2.98,.088,3.26,.14,0xcfcac2,'metal')
  for(let i=-3;i<=3;i+=2) {
    for(const side of [-.16,.16]) box(i*1.46+side,2.69,-2.93,.052,.84,.07,0xe1cb98,'metal')
    box(i*1.46,2.94,-2.93,2.8,.044,.055,0xd0b986,'metal')
  }
  for(let i=-2;i<=2;i++) {
    box(i*2.2,6.06,-3.17,.087,2.62,.16,trim,'metal')
    box(i*2.2,7.25,-1.42,.62,.076,.31,0xffdf99,'lit')
  }
  box(-30.96,6.72,-11.49,26.74,.075,14.86,0x958b83,'roof')
  box(-30.96,6.87,-3.82,27.29,.37,.27,coping)
  box(-44.52,6.87,-11.46,.28,.36,15.47,coping)
  for(let x=-41.9;x<-19;x+=1.72) box(x,3.58,-6.51,.071,4.19,.122,trim,'metal')
  box(-31.35,4.31,-6.53,23.92,.09,.126,trim,'metal')
  box(-31.35,5.58,-6.53,23.92,.11,.126,trim,'metal')
  for(let i=0;i<10;i++) box(-44.39,2.06,-2.43-i*1.5,.094,1.13,.092,trim,'metal')
  for(let i=0;i<4;i++) box(-44.39,1.84+i*.26,-8.94,.1,.058,15.15,0xb9c4c0,'metal')
  // A low terrace supports the side railing at the angled end of the podium.
  box(-44.04,.753,-9.52,1.16,1.494,17.18,granite)
  for (let i=0;i<4;i++) {
    const x=9.17+3.65*i
    box(x,6.85,.14,.41,1.12,.24,0x554e44,'metal')
    box(x,6.86,.294,.23,.99,.105,0xefe7d9,'lit')
  }
  for(let i=0;i<5;i++) {
    const x=-42.5+5.58*i
    m.cylinder(p(x,3.57,-4.66),.25,4.14,coping,'stone',.25,10)
    box(x,3.55,-6.55,.1,4.13,.24,trim,'metal')
  }
  for(let i=0;i<16;i++) box(-43+i*1.54,2.06,-1.4,.093,1.15,.11,trim,'metal')
  for(let j=0;j<4;j++) box(-31.4,1.84+.26*j,-1.4,23.32,.055,.11,0xb9c4c0,'metal')
}
