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
  land: Record<Zone, Patch[]>
  cells: Map<number, Triangle[]>
  obstacles: Polygon[]
}
type View = { sites: Sites, zone: Zone, m?: Model, detail: boolean }
type Section = [waterVertex: number, inlandX: number, inlandZ: number, rise: number]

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
    const u = (px * (c[2] - a[2]) - pz * (c[0] - a[0])) / determinant
    if (u < -1e-6 || u > 1.000001) continue
    const v = ((b[0] - a[0]) * pz - (b[2] - a[2]) * px) / determinant
    if (v < -1e-6 || u + v > 1.000001) continue
    height = Math.max(height ?? 0, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v)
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

function sample(ring: Ring, i: number) {
  const k = Math.floor(i)
  return between(ring[k % ring.length], ring[(k+1) % ring.length], i-k)
}

/** A narrow strip of exposed earth follows the real OSM shoreline. No patch
 * goes below the normal water level. The top contour runs inland to
 * the edge of the existing paths. Fractional indices stop short of the bridge. */
function bank(site: View, ring: Ring, controls: Section[], seed: number) {
  const slices: { edge: Point, end: Point, high: number, along: number }[] = []
  let along = 0
  for (let i = 1; i < controls.length; i++) {
    const [from,x0,z0,h0] = controls[i-1], [to,x1,z1,h1] = controls[i]
    const route = [sample(ring,from)]
    for (let j = Math.floor(from) + 1; j < to; j++) route.push(sample(ring,j))
    route.push(sample(ring,to))
    const span = route.slice(1).reduce((sum,v,j) => sum + length(route[j],v),0)
    let run = 0
    for (let j = 1; j < route.length; j++) {
      const a = route[j-1], b = route[j], step = length(a,b)
      const count = Math.ceil(step / 5.8)
      for (let k = 0; k < count; k++) {
        const t = (run + step * k / count) / span
        slices.push({edge: between(a,b,k/count), end: between([x0,z0],[x1,z1],t),
          high: mix(h0,h1,t), along: along + run + step * k / count})
      }
      run += step
    }
    along += span
    if (i === controls.length - 1) slices.push({edge: route[route.length - 1],end: [x1,z1],high:h1,along})
  }

  const colors = [0x615b47,0x857653,0x7c8547,0x858e46,0x88a957,0x8db160,0x89ad64,0x85aa6a,0x84ab6c]
  let previous: Vec[] | undefined
  for (const {edge,end,high,along: s} of slices) {
    const span = length(edge,end)
    const j = Math.sin(s * 0.193 + seed)
    const wave = 0.6 * j + 0.4 * Math.sin(0.398 * s + 0.7 * seed)
    const height = high * (1 + wave * 0.127)
    const point = (t: number,h: number) => vertex(between(edge,end,t),h)
    const crest = 0.525 + wave * 0.055
    const row = [
      point(-(.357+.059*j)/span,lakeLevel+.016),
      point(-(.259+.051*j)/span,lakeLevel+.43+wave*.086),
      point(-(.121+.037*j)/span,-.32+wave*.119),
      point(0,0.021), point(0.086,0.022+height*0.073),
      point(0.245,0.022+height*0.497), point(crest,0.023+height),
      point(0.742,0.022+height*0.729), point(0.877,0.019+height*0.232),
      point(1,0.004)
    ]
    if (previous) for (let k = 0; k < row.length-1; k++) {
      const corners: Quad = [previous[k],row[k],row[k+1],previous[k+1]]
      patch(site,corners,colors[k],k>=2 ? 'grass' : 'plaster',k>=3)
    }
    previous = row
  }
}

// Station numbers refer to the exterior of Mingyuan Lake and its two inner
// rings in data/layout.json. The inland points follow the paths and treelines.
function grades(sites: Sites, lake: Polygon) {
  const zone = (zone: Zone): View => ({sites, zone, detail:false})
  const [outer,slender,bridge] = lake
  const library = zone('library')
  bank(library,outer,[
    [190,-134.69,143.65,0], [192,-143.61,139.75,.14],
    [195,-156.9,139.05,.20], [198,-175.3,133.12,.37],
    [199,-182.71,131.98,.42], [201,-192.78,113.73,.97],
    [204,-194.42,101.12,1.19], [207,-197.64,93.97,1.13],
    [210,-201.2,84.4,.98], [212,-204.4,76.27,1.12],
    [216,-207.46,50.5,1.04], [220,-198.84,23.85,.83],
    [223,-190.05,12.34,.8], [226,-178.05,4.06,.94],
    [230,-165.44,-3.79,.83], [233,-157.38,-4.05,.72],
    [234,-154.27,-4.41,.69], [236,-145.65,-4.62,.65],
    [239,-127.44,-5.21,.42], [242,-123.52,-12.78,0]
  ],1)
  const island = zone('island')
  // Long bridge is 27.6 m across; keep both approaches and the transverse
  // crossings completely clear of the island slopes.
  bank(island,bridge,[
    [16.93,-282.42,208.1,0], [18,-283.11,190.13,.45],
    [20,-282.34,183.74,.62], [22,-281.85,179.79,.71],
    [23,-279.18,178.81,.74], [26,-261.58,183.43,.94],
    [28,-245.11,193.14,.58], [30.34,-242.72,197.79,0]
  ],3)
  bank(island,bridge,[
    [8.95,-221.68,224.62,0], [9,-223.07,225.45,.071], [10,-230.6,226.66,.18],
    [12,-245.88,231.38,.26], [14,-264.6,237.25,.17],
    [15.56,-269.38,236.68,0]
  ],4)
  bank(island,slender,[
    [11,-365.42,99.4,0], [13,-365.94,113.7,.29],
    [15,-359.41,137.54,.62], [17,-341.59,160.14,1.04],
    [19,-334.31,172.43,.85], [21,-332.14,183.29,.69],
    [24,-333.95,198.11,.09], [25,-337.81,185.87,.29], [26,-338.47,174.09,.71],
    [29,-351.52,155.80,.63], [31,-366.7,134.87,.32],
    [33,-367.73,104.1,0]
  ],8)
  // The mapped trail approaches through a 3.8 m opening in the north rail.
  // Stay outside the deck, tapering to the existing footpath's height.
  const lip = bridgeFrame.p
  patch(island,[lip(-290.68,.179,-13.8),lip(-287.12,.179,-13.8),
    lip(-287.41,.079,-15.14),lip(-290.51,.079,-15.14)],0xc6b8a6,'paving')
  const canal = zone('canal')
  bank(canal,outer,[
    [15,-133.77,-49.38,0], [17,-154.11,-64.22,.54],
    [21,-200.59,-70.71,.87], [25,-228.62,-86.52,.71],
    [27,-237.43,-100.43,.83], [30,-249.34,-121.72,0]
  ],11)
  bank(canal,outer,[
    [44,-309.12,-146.43,0], [46,-311.06,-170.32,.45],
    [49,-332.61,-175.68,.58], [51,-336.88,-179.11,.35],
    [54,-332.24,-181.87,.24], [57,-326.57,-183.04,0]
  ],13)
  bank(canal,outer,[
    [61,-337.05,-208.06,0], [64,-369.15,-230.44,.46],
    [67,-399.38,-231.76,.75], [69,-417.69,-223.74,0]
  ],16)
  bank(canal,outer,[
    [72,-427.32,-216.62,0], [73,-446.32,-202.98,.3],
    [75,-464.52,-184.51,.28], [79,-481.43,-159.14,0]
  ],17)
  bank(canal,outer,[
    [87,-492.74,-118.47,0], [91,-484.72,-91.66,.58],
    [95,-465.37,-57.14,.77], [98,-446.93,-24.11,.84],
    [100,-447.47,-14.79,.67], [102,-445.43,-2.74,0]
  ],21)
  bank(canal,outer,[
    [106,-439.01,32.98,0], [109,-422.12,38.56,.39],
    [113,-388.44,31.74,.71], [116,-380.98,37.12,.48],
    [118,-378.62,50.52,0]
  ],22)
  bank(canal,outer,[
    [122,-370.77,62.23,0], [125,-384.64,77.6,.51],
    [128,-387.55,88.85,.31], [130,-390.66,91.17,0]
  ],26)
  bank(canal,outer,[
    [144,-450.57,82.45,0], [147,-442.44,109.32,.53],
    [149,-428.91,146.1,.77], [151,-416.28,171.53,.74],
    [153,-411.63,209.21,.33], [154,-402.65,217.3,0]
  ],30)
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
    m.beam(vertex(a,-.154),vertex(b,-.154),.25,.414,0x7c7869,'stone')
    if (!detail) continue
    const n = Math.ceil(length(a,b)/1.58)
    for (let j = 0; j < n; j++) {
      const left = between(a,b,(j+.008)/n), right = between(a,b,(j+.992)/n)
      m.beam(vertex(left,.059),vertex(right,.059),.28,.054,j%3 ? 0xaea188 : 0x9d9687,'stone')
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
  if (site.zone === 'library') steps(site)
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
  const sites: Sites = {data,land:{library:[],island:[],canal:[],quay:[]},cells:new Map(),obstacles:[]}
  const lake = data.areas.find(a => a.id === 'r9454822')?.plan
  if (lake && lake.length >= 3) {
    grades(sites,lake)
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

export function shoreBarriers(data: Campus): Polygon[] {
  return prepare(data).obstacles
}
