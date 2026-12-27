import type {Building,Point,Polygon,Ring} from '../core/types'
import {frame,type Model,type Surface} from './api'

// These three ordered OSM rings have different turns and door edges.
const sixth='w956998276',seventh='w956998275',eighth='w956998274'
export const eastSixGate={x:22.57,width:14.29,d:1.02,top:7.25,plinth:6.71,
  pier:2.27,head:1.38,glass:.395}
export const eightId=eighth
export const eightCap=.8
// Transfer the fitted long front in local coordinates. Only horizontal
// dimensions change. Step heights and offsets from the face stay metric.
export const referenceFront=Math.hypot(130.08-97.15,555.30-513.96)
// Southwest edge only. The survey uses the same front units as sixBays.
// Left jamb of the clipped first opening is estimated from the balcony.
const eightPiers=[[0,3.67],[8.25,11.46],[16.02,17.61],[23.47,27.07],
  [30.14,33.07],[37.71,40.59],[45.43,48.45],[52.41,referenceFront]]
export const frontScale=(w:number)=>w/referenceFront
export function frontGate(id:string,w:number){
  const k=id===eighth?frontScale(w):1
  const {width,x,pier}=eastSixGate
  return {...eastSixGate,x:x*k,width:width*k,pier:pier*k,k}
}
export const courtGate={width:6.42,d:.74,cap:6.37,y:3.34}

type Volume=(shape:Polygon,low:number,high:number)=>void
type RoomFace={
  w:number
  box:(u:number,y:number,d:number,w:number,h:number,depth:number,tint:number,surface?:Surface)=>void
  face:(u:number,y:number,d:number,w:number,h:number,tint:number,surface?:Surface)=>void
}

/** The same two original roof-room models are also used on earlier halls. */
export function roofRoom(f:RoomFace,h:number,detail:boolean,tall=false){
  const {box,w,face}=f
  const u=w*(tall?.49:.35),a=tall?9.1:6.32,d=tall?4.68:3.41,z=-5.68,H=tall?3.56:1.65
  box(u,h+H*.5-.02,z,a,H,d,0xd4d2c8)
  box(u,h+H,z,a+.4,.18,d+.4,0x9f9f98,'roof')
  if(!detail)return
  for(const sign of [1,-1]){
    face(u+sign*a*.24,h+.58,z+d*.5+.02,a*.33,.75,0x36454a,'metal')
    for(let i=0;i<5;i++)face(u+sign*a*.24,h+.30+i*.14,z+d*.5+.06,a*.33,.047,0xb6b9b6,'metal')
  }
  for(let i=0;i<3;i++)box(u+a*.5+1.06+i*1.57,h+.363,z,1.19,.75,1.14,0xcacbc6,'metal')
}
export function headroom(f:Pick<RoomFace,'box'>&{panel:RoomFace['face']},x:number,H:number,detail:boolean){
  f.box(x,H+.95,-4.67,4.08,1.97,4.97,0xb6aaa0)
  f.box(x,H+1.97,-4.67,4.41,.156,5.27,0xb3b0a6,'roof')
  if(!detail)return
  f.panel(x,H+.92,-2.155,2.47,.81,0x263439,'metal')
  for(let j=-2;j<=2;j++)f.panel(x,H+.92+j*.134,-2.11,2.51,.049,0xb3b8b6,'metal')
}

/** Keep the individual projections and the breaks between them. */
export function sixBays(w:number,front:boolean){
  const pairs=front?7:4,stair=front?2:1
  const span=front?6.9:(w-1.6)/pairs
  return Array.from({length:pairs},(_,j)=>{
    const opening=j===stair
    const pitch=front&&opening?8.97:span
    const left=front?3.12+j*span+(j>stair?2.07:0):.8+j*span
    const x=left+pitch*.365
    const inGate=front&&(opening||j===3)
    const low=inGate?eastSixGate.top:front?2.56:eastSixGate.plinth*.47
    const width=pitch*(opening?.588:.727),half=width*.5
    const center=opening?left+pitch*.321:x
    return {j,opening,span,pitch,left,x,inGate,low,width,half,center}
  })
}
export function courtBays(w:number,front:boolean){
  const n=front?4:7,pitch=(w-1.28)/n,stair=front?-1:4
  return Array.from({length:n},(_,k)=>({k,pitch,stair,x:.64+(k+.5)*pitch,sw:pitch*.785}))
}

// Intersect both adjoining edge offsets at each actual corner. One ring
// with a hole replaces a pile of overlapping wall caps, including returns.
function coping(r:Ring,six:boolean):Polygon{
  const outward=r.map(([x,z],i):Point=>{
    const [u,v]=r[(i+1)%r.length],length=Math.hypot(u-x,v-z)
    return [(z-v)/length,(u-x)/length]
  })
  const offset=(d:number)=>r.map(([x,z],i):Point=>{
    const [a,b]=outward[(i+r.length-1)%r.length],[c,s]=outward[i]
    const k=d/(1+a*c+b*s)
    return [x+(a+c)*k,z+(b+s)*k]
  })
  return [offset(six?.01:.0485),offset(six?-.17:-.1845).reverse()]
}

function structure(b:Building,detail:boolean,m?:Model,add?:Volume){
  const six=b.id===sixth,eight=b.id===eighth
  if(!six&&!eight&&b.id!==seventh)return
  const r=b.plan[0],H=b.height,B=2*(H-.64)/b.floors
  const outer=six?7:eight?0:1,court=eight?3:4
  const tint=six||eight?0xeca38f:0xdb856d
  const rim=coping(r,six),bottom=H-(six?.035:.0165),height=six?.33:.329
  m?.prism(rim,bottom,height,tint,'plaster')
  add?.(rim,bottom,bottom+height)
  if(!six)add?.(b.plan,H,H+.104)
  r.forEach(([x,z],i)=>{
    const [u,v]=r[(i+1)%r.length],w=Math.hypot(u-x,v-z),yaw=Math.atan2(z-v,u-x)
    const {q,p}=frame([x,z],yaw)
    const volume=(l:number,r:number,d:number,e:number,a:number,h:number)=>
      add?.([[q(l,d),q(r,d),q(r,e),q(l,e)]],a,h)
    const box:RoomFace['box']=(t,y,d,width,h,depth,col,surface='plaster')=>{
      m?.box(p(t,y,d),[width,h,depth],col,yaw,surface)
      volume(t-width/2,t+width/2,d-depth/2,d+depth/2,y-h/2,y+h/2)
    }
    const face:RoomFace['face']=(t,y,d,width,h,col,surface)=>{
      const l=t-width/2,r=t+width/2,a=y-h/2,c=y+h/2
      m?.quad(p(l,a,d),p(r,a,d),p(r,c,d),p(l,c,d),col,surface)
    }
    if(i===outer){
      if(six)roofRoom({w,box,face},H,detail,true)
      else headroom({box,panel:face},w*(eight?.41:.51),H,detail)
    }
    if(six&&add)volume(-.03,w+.03,0,.525,eastSixGate.plinth-.079,eastSixGate.plinth+.079)
    if(i!==outer&&i!==court)return
    // Posts and beams remain separate at both distances. A low orbit can
    // still pass through the space between uprights and above the coping.
    const aligned=eight&&i===outer,k=aligned?frontScale(w):1
    if(aligned){
      // SCU 17707. The stone skirt hides the ends of the white screens
      // but stops at the two jambs. Keep it clear of the entrance sign.
      const gate=frontGate(b.id,w)
      for(const [l,r] of [[-.04,gate.x-gate.width/2],[gate.x+gate.width/2,w+.04]]){
        const mid=(l+r)*.5,span=r-l
        // Both detail levels and the orbit camera share the solid profile.
        box(mid,6.14,.57,span,.848,1.18,0x77888e,'stone')
        box(mid,6.585,.574,span,.042,1.188,0x434f53,'metal')
        box(mid,6.66,.606,span,.108,1.252,0x65757a,'metal')
        if(detail&&m){
          const panels=Math.round(span/1.24)
          for(let j=1;j<panels;j++)
            face(l+span*j/panels,6.14,1.17,.018,.848,0x4e595e,'metal')
          face(mid,5.753,1.171,span,.074,0x4c595f,'metal')
        }
      }
      // The roof frame stands on the outer wall and caps the seven
      // openings. Use both faces for the contact test and the image.
      for(const [l,r] of eightPiers)box((l+r)*k/2,H+2.26,.16,(r-l)*k,4.70,.48,tint)
      box(w*.5,H+4.725,.16,w+.04,.29,.48,0xae6659,'metal')
    }else if(six){
      const post=(t:number)=>box(t,H+1.3,.093,.54,2.71,.55,tint)
      for(const {left} of sixBays(w,i===outer))post(left-.27)
      post(w-.72)
      box(w*.5,H+2.556,.093,w+.08,.228,.56,0xa85c4b,'metal')
    }else{
      const post=(t:number)=>box(t,H+1.21,.026,.419,2.55,.419,tint)
      for(const {x,pitch} of courtBays(w,i===court))post(x-pitch*.5)
      post(w-.64)
      box(w/2,H+2.49,.026,w-.81,.278,.446,0x9f5646,'metal')
    }
    if(!add)return
    if(six||aligned){
      for(const {center,half,opening,low} of sixBays(w/k,i===outer)){
        const extent=half+(opening?.35:.002)
        volume((center-extent)*k,(center+extent)*k,0,opening?.865:1.112,low,H+(opening?.04:.12))
        if(aligned&&!opening)
          volume((center-half-.02)*k,(center+half+.02)*k,-.025,1.095,H-.57,H+eightCap)
      }
    }else{
      for(const {k,stair,x,sw} of courtBays(w,i===court)){
        if(k===stair)continue
        volume(x-sw/2-.0005,x+sw/2+.0005,0,.984,B+.039,H+.046)
      }
    }
    if(!six&&i===court){
      // The original court portal is solid. Only the hood projects above
      // the steps. Leave the entrance walk clear at normal eye level.
      const {width,d,cap,y}=courtGate,l=(w-width)/2
      volume(l,w-l,0,d,0,cap)
      volume(l-.19,w-l+.19,0,2.195,y-.119,y+.1005)
    }
  })
}

export function renderEastRoof(m:Model,b:Building,detail:boolean){
  structure(b,detail,m)
}
export function eastTowerVolumes(b:Building,add:Volume){
  structure(b,true,undefined,add)
}
