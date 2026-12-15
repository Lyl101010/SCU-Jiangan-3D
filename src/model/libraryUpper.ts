/** Upper landing framed by two rows of trees. The side stairs and rear
 * grade are design estimates. All visible stair heights, collision ramps
 * and the return to grass use a single section in the library frame. */
import layout from '../../data/library-terrace.json'
import type {Polygon,Vec} from '../core/types'
import type {Model,Surface} from './api'
import {fanPalm} from './fanPalm'
import {terraceFrame,terraceYaw} from './libraryTerrace'

const {p,q,local}=terraceFrame
const {upper,rise}=layout
const {west,east,wall,deck,sideWidth,sideRun,sideCount,second,centralWidth,run,count,slope,toe}=upper
const mid=(west+east)*.5,half=centralWidth*.5
const start=wall-sideRun*sideCount,landing=second+run*count
const lawn=deck+rise*count
type Quad=[Vec,Vec,Vec,Vec]
type Flight={a:number,b:number,at:number,n:number,depth:number,top:number}
export const sideFlights:Flight[]=[west,east-sideWidth].map(a=>
  ({a,b:a+sideWidth,at:start,n:sideCount,depth:sideRun,top:deck}))
export const centreFlight:Flight={a:mid-half,b:mid+half,at:second,n:count,depth:run,top:lawn}
export const tallPalm=p(-12.06,.629,-122.44)
export const upperBeds=[[west,mid-half],[mid+half,east]]
const grassEnd=.007
const pathA=mid-upper.pathWidth/2,pathB=mid+upper.pathWidth/2
const going=(toe-slope)/upper.pathCount,drop=(lawn-grassEnd)/upper.pathCount

// Curve both shoulders down into the retained grassy bank. Use the same
// diagonal for the rendered patches and for the collision surface.
export function shoulder(side:number,t:number,w:number){
  const u=mid+side*(upper.pathWidth/2+w*(east-west-upper.pathWidth)/2)
  const bend=1-.92*w**1.66*(1-Math.exp(-7*t))
  return p(u,grassEnd+(lawn-grassEnd)*(1-t)*bend,slope+t*(toe-slope))
}
function shoulders(patch:(a:Quad)=>void,close?:(a:Quad)=>void){
  for(const side of [-1,1])for(let i=0;i<14;i++){
    const a=i/14,b=(i+1)/14
    const xy=(t:number,w:number)=>shoulder(side,t,w)
    for(let j=0;j<6;j++){
      const l=j/6,r=(j+1)/6
      const q:Quad=[xy(a,l),xy(b,l),xy(b,r),xy(a,r)]
      if(side<0)q.reverse()
      patch(q)
    }
    if(close){
      const f=xy(a,1),g=xy(b,1)
      close([f,g,[g[0],-.08,g[2]],[f[0],-.08,f[2]]])
    }
  }
}
export const upperSection={start,mid,landing,lawn,grassEnd,...upper}

export function inUpper(x:number,z:number){
  const [u,v]=local([x,z])
  if(u<west||u>east||v<start||v>toe)return false
  return v>=wall||u<=west+sideWidth||u>=east-sideWidth
}

export function upperWalk(register:(points:Quad)=>void,obstacle:(poly:Polygon)=>void){
  const floor=(a:number,b:number,v:number,w:number,y:number,end=y)=>
    register([p(a,y,v),p(a,end,w),p(b,end,w),p(b,y,v)])
  const border=(a:number,b:number,v:number,w:number)=>
    obstacle([[q(a,v),q(b,v),q(b,w),q(a,w)]])
  floor(west,east,wall,second,deck)
  floor(west,east,landing,slope,lawn)
  shoulders(register)
  floor(pathA,pathB,slope,slope+going*.5,lawn)
  floor(pathA,pathB,slope+going*.5,toe,lawn,grassEnd+.5*drop)
  for(const {a,b,at,n,depth,top} of [...sideFlights,centreFlight]){
    const high=at+depth*n
    // Interpolate through the tread centres, tapering into the landing.
    floor(a,b,at,high-depth*.5,top-(n-.5)*rise,top)
    floor(a,b,high-depth*.5,high,top)
  }
  for(const [a,b] of upperBeds)border(a,b,second,landing)
  border(west+sideWidth,east-sideWidth,wall-.016,wall+.034)
  border(-12.21,-11.91,-122.59,-122.29)
  for(const x of [west,east])border(x-.019,x+.019,wall,slope+1.89)
}

export function libraryUpper(m:Model,detail:boolean){
  const slab=(a:number,b:number,v:number,w:number,low:number,high:number,c:number,surface:Surface='stone')=>
    m.box(p((a+b)*.5,(low+high)*.5,(v+w)*.5),[b-a,high-low,w-v],c,terraceYaw,surface)
  const apron=(a:number,b:number,v:number,w:number,y:number)=>{
    slab(a,b,v,w,-.065,y-.113,0x615144)
    slab(a,b,v,w,y-.113,y,0x9a8877)
    if(!detail)return
    for(let j=v+.731;j<w-.12;j+=.731)slab(a,b,j,j+.013,y-.002,y+.004,0x695d55)
    for(let i=a+.983;i<b-.1;i+=.983)slab(i,i+.011,v,w,y-.004,y+.003,0x67594e)
    for(const u of [a+.089,b-.089])slab(u-.089,u+.089,v,w,y-.04,y+.014,0x837566)
  }
  apron(west,east,wall,second,deck)
  apron(west,east,landing,slope,lawn)
  // Large, offset retaining blocks. The uppermost course carries the lip.
  const l=west+sideWidth,r=east-sideWidth
  slab(l,r,wall-.038,wall+.015,deck-.127,deck-.015,0xb3a393)
  for(let i=0;i<4;i++){
    const high=deck-.144-i*.314,low=high-.299
    let a=l
    for(let j=0;a<r-.045;j++){
      const b=Math.min(r,a+(i%2&&j===0?.82:1.463))
      const c=[0x5d5046,0x716050,0x645549,0x695849][(j+i*3)%4]
      slab(a+.006,b-.006,wall-.026,wall+.003,low,high,c)
      a=b
    }
  }
  for(const {a,b,at,n,depth,top} of [...sideFlights,centreFlight]){
    for(let i=0;i<n;i++){
      const v=at+i*depth,y=top-(n-1-i)*rise
      slab(a,b,v,v+depth,.026,y,i%2?0x806e5b:0x8d7966)
      slab(a,b,v-.012,v+.016,y-.043,y-.002,0xb5a490)
      if(!detail)continue
      for(let x=a+(i%2?.497:.961);x<b-.062;x+=.961){
        slab(x,x+.013,v+.018,v+depth,y-.022,y+.004,0x564b42)
        slab(x,x+.013,v-.006,v+.017,y-.178,y-.043,0x51483d)
      }
    }
  }
  for(const [a,b] of upperBeds){
    slab(a,b,second,landing,.036,lawn-.08,0x736254)
    slab(a,b,second,landing,lawn-.08,lawn+.018,0xafa088)
    slab(a+.089,b-.089,second+.093,landing-.092,lawn+.018,lawn+.042,0x483b28)
    slab(a+.121,b-.121,second+.191,landing-.191,lawn+.042,lawn+.357,0x3c562c,'foliage')
    if(detail){
      slab(a,b,second-.017,second+.032,deck+.29,deck+.332,0x524437)
      for(let x=a+.736;x<b-.086;x+=.736)
        slab(x,x+.015,second-.009,second+.012,deck,lawn-.077,0x514335)
    }
  }
  fanPalm(m,tallPalm,8.29,4116,detail)
  fanPalm(m,p(-14.61,lawn+.042,-118.53),3.55,8426,detail)
  // The thin pole in the same gap carries a pale overhanging head.
  const pole=-15.67,z=-118.63
  m.cylinder(p(pole,lawn+2.43,z),.068,4.86,0xbbbbb4,'metal',.046,8)
  m.beam(p(pole,7.19,z),p(pole+.314,7.21,z-.252),.056,.059,0xd4cec1,'metal')
  m.box(p(pole+.36,7.197,z-.289),[.397,.118,.183],0xdee0d7,terraceYaw+.69,'metal')
  m.box(p(pole+.36,7.128,z-.289),[.359,.031,.156],0xffedd0,terraceYaw+.69,'lit')
  // Conjectural central connection to the loop. With equal horizontal
  // runs and a common vertical drop, each side meets the grass at its
  // uphill end and the front risers hide the soil beneath.
  shoulders(q=>m.quad(...q,0x8fac5a,'grass'),q=>m.quad(...q,0x72614e))
  for(let i=0;i<upper.pathCount;i++){
    const low=slope+(i+1)*going,high=lawn-i*drop
    slab(pathA,pathB,low-going,low,-.064,high,i%2?0x907b69:0x9b8872)
    slab(pathA,pathB,low-.025,low+.012,high-.059,high-.001,0xbba990)
    if(detail){
      for(let u=pathA+(i%2?.596:1.171);u<pathB-.06;u+=1.171){
        slab(u,u+.012,low-going,low-.03,high-.012,high+.003,0x635448)
        slab(u,u+.012,low-.019,low+.008,high-drop,high-.044,0x67594d)
      }
      for(const edge of [pathA,pathB]){
        const a=edge===pathA?edge:edge-.104
        slab(a,a+.104,low-going,low,high-.037,high+.03,0x806e60)
      }
    }
  }
}
