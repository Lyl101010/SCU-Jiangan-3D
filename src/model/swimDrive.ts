import type {Point,Polygon,Ring} from '../core/types'
import {pavingLevel} from '../core/elevation'
import {seeded,type Triangles} from '../core/geometry'
import {swimFrame,terrace,floor,lawn} from './swimPlan'
import type {Model} from './api'
import site from '../../data/aquatic-row.json'

const {p,q,local}=swimFrame

// Estimated in the frame fitted to the two SCU photographs. The ends
// outside both views stay on the existing forecourt.
export const serviceLane={
  left:-46.85,right:-40.62,corner:29.67,back:-30.03,top:.124,lip:.155,
  planting:site.bed as [number,number,number,number]
}
const drive=serviceLane
const cornerEnd=lawn[3]-.08

// The visible asphalt edge continues past the turn into the square.
// A small taper between the observed corner and foreground reconciles
// the two views. Outside that span, retain the street direction.
const end=drive.corner+10,inset=.36
export function asphaltEdge(v:number){
  return drive.right-inset*Math.min(1,Math.max(0,(v-drive.corner)/(end-drive.corner)))
}

// The inside of this strip meets the slab until the last corner,
// then the curb turns towards the front edge of the planted bed.
export const driveEdge:Point[]=[
  [drive.right,drive.back],[drive.right,drive.corner],
  [drive.right+.081,30.54],[-39.51,33.11],[-38.83,34.31],
  [-38.39,34.81],[lawn[0]-drive.lip,cornerEnd]
]
export const westFloor:Point[]=[...driveEdge.map(([x,z]):Point=>[x+.046,z]),[lawn[0],cornerEnd],[lawn[0],-drive.back],
  [-terrace.u-.13,-drive.back],[-terrace.u-.13,drive.back]]
export function poolStreetLevel(x:number,z:number){
  if(x<449||x>525||z< -244||z> -185)return 0
  const [u,v]=local([x,z])
  const [,b,c,d]=drive.planting
  if(v>=c&&v<=d&&u>=b&&u<=drive.left)return drive.top
  if(v<drive.back||v>cornerEnd||u<drive.right||u>lawn[0])return 0
  for(let i=1;i<driveEdge.length;i++){
    const [x,z]=driveEdge[i]
    if(v<=z){
      const [a,c]=driveEdge[i-1]
      const t=(v-c)/(z-c)
      const edge=a+(x-a)*t
      if(u<edge)return 0
      return u<edge+drive.lip ? drive.top : floor
    }
  }
  return 0
}

/** Intersect the two straight road edges with the actual plaza boundary.
 * Both ends connect to existing surfaces. The pavilion cutout is to
 * the right of the road. The left strip has a new opening for the grass. */
function cut(ring:Ring,edge:number,side:number){
  const out:Ring=[],crossings:number[]=[]
  let [u,v]=local(ring[ring.length-1])
  for(const point of ring){
    const [x,z]=local(point)
    if((u<edge)!==(x<edge)){
      // Both intersection segments lie entirely beyond the taper.
      const across=side===1?asphaltEdge(Math.min(v,z)):edge
      const t=v+(z-v)*(across-u)/(x-u)
      out.push(q(across,t))
      if(side===1&&x<edge){
        const turn=[drive.corner,end].map(s=>q(asphaltEdge(s),s))
        out.push(...(t<drive.corner?turn:turn.reverse()))
      }
      crossings.push(t)
    }
    if((x-edge)*side>=0)out.push(point)
    u=x
    v=z
  }
  const range=crossings.sort((a,b)=>a-b)
  return {out,range}
}

export function swimDrive(apron:Polygon,slabs:Triangles,road:Triangles,grass:Triangles){
  const {left,right,planting:[a,b,c,d]}=drive
  const l=cut(apron[0],left,-1),r=cut(apron[0],right,1)
  const bed=[q(a,c),q(b,c),q(b,d),q(a,d)]
  const y=pavingLevel.plaza
  slabs.face([r.out,...apron.slice(1)],y,0xffffff)
  slabs.face([l.out,bed],y,0xf7f3ec)
  grass.face([bed],y,0x78964f)

  // Keep the shared asphalt surface and its wet response. Darker joints
  // follow the two kerbs. Wider areas of wear break up the flat paving.
  const random=seeded(6941)
  const lanes=[0,.115,.45,1.64,3.17,4.72,5.78,6.11,right-left]
  const start=road.positions.length/3,n=lanes.length
  const stops=[r.range[0],drive.corner,end,r.range[1]]
  const rows:number[]=[stops[0]]
  for(let k=1;k<stops.length;k++){
    const a=stops[k-1],b=stops[k]
    const steps=Math.ceil((b-a)/1.68)
    for(let i=1;i<=steps;i++)rows.push(a+(b-a)*i/steps)
  }
  for(const [i,east] of rows.entries()){
    const west=!i?l.range[0]:i===rows.length-1?l.range[1]:east
    for(let j=0;j<n;j++){
      const border=j<2||j>=n-2
      const offset=lanes[j]+(border?0:.34*(random()-.5))
      const f=offset/(right-left)
      const v=west+(east-west)*f+(!i||i===rows.length-1||border?0:.66*(random()-.5))
      const [x,z]=q(left+(asphaltEdge(east)-left)*f,v)
      const wear=.955+random()*.101-(random()<.086 ? .18 : 0)
      const k=j===0||j===n-1 ? .47 : border ? .894 : 1
      road.vertex(x,y,z,x,z,0xe5dcc2,wear*k)
      if(i&&j){
        const u=start+i*n+j
        road.indices.push(u-n-1,u-1,u,u-n-1,u,u-n)
      }
    }
  }
}

/** A low, slightly bevelled kerb. Reduce stone divisions away from
 * the building but retain the cross section and the angled return. */
export function westKerbs(m:Model,detail:boolean){
  const random=seeded(9198)
  const y=pavingLevel.plaza-.004,h=drive.top
  m.prism([westFloor.map(([u,v])=>q(u,v))],y,floor-y,0xc8c6bb,'paving')
  const line=(a:Point,b:Point,direction:number,base:number)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
    const n=detail?Math.max(1,Math.round(length/.62)):1
    const at=(t:number,w:number,height:number)=>p(a[0]+t*dx+w*direction,height,a[1]+t*dz)
    const width=drive.lip
    for(let i=0;i<n;i++){
      const u=i/n,v=(i+1)/n
      const c=detail?[0xc9c6bb,0xc0bfb6,0xb2b1a8,0xd5d1c4,0xc6c5bd][Math.floor(random()*5)]:0xc2c0b7
      const bevel=detail ? .014 : 0
      const part=(u:number,v:number,tone:number)=>{
        const face=(x:number,low:number,w:number,high:number,tint:number,strength:number)=>{
          m.quad(at(u,x,low),at(v,x,low),at(v,w,high),at(u,w,high),tone,'stone',undefined,[tint,tint,strength,strength])
        }
        face(0,y,0,h-bevel,.43,.83)
        if(detail)face(0,h-bevel,bevel,h,.96,1.06)
        face(bevel,h,width,h,1.02,.94)
        face(width,h,width,base,.75,.48)
      }
      const seam=detail ? .014/length : 0
      if(detail)part(u,u+seam,0x76756f)
      part(u+seam,v,c)
    }
    const cap=(t:number)=>[at(t,0,y),at(t,width,y),at(t,width,h),at(t,0,h)]
    // All internal joints share edges and have no coincident end faces.
    if(a===driveEdge[0]||direction<0){
      const [a0,a1,a2,a3]=cap(0)
      m.quad(a0,a3,a2,a1,0xafa99d,'stone')
    }
    if(b===driveEdge[driveEdge.length-1]||direction<0){
      const [b0,b1,b2,b3]=cap(1)
      m.quad(b0,b1,b2,b3,0xafa99d,'stone')
    }
  }
  for(let i=1;i<driveEdge.length;i++)line(driveEdge[i-1],driveEdge[i],1,floor)
  const [,,a,b]=drive.planting
  line([drive.left,b],[drive.left,a],-1,y)
}
