import {frame} from './api'
import type {Polygon,Ring} from '../core/types'
import {direction,length,type Face} from './wingFrame'

const sill=.54,head=21.115
const dark=0x2b3b41,cap=0x546a72,stainless=0xb8c3c6,chalk=0xdadbd3
const base=0x999487,leaf=0x44575a,grey=0x8b9796

/** Preserve the outside footprint and replace only the shell immediately
 * behind the panes. The fifth-storey roof still closes the whole room. */
export function insideEntry(ring:Ring){
  const {q}=frame(ring[2],direction(ring[2],ring[3]))
  const w=length(ring[2],ring[3])
  return [q(.064,0),q(.064,-7.64),q(w-.064,-7.64),q(w-.064,0)]
}

/** View through the ground floor glass. A stair rising from left to right
 * can be seen from the walk. Its far end and landings are estimates. */
function stairs(f:Face,level:number,to:number,detail:boolean){
  const {m,p,box,panel}=f
  const start=4.28,end=11.48,slope=(to-level)/(end-start)
  const elevation=(x:number)=>level+slope*(x-start)
  const z=-3.46,back=z-2.32
  m.beam(p(start,level-.192,z-1.16),p(end,to-.192,z-1.16),2.32,.252,leaf,'hall')
  const flight=25
  if(detail)for(let i=1;i<=flight;i++){
    const a=start+(i-1)*(end-start)/flight,b=start+i*(end-start)/flight
    const y=elevation(b)
    panel(a,b,y-.268,y,z+.003,0x988f7d,'hall')
    panel(a,b,y-.038,y,z+.009,0xe1d7be,'hall')
    m.quad(p(a,y,z),p(b,y,z),p(b,y,back),p(a,y,back),chalk,'hall')
    m.quad(p(a,elevation(a),back),p(a,elevation(a),z),p(a,y,z),p(a,y,back),base,'hall')
  }
  box(end,end+2.54,to-.26,to,back-.06,z+.18,0xabb2aa,'hall')
  for(const d of [z,back]){
    const bar=(r:number,a:number,c:number)=>m.beam(p(start,level+a,d),p(end,to+a,d),r,r,c,'hall')
    bar(.094,-.089,dark)
    bar(.058,1.02,stainless)
    if(detail){
      for(let i=1;i<=6;i++)bar(.021,.15*i,i%2?stainless:grey)
      for(let i=0;i<=6;i++){
        const x=start+i*(end-start)/6
        box(x-.024,x+.024,elevation(x)-.14,elevation(x)+1.04,d-.028,d+.028,stainless,'hall')
      }
      box(end,end+2.54,to+.986,to+1.043,d-.038,d+.038,stainless,'hall')
      for(let i=1;i<=2;i++)box(end+1.27*i-.026,end+1.27*i+.026,to,to+1,d-.026,d+.026,grey,'hall')
    }
  }
}

function stairHall(f:Face,detail:boolean){
  const {box,panel,w}=f
  // Continuous back and side linings cover the bright plaster of the cut.
  const d=-7.594
  panel(0,w,sill,head,d,0x696755,'hall')
  for(const x of [.084,w-.084])
    box(x-.029,x+.029,sill,head,d-.04,.026,0x717977,'hall')
  box(0,w,.022,sill,d-.07,.217,0xbcb298,'hall')
  box(0,w,head-.248,head,d,.053,grey,'hall')
  for(let i=0;i<5;i++){
    const y=sill+i*4.106
    const next=y+4.106
    for(let j=0;j<6;j++){
      const a=w*j/6,b=w*(j+1)/6
      const door=!j||j===3||j===4
      panel(a+.114,b-.114,y,y+3.78,d+.037,door?0x263234:0xb1a693,'hall')
      panel(a+.17,b-.17,y+2.76,y+3.47,d+.073,0xa8afab,'hall')
      if(!detail)continue
      if(!door)panel(a+.452,b-.452,y+.986,y+2.36,d+.07,0x495859,'hall')
      else panel(a+.26,b-.26,y+.036,y+2.54,d+.073,j===3?0x16272a:0x445057,'hall')
      if(j%2)box(a+.493,a+1.99,next-.382,next-.313,-2.41,-2.23,0xffefca,'hall')
    }
    if(i<4){
      const floor=next-.26
      box(.064,w-.064,floor,next,d,-5.835,base,'hall')
      box(12.22,w-.08,floor,next,-5.86,-1.83,grey,'hall')
      box(.064,3.64,floor,next,-5.86,-1.83,grey,'hall')
      stairs(f,y,next,detail&&i<2)
    }
    if(i){
      panel(12.24,w,y,y+.944,-1.86,leaf,'hall')
      panel(0,3.636,y,y+.944,-1.86,leaf,'hall')
      panel(12.24,w,y+.935,y+1,-1.849,stainless,'hall')
    }
  }
  for(const x of [1.55,3.412,14.98,19.059]){
    box(x-.149,x+.149,sill,head,-2.26,-1.94,grey,'hall')
    if(detail)panel(x-.124,x+.124,sill,head,-1.93,chalk,'hall')
  }
}

function sliding(f:Face,detail:boolean){
  const {p,yaw,w,panel,box,m}=f
  const span=w/12,a=4*span,b=8*span
  // The fixed middle panels overlap the two outer sliding leaves.
  const header=3.204
  box(a-.142,b+.142,header,3.62,-.052,.209,0xaebcbb,'metal')
  box(a-.135,a+.07,sill,header,-.09,.18,stainless,'metal')
  box(b-.07,b+.135,sill,header,-.09,.18,stainless,'metal')
  for(let i=0;i<4;i++){
    const x=a+i*span,e=x+span
    const fixed=i===1||i===2,z=fixed?.088:.012
    panel(x,e,sill,header,z,fixed?0x9aa8ac:0x313937,'atriumGlass')
    for(const v of [x,e])panel(v-.016,v+.016,sill,header,z+.013,cap)
    panel(x,e,sill,sill+.071,z+.016,stainless)
    if(fixed)panel(x,e,1.68,1.768,z+.011,0xe58127)
    if(!detail)continue
    panel(x,e,header-.047,header,z+.013,grey)
    if(fixed){
      panel(x-.025,e+.025,sill+.07,sill+.089,.151,dark)
      for(const h of [.622,2.986])panel(x-.041,x+.065,h,h+.046,.15,stainless)
    }
  }
  box(w/2-1.11,w/2+1.11,3.247,3.56,.209,.246,0x24649a,'metal')
  if(detail){
    m.sign('启明楼 B座',p(w/2,3.408,.261),1.51,.205,yaw,0xfafcf4)
    for(const [x,label] of [[a-.084,'出口'],[b+.084,'入口']] as const){
      box(x-.206,x+.206,1.224,1.837,.177,.22,0x237aa0,'metal')
      m.sign(label,p(x,1.568,.234),.339,.185,yaw,0xfafcf4)
      panel(x-.142,x+.142,1.354,1.373,.228,0xd7f1ee)
    }
  }
}

export function entryCurtain(f:Face,h:number,detail:boolean){
  const {box,panel,w,edge}=f
  const pitch=w/12,a=4*pitch,b=8*pitch
  stairHall(f,detail)
  box(0,w,head-.046,h+.04,-.24,.126,0x455458,'metal')
  box(0,w,.025,sill,-.086,.155,0xc8bfb1,'mosaic')
  box(0,w,sill-.047,sill,.145,.207,stainless,'metal')
  for(let j=0;j<12;j++){
    const x=j*pitch
    const opening=j>=4&&j<8
    if(!opening)panel(x,x+pitch,sill,3.62,.048,(j%3?0x718c95:0x628690),'atriumGlass')
    panel(x,x+pitch,4.611,head,.048,
      [0x83979b,0x789099,0x758d99,0x648890,0x68848c][(j*3)%5],'atriumGlass')
  }
  for(let i=0;i<=20;i++){
    const y=i<3?sill+(3.62-sill)*i/3:i===3?3.62:4.611+(head-4.611)*(i-4)/16
    const band=(x:number,e:number)=>{
      if(detail)box(x,e,y-.033,y+.034,-.044,.113,i%4?dark:cap,'metal')
      panel(x,e,y-.032,y+.03,.129,i%4?dark:cap)
      if(detail)edge(x,e,y+.036,.114,.13,grey)
    }
    if(i>0&&i<3){band(0,a);band(b,w)}
    else band(0,w)
  }
  // Three ventilating rows are visible above the arcade and on the
  // unshaded return. Keep the top grille darker than the entry louvres.
  for(const j of [0,1,3,4]){
    const y=j?4.611+(4*j-1)*(head-4.611)/16:3.62
    const high=j?y+(head-4.611)/16:4.611
    panel(0,w,y+.032,high-.031,.071,j===4?0x4c5b60:0x879399)
    if(detail)for(let i=0;i<13;i++){
      const lo=y+.056+i*(high-y-.093)/13
      panel(0,w,lo,lo+.037,.093,j===4?grey:0xc4caca)
    }
  }
  for(let j=0;j<=12;j++){
    const u=j*pitch,capEdge=j===0||j===12,r=capEdge?.086:.043
    const bottom=j>4&&j<8?3.61:sill-.014
    if(detail||capEdge)box(u-r,u+r,bottom,head,-.094,.168,cap,'metal')
    panel(u-r+.004,u+r-.004,bottom,head,.178,capEdge?dark:0x506269)
    if(detail)panel(u-r+.004,u-r+.02,bottom,head,.179,0x9aaaad)
  }
  sliding(f,detail)
}

export const entryLevel=.301
export const outerPost=(u:number)=>6.316+.0161*(u-13.84)
const lip=(u:number)=>outerPost(u)+.207
const end=16.82

/** The front cut is not parallel to the entry wall. Use these same
 * polygons for rendering, inside the walk grid, and for a low camera. */
export function entranceSteps(ring:Ring){
  const {q}=frame(ring[2],direction(ring[2],ring[3]))
  const tread=(x:number,to:number,z:number,d:number,height:number,bias=false)=>{
    const line=(u:number,v:number)=>q(u,v+(bias?lip(u):0))
    const plan:Polygon=[[line(x,z),line(to,z),line(to,d),line(x,d)]]
    return {plan,height}
  }
  const w=length(ring[2],ring[3])
  const base:Polygon=[[q(0,-.08),q(end,-.08),q(end,lip(end)),q(0,lip(0))]]
  const side:Polygon=[[q(end,-.076),q(end+.376,-.076),q(end+.376,lip(end)-.032),q(end,lip(end)-.032)]]
  return [
    {plan:base,height:entryLevel},
    tread(5.1,13.704,0,.362,.15,true),
    {plan:side,height:.15},
    tread(w/3-.32,w*2/3+.32,.132,.496,sill),
    tread(w/3-.32,w*2/3+.32,.496,.828,.419)
  ]
}

export function entryPaving(f:Face,ring:Ring,detail:boolean){
  const {m,p,box,w}=f
  const slabs=entranceSteps(ring)
  for(const [i,{plan,height}] of slabs.entries()){
    const y=i>2?entryLevel-.012:.036
    m.prism(plan,y,height-y,i>2?0xb3b6b3:i?0xb6a695:0xb0a090,i>2?'stone':'paving')
  }
  if(!detail)return
  const rule=(a:number,b:number,d:number,y:number,c:number,width=.015)=>
    m.beam(p(a,y,d+lip(a)),p(b,y,d+lip(b)),width,.008,c)
  rule(0,end,-.01,entryLevel+.003,0xd4c8b8,.027)
  rule(5.1,13.704,.343,.153,0xd4c8b8,.029)
  const joint=(x:number,d:number,to:number,y:number)=>
    m.beam(p(x,y,d+lip(x)),p(x,y,to+lip(x)),.013,.007,0x73665b)
  for(let j=1;j<19;j++){
    const u=end*j/19
    joint(u,-.444,-.026,entryLevel+.002)
    if(u>5.1&&u<13.7)joint(u,.021,.326,.152)
    m.beam(p(u,.061,lip(u)+.003),p(u,.297,lip(u)+.003),.009,.009,0x776c5c)
  }
  rule(0,end,-.444,entryLevel+.002,0x776c5c)
  box(w/3-.32,w*2/3+.32,.496,.54,.467,.509,0xd0d4cd)
  box(w/3-.32,w*2/3+.32,.378,.419,.799,.841,0xd0d4cd)
}
