import {frame,type Model,type Surface} from './api'
import type {Polygon,Vec} from '../core/types'

type Basis=ReturnType<typeof frame>&{yaw:number}
type Edge=Basis&{w:number}
export const portal={x:.276,half:1.848,roof:10.609,lip:3.078,face:2.19}
export const postFaces=[[-9.178,2.595],[9.410,1.911]]
export const parking=[[5.306,1.976,.092,0xb54a62],[6.503,1.898,.23,0xd7d1ba]]

// Exact midpoint and vector of edge 20. Keep the walk query independent
// of whether this district has been streamed in.
const base=frame([-754.72,445.48],Math.atan2(-3.82,-8.58))
export const threshold=.161
const panels=[[-9.31,3.43,2.267],[3.43,9.24,1.014]]
export function thresholdHeight(x:number,z:number){
  if(x< -766||x> -744||z<437||z>451)return 0
  const [u,v]=base.local([x,z])
  if(v>=.022)for(const [a,b,d] of panels)if(u>=a&&u<=b&&v<=d)return threshold
  return 0
}

function paving(m:Model,f:Basis){
  // Cream borders between muted terracotta squares below the gallery.
  for(const [a,b,d] of panels){
    const n=Math.ceil((b-a)/1.82)
    const step=(b-a)/n
    const slab=(x:number,x1:number,z:number,z1:number,tint:number)=>{
      if(x1<=x||z1<=z)return
      m.box(f.p((x+x1)/2,(.094+threshold)/2,(z+z1)/2),
        [x1-x,threshold-.094,z1-z],tint,f.yaw,'tile')
    }
    slab(a,b,.022,.27,0xe9d9c0)
    slab(a,b,d-.208,d,0xdccfbf)
    for(let j=0;j<n;j++){
      const lo=a+step*j
      slab(lo,lo+.167,.27,d-.208,0xe4d8c6)
      slab(lo+.167,lo+step,.27,d-.208,j%2?0xddac90:0xe1b092)
    }
  }
}

export function studioAxis(e:Edge):Basis {
  return {...frame(e.q(e.w/2,0),e.yaw),yaw:e.yaw}
}

// Only the mesh has a recessed doorway. Keep the original ground-level
// footprint solid. The first riser and the bench stand behind that line.
const left=portal.x-1.611,right=portal.x+1.611
export function studioBody(plan:Polygon,e:Edge):Polygon {
  const {q}=studioAxis(e)
  const r=plan[0].slice()
  r.splice(21,0,q(left,0),q(left,-3.88),q(right,-3.88),q(right,0))
  return [r,...plan.slice(1)]
}

const white=0xece7dd,ivory=0xe2d8bf,blue=0x124468,black=0x282d31,
  gray=0x6d7371,steel=0xaaa69b,orange=0xecac37,teal=0x5ab4b8

/** Three-level portal with a sheltered stair, side seat, striped light
 * screen and parapet. The dark opening is visible from the public walk. */
export function studio(m:Model,e:Edge,detail:boolean){
  paving(m,studioAxis(e))
  const {p,yaw}=studioAxis(e)
  const {x,half,roof,lip,face}=portal
  const box=(u:number,h:number,z:number,w:number,b:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(u,h,z),[w,b,d],c,yaw,s)
  const bar=(a:Vec,b:Vec,t:number,c=gray)=>m.beam(p(...a),p(...b),t,t,c)
  const stair=x+.784
  // Slabs behind the cutout and a strip of glazing on both sides.
  box(x,.127,-1.96,right-left,.093,3.91,0x55443a,'stone')
  box(x,4.022,-1.967,right-left+.066,.348,3.967,0xb8aa98,'plaster')
  box(x,7.97,-1.96,right-left+.05,.286,3.942,0xc1b8a6,'plaster')
  for(const s of [-1,1]){
    const a=x+half*s, limit=e.w*.5*s, mid=.5*(a+limit),w=Math.abs(a-limit)
    box(mid,1.675,.046,w,3.044,.132,0x375566,'darkGlass')
    box(mid,5.93,.043,w,2.996,.123,0x4d6a78,'darkGlass')
    box(mid,3.5,.143,w,.715,.289,blue)
    box(mid,7.26,.118,w,.591,.225,blue)
    const u=(x+limit)*.5
    box(u,4.705,2.078,Math.abs(limit-x),1.01,.114,s<0?teal:orange)
    box(a,9.118,1.294,.392,2.74,3.27,0xdedcd4,'plaster')
    box(a,7.763,2.32,.4,1.036,.48,0xd4cbc3,'plaster')
    if(detail){
      for(let i=0;i<3;i++){
        const t=mid+(i-1)*(w-.08)/3
        box(t,1.6,.163,.069,2.904,.099,black)
        box(t,5.911,.15,.074,2.767,.107,gray)
      }
      box(mid,2.717,.144,w,.081,.126,black)
      for(const y of [4.46,4.61,4.776])box(u,y,2.148,1.667,.059,.027,0xf8e7ca)
      for(let i=0;i<3;i++)box(a,7.45+i*.68,2.52,.379,.308,.69,steel)
      box(a,10.012,2.788,.415,.998,.338,0x93918e)
    }
  }
  // A deep reveal around the upward flight. The short stair at the left
  // runs behind the entrance seat, matching the two visible flights.
  box(x,1.689,-3.816,3.174,3.29,.117,0x372f2a,'plaster')
  box(x,2.77,-3.73,2.584,1.48,.097,0x415d67,'glass')
  box(x-.062,1.239,-1.993,.119,2.24,3.651,0x7c7062)
  const n=detail?13:7
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,h=.19+2.209*(i+1)/n
    box(stair,h-.183,-.066-t*3.29,1.492,.366,3.29/n+.002,0x675852,'stone')
    if(detail)box(stair,h+.002,-.068-i*3.29/n,1.49,.023,.052,0xb19a83)
    box(x-.857,h+1.974,-3.34+t*3.29,1.431,.36,3.29/n,0x816952,'stone')
  }
  box(x,2.316,-3.641,3.105,.169,.564,0x716357,'stone')
  for(const dx of [-.72,.72]){
    bar([stair+dx,.94,-.1],[stair+dx,3.14,-3.427],.062,black)
    for(let j=0;j<5;j++)bar([stair+dx,.237+.55*j,-.1-.83*j],[stair+dx,.94+.55*j,-.1-.83*j],.039)
  }
  // Seat and backrest are just inside, never across the outdoor route.
  for(const u of [x-1.48,x-.258])box(u,.39,-.277,.068,.43,.399,gray)
  box(x-.87,.572,-.307,1.422,.093,.499,0x957659,'wood')
  box(x-.87,.876,-.527,1.42,.53,.102,0xa58363,'wood')
  box(x,3.636,face-.018,3.517,1.003,.227,white,'plaster')
  box(x,5.348,2.129,e.w,.058,.083,steel)
  box(x,5.946,.092,3.208,3.26,.149,0x3d4a51,'glass')
  box(x,7.925,1.21,3.277,.657,2.129,white,'plaster')
  box(x,8.307,1.251,3.375,.432,2.026,ivory,'plaster')
  box(x,9.345,.055,3.327,2.43,.169,0x827767,'plaster')
  for(const dx of [-.618,.618])box(x+dx,9.127,.742,.224,2.199,.289,ivory,'plaster')
  box(x,roof-.13,.654,4.188,.26,2*(lip-.654),0x98968f,'roof')
  if(!detail)return
  for(let i=0;i<=17;i++)box(x+(i-8.5)*.174,6.072,.483,.028,2.224,.041,steel)
  for(const h of [5.62,6.81,7.294])box(x,h,1.43,3.346,.049,.067,gray)
  for(let j=0;j<=6;j++)box(-4.4+j*1.456,5.223,2.089,.036,.296,.059,steel)
  box(0,3.82,1.2,1.49,.074,.203,0xf6da9a,'lit')
  m.sign('创意工坊',p(x,3.626,face+.111),2.18,.533,yaw,0x49443b,'serif',0,.278)
  mosaic(m,e)
}

// Raised colour tiles and a small red half-cylinder canopy. Lettering,
// logos and artwork from the shopfront are deliberately omitted.
function mosaic(m:Model,e:Edge){
  const {p,yaw}=studioAxis(e)
  const u=portal.x-portal.half-.225, w=6.151
  m.box(p(u-w/2,3.65,2.293),[w,1.039,.186],white,yaw,'plaster')
  const colours=[0x2368a5,0xe9b446,0x1d977f,0xb63155]
  for(let row=0;row<4;row++){
    for(let i=0;i<20-row*1.7;i++){
      const a=u-.165-.302*i
      const c=colours[row]
      if((i+row*2)%5===0)continue
      m.box(p(a,3.273+row*.248,2.421),[.288,.236,.097],c,yaw,'plaster')
      m.box(p(a,3.294+row*.248,2.493),[.143,.145,.073],c,yaw,'plaster')
    }
  }
  const x=-5.392
  const at=(i:number,d:number)=>p(x+.857*Math.sin(Math.PI*i/14),2.774+.617*Math.cos(Math.PI*i/14),d)
  for(let i=-7;i<7;i++){
    const red=i%3?0x9c2a24:0xb7332a
    m.quad(at(i,.168),at(i,1.419),at(i+1,1.419),at(i+1,.168),red,'metal')
    const hem=(j:number)=>p(x+.857*Math.sin(Math.PI*j/14),2.719,1.419)
    m.quad(at(i,1.419),at(i+1,1.419),hem(i+1),hem(i),red,'metal')
  }
}

/** Two parked scooters below the cyan and yellow balcony. All wheel
 * segments share a mitre at the outer edge, including the two on the ground. */
export function scooter(m:Model,f:Basis,level:number,c:number,detail:boolean){
  const p=(x:number,y:number,z:number)=>f.p(x,y+level,z)
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,t:number)=>
    m.box(p(x,y,z),[w,h,d],t,f.yaw,'metal')
  const tube=(a:Vec,b:Vec,w:number,h:number,t:number)=>m.beam(p(...a),p(...b),w,h,t)
  const n=detail?16:8, r=.242-.036/Math.cos(Math.PI/n)
  for(const z of [-.52,.536]){
    const rim=(i:number,s=0):Vec=>{
      const a=i*2*Math.PI/n,t=s*(.036*Math.tan(Math.PI/n)+.0003)
      // Extend along the chord, not the tangent at the vertex.
      const direction=a-s*Math.PI/n
      return [0,.242-r*Math.cos(a)+t*Math.sin(direction),z+r*Math.sin(a)+t*Math.cos(direction)]
    }
    for(let i=0;i<n;i++){
      tube(rim(i,-1),rim(i+1,1),.123,.072,0x222126)
      if(detail&&i<n/2)tube(rim(i),rim(i+n/2),.052,.031,steel)
    }
    box(0,.242,z,.157,.17,.169,gray)
  }
  box(0,.249,-.016,.299,.083,1.002,black)
  box(0,.344,-.434,.369,.201,.526,c)
  const cushion=(z:number,w:number,d:number,low:number,h:number,paint:number)=>{
    const n=detail?5:3
    const outline=[]
    for(const s of [-1,1])for(let i=0;i<=n;i++){
      const t=Math.PI*i/n
      outline.push(f.q(s*w*.5*Math.cos(t),z+s*((d-w)+w*Math.sin(t))*.5))
    }
    m.prism([outline],level+low,h,paint,'metal')
  }
  cushion(-.373,.454,.831,.391,.267,c)
  cushion(-.372,.443,.796,.658,.123,black)
  cushion(-.599,.32,.387,.781,.098,0x393836)
  tube([0,.294,.294],[0,.882,.396],.414,.113,c)
  cushion(.536,.18,.393,.413,.088,c)
  tube([0,.258,.539],[0,.956,.361],.118,.071,gray)
  box(0,.932,.383,.369,.178,.268,c)
  box(0,.935,.517,.226,.122,.075,0xffefce)
  box(0,.94,.309,.679,.055,.051,black)
  if(!detail)return
  box(0,.486,-.847,.203,.084,.052,0xa91e22)
  for(const side of [-1,1]){
    const x=.214*side
    tube([x,.939,.338],[1.32*x,1.201,.351],.019,.019,gray)
    box(1.317*x,1.211,.355,.141,.088,.047,black)
    box(1.317*x,1.211,.331,.107,.063,.009,steel)
    tube([.091*side,.244,-.095],[.191*side,.012,-.156],.03,.033,gray)
  }
}
