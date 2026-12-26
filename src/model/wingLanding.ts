import type {Point,Polygon,Ring} from '../core/types'
import {frame,type Model} from './api'
import {direction,wall,type Face} from './wingFrame'

const pale=0xdeddd6, white=0xe7e7e2, frameGrey=0x758488, steel=0xb9c2bf
const reveal=0x88918e, sill=0xa7a5a0, glass=0x38515e, shoe=0x4d5150
const slate=0x666964, cap=0xb7b5aa
const level=.85, run=.41, rise=.13, depth=2.14, end=depth+5*run
const start=7.14, foot=18.96, railBack=.41
const left=3.18,right=6.79
export const planterCorner:Point=[-4.66,.018]
const ramp=(x:number)=>level-(level-.09)*Math.min(1,Math.max(0,(x-start)/(foot-start)))

export type Pavement={shape:Polygon,at:(p:Point)=>number}
export type Guard={shape:Polygon,top:number}

/** Approximate the small flight and the long sloping edge on the lake side.
 * Use the adjusted B ring. Its 10 -> 11 is the pre-edit 11 -> 12. */
export function lakeLanding(ring:Ring){
  const basis=frame(ring[10],direction(ring[10],ring[11]))
  const {q,local}=basis
  const rect=(a:number,b:number,c:number,d:number):Polygon=>[[q(a,c),q(b,c),q(b,d),q(a,d)]]
  const stepHeight=(v:number)=>level-rise*Math.min(5,Math.max(0,Math.ceil((v-depth)/run)))
  const walks:Pavement[]=[
    {shape:rect(left,right,0,end),at:p=>stepHeight(local(p)[1])},
    {shape:rect(right,start,0,depth),at:()=>level},
    {shape:rect(start,foot,railBack,depth),at:p=>ramp(local(p)[0])}
  ]
  const guards:Guard[]=[
    {shape:rect(left-.094,left+.065,.08,end+.042),top:level+.94},
    {shape:rect(right-.06,right+.095,depth-.05,end+.042),top:level+.94},
    {shape:rect(right,foot,depth-.047,depth+.067),top:level+.94},
    {shape:rect(start,foot,railBack-.065,railBack+.054),top:level+.94},
    {shape:rect(planterCorner[0],left,planterCorner[1],1.91),top:1.18}
  ]
  return {...basis,walks,guards}
}

function lakeWall(s:Face,h:number,detail:boolean){
  const {w,box,panel,edge}=s
  // The taller slot is only about one ninth of the wall. A separate
  // glazed strip reaches the opposite corner just above the ramp.
  const a=4.71,b=6.55,c=4.47,t=3.86,r=w-.16
  box(-.12,w+.07,.036,h-.08,-.21,.109,pale,'plaster')
  box(-.191,w+.128,h-.14,h+.105,-.33,.18,white,'plaster')
  panel(a-.074,b+.074,t,15.84,.122,reveal)
  panel(a,b,3.94,15.73,.149,glass,'darkGlass')
  panel(c,r,.13,t-.072,.153,0x486573,'glass')
  box(c-.071,r+.047,t-.058,t+.04,.087,.25,frameGrey,'metal')
  for(let j=0;j<3;j++){
    const y=3.94+3.93*j
    panel(a,b,y+.08,y+1.04,.157,0x273c48,'darkGlass')
    if(detail){
      panel(a+.04,b-.04,y+1.12,y+3.78,.16,j===2?0x3b4b5c:0x283b48,j===1?'lit':'glass')
      for(const z of [y+.071,y+1.06,y+3.81])panel(a,b,z-.035,z+.035,.196,steel)
    }
    panel(a,b,y,y+.114,.19,0x71818a)
  }
  for(const x of detail?[a,5.61,b]:[5.61])box(x-.045,x+.045,3.91,15.78,.113,.201,frameGrey,'metal')
  if(detail){
    edge(a-.05,b+.05,15.8,.12,.229,shoe)
    box(a-.055,b+.051,15.76,15.842,.096,.241,steel,'metal')
    box(c-.064,r+.094,.08,.268,.13,.238,sill)
    for(let j=0;j<=9;j++){
      const x=c+(r-c)*j/9
      panel(x-.043,x+.043,.19,t-.052,.177,frameGrey)
      if(j>1&&j<9)panel(x+.054,x+(r-c)/9-.054,2.85,3.69,.165,j%5?0x55747d:0x637e81,j===6?'lit':'glass')
    }
    for(const y of [1.41,2.797])panel(c,r,y,y+.069,.185,steel)
    for(let j=0;j<2;j++){
      const x=c+1.067*j
      panel(x,x+1.05,level,3.13,.204,0x314851,'darkGlass')
      for(const u of [x+.027,x+1.045])box(u-.023,u+.023,level,3.21,.184,.256,steel,'metal')
      const handle=x+(j?.151:.92)
      box(handle-.023,handle+.023,1.61,2.19,.246,.305,steel,'metal')
    }
    panel(c,c+2.16,.84,1.01,.258,steel)
    box(c-.06,c+2.17,3.135,3.5,.139,.285,0x3c647b,'metal')
  }
}

function approach(s:Face,detail:boolean){
  const {box,p,m,panel}=s
  const paving=0xadaeae
  box(left,start,.02,level,-.072,depth,0xb8b9b5,'paving')
  for(let i=0;i<5;i++){
    const v=depth+run*i,y=level-(i+1)*rise
    box(left,right,.02,y,v,v+run,paving,'paving')
    if(detail){
      box(left-.005,right+.005,y-.048,y+.006,v+run-.069,v+run+.013,sill,'stone')
      panel(left,right,y-.073,y-.056,v+run+.003,shoe)
    }
  }
  const incline=(a:number,b:number,d:number,e:number,z:number,k:number,paved:boolean,c:number)=>{
    m.quad(p(a,ramp(a)+z,d),p(b,ramp(b)+z,d),
      p(b,ramp(b)+k,e),p(a,ramp(a)+k,e),c,paved?'paving':'stone')
  }
  incline(start,foot,depth,railBack,0,0,true,0xb5b6b2)
  m.quad(p(start,.037,depth),p(foot,.037,depth),p(foot,ramp(foot),depth),p(start,level,depth),0x928e87,'stone')
  m.quad(p(foot,.037,railBack),p(start,.037,railBack),p(start,level,railBack),p(foot,ramp(foot),railBack),0x85837e,'stone')
  m.quad(p(foot,.037,depth),p(foot,.037,railBack),p(foot,ramp(foot),railBack),p(foot,ramp(foot),depth),sill,'stone')
  for(const d of [railBack,depth]){
    const a=d===depth?right:start
    if(a<start)box(a,start,level,level+.728,d-.059,d+.059,pale,'plaster')
    for(const v of [d-.06,d+.06])incline(start,foot,v,v,0,.712,false,pale)
    incline(start,foot,d+.069,d-.069,.712,.712,false,sill)
    for(const x of [start,foot])
      box(x-.011,x+.011,ramp(x)-.02,ramp(x)+.714,d-.062,d+.062,pale,'plaster')
    if(a<start)m.beam(p(a,level+.89,d),p(start,level+.89,d),.051,.051,steel)
    m.beam(p(start,level+.89,d),p(foot,ramp(foot)+.89,d),.051,.051,steel)
    if(detail){
      for(let i=0;i<9;i++){
        const x=start+(foot-start)*i/8
        box(x-.026,x+.026,ramp(x)+.704,ramp(x)+.89,d-.026,d+.026,frameGrey,'metal')
      }
      if(d===depth)for(let j=1;j<6;j++){
        const x=start+(foot-start)*j/6
        panel(x-.011,x+.011,ramp(x)+.027,ramp(x)+.702,d+.066,0x9d9993)
      }
    }
  }
  for(const x of [left,right]){
    for(const offset of [-.058,.058]){
      const a=x+offset
      m.quad(p(a,.058,depth),p(a,.058,end),p(a,.322,end),p(a,level+.231,depth),pale,'plaster')
    }
    m.quad(p(x-.068,.322,end),p(x+.068,.322,end),p(x+.068,level+.231,depth),p(x-.068,level+.231,depth),sill,'stone')
    box(x-.059,x+.059,.046,.32,end-.02,end+.01,pale,'plaster')
    for(const h of detail?[.54,.89]:[.89]){
      m.beam(p(x,level+h,depth),p(x,.09+h,end+.04),.054,.054,steel)
      if(x===left)m.beam(p(x,level+h,.364),p(x,level+h,depth),.054,.054,steel)
    }
    for(const t of x===left?[-.78,0,.5,1]:[0,.5,1]){
      const y=level-Math.max(0,t)*(level-.09),v=depth+t*(end-depth)
      box(x-.027,x+.027,y-.035,y+.895,v-.027,v+.027,steel,'metal')
    }
  }
}

function planter({m,p,box}:Face,detail:boolean){
  const [a,d]=planterCorner,b=left
  box(a,b,.019,.497,d,1.91,slate)
  box(a-.026,b+.024,.498,.563,-.013,1.944,cap)
  box(a+.126,b-.129,.562,.59,.16,1.783,0x534b36,'stone')
  for(let i=0;i<7;i++){
    const x=a+.64+i*1.086
    const crown=.34+.071*((i*5)%3)
    m.cylinder(p(x,.745,.937),crown,.364,i%3?0x405a24:0x556c36,'foliage',crown*1.18,detail?8:5)
    if(!detail)continue
    for(const s of [-1,1]){
      const r=.21+.04*(i%2)
      m.cylinder(p(x+.186*s,.931,.943+.141*s),r,.312,i%2?0x547737:0x697e38,'foliage',r*.612,7)
      m.cylinder(p(x-.254*s,.748,1.416),r,.323,i%3===0?0x718635:0x48682b,'foliage',r*.8,6)
    }
  }
}

export function lakeEnd(m:Model,ring:Ring,h:number,detail:boolean){
  const s=wall(m,ring[10],ring[11])
  lakeWall(s,h,detail)
  approach(s,detail)
  planter(s,detail)
}
