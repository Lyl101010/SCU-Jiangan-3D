import type { Polygon, Vec } from '../core/types'
import type { Model } from './api'
import { gateFrame } from './axial'

const { p, q } = gateFrame
const yaw = Math.PI / 2 + Math.atan(.7675)
const outerU = 22.29, outerV = 8.31, outerWidth = 10.48, outerDepth = 2.22
const signs = [-1, 1]
const pots = [
  { u: -9.71, width: 1.38 }, { u: -3.47, width: 3.24 },
  { u: 3.47, width: 3.24 }, { u: 9.71, width: 1.38 },
]
const potV = 2.755, potDepth = .77

/** The two original tablets and the piers are already covered by gateBlocked.
 * Tree trunks have their own collision test. The low rims are walkable. */
export function gateGardenBarriers(): Polygon[] {
  const rect = (u: number, v: number, w: number, d: number): Polygon => [[
    q(u-w/2, v-d/2), q(u+w/2, v-d/2), q(u+w/2, v+d/2), q(u-w/2, v+d/2),
  ]]
  return [
    ...signs.map(s => rect(s * outerU, outerV, outerWidth, outerDepth)),
    ...pots.map(({u, width}) => rect(u, potV, width, potDepth)),
  ]
}

/** Lay the granite in the portal frame. Positive Y normals are required by
 * the terrain shader. Adjacent strips share edges instead of overlapping. */
function paving(m: Model, detail: boolean) {
  const front = 37.49, back = -8.24, threshold = 2.49
  const stone = (a: number, b: number, lo: number, hi: number, color: number, y = .084) => {
    m.quad(p(a,y,hi),p(b,y,hi),p(b,y,lo),p(a,y,lo),color,'tile')
  }
  const sideBand = (a: number, b: number, lo: number, hi: number, color: number) => {
    stone(a,b,lo,hi,color)
    stone(-b,-a,lo,hi,color)
  }
  const half = 25/3 // ten 5/6 m modules on either side of the centre line
  sideBand(half+.32, 27.75, back, front, 0xa59b8c)
  sideBand(half, half+.32, back, front, 0xcfc8b9)
  stone(-half, half, back, -2.56, 0xb7aea0)
  stone(-half, half, -2.56, -2.31, 0xd5ccbb)
  sideBand(1.42, half, -2.31, 2.23, 0xaba093)
  sideBand(1.12, 1.42, -2.31, 2.23, 0xd7d2c7)
  stone(-1.12, 1.12, -2.31, 2.23, 0xb99f88)
  stone(-half, half, 2.23, threshold, 0xd3cabb)
  if (!detail) {
    stone(-half, half, threshold, front, 0xa99b8b)
    return
  }
  // Stagger alternate courses by half a paver. A few variations per course
  // keep the running bond visible without making a separate mesh per stone.
  const tones = [0xa99b8b,0xada091,0xa7998c,0xb0a192,0xa69789]
  for (let row = 0; row < 70; ++row) {
    const v = threshold + row*.5
    const offset = (row%2)*.5
    const widths = [offset, 3+row%5, 5, 4+row%3]
    let a = -half
    for (let i = 0; i <= widths.length; ++i) {
      const b = i === widths.length ? half : a + widths[i]*5/6
      if (b > a) stone(a,b,v,v+.5,tones[(row*13+i*7)%tones.length])
      a = b
    }
  }
  // Paired flush plates are visible in the panorama. The lettering is too
  // small to identify reliably, so only the frames and corner studs are drawn.
  for (const v of [13.25, 21.25]) {
    stone(-1.035,1.035,v-.48,v+.48,0x695e53,.094)
    for (const s of signs) {
      const u = .505*s
      m.quad(p(u-.49,.101,v+.445),p(u+.49,.101,v+.445),
        p(u+.49,.101,v-.445),p(u-.49,.101,v-.445),s<0 ? 0xaa8b66 : 0x826752,'metal')
      for (const i of signs) for (const j of signs) {
        m.cylinder(p(u+.407*i,.104,v+.377*j),.021,.01,0x544b41,'metal',.021,5)
      }
    }
  }
}

function treePits(m: Model, detail: boolean) {
  // Match scripts/landscape.py, including the two openings behind the arch.
  for (const u of [-26,-18.8,-10.4,11.3,18.8,26]) {
    const inner = Math.abs(u) < 13
    const row = inner ? [-8.1,4.4,11.3,18.45,25.6,32.75] : [-6.2,4,14,24,34]
    for (let i = 0; i < row.length; ++i) {
      const v = row[i], r = inner ? 1.085 : .996
      const grass = [0x80a64d,0x759b40,0x8da857][(i+(u>0 ? 1 : 0))%3]
      if (detail) m.cylinder(p(u,.086,v),r,.104,0x82786a,'stone',r-.014,18)
      m.cylinder(p(u,detail ? .196 : .137,v),r-.068,detail ? .118 : .207,
        grass,'grass',.264,detail ? 18 : 8)
    }
  }
}

/** Second pair of book-shaped stones visible just inside the edge of the
 * university panorama. Only the first pair has a readable inscription. */
function outerBooks(m: Model, detail: boolean) {
  for (const side of signs) {
    const u = side*outerU, a = u-outerWidth/2, b = u+outerWidth/2
    const v = outerV, red = 0x914535
    m.box(p(u,.115,v),[outerWidth,.25,outerDepth],0x713623,yaw)
    m.box(p(u,1.51,v),[outerWidth,.066,.17],red,yaw)
    for (const face of signs) {
      const front = v+1.06*face, back = v-1.06*face
      const ridge = v+.08*face, other = v-.08*face
      const l = face>0 ? a : b, r = face>0 ? b : a
      m.quad(p(l,.24,front),p(r,.24,front),p(r,1.51,ridge),p(l,1.51,ridge),red)
      m.quad(p(r,.24,front),p(r,.24,back),p(r,1.51,other),p(r,1.51,ridge),red)
      const page = (x: number, t: number) => p(x,.24+1.27*t,front+face*(.039-.98*t))
      m.quad(page(l+.24*face,.06),page(r-.24*face,.06),
        page(r-.24*face,.963),page(l+.24*face,.963),0xd8cebd,'plaster')
    }
  }
}

/** Shallow bronze end plaques, border strips on the sloping pages, and the
 * curved steel binding loops on all four tablets. */
function bindings(m: Model) {
  for (const s of signs) for (const [u,v] of [[s*18.64,-1.24],[s*outerU,outerV]]) {
    for (const side of signs) {
      const x = u+side*5.24
      const disc = (i: number, r: number): Vec => {
        const a = Math.PI*i/8
        return p(x+side*.016,.746+r*Math.cos(a),v+side*r*Math.sin(a))
      }
      for (let i = 0; i < 16; ++i) {
        m.quad(disc(i,.169),disc(i,.211),disc(i+1,.211),disc(i+1,.169),0xc19b5e,'metal')
      }
      for (const face of signs) {
        const page = (a: number,t: number) =>
          p(x-side*a,.24+1.27*t,v+face*(1.119-.98*t))
        for (const [a,b] of [[.39,.45],[.53,.55],[1.085,1.113]]) {
          m.quad(page(a,.067),page(b,.067),page(b,.958),page(a,.958),0x8a7963,'plaster')
        }
      }
    }
    for (let i = 0; i < 6; ++i) for (const d of signs) {
      const x = u+(i-2.5)*1.64+.125*d
      // A bent metal strip around a ridge opening. Only the raised arc is
      // exposed, with each end buried in the sloping stone.
      const loop = (j: number, dx: number) => {
        const a = Math.PI*j/6
        return p(x+dx,1.34+.317*Math.sin(a),v+.226*Math.cos(a))
      }
      for (let j = 0; j < 6; ++j) {
        m.quad(loop(j,-.032),loop(j,.032),loop(j+1,.032),loop(j+1,-.032),0xb3b8b4,'metal')
      }
    }
  }
}

function flowerRows(m: Model, detail: boolean) {
  // The 2023 publicity photo shows terracotta pots at the four plinths.
  // The planting is seasonal. Keep it narrower than the photo's foliage.
  for (const {u,width} of pots) {
    const outer = Math.abs(u)>5
    if (!detail) {
      m.box(p(u,.215,potV),[width,.255,potDepth],0x914935,yaw)
      m.box(p(u,.419,potV),[width,.204,potDepth],0x47632c,yaw,'plaster')
      continue
    }
    const count = outer ? 4 : 10
    m.box(p(u,.28,potV-.116),[width-.12,.323,.483],0x694334,yaw)
    for (let i = 0; i < count; ++i) {
      const x = u+((i+.5)/count-.5)*width
      const v = potV+.215
      m.cylinder(p(x,.208,v),.101,.249,i%2 ? 0x9e5137 : 0x86412c,'stone',.149,7)
      m.cylinder(p(x,.336,v),.158,.054,0xae5c3f,'stone',.158,7)
      for (let j = 0; j < 10; ++j) {
        const a = j*2.39996+i, dx = Math.cos(a), dz = Math.sin(a)
        const h = .489+.17*Math.abs(Math.cos(i*2.11+j))
        const leaf = (r: number,k: number,y: number) => p(x+r*dx-k*dz,y,v+r*dz+k*dx)
        m.quad(leaf(.013,-.02,.33),leaf(.148,-.083,h),leaf(.256,.009,h-.045),
          leaf(.109,.061,h-.02),[0x3b5927,0x647633,0x476328,0x315528][(i+j)%4],'plaster')
      }
    }
    if (!outer && u<0) continue
    const top = outer ? 1.16 : 1.93, reach = outer ? .486 : .818
    const v = potV-.119
    m.cylinder(p(u,(top+.39)/2,v),.129,top-.39,0x564538,'wood',.091,7)
    for (let i = 0; i < 23; ++i) {
      const a = i*2.39996, dx = Math.cos(a), dz = Math.sin(a)
      const frond = (t: number, s: number) => {
        const r = reach*(.68+.32*Math.cos(i*1.4))*t
        const w = (.014+.08*Math.sin(t*Math.PI))*s
        const y = top-.042+reach*t*(1.04-.31*Math.cos(i*1.4)-1.08*t)
        return p(u+dx*r-w*dz,y,v+dz*r+w*dx)
      }
      for (let j = 0; j < 4; ++j) {
        const t = j/4, b = (j+1)/4
        m.quad(frond(t,-1),frond(t,1),frond(b,1),frond(b,-1),
          [0x254821,0x42622c,0x4f692c][i%3],'plaster')
      }
    }
  }
}

/** Forecourt of the inner ceremonial arch, separate from the campus boundary. */
export function gateGarden(m: Model, detail: boolean) {
  paving(m, detail)
  treePits(m, detail)
  flowerRows(m, detail)
  outerBooks(m, detail)
  if (detail) bindings(m)
}
