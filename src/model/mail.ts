import type { Building, Point, Polygon, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

const parcel='w950228545',post='w950230939',lodge='w599652893'
const sides=[-1,1]
const iron=0x293237,aluminium=0xdeddd4,stone=0xaaa59b
const glass=[0x7e979e,0x6a8990,0x87a0a4,0x78969d,0x7a949d,0x6c8997,0x87a19d]

export function isMailSite(b:Building){return b.id===parcel||b.id===post||b.id===lodge}

// Always face outwards, including along the two returns in the postal yard.
// The primary wall is the long north-facing segment at the two mail sites
// and the short southern edge of the lodge. No ring starting index is assumed.
function axis(center:Point,yaw:number,w:number){return {...frame(center,yaw),yaw,w}}
type Axis=ReturnType<typeof axis>
function survey(b:Building){
  const r=b.plan[0]
  const area=r.reduce((a,[x,z],i)=>{
    const [u,v]=r[(i+1)%r.length]
    return a+x*v-z*u
  },0)
  const ring=area>0?r.slice().reverse():r
  const walls=ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    return axis([(x+u)/2,(z+v)/2],Math.atan2(z-v,u-x),Math.hypot(x-u,z-v))
  })
  const side=b.id===lodge?1:-1
  const face=walls.filter(f=>side*Math.cos(f.yaw)>.84).sort((a,b)=>b.w-a.w)[0]
  return {walls,face}
}

/** Keep the surveyed plinth, eaves and the entire public front unchanged.
 * Both rear walls lie on or past the OSM campus line. Recess the heads of
 * the two back corners so even their sills stay over the original footprint. */
function mailBody(b:Building){
  const f=survey(b).face
  const shell=b.plan.map(r=>r.map(point=>{
    const [u,v]=f.local(point)
    if(v>-.5)return point
    return f.q(u-(b.id===parcel?Math.sign(u)*.232:0),v+.247)
  }))
  return {shell,...survey({...b,plan:shell})}
}

function facade(m:Model,f:Axis){
  const {p,yaw}=f
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  const panel=(x:number,y:number,z:number,w:number,h:number,c:number,s:Surface='metal')=>{
    const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2
    m.quad(p(a,l,z),p(b,l,z),p(b,u,z),p(a,u,z),c,s)
  }
  return {...f,box,panel}
}
type Wall=ReturnType<typeof facade>

// The March 2023 service-centre report distinguishes the two stations.
// Only the long strip facing the athletics field has a photographic reference.
function storefront(f:Axis){
  const pitch=(f.w-.5)/48,spacing=15*pitch
  const doors=[-spacing,0,spacing],k=pitch+.58
  const edge=f.w/2-.28
  const beds=[[-edge,-spacing-k],[-spacing+k,-k],[k,spacing-k],[spacing+k,edge]]
  return {pitch,doors,beds}
}

// The campus collision index already contains the exact OSM footprints.
// Add only ground-level obstructions outside those walls.
const postalPosts=[-6.28,-2.37,2.37,6.28]
export function mailBarriers(blocks:Building[]):Polygon[]{
  const shapes:Polygon[]=[]
  for(const b of blocks){
    if(b.id!==parcel&&b.id!==post)continue
    const {face}=survey(b),{q}=face
    const rect=(a:number,d:number,v:number,z:number)=>{
      shapes.push([[q(a,v),q(d,v),q(d,z),q(a,z)]])
    }
    if(b.id===parcel){
      for(const [a,d] of storefront(face).beds)rect(a,d,.06,.59)
    }else{
      for(const x of postalPosts)rect(x-.167,x+.167,1.397,1.731)
    }
  }
  return shapes
}

/** Two jambs, fixed upper light and inset glazed leaves. */
function doorway(f:Wall,x:number,w:number,top:number,detail:boolean,trim:number,wood=false){
  const {panel,box}=f
  const split=top-.52
  panel(x,(top+.15)/2,.065,w+.08,top-.15,trim,wood?'wood':'metal')
  panel(x,top-.258,.091,w-.15,.369,0x70848a,'glass')
  box(x,.131,.235,w+.17,.114,.478,stone,'stone')
  for(const s of sides){
    const u=x+s*w/4
    panel(u,(split+.26)/2,.094,w/2-.143,split-.38,0x617e86,'darkGlass')
    if(!detail)continue
    box(x+s*(w/2-.028),(top+.16)/2,.101,.091,top-.16,.139,trim,wood?'wood':'metal')
    box(x+s*.042,(split+.2)/2,.114,.061,split-.2,.073,trim)
    if(wood){
      box(u,.623,.133,w/2-.103,.812,.079,0x683a25,'wood')
      panel(u,.617,.181,w/2-.24,.636,0x884d36,'wood')
      panel(u,split-.6,.121,.04,1.04,trim)
      panel(u,split-.75,.127,w/2-.105,.045,trim)
    }else{
      panel(u,1.22,.123,w/2-.16,.075,0xd9dcce)
      box(u,.298,.114,w/2-.113,.135,.073,0x838986)
    }
    const pull=x+s*.126
    for(const y of [1.13,1.59])box(pull,y,.16,.032,.03,.15,iron)
    box(pull,1.36,.235,.033,.566,.036,wood?0xcfaa63:aluminium)
  }
  if(detail){
    box(x,split,.103,w,.09,.132,trim)
    box(x,.196,.31,w+.148,.026,.084,0x746e67)
  }
}

/** The dark line below the pale parapet continues around both buildings.
 * Each edge follows the real footprint, including the skewed end walls. */
function parapet(f:Wall,h:number,detail:boolean,deep:boolean){
  const {w,panel,box}=f
  const d=deep?.72:.34
  panel(0,h-d-.063,.036,w,.13,0x46484a)
  box(0,h-d/2-.046,.02,w+.074,d-.022,.193,deep?aluminium:0xe4ded0,deep?'metal':'stone')
  box(0,h-.054,-.044,w+.122,.108,.321,0xc6c4b9)
  if(!detail)return
  const n=Math.ceil(w/(deep?1.66:2.58))
  for(let i=1;i<n;i++)panel((i/n-.5)*w,h-d/2-.072,.122,.015,d-.081,0x8d8b84)
  box(0,h-d-.08,.088,w-.02,.046,.136,0x807e78)
}

function station(m:Model,b:Building,detail:boolean){
  const {walls,face,shell}=mailBody(b),H=b.height
  const {pitch,doors,beds}=storefront(face)
  m.prism(b.plan,-.045,.269,0x888a84,'stone')
  m.prism(shell,.224,H-.629,0xb6b6ac,'plaster')
  m.prism(b.plan,H-.405,.136,0xc3b7a1,'roof')
  for(const edge of walls){
    const f=facade(m,edge),{w,p,panel,box}=f
    parapet(f,H,detail,true)
    if(edge!==face){
      // The less certain sides get high windows and a quiet base course.
      // Keep the rear plinth inside the mapped wall at the campus boundary.
      const n=Math.floor(w/4.52),bay=(w-1.1)/n
      for(let i=0;i<n;i++){
        const x=bay*(i+.5-n/2)
        panel(x,3.07,.023,bay-.77,1.08,iron)
        panel(x,3.07,.041,bay-.92,.939,glass[(i+2)%7],'glass')
        if(detail){
          for(const k of sides)panel(x+k*bay*.135,3.07,.056,.045,.973,iron)
          box(x,2.519,.049,bay-.72,.071,.151,stone,'stone')
          panel(x-bay*.5,2.075,.018,.024,3.7,0x999a92)
        }
      }
      continue
    }
    // The glass is recessed behind narrow, dark vertical sections. One
    // opaque claret panel replaces two bays beside the central door.
    panel(0,2.11,.017,w-.3,3.814,iron)
    for(let i=-24;i<24;i++){
      const x=(i+.5)*pitch
      if(doors.some(u=>Math.abs(x-u)<pitch)||i===-3||i===-2)continue
      const code=(i+24)*5
      const frosted=i===-4||i===-5
      panel(x,1.746,.043,pitch-.049,2.99,frosted?0xb5c7ca:glass[code%7],
        frosted?'metal':code%6===1?'lit':'glass')
      panel(x,3.629,.039,pitch-.05,.678,0x789094,'glass')
      if(detail){
        box(x-pitch/2,2.11,.061,.049,3.791,.092,iron)
        box(x,3.268,.069,pitch,.054,.093,iron)
        if(i%6===0)panel(x,2.824,.071,pitch-.074,.015,0x94a1a0)
        // Small abstract paper notices, no copied pictures, logos or text.
        if(frosted){
          panel(x,2.117,.068,.658,.894,0xe6e7d8)
          panel(x,2.328,.072,.61,.396,i===-4?0x9ac1cc:0x7fb9c3)
          for(let j=0;j<3;j++)panel(x-j*.032,2.034-j*.105,.076,.512-.064*j,.027,0x63929e)
        }
      }
    }
    const plaque=-2*pitch
    box(plaque,2.102,.078,2*pitch-.048,3.766,.106,0x763d38,'plaster')
    box(plaque,2.69,.142,1.06,.028,.016,0xb88c73)
    m.sign('江安校区\n快递服务中心',p(plaque,2.136,.145),1.69,.793,f.yaw,0xf3e8d3,'sans-serif')
    for(const x of doors){
      doorway(f,x,pitch*2,3.236,detail,iron)
      panel(x,3.63,.051,pitch*2-.11,.682,0x7c9497,'glass')
      box(x,3.271,.803,4.11,.119,1.535,0x344043)
      if(!detail)continue
      box(x,3.306,1.56,4.178,.083,.096,0x57656a)
      for(const s of sides){
        m.beam(p(x+1.64*s,3.913,.112),p(x+1.64*s,3.33,1.415),.031,.031,0x676f6b)
        box(x+.88*s,3.201,.84,.638,.029,.073,0xffe4ab,'lit')
      }
    }
    for(const [a,c] of beds){
      const x=(a+c)/2
      box(x,.105,.305,c-a,.151,.48,0x88954b,'grass')
      box(x,.117,.532,c-a,.171,.116,0xb7b5a8,'stone')
      for(const u of [a+.045,c-.045])box(u,.118,.267,.09,.177,.414,stone,'stone')
      if(!detail)continue
      const n=Math.ceil((c-a)/.26)
      for(let i=1;i<n;i++){
        const u=a+(c-a)*i/n,v=.311+.109*Math.sin(i*3.89)
        const tip=u+.083*Math.sin(i*2.35),h=.237+.043*Math.cos(4.37*i)
        m.quad(p(u-.069,.173,v),p(u+.044,.173,v),p(tip+.006,h,v+.034),
          p(tip-.006,h,v+.034),i%3?0x71883d:0x8c9b4f,'plaster')
      }
    }
    // Recessed sheet roof. Stop the seams short of the non-parallel rear wall.
    if(detail)for(let i=-21;i<=21;i++)
      box(i*1.324,H-.247,-8.401,.033,.056,16.27,0x9c9586)
  }
}

function windowBay(f:Wall,x:number,y:number,w:number,h:number,code:number,detail:boolean,casement=false){
  const {panel,box}=f
  const trim=casement?0xe4d8c1:0xddded2
  panel(x,y,.028,w,h,casement?0x544d44:0x364a46)
  panel(x,y,.052,w-.135,h-.137,glass[code%7],code%5===2?'lit':'glass')
  panel(x,y+h*.209,.082,w-.069,.066,trim)
  if(!detail)return
  for(const s of sides)
    box(x+s*(w/2+.03),y,.061,.104,h+.096,.154,trim,'stone')
  box(x,y+h/2+.073,.068,w+.264,.148,.17,trim,'stone')
  box(x,y-h/2-.019,.094,w+.268,.108,.233,casement?0xc7bbab:stone,'stone')
  panel(x,y-h/2-.109,.015,w+.116,.055,0x82786b)
  const n=casement?2:3
  for(let j=1;j<n;j++)
    box(x+w*(j/n-.5),y,.073,.047,h-.084,.067,casement?0xdfd6c6:0x475957)
  if(casement)panel(x,y-.157*h,.095,w-.08,.031,trim)
}

/** Low U-shaped structure. Preserve the recess on both LODs. These
 * service windows, tray, letter boxes and light canopy are inferences. */
function mailroom(m:Model,b:Building,detail:boolean){
  const H=b.height,{walls,face,shell}=mailBody(b)
  m.prism(b.plan,-.035,.475,0x848887,'stone')
  m.prism(shell,.44,H-.736,0xd0cfc3,'plaster')
  m.prism(b.plan,H-.296,.104,0xc6b9a6,'roof')
  for(const edge of walls){
    const f=facade(m,edge),{w,box,panel}=f
    parapet(f,H,detail,false)
    panel(0,.54,.025,w,.156,0xb5b4a7,'stone')
    if(edge===face)continue
    const front=Math.cos(edge.yaw)<-.84
    const n=Math.max(1,Math.floor(w/3.13))
    for(let i=0;i<n;i++){
      const x=w*((i+.5)/n-.5)
      windowBay(f,x,front?2.13:2.175,Math.min(1.824,w/n-.86),front?1.668:1.425,i+3,detail)
    }
    if(detail&&w>7){
      box(w/2-.398,2.083,.081,.085,3.944,.104,0x8c948e)
      for(const h of [.81,2.98])box(w/2-.398,h,.084,.126,.039,.135,0x5e6864)
    }
  }
  const f=facade(m,face),{box,panel,p}=f
  doorway(f,0,2.48,3.055,detail,0x374e4b)
  // Stone pedestals give the square steel posts a wider foot.
  for(const x of postalPosts){
    box(x,.261,1.564,.334,.476,.334,0x9f9a8c,'stone')
    box(x,1.773,1.564,.164,2.762,.17,0x4f645f)
    if(detail){
      box(x,.543,1.564,.307,.112,.307,0xd7cebb,'stone')
      box(x,3.029,1.564,.298,.119,.299,0x3f514f)
      m.beam(p(x,2.572,1.565),p(x,3.125,.968),.087,.083,0x53645e)
    }
  }
  box(0,3.159,1.554,14.72,.189,.157,0x384b48)
  box(0,3.352,.984,14.82,.22,1.973,0x78837b)
  box(0,3.312,1.98,14.93,.188,.091,0xd1cabb)
  for(const s of sides){
    const x=4.325*s
    windowBay(f,x,2.048,3.12,1.891,s+2,detail)
    box(x,1.021,.209,3.482,.129,.48,0x968d7f,'stone')
    if(detail){
      panel(x,1.896,.097,3.04,.06,0x475957)
      for(const t of sides)box(x+t*.983,.882,.137,.112,.205,.284,0x858881)
      box(x,3.229,1.134,1.234,.042,.128,0xffdfa1,'lit')
    }
    // Keep the small cabinet against the wall, outside the walking line.
    const nx=7.401*s
    box(nx,1.452,.113,1.429,1.39,.24,0x475657)
    if(detail)for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
      const u=nx+i*.436,y=1.466+j*.247
      panel(u,y,.247,.418,.231,(i+j)%2?0x91a09a:0x9da69f)
      panel(u,y+.038,.253,.334,.035,iron)
      panel(u+.098,y-.041,.26,.057,.044,0xe3dacc)
    }
  }
  if(detail)for(let i=-5;i<=5;i++)
    box(i*1.406,3.476,.994,.032,.042,1.891,0x606b68)
}

// Bisect a true triangle at the opposite edge. Both triangles emitted by
// Model.quad have nonzero area, even at the end of a valley.
function triangle(m:Model,a:Vec,b:Vec,c:Vec,color:number,surface:Surface){
  m.quad(a,b,[(b[0]+c[0])*.5,(b[1]+c[1])*.5,(b[2]+c[2])*.5],c,color,surface)
}

const slate=[0x54575d,0x51555a,0x57595d,0x50545a,0x53565b]
const fascia=0x414448,edging=0xb5aa96,cream=0xe2dac7
type RoofEdge=(t:number)=>Vec
/** Tile courses bounded by two sloping edges. Edges may meet at the foot.
 * No floating stripes or overlapping sheets at the four roof valleys. */
function pitch(m:Model,left:RoofEdge,right:RoofEdge,rows:number,closes=false){
  for(let i=0;i<rows;i++){
    const t=i/rows,r=(i+1)/rows
    const a=left(t),b=right(t),c=right(r),d=left(r),color=slate[i%slate.length]
    if(closes&&i===rows-1)triangle(m,a,b,c,color,'roof')
    else m.quad(a,b,c,d,color,'roof')
  }
}

function gable(m:Model,f:Wall,half:number,base:number,peak:number,detail:boolean){
  const {p,box,panel}=f
  triangle(m,p(-half,base,0),p(half,base,0),p(0,peak,0),cream,'plaster')
  box(0,base-.049,.041,half*2+.136,.124,.146,0xc5bda9,'stone')
  if(!detail)return
  const y=base+(peak-base)*.383
  panel(0,y,.03,.704,.496,0x423d37,'wood')
  for(let i=-2;i<=2;i++)box(0,y+i*.082,.061,.694,.03,.088,0x938877,'wood')
  for(const s of sides)box(s*.372,y,.042,.057,.549,.079,edging,'stone')
}

/** Step the upper storey back from the brick wall and give it a genuine
 * cross gable. The valleys are analytical intersections of two pitches. */
function upperLodge(m:Model,f:Wall,H:number,detail:boolean){
  const {p,q,yaw,box}=f
  const x=-3.37,z=-10.64,hw=4.74,hd=6.935
  const rx=hw+.488,rz=hd+.488,cross=3.41
  const peak=H-.093,eave=7.867,dy=peak-eave,base=peak-dy*hw/rx-.086
  box(x,(base+3.337)/2,z,hw*2,base-3.337,hd*2,cream,'plaster')
  const wall=(a:Axis,n:number,half:number)=>{
    const g=facade(m,a)
    gable(m,g,half,base,peak-.071,detail)
    g.box(0,4.615,.051,a.w+.062,.177,.153,0xd5c6b0,'stone')
    for(let i=0;i<n;i++)
      windowBay(g,a.w*((i+.5)/n-.5),5.962,1.462,2.105,i+2,detail,true)
    if(!detail)return
    for(const s of sides)g.box(s*(a.w/2-.178),6.324,.033,.333,3.212,.105,0xd9cfb9,'stone')
  }
  const rows=detail?18:1
  for(const s of sides){
    wall(axis(q(x,z+s*hd),yaw+(s<0?Math.PI:0),hw*2),3,hw)
    wall(axis(q(x+s*hw,z),yaw+s*Math.PI/2,hd*2),5,cross*hw/rx)
    for(const k of sides){
      const valley=(t:number)=>p(x+s*rx*t,peak-dy*t,z+k*cross*t)
      const end=(t:number)=>p(x+s*rx*t,peak-dy*t,z+k*rz)
      const side=(t:number)=>p(x+s*rx,peak-dy*t,z+k*cross*t)
      pitch(m,valley,end,rows)
      pitch(m,valley,side,rows,true)
      const below=([u,y,v]:Vec):Vec=>[u,y-.081,v]
      // Cream bargeboards end at the eave, a lead flashing runs down the valley.
      m.beam(below(end(0)),below(end(1)),.128,.18,edging)
      m.beam(below(side(0)),below(side(1)),.128,.18,edging)
      m.beam(below(valley(1)),below(end(1)),.155,.172,fascia)
      if(detail)m.beam(valley(0),valley(1),.114,.052,0x3c4346)
    }
  }
  box(x,peak,z,.185,.186,2*rz+.133,fascia)
  box(x,peak-.011,z,2*rx+.134,.177,.171,fascia)
}

/** Offset single-storey gable over the door and a lean-to below the
 * upper windows. The lean-to terminates at the rising gable slope. */
function lowerLodge(m:Model,f:Wall,detail:boolean){
  const {p,q,yaw,box}=f
  const x=4.84,half=3.94,rise=1.97,eave=3.34
  const peak=eave+rise,a=.62,b=-18.237,front=-3.705
  const base=peak-rise*3.42/half-.087
  const down=([u,y,v]:Vec):Vec=>[u,y-.073,v]
  const rows=detail?14:1
  for(const s of sides){
    const edge=(v:number)=>(t:number)=>p(x+s*half*t,peak-rise*t,v)
    pitch(m,edge(a),edge(b),rows)
    for(const v of [a,b])m.beam(down(edge(v)(0)),down(edge(v)(1)),.133,.166,edging)
  }
  box(x,peak,(a+b)/2,.174,.158,a-b+.127,fascia)
  box(x+half,eave-.058,(a+b)/2,.132,.156,a-b,fascia)
  box(x,3.459,-8.872,6.764,.18,17.724,0xc5bda9,'stone')
  for(const s of sides){
    const g=facade(m,axis(q(x,s>0?.004:-17.733),yaw+(s<0?Math.PI:0),6.84))
    gable(m,g,3.42,base,peak-.081,detail)
  }
  const y0=4.453,l=-8.767
  const lean=(s:number)=>(t:number)=>{
    const y=y0+(eave-y0)*t
    return p(s<0?l:x-half*(peak-y)/rise,y,front+(a-front)*t)
  }
  pitch(m,lean(-1),lean(1),rows)
  m.beam(down(lean(-1)(0)),down(lean(-1)(1)),.135,.161,edging)
  m.beam(down(lean(-1)(1)),down(lean(1)(1)),.152,.167,fascia)
  m.beam(lean(1)(0),lean(1)(1),.096,.046,fascia)
  // The small triangular return behind the projecting eaves.
  const y1=eave+(y0-eave)*a/(a-front)-.063
  m.quad(p(-8.223,3.357,front),p(-8.223,3.357,0),p(-8.223,y1,0),
    p(-8.223,y0-.064,front),0xd6ccba,'plaster')
  box(-3.399,3.366,-8.877,9.799,.147,17.852,0xc8baab,'stone')
  // Close the reveal between the lean-to and the setback upper storey.
  box(-3.416,(y0+3.4)/2,front-.08,9.636,y0-3.4,.174,cream,'plaster')
  triangle(m,p(1.37,3.517,front),p(1.37,y0,front),lean(1)(0),cream,'plaster')
}

function guesthouse(m:Model,b:Building,detail:boolean){
  const {walls,face}=survey(b),front=facade(m,face)
  m.prism(b.plan,-.04,.48,0x897b6d,'stone')
  m.prism(b.plan,.44,2.962,0xb4654c,'brick')
  for(const edge of walls){
    const f=facade(m,edge),{w,box}=f
    box(0,.465,.032,w+.13,.149,.151,0xc0b19e,'stone')
    box(0,3.245,.037,w+.132,.177,.163,edging,'stone')
    if(edge===face){
      for(let i=0;i<4;i++)windowBay(f,-7.058+2.351*i,1.93,1.297,1.902,i+2,detail,true)
      for(const s of sides)windowBay(f,4.84+s*2.14,1.902,.993,1.97,s+2,detail,true)
      doorway(f,4.84,2.06,2.94,detail,0x643d2a,true)
      box(4.84,3.033,.073,2.536,.184,.237,0xd0bfa9,'stone')
    }else{
      for(let i=0;i<6;i++)windowBay(f,w*((i+.5)/6-.5),1.921,1.402,1.888,i+1,detail,true)
    }
    if(detail)for(const s of sides){
      const u=s*(w/2-.134)
      box(u,1.839,.033,.264,2.601,.122,0x984d3e,'brick')
      for(let i=0;i<6;i++)box(u-s*.049,.742+i*.435,.084,.361,.128,.073,0xbf7a5b,'brick')
    }
  }
  lowerLodge(m,front,detail)
  upperLodge(m,front,b.height,detail)
}

export function mailSite(m:Model,b:Building,detail:boolean){
  if(b.id===parcel)station(m,b,detail)
  else if(b.id===post)mailroom(m,b,detail)
  else if(b.id===lodge)guesthouse(m,b,detail)
}
