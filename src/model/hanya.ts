import type { Building, Point, Polygon, Ring } from '../core/types'
import { insideRing } from '../core/geometry'
import { frame, type Model, type Surface } from './api'

// Shared by the wall meshes and pedestrian footprint. Coordinates refer to
// this site alone, in the same campus frame as the long bridge.
const north: Ring = [[-602.23,64.18],[-546.45,64.18],[-546.45,85.72],
  [-540.23,85.72],[-540.23,101.79],[-555.18,101.79],[-555.18,77.8],
  [-589.3,77.8],[-589.3,87.32],[-576.76,87.32],[-576.76,101.93],
  [-589.3,101.93],[-589.3,114.8],[-601.35,114.8],[-601.35,95.63],
  [-607.18,95.63],[-607.18,79.5],[-602.23,79.5]]
const river: Ring = [[-541.75,101.79],[-529.49,101.79],[-518.75,137.46],
  [-518.75,171.14],[-541.75,171.14]]
const approach: Ring = [[-613.1,138.2],[-613.1,132],[-601.34,125.4],[-601.34,137.8],
  [-584.14,137.8],[-584.14,148.4],[-599.3,148.4]]
const forecourt: Ring = [[-591.3,180.6],[-585.2,178],[-541.57,177.93],[-541.57,188.6],
  [-556.5,186.8],[-583.2,185.1]]
const deck=8.34, green=deck+.115, toe=247.23
const stepsStart=-591.9, wallStart=149.27, wallEnd=174.37
const level=(z:number)=>green-(green-.44)*(z-209)/(toe-209)
const circle = (x:number,z:number,r:number,n:number): Ring =>
  Array.from({length:n},(_,i)=>[x+r*Math.cos(2*Math.PI*i/n),z+r*Math.sin(2*Math.PI*i/n)])

const high=16.5, studio=12.85, soffit=6.79
function gardenPlan(detail:boolean){
  // Two rows of circular openings run through both the structural fascia
  // and the planted surface. A view from below sees actual sky.
  const outline: Ring=[[-545.7,101.79],[-529.49,101.79],[-518.75,137.46],
    [-518.75,209],[-541.75,209],[-541.75,178.03],[-584.43,178.03],
    [-584.43,144.02],[-545.7,144.02]]
  const holes: Ring[]=[]
  for (const x of [-551.7,-544.99]) for (let i=0;i<4;i++) {
    const z=148.48+7.49*i
    holes.push(circle(x,z,2.59,detail ? 22:8))
  }
  return {outline,holes}
}

/** Replace the single filled OSM outline with walls, piers and retaining
 * edges. The roof terrace ends at a handrail before the low passage starts.
 * This keeps the open crossing and roof disjoint on a single height map. */
export function hanyaBarriers(): Polygon[] {
  const shapes: Polygon[] = [[north],[river]]
  const wall=(x0:number,x1:number,z0:number,z1:number) =>
    shapes.push([[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]])
  wall(-601.35,-574.18,114.8,138.03)
  wall(-577.9,-573.46,110.72,115.34)
  wall(-574.18,-568.25,119.36,131.67) // external flight to the enclosed studio
  wall(-584.43,-555.14,149.14,178.03)
  wall(-584.67,-584.3,wallStart,wallEnd)
  for (const z of [wallStart,wallEnd-.16]) wall(stepsStart+.54,-584.5,z,z+.16)
  for (let i=0;i<=5;i++) {
    const z=102.15+8.29*i
    wall(-545.5,-544.67,z-.36,z+.36)
  }
  for (let i=0;i<4;i++) shapes.push([circle(-548.36,145.14+i*7.51,1.37,12)])
  for (let i=0;i<=6;i++) {
    const z=180.61+5.4*i
    wall(-516.65,-516.48,z,z+.18)
  }
  wall(-518.89,-517.32,214.09,216.53)
  wall(-541.75,-518.75,178.82,179.08)
  wall(-541.75,-541.56,178.82,228.28)
  wall(-541.75,-536.14,228.12,228.28)
  wall(-536.26,-536.01,209,toe+.39)
  wall(-518.96,-518.75,178.82,toe+.39)
  wall(-535.88,-522.05,210.05,211)
  // Short runs of raised lettering leave the stair on the east unobstructed.
  wall(-535.45,-521.98,223.48,223.64)
  wall(-530.32,-521.86,235.79,235.95)
  wall(-532.33,-525.75,242.56,242.72)
  return shapes
}

/** Elevation of outdoor walking surfaces, evaluated after barrier checks.
 * Use the same incline in both detail modes to avoid jumps at LOD changes. */
export function hanyaHeight(x:number,z:number): number | undefined {
  if (x< -613.1 || x> -515.45 || z<64.18 || z>toe+.78) return
  if (z>=178.82 && x>=-541.75 && x<=-518.75) {
    if (z<=209 || (x<=-536.14 && z<=228.28)) return green
    if (x>=-536.14) {
      if (z<=toe) {
        const tread=x>=-521.37 && x<=-519.02 ? .105*Math.min(1,z-209,toe-z):0
        return level(z)+tread
      }
      return .44-.36*(z-toe)/.78
    }
  }
  if (x>=stepsStart && x<=-584.5 && z>=wallStart && z<=wallEnd) {
    return Math.min(.56,.11+(x-stepsStart)*.42)
  }
  if ((z<=138.03 && x>=-601.35 && x<=-541.75) ||
      (z<=178.82 && z>=138.03 && x>=-584.43 && x<=-518.75) ||
      (z>=147 && z<=174.54 && x>=-594.3 && x<=stepsStart) ||
      (z>=173.4 && z<=219.92 && x>=-518.75)) return .11
  if (insideRing([x,z],forecourt) || insideRing([x,z],approach)) return .095
}

/**
 * Hanya Building, Arts College. The building faces a bend in the west road.
 * Layout stations use campus metres directly. North is decreasing Z.
 * The green roof spans a real passage between the gallery and river wing.
 * See docs/HANYA.md for source views and the inferred parts of the model.
 */
export function hanya(m: Model, b: Building, detail: boolean) {
  const tile=0xe6dfd2, cream=0xf1eadb, rough=0xd2bda5, coping=0xb3aa9b, paving=0xcebfac
  const roof=0xaaa393, grass=0x82994b, lawn=0x79954c, leaf=0x54793e
  const glass=0x718e9c, glassDeep=0x466173, jamb=0x4c626c, frameMetal=0xb6bdba
  const portal=0x555451, ink=0x443f39
  const block = (x0:number,x1:number,z0:number,z1:number,low:number,top:number,
                 color:number,surface:Surface='mosaic') =>
    m.box([(x0+x1)/2,(low+top)/2,(z0+z1)/2],[x1-x0,top-low,z1-z0],color,0,surface)
  const path = (a:Point,c:Point,width:number,y:number,color:number,surface:Surface='paving') => {
    const dx=c[0]-a[0], dz=c[1]-a[1], r=width*.5/Math.hypot(dx,dz)
    const e=dz*r, n=-dx*r
    m.quad([a[0]-e,y,a[1]-n],[c[0]-e,y,c[1]-n],
      [c[0]+e,y,c[1]+n],[a[0]+e,y,a[1]+n],color,surface)
  }

  // Sections run from the viewer's left to right. Curtain mullions are
  // set proud of the glazing, including on the oblique river frontage.
  const face=(a:Point,c:Point) => {
    const w=Math.hypot(c[0]-a[0],c[1]-a[1])
    const yaw=Math.atan2(a[1]-c[1],c[0]-a[0])
    const {p}=frame(a,yaw)
    const rect=(x:number,u:number,y:number,t:number,d:number,color:number,s:Surface='metal')=>
      m.quad(p(x,y,d),p(u,y,d),p(u,t,d),p(x,t,d),color,s)
    const post=(x:number,y:number,t:number,d:number,r:number,col:number) =>
      m.box(p(x,(y+t)/2,d),[r,t-y,r],col,yaw,'metal')
    const light=(x:number,u:number,y:number,t:number,panes:number,
                 color:number=glass,lit=false,depth=.036) => {
      rect(x,u,y,t,depth,color,lit ? 'lit':'glass')
      if (!detail) {
        if (panes>=6) for (let i=1;i<panes;i+=panes===6 || panes===8 ? 2:1) {
          const u0=x+(u-x)*i/panes
          rect(u0-.055,u0+.055,y,t,depth+.049,frameMetal)
        }
        return
      }
      for (let i=0;i<=panes;i++) post(x+(u-x)*i/panes,y,t,depth+.047,.078,jamb)
      for (const k of [y,t-.048,y+(t-y)*.72]) rect(x,u,k,k+.054,depth+.084,jamb)
      if (t-y>4.2) {
        for (const f of [.26,.44,.86]) {
          const h=y+(t-y)*f
          rect(x,u,h,h+.064,depth+.085,jamb)
        }
      }
    }
    const windows=(levels:number,bays:number,pitch:number,sill:number,h:number,
                   ratio:number,panes:number,color:number=glass) => {
      for (let i=0;i<bays;i++) for (let j=0;j<levels;j++) {
        const x=(i+(1-ratio)*.5)*w/bays,y=j*pitch+sill
        light(x,x+ratio*w/bays,y,y+h,panes,color,(i+2*j)%7===1)
      }
    }
    return {p,w,rect,light,post,windows}
  }

  m.prism(b.plan,0,.105,paving,'paving')
  // Two paved approaches, one from the road by the west studios, the
  // other beside the gallery windows leading through to the river.
  m.prism([approach],0,.093,paving,'paving')
  m.prism([forecourt],0,.089,0xd4c7b5,'paving')
  path([-585,139.23],[-551.8,139.23],2.38,.132,0xded0bc)
  path([-593.1,147],[-593.1,174.54],2.4,.106,0xd8cab6)
  path([-586,182.12],[-546,181.2],3.8,.112,0xe2d6c4)
  path([-546.8,181.36],[-539,175.6],4,.114,0xe2d6c4)

  // The taller northern wings form a court, with a second small light
  // well between the short studio spur and the three-storey west wing.
  m.prism([north],.09,high-.23,tile,'mosaic')
  m.prism([north],high-.14,.14,roof,'roof')
  if (detail) {
    for (let i=0;i<north.length;i++) {
      const [a,c]=north[i], [x,z]=north[(i+1)%north.length]
      m.beam([a,high+.10,c],[x,high+.10,z],.29,.38,cream)
    }
  }
  face([-546.45,64.18],[-600.2,64.18]).windows(4,9,3.94,1.1,2.21,.68,3)
  face([-546.45,84.1],[-546.45,69.1]).windows(4,3,3.94,.98,2.41,.65,3)
  face([-540.23,101.79],[-540.23,85.72]).windows(4,5,3.94,1.3,1.93,.33,1)
  face([-602.23,64.18],[-602.23,79.5]).windows(4,3,3.94,1.06,2.26,.65,3)
  face([-607.18,81.1],[-607.18,94]).windows(4,2,3.94,.6,2.91,.81,4)
  face([-601.35,95.63],[-601.35,114.8]).windows(4,2,3.94,.56,2.81,.84,6)
  face([-576.76,101.93],[-576.76,87.32]).windows(4,3,3.94,1.03,2.05,.55,2)
  face([-589.3,114.7],[-589.3,102.1]).windows(4,2,3.94,.79,2.75,.81,4)
  const stairWall=face([-555.18,78.1],[-555.18,101.34])
  stairWall.light(.4,22.6,.55,15.61,13,0x5b7485)
  for (const y of [3.63,7.57,11.51]) stairWall.rect(.36,22.67,y,y+.54,.166,0x8799a2)
  const court=face([-589.3,77.8],[-555.18,77.8])
  for (let i=0;i<4;i++) {
    const y=.15+3.94*i
    if (i) {
      block(-589.3,-555.18,77.66,80.04,y-.42,y,tile)
      block(-589.3,-555.18,79.94,80.05,y+.94,y+1.02,frameMetal,'metal')
      if (detail) for (let j=0;j<=31;j++) court.post(j*1.1,y,y+.96,2.18,.052,jamb)
    }
    for (let j=0;j<4;j++) {
      const x=j*8.5
      court.rect(x+.46,x+1.58,y,y+2.58,.054,j%2 ? 0x9f724f:0x815741,'wood')
      court.light(x+2.36,x+7.98,y+.87,y+2.72,4,glass,i===2)
    }
  }

  block(-601.35,-574.18,114.8,138.03,.08,studio,tile)
  block(-601.35,-574.18,114.8,138.03,studio,studio+.11,roof,'roof')
  const south=face([-601.35,138.03],[-574.18,138.03])
  south.windows(3,2,4.1,.47,3.12,.877,8,0x809aa5)
  face([-601.35,114.8],[-601.35,138.03]).windows(3,3,4.1,.54,3.07,.826,5)
  face([-574.18,138.03],[-574.18,115]).windows(3,3,4.1,.72,2.85,.78,5)
  if (detail) for (let k=0;k<3;k++) for (const x of [1,14.64]) {
    const y=.47+k*4.1
    for (const d of [.2,.91]) m.beam(south.p(x,y+d,.25),south.p(x+11.59,y+d,.25),.06,.062,frameMetal)
    for (let i=0;i<20;i++) south.post(x+i*.61,y,y+.92,.25,.041,frameMetal)
    if (k) for (const u of [x+1.13,x+10.5]) {
      m.box(south.p(u,y-.28,.38),[.97,.55,.54],0xe7e5df,0,'metal')
      south.rect(u-.3,u+.34,y-.48,y-.1,.68,0x8d9591)
    }
  }

  // Three open bridges meet a slender marker tower, identifiable above
  // the lower studio roof in the college's west-side photograph.
  block(-577.9,-573.46,110.72,115.34,.12,20.8,tile)
  for (const x of [-577.9,-574.31]) block(x,x+.85,110.72,115.34,20.8,24.67,tile)
  block(-577.9,-573.46,110.72,115.34,24.67,25.41,cream)
  block(-577.9,-573.46,110.72,115.34,25.41,25.56,coping,'metal')
  block(-575.9,-575.53,111.8,114.22,9.24,24.73,0x737772,'metal')
  for (const y of [8.06,12,15.95]) {
    block(-579.55,-577.51,101.85,114.98,y-.34,y,0x667379,'metal')
    for (const x of [-579.5,-577.56]) {
      m.beam([x,y+.97,101.87],[x,y+.97,114.83],.083,.069,frameMetal)
      if (detail) for (let i=0;i<13;i++) {
        block(x-.028,x+.028,102+i,102.054+i,y,y+.97,frameMetal,'metal')
      }
    }
  }
  // Broad split stair on the courtyard side of the studio block.
  block(-574.03,-573.58,119.85,131.66,.1,4.25,rough,'stone')
  for (let j=0;j<2;j++) {
    const y=.175+2.04*j, z=131.45-j*5.64
    m.beam([-570.98,y,z],[-570.98,y+2.04,z-4.53],5.3,.36,cream)
    block(-573.65,-568.31,z-5.66,z-4.46,y+1.77,y+2.04,cream)
    for (const x of [-573.59,-568.37]) {
      m.beam([x,y+.51,z],[x,y+2.55,z-4.53],.23,1.12,tile)
      m.beam([x,y+1.11,z],[x,y+3.15,z-4.53],.083,.084,jamb)
    }
    if (detail) for (let i=1;i<=13;i++) {
      block(-573.58,-568.38,z-4.53*i/13,z-4.53*(i-1)/13,y+2.04*i/13-.10,y+2.04*i/13+.08,cream,'stone')
    }
  }

  // The low gallery, two-storey riverside strip and the solid wall below
  // the roof garden have distinct footprints. Leave the cross passage open.
  block(-584.43,-555.14,149.14,178.03,.1,soffit+.015,tile)
  block(-584.43,-580.18,138.03,144.02,soffit,deck,tile)
  m.prism([river],.10,soffit-.075,tile,'mosaic')
  block(-541.75,-518.75,178.82,209,.08,soffit+.03,rough,'stone')
  const frontage=face([-584.43,178.03],[-555.14,178.03])
  frontage.light(.68,13.04,.52,6.53,10,0x506779,true)
  frontage.light(16.21,28.55,.52,6.53,10,0x556f7a,true)
  frontage.light(13.25,16.04,.12,6.66,2,0x334658)
  block(-571.27,-568.31,178.07,178.9,6.33,6.85,cream)
  const riverfront=face([-518.75,171.14],[-518.75,137.46])
  riverfront.windows(2,2,3.29,.53,2.42,.932,11,0x829fa9)
  face([-518.75,137.46],[-529.49,101.79]).windows(2,3,3.29,.54,2.37,.864,7,0x87a1aa)
  face([-555.14,149.14],[-584.43,149.14]).windows(2,4,3.27,1.23,1.29,.35,2)
  face([-541.75,102.2],[-541.75,144.6]).windows(2,4,3.25,.42,2.63,.923,5)
  for (let i=0;i<=5;i++) {
    const z=102.15+8.29*i
    block(-545.5,-544.67,z-.36,z+.36,.074,soffit+.02,tile)
    if (detail && i<5) {
      block(-545.3,-541.74,z,z+8.3,3.11,3.46,tile)
      m.beam([-545.1,4.46,z],[-545.1,4.46,z+8.3],.064,.064,frameMetal)
      for (let j=0;j<11;j++) block(-545.13,-545.07,z+j*.754,z+j*.754+.053,3.46,4.47,frameMetal,'metal')
    }
  }
  const {outline,holes}=gardenPlan(detail)
  m.prism([outline,...holes],soffit,deck-soffit,cream,'mosaic')
  m.prism([outline,...holes],deck,.115,grass,'plaster')
  for (let i=0;i<4;i++) {
    const z=145.14+i*7.51
    block(-548.76,-547.96,z-.41,z+.41,.087,soffit+.04,tile)
    if (detail) {
      m.cylinder([-548.36,.219,z],1.37,.215,coping,'stone',1.32,12)
      m.cylinder([-548.36,.36,z],1.09,.113,rough,'stone',1.05,12)
    }
  }
  // Pale round rooflights over the enclosed gallery, distinct from the
  // open passage's sky holes. Their glazing is inferred from the west view.
  for (const z of [155.03,167.18]) {
    m.prism([circle(-574.42,z,4.62,detail ? 24:8)],green-.018,.33,cream,'mosaic')
    m.prism([circle(-574.42,z,4.31,detail ? 24:8)],green+.31,.045,0xafc1c4,'glass')
    if (detail) for (let i=0;i<6;i++) {
      const dx=4.32*Math.cos(Math.PI*i/6),dz=4.32*Math.sin(Math.PI*i/6)
      m.beam([-574.42-dx,green+.365,z-dz],[-574.42+dx,green+.365,z+dz],.056,.046,frameMetal)
    }
  }
  const walks: [Point,Point][]=[
    [[-583.73,145.04],[-556.14,153.43]], [[-583.6,176.92],[-556.14,174.56]],
    [[-556.14,153.43],[-555.93,174.56]], [[-555.93,174.56],[-533.08,174.86]],
    [[-540.73,143.94],[-526.47,116.4]], [[-540.73,143.94],[-520.6,139.58]],
    [[-540.73,143.94],[-533.08,174.86]], [[-533.08,174.86],[-520.6,139.58]],
    [[-533.08,174.86],[-520.2,209]], [[-533.08,174.86],[-538.8,209]],
    [[-538.8,208.92],[-538.8,226]]
  ]
  walks.forEach(([a,c],i)=>path(a,c,1.03,green+.022+.003*i,0xd9ceba))
  for (let i=0;i<outline.length;i++) {
    if (i===3 || (!detail && i>2)) continue
    const [x,z]=outline[i], [u,v]=outline[(i+1)%outline.length]
    m.beam([x,green+.11,z],[u,green+.11,v],.2,.34,cream)
  }
  // Simulation limit: leave the roof north of this rail to the birds.
  // At street level this same horizontal area contains the open crossing.
  m.beam([-541.67,green+1.09,178.94],[-518.89,green+1.09,178.94],.1,.1,jamb)
  for (let i=0;i<=(detail ? 16:4);i++) {
    const x=-541.67+i*22.78/(detail ? 16:4)
    block(x-.05,x+.05,178.89,178.99,green,green+1.09,jamb,'metal')
  }
  if (detail) {
    for (const y of [.39,.76]) {
      m.beam([-541.67,green+y,178.94],[-518.89,green+y,178.94],.036,.045,frameMetal)
    }
    for (const hole of holes) for (let i=0;i<hole.length;i++) {
      const [x,z]=hole[i], [u,v]=hole[(i+1)%hole.length]
      m.beam([x,green+.11,z],[u,green+.11,v],.13,.31,cream)
    }
  }

  // The west-facing exhibition panels look across the raised lawn toward
  // the approach from the road. The court opens between this and the studio.
  block(-584.67,-584.3,wallStart,wallEnd,.1,7.56,0xcbbfaa,'stone')
  block(stepsStart+1.055,-584.61,wallStart,wallEnd,.02,.56,lawn,'plaster')
  for (const z of [wallStart,wallEnd-.16]) block(stepsStart+.54,-584.5,z,z+.16,.03,.64,cream,'stone')
  for (let j=0;j<3;j++) {
    block(stepsStart+j*.36,stepsStart+(j+1)*.36,wallStart,wallEnd,.02,.25+.15*j,cream,'stone')
  }
  if (detail) {
    const panels=face([-584.67,wallStart],[-584.67,wallEnd])
    const hues=[0x77aec5,0xc5cfcf,0xf0dbbd,0x9cbbbd,0x88a1bc,0xc37c68]
    panels.light(18.54,22.27,.63,6.7,3,glassDeep)
    panels.post(22.45,.47,7.6,.14,.28,portal)
    for (let i=0;i<5;i++) {
      panels.post(1.64+4.18*i,.47,7.6,.14,.28,portal)
      for (let j=0;j<4;j++) for (let k=0;k<(i===4 ? 1:3);k++) {
        const x=i===4 ? 22.88:1.99+i*4.18+k*1.25, y=1.04+j*1.46
        panels.rect(x,x+.89,y,y+1.09,.115,0xf3f1e9)
        panels.rect(x+.056,x+.83,y+.14,y+.995,.15,hues[(i*3+j*7+k)%6])
      }
    }
    block(-574.38,-568.29,119.36,120.52,3.98,4.22,tile)
    // Fine square tiling around the art gallery contrasts with the rough
    // buff stone on the college entrance wall across the path.
    m.sign('美术馆',[-580.34,7.42,178.103],4.05,1.11,0,ink)
    m.sign('ART GALLERY',[-574.59,7.34,178.105],6.1,.71,0,ink)
    const entry=face([-541.75,178.82],[-541.75,209])
    m.sign('四川大学艺术学院',entry.p(6.66,6.09,.17),9.18,1.33,-Math.PI/2,ink)
    m.sign('Arts College of Sichuan University',entry.p(6.66,5.13,.171),
      9.29,.47,-Math.PI/2,ink,'sans-serif')
    entry.light(24.4,28.02,.24,1.2,3,glassDeep)
    for (let i=0;i<15;i++) {
      const x=i*2.03+.41, length=.38+.42*(1+Math.sin(i*7.58))
      entry.rect(x,x+.16,green-length,green+.15,.119,leaf,'plaster')
    }
    const under=face([-541.68,171.14],[-519,171.14])
    under.light(2.15,10.38,.14,4.82,6,glassDeep,true)
    under.light(14.35,20.64,.14,3.32,4,glass)
    face([-519.35,178.82],[-541.7,178.82]).light(17.49,20.31,.14,2.8,2,glassDeep)
    for (const z of [172.76,175.95]) {
      m.beam([-541.75,6.52,z],[-518.75,6.52,z],.36,.57,tile)
    }
    for (let i=0;i<8;i++) {
      const x=-540.99+3.03*i
      block(x-.19,x+.19,171.14,178.82,6.42,6.79,tile)
    }
  }
  // The modest timber awning on the water side runs below the garden.
  block(-518.83,-516.25,180.24,213.84,3.09,3.34,0xac8057,'wood')
  block(-518.89,-517.32,214.09,216.53,.07,6.78,rough,'stone')
  for (let i=0;i<=6;i++) {
    const z=180.61+5.4*i
    block(-516.65,-516.48,z,z+.18,.045,3.14,0x71604c,'wood')
  }
  block(-518.76,-515.45,173.4,219.92,0,.106,paving,'paving')
  if (detail) {
    face([-518.75,213.63],[-518.75,180.34]).windows(1,4,3,.31,2.73,.94,5,glassDeep)
    for (let i=0;i<52;i++) {
      const z=180.41+i*.65
      block(-518.78,-516.15,z,z+.093,3.34,3.44,0x946648,'wood')
    }
  }

  // The narrow spur stands higher than the adjoining planted incline.
  // Its independent retaining wall follows the western step in the outline.
  block(-541.75,-536.14,209,228.28,.08,deck,rough,'stone')
  block(-541.75,-536.14,209,228.28,deck,green,lawn,'plaster')
  m.beam([-541.75,green+.11,209],[-541.75,green+.11,228.28],.2,.34,cream)
  m.beam([-541.75,green+.11,228.28],[-536.14,green+.11,228.28],.2,.34,cream)
  m.beam([-536.14,green+.11,228.28],[-536.14,green+.11,209],.2,.34,cream)
  const slope=(x0:number,x1:number,a:number,c:number,col:number,dy=0) =>
    m.quad([x0,level(c)+dy,c],[x1,level(c)+dy,c],
      [x1,level(a)+dy,a],[x0,level(a)+dy,a],col,'plaster')
  const gable=face([-536.14,toe],[-518.75,toe])
  gable.rect(0,gable.w,.08,.44,0,rough,'stone')
  block(-536.14,-518.75,toe,toe+.39,.08,.32,cream,'paving')
  block(-536.14,-518.75,toe+.39,toe+.78,.08,.2,cream,'paving')
  for (const x of [-536.14,-518.96]) block(x,x+.21,toe,toe+.39,.08,.52,cream,'stone')
  m.quad([-518.75,.08,toe],[-518.75,.08,209],[-518.75,green,209],
    [-518.75,.44,toe],rough,'stone')
  m.quad([-536.14,.08,228.28],[-536.14,.08,toe],[-536.14,.44,toe],
    [-536.14,level(228.28),228.28],rough,'stone')
  slope(-536.14,-518.75,209,toe,lawn)
  m.beam([-536.14,green+.18,209],[-536.14,.62,toe],.25,.57,rough,'stone')
  m.beam([-518.84,green+.13,209],[-518.84,.57,toe],.24,.39,cream)
  block(-535.88,-524.11,210.05,211,level(211),level(210)+.92,leaf,'plaster')
  block(-523.96,-522.05,210.2,210.67,level(210),level(210)+1.98,cream)
  if (detail) {
    for (let j=0;j<46;j++) {
      const a=209+(toe-209)*j/46, c=209+(toe-209)*(j+1)/46
      block(-521.37,-519.02,a,c+.007,level(c)-.12,level(a)+.044,0xc4bcab,'paving')
      if (j%6===1) block(-521.52,-521.39,c-.11,c+.03,level(c),level(c)+.44,cream)
    }
    for (let j=0;j<9;j++) {
      const z=211+j*4.11, x=-535.9
      block(x,-521.52,z,z+.157,level(z)-.05,level(z)+.15,0xc3ba9e,'stone')
      if (j%2) slope(x,-521.41,z+.18,z+2.68,0x849e51,.018)
    }
    for (let i=0;i<7;i++) for (let j=0;j<6;j++) {
      const x=-523.78+.245*i, y=level(210)+.4+.232*j
      m.quad([x,y,210.69],[x+.07,y,210.69],[x+.07,y+.07,210.69],[x,y+.07,210.69],portal,'metal')
    }
    const letters=(text:string,x:number,z:number,w:number,h:number) => {
      m.sign(text,[x,level(z)+h*.37+.032,z],w,h,0,0xf8f7ef,'sans-serif')
    }
    letters('COLLEGE',-531.55,223.56,7.79,1.77)
    letters('of',-527.08,223.56,.91,.78)
    letters('ARTS',-524.27,223.56,4.56,1.77)
    letters('SICHUAN UNIVERSITY',-526.09,235.87,8.46,.97)
    letters('四川大学艺术学院',-529.04,242.64,6.58,1.02)
  } else {
    slope(-521.37,-519.02,209,toe,0xcfc5b2,.049)
    m.sign('COLLEGE of ARTS',[-528.05,level(223.56)+.64,223.56],14.54,1.66,0,0xf8f7ef,'sans-serif')
  }
}

/** The two-storey gallery has daylight openings and a walk below the garden. */
export function hanyaVolumes(add:(p:Polygon,bottom:number,top:number)=>void){
  const [wing,strip,west,corner,stair,wall]=hanyaBarriers()
  add(wing,0,high)
  for(const shape of [west,corner,stair])add(shape,0,studio)
  for(const shape of [strip,wall])add(shape,0,soffit)
  const {outline,holes}=gardenPlan(true)
  add([outline,...holes],soffit,green)
  add([[[-541.75,178.82],[-518.75,178.82],[-518.75,209],[-541.75,209]]],0,soffit)
  for(let i=0;i<4;i++)add([circle(-548.36,145.14+i*7.51,.62,8)],0,soffit)
}
