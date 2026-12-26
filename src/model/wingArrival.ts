import type {Polygon} from '../core/types'
import type {Model} from './api'
import type {linkPlan} from './wingBridge'
import {wall} from './wingFrame'
import type {Wing} from './wingRoof'

type Link=ReturnType<typeof linkPlan>

/** SCU 35570 shows B and C over short steps and paired shafts. In
 * front of D the same photograph looks directly onto the red window
 * returns. Keep the end of that bridge seated at the wall. */
export function arrival(link:Link,k:Wing){
  const {target,anchor}=link,b=k==='B'
  const q=(x:number,d:number)=>target.q(anchor+x,d)
  const p=(x:number,y:number,d:number)=>target.p(anchor+x,y,d)
  const rect=(x:number,r:number,d:number,z:number):Polygon=>[[q(x,d),q(r,d),q(r,z),q(x,z)]]
  const left=b?-1.944:-2.374,right=1.77
  // An estimated wall bearing, contained under the bridge soffit.
  const shoe=k==='D'?{low:7.77,plan:rect(-1.37,1.6,-.008,.467)}:undefined
  const depth=b?1.994:2.72,run=b?.261:.306,lip=.016
  const head=b?.643:.704
  const treads=shoe?[]:Array.from({length:4},(_,i)=>{
    const far=depth-run*i,near=i===3?-.02:far-run
    const top=.07+(i+1)*(head-.07)/4
    // The walking surface ends at the leading edge of the nosing.
    const lower=rect(left,right,near,far)
    const end=far+lip,start=i===3?near:near+lip
    return {shape:rect(left,right,start,end),lower,far:end,near:start,top}
  })
  const posts=shoe?[]:[-1,1].flatMap(sign=>[true,false].map(silver=>{
    const d=silver?(b?.399:.493):(b?1.029:1.388)
    const r=silver?(b?.264:.36):(b?.18:.246)
    const x=sign*(silver?(b?1.33:1.25):(b?1.29:1.38))-(b?.442:.421)*d
    const plan:Polygon=[Array.from({length:16},(_,i)=>q(x+Math.cos(Math.PI*i/8)*(r+.027),
      d+Math.sin(Math.PI*i/8)*(r+.027)))]
    return {x,d,r,silver,plan}
  }))
  const door=shoe?undefined:rect(-1.776,1.775,-.06,.218)
  return {q,p,link,k,left,right,head,treads,posts,door,shoe}
}

type Portal=ReturnType<typeof arrival>
export function arrivalBlocks({door,posts}:Portal){return door?[door,...posts.map(s=>s.plan)]:[]}

export function drawArrival(m:Model,g:Portal,detail:boolean){
  const {p,q,left,right,treads,head,posts,shoe}=g
  if(shoe){
    const seat=wall(m,q(-1.37,0),q(1.6,0))
    seat.box(0,seat.w,7.916,8.14,-.008,.433,0xa9a89f,'stone')
    for(const x of [.48,seat.w-.48])
      seat.box(x-.292,x+.292,shoe.low,7.916,-.008,.345,0xa29f95,'stone')
    if(detail){
      seat.box(.012,seat.w-.012,8.044,8.103,.417,.467,0x65717a,'metal')
      for(const x of [.22,.54,seat.w-.54,seat.w-.22])
        seat.box(x-.012,x+.012,7.985,8.028,.43,.45,0x526169,'metal')
    }
    return
  }
  const stone=0x967675,edge=0xa6a9b6
  const end=wall(m,q(left,0),q(right,0))
  for(const {top,far,near,lower} of treads){
    m.prism(lower,.042,top-.086,stone,'linkFinish')
    end.box(0,right-left,top-.046,top,near-.016,far,edge,'stone')
    if(!detail)continue
    end.box(0,right-left,top-.061,top-.045,far-.02,far+.001,0x585850,'metal')
    for(const offset of [.067,.089])
      end.edge(.04,right-left-.04,top+.004,far-offset-.01,far-offset,0x625e52)
  }
  // The cylindrical jackets stop at the underside of the bridge.
  // Align the fine hoops and the single vertical lap on each exposed face.
  for(const {x,d,r,silver} of posts){
    const n=detail?22:12
    const point=(y:number)=>p(x,y,d)
    const surface=silver?'linkSleeve':'linkFinish'
    m.cylinder(point((8.14+head)*.5),r,8.14-head,silver?0xa4adbf:0xb5b2af,surface,r,n)
    m.cylinder(point(head+.046),r+.025,.092,0x5b5760,'metal',r+.024,n)
    m.cylinder(point(8.083),r+.031,.109,0x777d7b,'metal',r+.052,n)
    if(!detail)continue
    if(silver){
      for(let j=1;j<=6;j++)
        m.cylinder(point(8.14-j*1.214),r+.006,.021,0x30323b,'metal',r+.006,n)
      for(const sign of [-1,1]){
        const seam=(y:number)=>p(x+sign*(r+.001),y,d)
        m.beam(seam(head+.09),seam(8.051),.014,.013,0x5a6060)
      }
    }else{
      m.cylinder(point(7.97),r+.009,.037,0x96928d,'metal',r+.009,n)
      m.cylinder(point(head+.19),r+.005,.204,0x62617a,'stone',r+.005,n)
    }
  }
  // Reflective public entrance below a double-height stair window.
  // The closed leaves are flush. Their handles sit behind the column line.
  const f=wall(m,q(-1.77,0),q(1.77,0))
  const {w,box,panel}=f
  const frame=0x44535a,bright=0xbac7c6
  box(.012,w-.012,head,8.137,.018,.214,0x313f4b,'darkGlass')
  for(let i=0;i<4;i++){
    const u=w*i/4
    for(let j=0;j<2;j++){
      const k=j===1||i===0||i===3
      panel(u+.032,u+w/4-.032,j?4.32:head,j?8.02:4.17,.221,
        k?0x5b7a89:0x2b4855,k&&i===1?'lit':'glass')
    }
  }
  for(const y of [head,head+2.38,4.175,8.01])
    box(.01,w-.01,y,y+.091,.197,.271,y>4?frame:bright,'metal')
  for(let i=0;i<=4;i++){
    const x=i*w/4
    box(x-.037,x+.037,head,8.11,.195,.252,i%2?bright:frame,'metal')
  }
  if(!detail)return
  box(.018,w-.018,4.28,4.316,.197,.258,frame,'metal')
  for(let i=1;i<4;i++)box(.025,w-.025,4.245+i*.94,4.286+i*.94,.216,.262,frame,'metal')
  for(const sign of [-1,1]){
    const x=w*.5+sign*.117
    box(x-.022,x+.022,head+.779,head+1.398,.274,.311,bright,'metal')
    for(const y of [head+.809,head+1.379])
      box(x-.022,x+.022,y-.019,y+.019,.237,.297,frame,'metal')
  }
  panel(.065,w-.065,head+1.112,head+1.176,.262,0xa97343)
  box(.056,w-.056,3.871,3.935,.262,.313,0xfbdb9a,'lit')
}
