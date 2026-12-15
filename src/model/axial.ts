import { lakeLevel } from '../core/elevation'
import type { Point, Polygon, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

// The two axial landmarks are built in metres, directly in the campus frame.
const gateYaw = Math.PI / 2 + Math.atan(0.7675)
export const eastGateCenter: Point = frame([513.88, -309.9], gateYaw).q(0, 9)
export const gateFrame = frame(eastGateCenter, gateYaw)
const bridgeYaw = Math.atan(0.25)
export const bridgeFrame = frame([-121.7, 184.3], bridgeYaw)

const piers = [[-10.4, -9.02], [-4.86, -2.08], [2.08, 4.86], [9.02, 10.4]]
const plinthLip = 0.18
const plinthDepth = 2.35
const bookU = 18.64, bookV = -1.24, bookWidth = 10.48, bookDepth = 2.22
const lettering = 'KaiTi, STKaiti, "Noto Serif CJK SC", serif'
export const gatePiers: Polygon[] = piers.map(([l, r]) => [[
  gateFrame.q(l - plinthLip, -plinthDepth), gateFrame.q(r + plinthLip, -plinthDepth),
  gateFrame.q(r + plinthLip, plinthDepth), gateFrame.q(l - plinthLip, plinthDepth),
]])

/** Pedestrian centre test with 28 cm of clearance around the stone bases. */
export function gateBlocked(x: number, z: number) {
  const [u, v] = gateFrame.local([x, z])
  if (Math.abs(Math.abs(u) - bookU) <= bookWidth / 2 + 0.28 &&
      Math.abs(v - bookV) <= bookDepth / 2 + 0.28) return true
  return Math.abs(v) <= plinthDepth + 0.28 &&
    piers.some(([l, r]) => u >= l - plinthLip - 0.28 && u <= r + plinthLip + 0.28)
}

// u increases eastward from the site of the western abutment to the library
// plaza. Both parallel decks and all seven connections share one datum.
const start = -379
const deckY = 0.18
const inner = 3.2
const outer = 13.8
const links = [-376, -288.35, -201.9, -148.65, -118.45, -78.05, -39.2]
const halfLink = 3
// The short northbound footpath meets the bridge on the dry causeway.
const lakeGate = [-290.8, -287]
const flowerBeds = [-59, -45, -31, -16, .30, 16, 31]
const treeBeds = [-57, -45, -34, -22, -11, 11, 22, 34]
const shoreRuns = [[-34.95, -13.78], [13.78, 27.14]]
const bedU = 10.94, bedWidth = 6.3, treeU = 17.65, shoreU = -0.14
const rampWidth = 14.13, rampLength = 2.4, rampY = 0.096
const lampPosition = (i:number) => -0.24 - 13.4 * i
export function bridgeLamps(): Vec[] {
  const lights=flowerBeds.map(v=>bridgeFrame.p(bedU,3.375,v))
  for(const side of [-1,1])for(let i=0;i<29;i++){
    lights.push(bridgeFrame.p(lampPosition(i),deckY+4.55,side*(outer-.42-.82)))
  }
  return lights
}

/** The central gaps have no floor. The caller still tests bridgeBlocked for rail clearance. */
export function bridgeHeight(x: number, z: number): number | undefined {
  const [u, v] = bridgeFrame.local([x, z])
  if (u >= start - rampLength && u < start && Math.abs(v) <= rampWidth)
    return deckY + (u - start) * (deckY - rampY) / rampLength
  if (u < start || u > 0 || Math.abs(v) > outer) return undefined
  return Math.abs(v) >= inner || links.some(c => Math.abs(c - u) <= halfLink) ? deckY : undefined
}

/** Treat the railings and central water/planter slots as impassable. */
export function bridgeBlocked(x: number, z: number): boolean {
  const [u, v] = bridgeFrame.local([x, z])
  const a = Math.abs(v)
  if (Math.abs(u - bedU) <= bedWidth / 2 + 0.31 &&
      flowerBeds.some(c => Math.abs(v - c) <= bedWidth / 2 + 0.31)) return true
  if (Math.abs(u - shoreU) < 0.53 &&
      shoreRuns.some(([lo, hi]) => v >= lo - 0.32 && v <= hi + 0.32)) return true
  if (u < start || u > 0.3 || a > outer + 0.25) return false
  if (v < 0 && u > lakeGate[0] + 0.29 && u < lakeGate[1] - 0.29 && a >= outer - 0.78) return false
  if (a >= outer - 0.78) return u <= 0
  return a <= inner + 0.43 && !links.some(c => Math.abs(c - u) < halfLink - 0.43)
}

function builder(m: Model, basis: typeof gateFrame, yaw: number) {
  return (u: number, y: number, v: number, w: number, h: number, d: number,
    color: number, surface: Surface = 'stone') => {
    m.box(basis.p(u, y, v), [w, h, d], color, yaw, surface)
  }
}

/** The historical-style three-span portal stands inside the east entrance, on the canal axis. */
export function eastGate(m: Model, detail: boolean) {
  const box = builder(m, gateFrame, gateYaw)
  const { p } = gateFrame
  const brick = 0xb8a89b, archStone = 0xb29e83, archInner = 0xdacbbb
  const trim = 0x92725d, dark = 0x674d40, sandstone = 0xa8896d
  const base = 1.48, spring = 4.84, shoulder = 8.24
  const halfDepth = 2.08

  // Stone footing, tapered outside piers and vertical inside piers.
  for (const [left, right] of piers) {
    const mid = (left + right) / 2, w = right - left
    box(mid, 0.73, 0, w + 0.1, 1.5, 4.32, 0x8e705e)
    box(mid, 0.115, 0, w + 2 * plinthLip, 0.27, 2 * plinthDepth, dark)
    if (detail) {
      box(mid, 0.32, 0, w + 0.24, 0.16, 4.52, 0x795942)
      box(mid, 0.45, 0, w + 0.16, 0.1, 4.41, trim)
      box(mid, 1.17, 0, w + 0.16, 0.12, 4.44, dark)
      box(mid, 1.31, 0, w + 0.28, 0.16, 4.54, trim)
      box(mid, 1.43, 0, w + 0.35, 0.1, 4.58, 0x785642)
    }
    if (Math.abs(mid) < 5) {
      box(mid, (base + shoulder) / 2, 0, w, shoulder - base, 2 * halfDepth, brick, 'brick')
      continue
    }
    const l = left < 0 ? left + 0.55 : left
    const r = right > 0 ? right - 0.55 : right
    const d = halfDepth
    m.quad(p(left, base, d), p(right, base, d), p(r, shoulder, d), p(l, shoulder, d), brick, 'brick')
    m.quad(p(right, base, -d), p(left, base, -d), p(l, shoulder, -d), p(r, shoulder, -d), brick, 'brick')
    m.quad(p(left, base, -d), p(left, base, d), p(l, shoulder, d), p(l, shoulder, -d), brick, 'brick')
    m.quad(p(right, base, d), p(right, base, -d), p(r, shoulder, -d), p(r, shoulder, d), brick, 'brick')
  }

  // Each arch is an actual tunnel. A row of curved soffit quads connects the
  // two stone spandrels. The span stays clear from the ground up to the spring.
  for (const center of [-6.94, 0, 6.94]) {
    const crest = center === 0 ? 7.8 : 7.53
    const rise = center === 0 ? 2.08 : 1.83
    const arc = (t: number, r = 0): Point =>
      [center - (2.08 + r) * Math.cos(t), spring + (rise + r) * Math.sin(t)]
    const n = detail ? 32 : 10
    for (let i = 0; i < n; ++i) {
      const t = i * Math.PI / n, next = (i + 1) * Math.PI / n
      const [a, h] = arc(t), [b, k] = arc(next)
      const d = halfDepth
      m.quad(p(a, h, -d), p(b, k, -d), p(b, k, d), p(a, h, d), archInner)
      m.quad(p(a, h, d), p(b, k, d), p(b, crest, d), p(a, crest, d), archStone)
      m.quad(p(b, k, -d), p(a, h, -d), p(a, crest, -d), p(b, crest, -d), archStone)
      if (detail) {
        const [a1, h1] = arc(t, 0.103), [b1, k1] = arc(next, 0.103)
        const front = d + 0.026
        m.quad(p(a, h, front), p(b, k, front), p(b1, k1, front), p(a1, h1, front),
          i % 4 === 0 ? 0x9f886d : 0xb49c81)
      }
    }
    box(center, (crest + shoulder) / 2, 0, 4.16, shoulder - crest, halfDepth * 2, brick, 'brick')
    if (detail) {
      // The middle arch has a taller carved field. The two outside fields
      // carry broader scrolls tapering towards the spring line. Model the
      // relief with two chamfered strips meeting at a raised ridge.
      box(center, crest-.023, halfDepth+.021, 4.23, .071, .106, dark)
      box(center, crest-.08, halfDepth+.042, 4.18, .039, .117, sandstone)
      for (const side of [-1,1]) {
        const carve = (path: Point[], width: number, depth = .086) => {
          const point = (i: number, k: number) => {
            const [x,y] = path[i]
            const a = path[Math.max(0,i-1)], b = path[Math.min(path.length-1,i+1)]
            const dx = b[0]-a[0], dy = b[1]-a[1]
            const w = k*width/Math.hypot(dx,dy)
            return p(center+side*(x-dy*w),crest-y-dx*w,halfDepth+(k===0 ? depth : .012))
          }
          for (let j = 1; j < path.length; ++j) {
            m.quad(point(j-1,-1),point(j,-1),point(j,0),point(j-1,0),0x846e56)
            m.quad(point(j-1,0),point(j,0),point(j,1),point(j-1,1),0xc2ac8d)
          }
        }
        const curl = (x: number, y: number, radius: number, start: number, spin: number,
          width: number, count: number) => {
          const points: Point[] = []
          for (let i = 0; i <= count; ++i) {
            const t = i/count, a = start+spin*t, r = radius*(1-.89*t)
            points.push([x+Math.cos(a)*r,y+Math.sin(a)*r])
          }
          carve(points,width)
        }
        const inner = center===0
        carve([[.02,.55],[.2,.64],[.45,.628],[.71,.553],[.93,.384],[1.16,.267],
          [1.42,.247],[1.68,.312],[1.842,.464]],.062)
        curl(1.586,.694,.414,-2.55,7.21,.068,17)
        curl(.483,.385,.238,.77,-6.67,.052,13)
        curl(1.812,1.254,.221,-1.751,6.07,.046,11)
        carve([[1.036,.338],[1.023,.546],[1.079,.773],[1.247,.919],
          [1.533,1.017],[1.711,1.098]],.056)
        carve([[1.727,1.444],[1.872,1.536],[1.939,1.68],[1.927,1.846]],.038)
        // The floral boss at the keystone is flanked by a second pair of
        // pointed leaves on the central portal.
        carve([[0,.169],[.089,.274],[.118,.386],[.088,.48],[0,.55]],.05,.108)
        if (inner) {
          carve([[.725,.544],[.839,.648],[.921,.752],[.913,.898],[.783,.785],
            [.704,.64],[.725,.544]],.042,.099)
          carve([[1.04,.574],[1.194,.532],[1.306,.619],[1.164,.699],[1.04,.574]],.03,.092)
        }
      }
    }
  }

  // Stepped, flat parapet with four short pinnacles and a rounded central cap.
  box(0, shoulder + 0.07, 0, 19.96, 0.14, 4.34, dark)
  box(0, 9.04, 0, 19.54, 1.32, 4.05, trim)
  box(0, 9.69, 0, 19.62, 0.106, 4.24, dark)
  box(0, 9.57, 0, 7.58, 2.11, 4.29, sandstone)
  box(0, 10.64, 0, 7.47, 0.16, 4.43, trim)
  const profile: Point[] = [
    [-0.78, 10.72], [-0.58, 11.1], [-0.5, 11.69], [-0.415, 11.9],
    [-0.25, 12.03], [0, 12.09], [0.25, 12.03], [0.415, 11.9],
    [0.5, 11.69], [0.58, 11.1], [0.78, 10.72],
  ]
  const crown = detail ? profile : [profile[0], profile[2], profile[5], profile[8], profile[10]]
  for (let i = 1; i < crown.length; ++i) {
    const [a, y] = crown[i - 1], [b, h] = crown[i]
    const d = 2.07
    m.quad(p(a, 10.54, d), p(b, 10.54, d), p(b, h, d), p(a, y, d), trim)
    m.quad(p(b, 10.54, -d), p(a, 10.54, -d), p(a, y, -d), p(b, h, -d), trim)
    m.quad(p(a, y, d), p(b, h, d), p(b, h, -d), p(a, y, -d), sandstone)
  }
  if (detail) {
    // A recessed horseshoe outline on the central crown.
    for (const face of [-1,1]) {
      const z = face*2.093
      for (const side of [-1,1]) {
        box(side*.334,11.18,z,.059,.861,.064,dark)
        box(side*.49,10.81,face*2.097,.126,.173,.08,sandstone)
      }
      for (let i = 0; i < 12; ++i) {
        const rim = (k: number, r: number) => {
          const a = Math.PI*k/12
          return p(r*Math.cos(a),11.6+r*Math.sin(a),face*2.12)
        }
        m.quad(rim(i,.305),rim(i,.365),rim(i+1,.365),rim(i+1,.305),dark)
      }
      box(0,10.93,z,.643,.053,.081,dark)
    }
  }
  for (const side of [-1, 1]) {
    for (const central of [true, false]) {
      const u = (central ? 3.47 : 9.55) * side
      const top = central ? 11.0 : 9.95
      const width = central ? 0.58 : 0.34
      box(u, (top + 8.38) / 2, 0, width, top - 8.38, 4.47, trim)
      box(u, top, 0, width + 0.15, 0.135, 4.58, dark)
      for (const face of [-1, 1]) {
        const v = 2*face
        if (!detail) {
          m.cylinder(p(u,top+.32,v),width*.53,.52,trim,'stone',width*.21,6)
          continue
        }
        // Short stepped stone finials. There is no projecting timber roof.
        box(u,top+.109,v,width+.083,.093,width+.032,sandstone)
        m.cylinder(p(u,top+.203,v),width*.472,.127,trim,'stone',width*.577,8)
        m.cylinder(p(u,top+.284,v),width*.579,.044,dark,'stone',width*.564,8)
        m.cylinder(p(u,top+.349,v),width*.41,.092,sandstone,'stone',width*.324,8)
        m.cylinder(p(u,top+.464,v),width*.326,.147,trim,'stone',width*.234,8)
        m.cylinder(p(u,top+.565,v),width*.237,.075,trim,'stone',.024,8)
        for (const dir of [-1,1]) {
          box(u+dir*width*.318,(top+8.55)/2,face*2.245,
            .049,top-8.66,.061,0x785a49)
          box(u+dir*width*.396,(top+8.55)/2,face*2.253,
            .033,top-8.66,.067,0xa8886a)
        }
      }
    }
    if (detail) {
      for (const face of [-1, 1]) {
        const u = side * 6.56
        box(u, 9.02, face * 2.044, 5.56, 0.764, 0.07, dark)
        for (let j = -2; j <= 2; j++) {
          box(u + 1.081*j,9.02,face*2.09,1.068,.576,.046,j%2 ? 0x90715c : 0x997b64)
        }
        for (const dir of [-1,1]) {
          box(u,9.02+dir*.524,face*2.062,5.572,.073,.115,0xa1836d)
        }
      }
    }
  }
  box(0, 9.6, 2.19, 5.58, 1.12, 0.12, 0x634b40)
  box(0, 9.6, 2.266, 5.39, 0.935, 0.08, 0x95785e)
  if (detail) {
    box(0,8.472,0,7.647,.176,4.508,dark)
    box(0,8.583,0,7.563,.053,4.43,sandstone)
    for (const side of [-1, 1]) {
      box(0, 9.6 + side * 0.54, 2.29, 5.62, 0.084, 0.11, 0x816348)
      box(side * 2.75, 9.6, 2.29, 0.094, 1.03, 0.11, 0x816348)
      box(0, 9.58 + side * 0.94, 2.16, 6.45, 0.087, 0.14, 0x957552)
    }
  }
  // Render the original right-to-left traditional inscription in screen order.
  m.sign('學大川四立國', p(0, 9.6, 2.36), 5.036, 0.797, gateYaw, 0x56705b, lettering)

  // The two book-shaped stone inscriptions flank the arch, not the outer road.
  for (const side of [-1, 1]) {
    const u = side * bookU, a = u - bookWidth / 2, b = u + bookWidth / 2
    const y0 = 0.24, y1 = 1.51, d0 = bookV + 1.06, d1 = bookV + 0.08
    const red = 0x8d4230
    box(u, 0.112, bookV, bookWidth, 0.256, bookDepth, 0x662f22)
    box(u, y1, bookV, bookWidth, 0.066, 0.17, red)
    for (const face of [-1, 1]) {
      const z0 = bookV + face * 1.06, z1 = bookV + face * 0.08
      const l = face > 0 ? a : b, r = face > 0 ? b : a
      m.quad(p(l, y0, z0), p(r, y0, z0), p(r, y1, z1), p(l, y1, z1), red)
      m.quad(p(r, y0, z0), p(r, y0, 2 * bookV - z0), p(r, y1, 2 * bookV - z1), p(r, y1, z1), red)
      m.quad(p(l + face * 0.22, 0.313, z0 - face * 0.022), p(r - face * 0.22, 0.313, z0 - face * 0.022),
        p(r - face * 0.22, 1.472, z1 + face * 0.066), p(l + face * 0.22, 1.472, z1 + face * 0.066), 0xd8cebd, 'plaster')
    }
    if (detail) {
      const tilt = Math.atan2(d0 - d1, y1 - y0)
      m.sign(side < 0 ? '严 谨 勤 奋' : '求 是 创 新', p(u, 0.865, (d0 + d1) / 2 + 0.083),
        7.4, 1.07, gateYaw, 0x3f3730, lettering, tilt)
    }
  }
}

/** The west approach runs from Mingyuan Avenue to the bridge. Its end is
 * oblique to the shore, with a short slope meeting the raised deck. */
function westApproach(m: Model, detail: boolean) {
  const { p } = bridgeFrame
  const end = start - rampLength
  const atRoad = (v: number) => -412.36 + v * 0.205
  const width = rampWidth
  const band = (a: number, b: number, y: number, color: number) => {
    m.quad(p(atRoad(a),y,a), p(atRoad(b),y,b), p(end,y,b), p(end,y,a), color, 'paving')
  }
  band(-width, -inner, rampY, 0xcfc9bf)
  band(-inner, inner, rampY, 0xbfa99b)
  band(inner, width, rampY, 0xcfc9bf)
  m.quad(p(end,rampY,-width), p(end,rampY,width),
    p(start,deckY,width), p(start,deckY,-width), 0xd6d1c8, 'paving')
  // Pale granite lines carry the two deck edges across the old road marking.
  for (const sign of [-1, 1]) {
    for (const v of [inner, 13.66]) band(v * sign - 0.16, v * sign + 0.16, rampY + 0.008, 0xeee7da)
    if (!detail) continue
    for (let i = 0; i < 8; i++) {
      const u = end - 1.56 - i * 3.21
      for (const offset of [5.29, 8.5, 11.71]) {
        const v = sign * offset, y = rampY + 0.011, half = 1.24
        m.quad(p(u-half,y,v-half), p(u-half,y,v+half), p(u+half,y,v+half), p(u+half,y,v-half),
          i % 3 ? 0xc7c8c2 : 0xc0c0b7, 'mosaic')
      }
    }
  }
}

/** Forecourt beside the library. Tree pits are flush with the paving. The
 * separate row of high square beds has matching footprints in bridgeBlocked. */
function eastForecourt(m: Model, detail: boolean) {
  const box = builder(m, bridgeFrame, bridgeYaw)
  const { p, q } = bridgeFrame
  // Stone strip under the beds, including the return towards Qiming A.
  box(10.92, 0.056, -13.18, 8.73, 0.087, 100.66, 0x94867a, 'paving')
  for (const v of flowerBeds) {
    const u = bedU
    box(u, 0.26, v, bedWidth, 0.435, bedWidth, 0x907663)
    box(u, 0.49, v, bedWidth - 0.32, 0.098, bedWidth - 0.32, 0x73513d, 'plaster')
    // Opposing triangular beds separated by a narrow diagonal stone joint.
    const a = 2.84
    for (const side of [-1, 1]) {
      const corner = a * side
      m.prism([[q(u - corner, v + corner), q(u + corner - side * 0.17, v + corner),
        q(u - corner, v - corner + side * 0.17)]], 0.52, side > 0 ? 0.265 : 0.208,
        side > 0 ? 0x6d802e : 0x766240, 'plaster')
      if (!detail) continue
      box(u + side * 3.039, 0.49, v, 0.222, 0.148, bedWidth, 0xb29980)
      box(u, 0.49, v + side * 3.039, 5.86, 0.148, 0.222, 0xb29980)
    }
    if (detail) {
      m.beam(p(u-a,0.666,v-a),p(u+a,0.666,v+a),0.156,0.274,0xa18a72,'stone')
      // The slender lamps stand above low, clipped planting.
      m.cylinder(p(u,0.817,v),0.292,0.394,0x7a7065,'metal',0.211,8)
      m.cylinder(p(u,1.952,v),0.138,2.31,0x626466,'metal',0.101,8)
      m.cylinder(p(u,3.171,v),0.132,0.251,0x45474a,'metal',0.298,8)
      m.cylinder(p(u,3.375,v),0.26,0.211,0xffe7b2,'lit',0.283,8)
      m.cylinder(p(u,3.521,v),0.337,0.159,0x55595a,'metal',0.054,8)
    } else {
      box(u,1.938,v,0.222,2.526,0.222,0x666760,'metal')
      box(u,3.34,v,0.522,0.311,0.522,0xf9d8a8,'lit')
    }
  }
  for (const v of treeBeds) {
    // The trunks themselves are part of the shared tree layer.
    if (!detail) continue
    m.cylinder(p(treeU,0.088,v),1.068,0.081,0xc8b397,'stone',1.063,16)
    m.cylinder(p(treeU,0.128,v),0.927,0.035,0x6d6145,'plaster',0.924,16)
  }
  // The masonry railing follows the short straight stretch of the east bank.
  for (const [lo, hi] of shoreRuns) {
    const length = hi - lo, n = Math.round(length / (detail ? 2.97 : 6.03))
    box(shoreU, 0.12, (lo+hi)/2, 0.417, 0.193, length, 0xab9a86)
    for (const y of detail ? [0.389,0.591,0.801,1.014] : [0.523,1.014]) {
      box(shoreU, y, (lo+hi)/2, 0.062, 0.053, length, 0xafb6b4, 'metal')
    }
    for (let j = 0; j <= n; j++) {
      const z = lo + 0.173 + (length - 0.346) * j / n
      box(shoreU, 0.627, z, 0.328, 1.092, 0.338, 0x8f7863)
      if (detail) box(shoreU, 1.185, z, 0.393, 0.111, 0.403, 0xa08a78)
    }
  }
}

/** Two distinct bridge decks. Each opening is bounded by four separate rail spans. */
export function longBridge(m: Model, detail: boolean) {
  const box = builder(m, bridgeFrame, bridgeYaw)
  const { p } = bridgeFrame
  const railColor = 0xdce2e0, postColor = 0xb8c4c5
  const midpoint = (outer + inner) / 2
  westApproach(m, detail)
  eastForecourt(m, detail)

  // Both levels share all rails and post centres. Keep the open crossing
  // spans aligned with the walking network at every viewing distance.
  function railing(from: number, to: number, offset: number, across = false) {
    const length = to - from, middle = (from + to) / 2
    const bar = (t: number, h: number, w: number, height: number, depth: number,
      color: number, surface: Surface = 'metal') => {
      if (across) box(offset, deckY + h, t, depth, height, w, color, surface)
      else box(t, deckY + h, offset, w, height, depth, color, surface)
    }
    bar(middle, 0.084, length + 0.03, 0.172, 0.237, 0xbec2bf, 'stone')
    if (detail) {
      // Six faces on the large round grip, four lighter bars beneath it.
      const grip = (t: number, i: number) => {
        const a = Math.PI * i / 3
        const h = deckY + 1.275 + Math.sin(a) * 0.055, r = Math.cos(a) * 0.055
        return across ? p(offset - r, h, t) : p(t, h, offset + r)
      }
      for (let i = 0; i < 6; ++i) {
        m.quad(grip(from, i), grip(to, i), grip(to, i + 1), grip(from, i + 1), railColor, 'metal')
      }
      for (const y of [0.38, 0.604, 0.828, 1.052]) {
        bar(middle, y, length, 0.036, 0.036, railColor)
      }
    } else {
      bar(middle, 1.275, length, 0.11, 0.116, railColor)
      const edge=(t:number,y:number)=>across?p(offset,deckY+y,t):p(t,deckY+y,offset)
      for(const y of [.38,.604,.828,1.052]){
        m.quad(edge(from,y-.021),edge(to,y-.021),edge(to,y+.021),edge(from,y+.021),railColor,'metal')
      }
    }
    const segments = Math.max(1, Math.round(length / 2.48))
    for (let i = 0; i <= segments; i++) {
      const t = from + (0.08 + (length - 0.16) * i / segments)
      if (!detail) {
        // Crossed strips keep the profile from the side and along the rail.
        const post=(u:number,r:number,h:number)=>across
          ? p(offset-r,deckY+h,t+u) : p(t+u,deckY+h,offset+r)
        for(const [u,r] of [[.064,0],[0,.087]])
          m.quad(post(-u,-r,.168),post(u,r,.168),post(u,r,1.275),post(-u,-r,1.275),postColor,'metal')
        continue
      }
      // Two thin, curved plates cradle the rail. The four round bars remain
      // visible in the narrow gap between them, as in the close side views.
      const point = (along: number, h: number, r: number) => across
        ? p(offset - r, deckY + h, t + along) : p(t + along, deckY + h, offset + r)
      for (const s of [-1,1]) {
        const a = s * 0.063, b = s * 0.039
        for (const r of [-0.081, 0.081]) {
          m.quad(point(a,0.168,r),point(b,0.168,r),point(b,1.196,r),point(a,1.196,r),postColor,'metal')
        }
        m.quad(point(a,0.168,-0.081),point(a,0.168,0.081),
          point(a,1.196,0.081),point(a,1.196,-0.081),postColor,'metal')
        m.quad(point(a,1.196,-0.081),point(a,1.196,0.081),
          point(a,1.27,0.104),point(a,1.27,-0.104),postColor,'metal')
        m.quad(point(a,1.27,-0.104),point(a,1.27,0.104),
          point(a,1.364,0.041),point(a,1.364,-0.041),railColor,'metal')
        m.quad(point(a,1.27,s*0.104),point(-a,1.27,s*0.104),
          point(-a,1.364,s*0.041),point(a,1.364,s*0.041),postColor,'metal')
      }
      m.quad(point(-0.063,1.364,-0.041),point(-0.063,1.364,0.041),
        point(0.063,1.364,0.041),point(0.063,1.364,-0.041),railColor,'metal')
    }
  }

  const pattern = [0xcecbc2, 0xc0c1bc, 0xbdbdb5, 0xcecfc9, 0xc8c6bc]
  for (const side of [-1, 1]) {
    const v = side * midpoint
    box(start / 2, deckY - 0.2, v, -start, 0.4, outer - inner, 0xdedbd1, 'paving')
    box(start / 2, deckY - 0.43, v, -start, 0.09, outer - inner - 0.55, 0x737d7d)
    if (side < 0) {
      railing(start, lakeGate[0], -outer + 0.13)
      railing(lakeGate[1], 0, -outer + 0.13)
    } else {
      railing(start, 0, outer - 0.13)
    }
    if (detail) {
      // The light granite bands around these square fields are the deck itself.
      const count = 118, pitch = -start / count, half = 1.241
      for (let i = 0; i < count; i++) {
        for (const j of [-1, 0, 1]) {
          const u = start + (i + 0.5) * pitch, z = v + j * pitch
          const a = u - half, b = u + half, c = z - half, d = z + half
          const y = deckY + 0.013
          m.quad(p(a, y, c), p(a, y, d), p(b, y, d), p(b, y, c),
            pattern[(i * 7 + j * 3 + 3) % pattern.length], 'mosaic')
        }
        if (i % 8 === 0) {
          box(start + i * pitch + 0.053, deckY + 0.008, v,
            0.083, 0.018, outer - inner - 0.48, 0x8e9291, 'metal')
        }
      }
    }
    // Slab edges, cap beams and pairs of piers are visible in SCU 35706.
    // The cap and the embedded feet overlap the slab and water at both LODs.
    const cap=deckY-.684, base=lakeLevel-.375
    for(let u=-8;u>start;u-=13){
      box(u,deckY-.602,v,1.32,.386,outer-inner-1.136,0x8c9691,'stone')
      for(const z of [v-3.22,v+3.22]){
        m.cylinder(p(u,(cap+base)*.5,z),.456,cap-base,0x79807a,'stone',.474,detail?12:6)
        if(detail){
          m.cylinder(p(u,lakeLevel+.083,z),.472,.203,0x575e54,'stone',.473,10)
          box(u,deckY-.798,z,1.056,.19,1.081,0x6c726e,'stone')
        }
      }
    }
    for(const sign of [-1,1])
      box(start*.5,deckY-.497,v+sign*4.556,-start,.242,.429,0x89908d,'stone')
  }

  for (let i = 0; i < links.length; ++i) {
    const c = links[i], left = c + halfLink, right = i + 1 < links.length ? links[i + 1] - halfLink : 0
    box(c, deckY - 0.2, 0, 2 * halfLink, 0.4, 2 * inner, 0xd6d6cf, 'paving')
    for (const side of [-1, 1]) railing(left - 0.12, right + (right ? 0.12 : 0), side * (inner + 0.13))
    railing(-inner - 0.13, inner + 0.13, left - 0.12, true)
    railing(-inner - 0.13, inner + 0.13, right + (right ? 0.12 : -0.12), true)
    // The dark upright and cantilever stay on the railing side of the clear path.
    if (i > 0) {
      const pole = left - 0.22
      box(pole, deckY + 2.27, 0, 0.143, 4.54, 0.143, 0x464a4e, 'metal')
      box(pole + 0.13, deckY + 3.02, 0, 0.414, 1.74, 0.26, 0x3b4147, 'metal')
      box(pole + 0.64, deckY + 4.53, 0, 1.47, 0.106, 0.135, 0x464a4e, 'metal')
      box(pole + 0.91, deckY + 4.457, 0, 0.83, 0.065, 0.113, 0xffe7b1, 'lit')
    }
  }

  // Planting belongs on the two dry interruptions of the canal, not in open water.
  for (const [u, span] of [[-305, 19], [-272, 19], [-133.55, 22]]) {
    box(u, 0.257, 0, span, 0.514, 5.8, 0xa99f89)
    box(u, 0.596, 0, span - 0.35, 0.265, 5.44, 0x536829, 'plaster')
    if (detail) {
      const leaves = [0x78932e, 0x688335, 0x4f7538, 0x638141]
      for (let i = 0; i < 10; ++i) {
        for (const s of [-1, 1]) {
          const x = u + (i - 4.5) * (span - 2.1) / 9
          const h = 0.39 + 0.24 * Math.cos(i * 12.8 + s)
          m.cylinder(p(x, 0.684 + h / 2, s * 1.18), 1.32, h, leaves[(i + 1 + s) % 4], 'plaster', 0.87, 7)
        }
      }
    }
  }

  // Twin rows of slender silver poles with tilted, flared lamp housings.
  // Face each light down and towards its own deck.
  for (const side of [-1, 1]) {
    const v = side * (outer - 0.42)
    for (let i = 0; i < 29; ++i) {
      // Approximate interval inferred from the first eight poles in the east-end photo.
      const u = lampPosition(i)
      if (detail) {
        m.cylinder(p(u, deckY + 2.795, v), 0.087, 5.59, railColor, 'metal', 0.054, 8)
        m.cylinder(p(u, deckY + 0.24, v), 0.147, 0.48, postColor, 'metal', 0.105, 8)
        box(u, deckY + 5.378, v, 0.113, 0.106, 0.114, 0x545e5e, 'metal')
        m.beam(p(u,deckY+4.238,v),p(u,deckY+4.342,v-side*0.627),0.064,0.061,postColor)
        box(u, deckY + 4.446, v - side * 0.603, 0.058, 0.248, 0.063, 0x71797a, 'metal')
        const casing = (i: number, front: boolean) => {
          const h = front ? 0.149 : -0.139
          const x = (i === 0 || i === 3 ? -1 : 1) * (front ? 0.227 : 0.148)
          const t = (i < 2 ? -1 : 1) * (front ? 0.207 : 0.124)
          return p(u+x, deckY+4.655+0.737*t-0.676*h, v-side*(0.692+0.676*t+0.737*h))
        }
        for (let k = 0; k < 4; k++) {
          const j = (k + 1) % 4
          m.quad(casing(k,false),casing(j,false),casing(j,true),casing(k,true),0xa2acae,'metal')
        }
        for (const front of [true,false]) {
          m.quad(casing(0,front),casing(1,front),casing(2,front),casing(3,front),
            front ? 0xffdf9e : postColor, front ? 'lit' : 'metal')
        }
      } else {
        box(u, deckY + 2.795, v, 0.133, 5.59, 0.133, railColor, 'metal')
        box(u, deckY + 4.5, v - side * 0.45, 0.316, 0.177, 0.98, 0xffeac9, 'lit')
      }
    }
  }
}
