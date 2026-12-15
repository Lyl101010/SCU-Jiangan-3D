import {lakeHedges,hedgeWalk} from './libraryHedges'
import {libraryUpper,upperWalk} from './libraryUpper'
import {terraceTree} from './terraceTree'
import {libraryStair,stairWalk} from './libraryTerrace'
import { bankStrip, type BankStrip } from './bankSurface'
import { lakeLevel } from '../core/elevation'
import type { Campus, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'
import { quay } from './quay'
import { bridgeFrame } from './axial'

type Zone = 'library' | 'island' | 'canal' | 'quay'
type Quad = [Vec, Vec, Vec, Vec]
type Triangle = [Vec, Vec, Vec]
type Patch = { corners: Quad, color: number, surface: Surface }
type Sites = {
  data: Campus
  slopes: BankStrip[]
  land: Record<Zone, Patch[]>
  cells: Map<number, Triangle[]>
  obstacles: Polygon[]
}
type View = { sites: Sites, zone: Zone, m?: Model, detail: boolean }

const tanStone = 0xb5a28b, paleStone = 0xc9bda8, darkStone = 0x84766b
const brown = 0x5c473a, grain = 0x78604e, iron = 0x4f504a
const cellWidth = 12
const tile = (x: number, z: number) => Math.floor(x / cellWidth) + 4096 * Math.floor(z / cellWidth)
const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const between = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
const vertex = ([x, z]: Point, y: number): Vec => [x, y, z]
const area = (a: Vec, b: Vec, c: Vec) => (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])
let current: Sites | undefined

/** Use exactly the diagonal used in Batch.quad. Save each face in a small
 * spatial grid so the walking camera follows the visible, gently graded bank. */
function index(sites: Sites, [a,b,c,d]: Quad) {
  const triangles: Triangle[] = [[a,b,c], [a,c,d]]
  for (const tri of triangles) {
    const xs = tri.map(v => v[0]), zs = tri.map(v => v[2])
    const left = Math.floor(Math.min(...xs) / cellWidth), right = Math.floor(Math.max(...xs) / cellWidth)
    const top = Math.floor(Math.min(...zs) / cellWidth), bottom = Math.floor(Math.max(...zs) / cellWidth)
    for (let i = left; i <= right; i++) for (let j = top; j <= bottom; j++) {
      const key = i + j * 4096
      if (!sites.cells.has(key)) sites.cells.set(key, [])
      sites.cells.get(key)!.push(tri)
    }
  }
}

/** Heights are independent of LOD. Off the added banks, leave Ground in charge. */
export function shoreHeight(x: number, z: number): number | undefined {
  const list = current?.cells.get(tile(x,z))
  if (!list) return undefined
  let height: number | undefined
  for (const [a,b,c] of list) {
    const px = x - a[0], pz = z - a[2], determinant = area(a,b,c)
    if(Math.abs(determinant)<1e-10)continue
    const u = (px * (c[2] - a[2]) - pz * (c[0] - a[0])) / determinant
    if (u < -1e-6 || u > 1.000001) continue
    const v = ((b[0] - a[0]) * pz - (b[2] - a[2]) * px) / determinant
    if (v < -1e-6 || u + v > 1.000001) continue
    height = Math.max(height ?? -Infinity, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v)
  }
  return height
}

function patch(site: View, corners: Quad, color: number, surface: Surface, walk = true) {
  const [a,b,c,d] = corners
  // Triangles whose XZ winding is clockwise face up in this right-handed frame.
  if (area(a,b,c) > 0) corners = [a,d,c,b]
  site.sites.land[site.zone].push({corners,color,surface})
  if (walk) index(site.sites,corners)
}

/** Index the shared land mesh once. It stays visible even while the
 * separate platform, handrails and stairs switch to another detail tier. */
function grades(sites: Sites) {
  for(const {sections} of sites.slopes){
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i]
      for(let j=1;j<a.length;j++)index(sites,[a[j-1],b[j-1],b[j],a[j]])
    }
  }
  // The mapped trail approaches through a 3.8 m opening in the north rail.
  const island:View={sites,zone:'island',detail:false}
  const lip=bridgeFrame.p
  patch(island,[lip(-290.68,.179,-13.8),lip(-287.12,.179,-13.8),
    lip(-287.41,.079,-15.14),lip(-290.51,.079,-15.14)],0xc6b8a6,'paving')
}

/** Low granite steps turn a right angle around the south end of the library
 * lawn. The visible risers are discrete. Camera heights follow two ramps. */
function steps(site: View) {
  const {m,detail,sites} = site
  const yaw = -Math.atan2(6.9,37.65)
  const {p} = frame([-179.30,128.30],yaw)
  const base = 0.078, rise = 0.147, run = 0.48, n = 6, top = base + rise*n
  const bend = n * run, end = 33.35, back = -13.24
  if (!m) {
    const lawn = (corners: Quad, color: number) => patch(site,corners,color,'grass')
    const path = (x: number,z: number,w: number,d: number) => {
      patch(site,[p(x,base,z),p(x+w,base,z),p(x+w,base,z+d),p(x,base,z+d)],0x988777,'paving')
    }
    path(-3.12,0,end+3.12,3.18)
    path(-3.12,back,3.12,-back)
    patch(site,[p(end,base,0.94),p(end,base,3.18),
      p(45.79,base,3.18),p(44.35,base,0.94)],0x988777,'paving')
    index(sites,[p(0,base,0),p(bend,top,-bend),p(end,top,-bend),p(end,base,0)])
    index(sites,[p(0,base,0),p(0,base,back),p(bend,top,back),p(bend,top,-bend)])
    // The slope runs back to zero before the mapped footpath.
    const a = p(bend,top,-bend), b = p(end,top,-bend)
    const c = p(end,top,-4.46), d = p(bend,top,back)
    const e = p(end,0.009,-7.92), f = p(bend,0.009,-18.32)
    const g = p(38.62,0.012,-bend), h = p(38.62,0.012,-4.46)
    lawn([a,b,c,d],0x90b354)
    lawn([d,c,e,f],0x89ad61)
    lawn([d,f,p(0,0.009,-18.52),p(0,base,back)],0x88a85d)
    lawn([b,p(end,base,0),p(38.62,0.008,0),g],0x89aa59)
    lawn([b,g,h,c],0x87ac5b)
    lawn([c,h,p(38.62,0.006,-6.21),e],0x85a964)
    return
  }
  const stone = (x: number,z: number,w: number,d: number,height: number,color: number) =>
    m.box(p(x+w/2,height/2,z-d/2),[w,height,d],color,yaw,'stone')
  for (let k = 0; k < n; k++) {
    const a = k * run, b = a + run, height = base + (k + 1) * rise
    const c = (k%2 === 0) ? 0x8d796a : 0x958272
    stone(a,-a,end-a,run,height,c)
    stone(a,-b,run,-back-b,height,c)
    if (!detail) continue
    // Sandstone nosings and subtle joints. Keep the corner mitres clear.
    m.box(p((a+end)/2,height,-a),[end-a,0.035,0.068],tanStone,yaw,'stone')
    m.box(p(a,height,(back-a)/2),[0.067,0.033,-back-a],tanStone,yaw,'stone')
    for (let u = 3.99; u < end; u += 2.68) {
      m.box(p(u,height+0.004,-a-run/2),[0.017,0.012,run-0.023],darkStone,yaw,'metal')
    }
  }
  if (detail) {
    // Slender inlays visually separate the lower path from the lawn.
    m.box(p((end-3.12)/2,0.079,3.085),[end+3.12,0.019,0.119],paleStone,yaw,'stone')
    m.box(p(-3.04,0.079,(back+3)/2),[0.105,0.019,3-back],paleStone,yaw,'stone')
    const edge = (x: number,z: number,u: number,v: number) =>
      m.quad(p(x,0,z),p(u,0,v),p(u,base,v),p(x,base,z),darkStone,'stone')
    edge(-3.12,back,-3.12,3.18)
    edge(-3.12,3.18,45.79,3.18)
    edge(end,0.94,44.35,0.94)
  }
  // A low masonry lip is visible along part of the toe of the grass bank in
  // the university's aerial photo. Do not continue it around the soft shore.
  const rim = sites.data.areas.find(a => a.id === 'r9454822')!.plan[0]
  for (let i = 195; i < 201; i++) {
    const a = rim[i], b = rim[i+1]
    const coping=lakeLevel+.187
    m.beam(vertex(a,coping-.21),vertex(b,coping-.21),.256,.421,0x7c7869,'stone')
    if (!detail) continue
    const n = Math.ceil(length(a,b)/1.58)
    for (let j = 0; j < n; j++) {
      const left = between(a,b,(j+.008)/n), right = between(a,b,(j+.992)/n)
      m.beam(vertex(left,coping+.025),vertex(right,coping+.025),.28,.054,j%3 ? 0xaea188 : 0x9d9687,'stone')
    }
  }
}

type Balustrade = 'timber' | 'stone' | 'iron'

function rail(site: View, path: Ring, type: Balustrade) {
  const {m,detail} = site
  const wood = type === 'timber', solid = type === 'stone'
  const w = wood ? 0.168 : 0.276
  for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i]
    const span = length(a,b), yaw = Math.atan2(a[1]-b[1],b[0]-a[0])
    const {p,q} = frame(a,yaw)
    if (!m) {
      const r = 0.5*w
      site.sites.obstacles.push([[q(-r,-r),q(span+r,-r),q(span+r,r),q(-r,r)]])
      continue
    }
    const bar = (y: number, depth: number, height: number, color: number, mat: Surface) =>
      m.box(p(span/2,y,0),[span,height,depth],color,yaw,mat)
    if (wood) {
      for (const y of [0.413,0.707,1.01]) bar(y,0.079,0.133,brown,'wood')
    } else {
      bar(0.172,0.319,0.161,darkStone,'stone')
      if (solid) {
        bar(0.511,0.129,0.43,0x968b75,'stone')
        bar(0.968,0.193,0.123,0xb1a188,'stone')
        if (detail) bar(0.738,0.16,0.051,0xb8aa94,'stone')
      } else {
        bar(0.321,0.064,0.068,iron,'metal')
        bar(1.016,0.102,0.106,iron,'metal')
        const n = detail ? 8 : 4
        for (let j = 1; j < n; j++) {
          m.box(p(span*j/n,0.671,0),[0.039,0.687,0.051],iron,yaw,'metal')
          if (detail && j%2 === 0) m.box(p(span*j/n,0.676,0),[0.081,0.257,0.069],iron,yaw,'metal')
        }
      }
    }
    for (const u of (i === 1 ? [0,span] : [span])) {
      m.box(p(u,0.608,0),[w,1.039,w],wood ? brown : tanStone,yaw,wood ? 'wood' : 'stone')
      if (!detail) continue
      m.box(p(u,1.148,0),[w+0.062,0.07,w+0.062],wood ? grain : paleStone,yaw,wood ? 'wood' : 'stone')
      if (!wood) m.box(p(u,0.258,0),[w+0.062,0.256,w+0.062],darkStone,yaw,'stone')
    }
  }
}

/** Two landings sit on existing shore terraces, without changing the water
 * polygon or placing a walkable deck across the lake. */
function lookout(site: View, wood: boolean) {
  const {m,detail} = site
  const yaw = wood ? Math.atan2(-5.67,-1.24) : -Math.PI/2
  const {p,q} = frame(wood ? [-482.44,-130.905] : [-358.66,59.2],yaw)
  const half = wood ? 2.84 : 5.71
  const front = wood ? 0.012 : 0.221
  const back = wood ? 3.02 : 2.986
  const top = 0.122, inset = wood ? 0.108 : 0.156
  const n = wood ? 3 : 5
  const path: Ring = [q(-half+inset,back-0.6)]
  for (let i = 0; i <= n; i++) path.push(q(mix(-half+inset,half-inset,i/n),front+inset))
  path.push(q(half-inset,back-0.6))
  rail(site,path,wood ? 'timber' : 'stone')
  if (!m) {
    index(site.sites,[p(-half,top,front),p(-half,top,back),p(half,top,back),p(half,top,front)])
    const bevel = (from: number, to: number) => {
      patch(site,[p(from,top,back),p(from,0.007,back+0.52),
        p(to,0.007,back+0.52),p(to,top,back)],wood ? grain : tanStone,wood ? 'wood' : 'paving')
    }
    if (wood) {
      // Keep the return path offset from the willow at local (0.32, 3.78).
      bevel(-half,-2.48)
      bevel(-0.56,half)
      patch(site,[p(-2.48,top,back),p(-2.48,0.053,11.66),p(-0.56,0.053,11.66),p(-0.56,top,back)],grain,'wood')
    } else {
      bevel(-half,half)
    }
    return
  }
  const depth = back - front
  m.box(p(0,-0.221,(back+front)/2),[half*2,0.686,depth],wood ? grain : tanStone,yaw,wood ? 'wood' : 'paving')
  if (!wood) {
    m.box(p(0,(lakeLevel-.74)/2,(front+back)/2),[half*2-.02,-lakeLevel-.34,depth-.01],darkStone,yaw,'stone')
    // Follow the slight point of the peninsula with two low masonry faces.
    for (const s of [-1,1]) {
      const a = p(s*half,.083,s<0 ? .093 : .012), b = p(0,.083,-.623)
      m.quad(a,b,p(0,.083,front),p(s*half,.083,front),tanStone,'stone')
      m.quad([a[0],lakeLevel-.24,a[2]],[b[0],lakeLevel-.24,b[2]],b,a,darkStone,'stone')
    }
  } else {
    for(const u of [-half+.22,0,half-.22]){
      const base=lakeLevel-.28,cap=-.397
      m.box(p(u,(base+cap)/2,front+.025),[.211,cap-base,.205],brown,yaw,'wood')
      if(detail)m.box(p(u,lakeLevel+.23,front+.025),[.216,.122,.21],iron,yaw,'metal')
    }
    m.box(p(0,-0.241,front-0.044),[half*2,0.538,0.103],brown,yaw,'wood')
  }
  if (detail && wood) {
    for (const edge of [-2.48,-0.56]) {
      m.quad(p(edge,top,back),p(edge,0.053,11.66),p(edge,0,11.66),p(edge,0,back),brown,'wood')
    }
    for (let i = 1; i < 18; i++) {
      m.box(p(0,top+0.002,front+depth*i/18),[2*half-0.018,0.012,0.012],brown,yaw,'metal')
    }
  }
}

// The Baqu view shows a curved railing on the inside of a bend. Only the
// short open stretch here is modelled, avoiding the adjacent willow trunks.
function curve(site: View) {
  const {m} = site
  const line: Ring = []
  const at = (i: number): Point => {
    const t = 2*i-8
    return [-306.5+t,-124.89-0.029*(t-1.27)**2]
  }
  for (let i = 0; i <= 8; i++) {
    const [x,z] = at(i)
    line.push([x,z-0.199])
    if (!i) continue
    const [a,b] = at(i-1)
    const top: Quad = [[a,0.117,b],[x,0.117,z],[x,0.117,z-2.34],[a,0.117,b-2.34]]
    if (!m) {
      patch(site,top,0xb4aa97,'paving')
      patch(site,[top[3],top[2],[x,0.009,z-2.81],[a,0.009,b-2.81]],tanStone,'stone')
    } else {
      m.quad([a,lakeLevel-.22,b],[x,lakeLevel-.22,z],top[1],top[0],darkStone,'stone')
      m.beam(top[0],top[1],0.157,0.069,tanStone,'stone')
    }
  }
  rail(site,line,'iron')
}

function fittings(site: View) {
  if (site.zone === 'library') {
    steps(site)
    if(site.m){
      libraryStair(site.m,site.detail)
      terraceTree(site.m,site.detail)
      libraryUpper(site.m,site.detail)
      lakeHedges(site.m,site.detail,shoreHeight)
    }else{
      const add=(q:Quad)=>index(site.sites,q)
      const block=(o:Polygon)=>site.sites.obstacles.push(o)
      stairWalk(add,block)
      upperWalk(add,block)
      hedgeWalk(block)
    }
  }
  if (site.zone === 'quay') {
    const ring=site.sites.data.areas.find(a=>a.id==='r9454822')!.plan[0]
    quay(ring,g=>site.sites.obstacles.push(g),(q,c,s)=>patch(site,q,c,s),site.m,site.detail)
  }
  if (site.zone === 'canal') {
    lookout(site,true)
    lookout(site,false)
    curve(site)
  }
}

function prepare(data: Campus) {
  if (current?.data === data) return current
  const sites: Sites = {data,slopes:data.banks.map(bankStrip),land:{library:[],island:[],canal:[],quay:[]},cells:new Map(),obstacles:[]}
  const lake = data.areas.find(a => a.id === 'r9454822')?.plan
  if (lake && lake.length >= 3) {
    grades(sites)
    fittings({sites,zone:'library',detail:false})
    fittings({sites,zone:'quay',detail:false})
    fittings({sites,zone:'canal',detail:false})
  }
  current = sites
  return sites
}

export function shoreline(m: Model, data: Campus, detail: boolean, zone: Zone): void {
  const sites = prepare(data)
  const land = sites.land[zone]
  if (!land.length) return
  for (const {corners,color,surface} of land) m.quad(...corners,color,surface)
  fittings({sites,zone,detail,m})
}

export function shoreSlopes(data: Campus) {
  return prepare(data).slopes
}

export function shoreBarriers(data: Campus): Polygon[] {
  return prepare(data).obstacles
}
