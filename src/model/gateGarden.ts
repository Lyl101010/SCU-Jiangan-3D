import type { Polygon, Vec } from '../core/types'
import type { Model } from './api'
import {stoneBall} from './stoneBall'
import { gateFrame,gateYaw as yaw } from './axialPlan'
import { archBands,archStones,archWells } from './archGardenPlan'

const { p, q } = gateFrame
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
    ...archStones.map(([u,v]):Polygon=>[Array.from({length:10},(_,i)=>
      q(u+.316*Math.cos(i*Math.PI/5),v+.316*Math.sin(i*Math.PI/5)))]),
    ...pots.map(({u, width}) => rect(u, potV, width, potDepth)),
  ]
}

/** Lay the granite in the portal frame. Positive Y normals are required by
 * the terrain shader. Adjacent strips share edges instead of overlapping. */
function paving(m: Model, detail: boolean) {
  const stone = (a: number, b: number, lo: number, hi: number, color: number, y = .084) => {
    m.quad(p(a,y,hi),p(b,y,hi),p(b,y,lo),p(a,y,lo),color,'tile')
  }
  const sideBand = (a: number, b: number, lo: number, hi: number, color: number) => {
    stone(a,b,lo,hi,color)
    stone(-b,-a,lo,hi,color)
  }
  const {near,outer,bend,width,back,front,threshold}=archBands
  const half=near-width*.5, inner=outer-width*.5
  const turn=bend-width*.5
  const rim=0x89857b, field=0x74716b
  // The light granite line turns inwards on both sides of the approach.
  // The three pieces meet at shared edges, leaving an unbroken walkable
  // surface even where the horizontal section crosses two stone courses.
  sideBand(half+width,28.02,back,turn+width,field)
  sideBand(inner+width,28.02,turn+width,front,field)
  sideBand(half,half+width,back,turn,rim)
  sideBand(inner,half+width,turn,turn+width,rim)
  sideBand(inner,inner+width,turn+width,front,rim)
  // The last course meets the slightly oblique edge of Mingyuan Road.
  m.quad(p(-28.02,.084,38.94),p(28.02,.084,39.71),
    p(28.02,.084,front),p(-28.02,.084,front),0x998f7e,'tile')
  stone(-half, half, back, -2.56, 0xb7aea0)
  stone(-half, half, -2.56, -2.31, 0xd5ccbb)
  sideBand(1.42, half, -2.31, 2.23, 0xaba093)
  sideBand(1.12, 1.42, -2.31, 2.23, 0xd7d2c7)
  stone(-1.12, 1.12, -2.31, 2.23, 0xb99f88)
  stone(-half, half, 2.23, threshold, 0xd3cabb)
  if (!detail) {
    stone(-half,half,threshold,turn,0x6f685f)
    stone(-inner,inner,turn,front,0x6f685f)
    return
  }
  // Keep the original world-space bond. Cut courses at the inside edge
  // of the turning stone instead of restarting the pattern on either side.
  const tones=[0x6f685f,0x736e65,0x6c665f,0x746c64,0x6a645e]
  for(let row=0;row<72;row++){
    const v=threshold+row*.5
    const edge=(row%2)*.5
    const runs=[edge,3+row%5,5,4+row%3,12]
    let a=-25/3-5/6
    for(const [i,run] of runs.entries()){
      const b=a+run*5/6
      const draw=(limit:number,lo:number,hi:number)=>{
        const start=Math.max(a,-limit),end=Math.min(b,limit)
        if(end>start+.00001&&hi>lo+.00001)stone(start,end,lo,hi,tones[(row*13+i*7)%tones.length])
      }
      draw(half,v,Math.min(v+.5,turn))
      draw(inner,Math.max(v,turn),v+.5)
      a=b
    }
  }
  // Paired flush plates are visible in the panorama. The lettering is too
  // small to identify reliably, so only the frames and corner studs are drawn.
  for (const v of [13.25, 21.25]) {
    stone(-.843,.843,v-.397,v+.397,0x736454,.094)
    for (const s of signs) {
      const u = .408*s
      m.quad(p(u-.393,.101,v+.371),p(u+.393,.101,v+.371),
        p(u+.393,.101,v-.371),p(u-.393,.101,v-.371),s<0 ? 0x968473 : 0x806d5d,'metal')
      for (const i of signs) for (const j of signs) {
        m.cylinder(p(u+.337*i,.104,v+.32*j),.021,.01,0x544b41,'metal',.021,5)
      }
    }
  }
}

function treePits(m:Model,detail:boolean){
  for(const [i,{u,v,r}] of archWells.entries()){
    const grass=[0x77a246,0x779d42,0x87a448,0x618733][(i+(u>0?1:0))%4]
    if(!detail){
      m.cylinder(p(u,.19,v),r,.214,grass,'grass',.24,9)
      continue
    }
    m.cylinder(p(u,.106,v),r,.058,0x948a77,'stone',r-.014,24)
    // Two sloping grass rings rise gently towards the trunk.
    m.cylinder(p(u,.186,v),r-.054,.107,grass,'grass',r*.59,24)
    m.cylinder(p(u,.267,v),r*.59,.060,grass,'grass',.226,24)
    m.cylinder(p(u,.299,v),.193,.012,0x50452e,'stone',.185,12)
    for(let j=0;j<43;j++){
      const a=j*2.39996+1.74*i,s=Math.sin(a),c=Math.cos(a)
      const f=.24+.664*((j*13+i*7)%43)/43
      const bottom=(f>.59?.238-(f-.59)*.285:.295-(f-.21)*.151)-.018
      const h=.037+.073*Math.abs(Math.cos(j*5.2+i*2.7))
      const tuft=(d:number,t:number)=>p(u+(f*r+t*.03)*c-d*s,bottom+t*h,v+(f*r+t*.03)*s+d*c)
      m.quad(tuft(-.026,0),tuft(.024,0),tuft(.01,1),tuft(.003,.87),
        [0x516b2c,0x688b36,0x849f4e][(i+j)%3],'plaster')
    }
  }
}

/** Second pair of book-shaped stones visible just inside the edge of the
 * university panorama. Only the first pair has a readable inscription. */
function outerBooks(m: Model) {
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
      const x = u+side*outerWidth/2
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
        // Interlocking side borders repeat the location of the engraved
        // panels. No guessed lettering or copied logo is drawn here.
        for (let k = 0; k < 3; ++k) {
          const t = .116+.265*k
          const ornament = (i: number, d: number) =>
            page(.806+(.194+d)*Math.sin(Math.PI*i/2),t+.121+(.097+d/2)*Math.cos(Math.PI*i/2))
          for (let j = 0; j < 4; ++j) {
            m.quad(ornament(j,-.023),ornament(j,.023),ornament(j+1,.023),
              ornament(j+1,-.023),0x8d8069,'plaster')
          }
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
    m.box(p(u,.2615,potV-.116),[width-.12,.359,.483],0x694334,yaw)
    for (let i = 0; i < count; ++i) {
      const x = u+((i+.5)/count-.5)*width
      const v = potV+.215
      m.cylinder(p(x,.208,v),.101,.249,i%2 ? 0x9e5137 : 0x86412c,'stone',.149,7)
      m.cylinder(p(x,.336,v),.158,.054,0xae5c3f,'stone',.158,7)
      for (let j = 0; j < 10; ++j) {
        const a = j*2.39996+i, dx = Math.cos(a), dz = Math.sin(a)
        const h = .513+.172*Math.abs(Math.cos(i*2.11+j))
        const leaf = (r: number,k: number,y: number) => p(x+r*dx-k*dz,y,v+r*dz+k*dx)
        m.quad(leaf(.013,-.02,.33),leaf(.148,-.083,h),leaf(.256,.009,h-.045),
          leaf(.109,.061,h-.02),[0x3b5927,0x647633,0x476328,0x315528][(i+j)%4],'plaster')
      }
      // The second tier fills the gap between the front pots and the pier.
      for (let j = 0; j < 7; ++j) {
        const a = j*2.4+i, dx = Math.cos(a), dz = Math.sin(a)
        const y = .626+.159*Math.abs(Math.sin(i+j*3.1))
        const leaf = (r: number,h: number,t: number) =>
          p(x+dx*r-dz*t,h,potV-.118+dz*r+dx*t)
        m.quad(leaf(.002,.413,0),leaf(.122,y-.066,-.094),
          leaf(.248,y,.006),leaf(.13,y-.063,.087),[0x496b32,0x375828,0x5e772e][(i+j)%3],'plaster')
      }
    }
    if (!outer && u<0) continue
    const hub = outer ? .74 : 1.105, reach = outer ? .55 : .955
    const v = potV-.068
    m.cylinder(p(u,(hub+.39)/2,v),.154,hub-.39,0x564538,'wood',.103,7)
    for (let i = 0; i < 37; ++i) {
      const a = i*2.39996, dx = Math.cos(a), dz = Math.sin(a)
      const tier = i/36
      const frond = (t: number, s: number, extension = 0) => {
        const r = reach*(.844+.214*Math.sin(Math.PI*tier)-.271*tier+.075*Math.sin(3*i))*t
        const w = (.012+.076*Math.sin(t*Math.PI)+extension)*s*reach
        const y = hub+reach*t*(.956+1.71*tier-1.201*t)+.065*Math.cos(i)
        return p(u+dx*r-w*dz,y,v+.57*(dz*r+w*dx))
      }
      const tone = [0x254821,0x42622c,0x4f692c,0x395b31][i%4]
      for (let j = 0; j < 4; ++j) {
        const t = j/4, b = (j+1)/4
        m.quad(frond(t,-1),frond(t,1),frond(b,1),frond(b,-1),tone,'plaster')
        if (j===0 || j===3) continue
        // A pointed leaflet on either side gives the fronds a serrated edge.
        for (const s of signs) {
          m.quad(frond(t,.43*s),frond(t+.16,s,.092),frond(t+.22,s,.061),
            frond(b,.29*s),tone,'plaster')
        }
      }
    }
  }
}

/** Forecourt of the inner ceremonial arch, separate from the campus boundary. */
export function gateGarden(m: Model, detail: boolean) {
  paving(m, detail)
  treePits(m, detail)
  for(const [u,v] of archStones)stoneBall(m,p(u,.084,v),detail)
  flowerRows(m, detail)
  outerBooks(m)
  if (detail) bindings(m)
}
