import type {Model,Surface} from './api'
import type {Vec} from '../core/types'
import {artDisplay} from './artDisplay'
import {artPlanting} from './artPlanting'
import {capX,capY,count,east,edge,end,foot,green,join,knee,lamp,leaves,level,lip,
        rail,rise,run,spur,stair,stations,terrace,toe,top,west} from './artLawnPlan'

const granite=0xf8e7de, coping=0xf8e6ce, tile=0xeeeae6, brushed=0xb3b5ae
const lawn=0x88a53f, warmWhite=0xf8fcff

function screen(m:Model,detail:boolean){
  // The return runs along the outer parapet, beside the passage.
  const screens=leaves.concat([[[-518.87,215.58],[-518.87,212.11]]])
  for(const [[a,u],[b,v]] of screens){
    const width=Math.hypot(b-a,v-u),yaw=Math.atan2(u-v,b-a)
    const slat=(x0:number,x1:number,y0:number,y1:number,d:number)=>{
      const s=(x0+x1)*.5/width
      m.box([a+s*(b-a),green+(y0+y1)*.5,u+s*(v-u)],
        [x1-x0,y1-y0,d],warmWhite,yaw,'plaster')
    }
    if(!detail){slat(0,width,.015,2.04,.068);continue}
    const step=.158,hole=.055,pos=.586
    slat(0,width,.018,pos,.086)
    slat(0,width,pos+8*step,2.04,.086)
    for(let i=0;i<8;i++){
      const y=pos+step*i
      slat(0,width,y+hole,y+step,.086)
    }
    // Narrow through-openings in the upper part of both leaves.
    const columns=Math.round(width/.232)
    for(let i=0;i<=columns;i++){
      const x=width*(i-.5)/columns
      slat(i?x+hole*.5:0,i<columns?x+width/columns-hole*.5:width,pos,pos+step*8,.079)
    }
    m.cylinder([a,green+1.013,u],.058,2.07,brushed,'metal',.058,8)
    for(const t of [.14,1.78])m.cylinder([a,green+t,u],.071,.1,0x535958,'metal',.071,8)
  }
}

/** Unfolded stonework along the two edges. Keep the mortar courses
 * horizontal on a sloping wall. Use a narrow flat stone above the face. */
function parapet(m:Model,left:boolean,detail:boolean){
  const x=(z:number)=>left?capX(z):east-.105
  const q=(z:number,s:number,y:number):Vec=>[x(z)+s,y,z]
  const knots=[top,end,toe]
  for(let j=1;j<knots.length;j++){
    const a=knots[j-1],b=knots[j]
    const ya=capY(a),yb=capY(b),w=.105
    const panel=(u:number,v:number,s:number,loA:number,loB:number)=>{
      const h=capY(u)-.055,k=capY(v)-.055
      const inner=left?s>0:s<0
      const light=inner?(left?.38:1.72):1
      const r=1.42
      m.quad(q(u,s,loA),q(v,s,loB),q(v,s,k),q(u,s,h),granite,'artStone',
        [u*r,loA*r,v*r,loB*r,v*r,k*r,u*r,h*r],[.48*light,.48*light,light,light])
    }
    const a0=level(a)-.05,b0=level(b)-.05
    if(left){
      panel(b,a,w,b0,a0)
      panel(a,b,-w,.08,.08)
    }else{
      panel(a,b,-w,a0,b0)
      panel(b,a,w,.08,.08)
    }
    m.quad(q(b,-.128,yb),q(b,.128,yb),q(a,.128,ya),q(a,-.128,ya),coping,'artStone',
      [0,b,.256,b,.256,a,0,a])
    for(const s of [-1,1])m.beam(q(a,.116*s,ya-.033),q(b,.116*s,yb-.033),
      .027,.068,coping,'stone')
    if(detail&&j===1){
      const side=left?.14:-.14
      const z0=a+.14,z1=b-1.16
      m.beam(q(z0,side,capY(z0)+.041),q(z1,side,capY(z1)+.041),.047,.051,brushed,'metal')
      for(let i=0;i<=14;i++){
        const z=z0+(z1-z0)*i/14
        m.beam(q(z,side*.48,capY(z)-.065),q(z,side,capY(z)+.041),
          .026,.026,0x666e64,'metal')
      }
    }
  }
  for(const z of [top,toe]){
    const y=capY(z)
    m.quad(q(z,-.105,.08),q(z,.105,.08),q(z,.105,y),q(z,-.105,y),granite,'artStone')
  }
}

/** The short western platform turns down separately. The western corner,
 * cap and recessed shadow are inferred from the left edge of the banner. */
export function artLawn(m:Model,detail:boolean){
  const block=(x0:number,x1:number,z0:number,z1:number,low:number,high:number,
               color:number,surface:Surface='artStone')=>
    m.box([(x0+x1)*.5,(low+high)*.5,(z0+z1)*.5],[x1-x0,high-low,z1-z0],color,0,surface)
  const path=(x:number,w:number,a:number,b:number,ya:number,yb:number)=>{
    const u=x-w*.5,v=x+w*.5
    m.quad([u,yb,b],[v,yb,b],[v,ya,a],[u,ya,a],0xded4c1,'paving')
  }
  block(spur,east,join,top,.08,green-.115,granite)
  block(spur,east,join,top,green-.115,green,lawn,'grass')
  path(-520.2,1.36,join-.1,top,green+.041,green+.025)
  block(east-.20,east,join,top,green-.09,green+.28,coping)
  for(const [a,b] of [[top,knee],[knee,lip]]){
    const ya=terrace(a),yb=terrace(b)
    for(const x of [spur,west]){
      const [u,v]=x===spur?[a,b]:[b,a]
      const yu=terrace(u),yv=terrace(v)
      m.quad([x,.08,u],[x,.08,v],[x,yv,v],[x,yu,u],granite,'artStone',
        [u,.08,v,.08,v,yv,u,yu],[.54,.56,.99,.99])
    }
    m.quad([spur,yb,b],[west,yb,b],[west,ya,a],[spur,ya,a],lawn,'grass')
    path(-538.8,1.03,a,Math.min(b,226),ya+.038,terrace(Math.min(b,226))+.038)
    m.beam([spur,ya+.072,a],[spur,yb+.072,b],.19,.23,coping)
  }
  path(-538.8,1.03,join-.08,top,green+.038,green+.038)
  m.beam([spur,green+.072,join],[spur,green+.072,top],.19,.23,coping)
  // Short connector between the front corner and the top of the
  // return wall where the two gradients diverge.
  const corner=capX(top)-.105
  m.quad([west,level(knee),knee],[corner,green,top],[corner,capY(top),top],
    [west,green,knee],granite,'artStone',[0,0,4.9,1.31,4.9,2.31,0,1.31])
  m.beam([west,green+.051,knee],[corner,capY(top),top],.14,.092,coping)
  const lipY=terrace(lip)
  const front=(a:number,b:number,y:number,z:number,s:number,t:number)=>{
    m.quad([a,.08,z],[b,.08,z],[b,y,z],[a,y,z],granite,'artStone',
      [a*1.47,.12,b*1.47,.12,b*1.47,y*1.47,a*1.47,y*1.47],[s*.44,t*.45,t,s])
  }
  front(spur,-539.00,lipY,lip,1.13,1.02)
  front(-539.00,-538.32,lipY,lip,.73,1.34)
  front(-538.32,west,lipY,lip,1.34,1.87)
  block(-539.55,-539.0,lip-.31,lip+.095,.08,lipY+.258,granite)
  front(-539.55,-539,lipY+.258,lip+.098,2.53,2.03)
  block(spur,west,lip-.158,lip,lipY,lipY+.054,0xb8ae98,'metal')
  if(detail){
    block(-538.95,-537.33,lip+.003,lip+.016,.08,3.72,0x35474c,'darkGlass')
    block(-539,-537.05,lip+.009,lip+.103,3.72,4.62,0xbba494)
    m.beam([spur,lipY+.097,lip],[-536.16,lipY+.097,lip],.044,.047,brushed,'metal')
    for(let i=0;i<5;i++){
      const x=spur+.11+i*1.32
      block(x-.018,x+.018,lip-.11,lip-.072,lipY,lipY+.1,brushed,'metal')
    }
    for(let i=0;i<=9;i++){
      const z=top+(lip-top)*i/9
      m.beam([west-.06,terrace(z),z],[west-.06,terrace(z)+.108,z],.034,.034,brushed,'metal')
      if(i){
        const v=top+(lip-top)*(i-1)/9
        m.beam([west-.06,terrace(v)+.1,v],[west-.06,terrace(z)+.1,z],.039,.035,brushed,'metal')
      }
    }
  }
  // Fixed outer footprint, including two low approach steps at the toe.
  block(west,east,toe-.09,toe,.08,foot,granite)
  block(west,east,toe,toe+.39,.08,.32,tile,'paving')
  block(west,east,toe+.39,toe+.78,.08,.20,tile,'paving')
  for(const x of [west,east-.21])block(x,x+.21,toe,toe+.39,.08,.52,coping)
  m.quad([west,.08,lip],[west,.08,toe],[west,foot,toe],[west,level(lip),lip],
    granite,'artStone',[lip,.08,toe,.08,toe,foot,lip,level(lip)])
  for(const side of [true,false])parapet(m,side,detail)
  artPlanting(m,detail)
  screen(m,detail)
  // Keep the treads when walking. Fine edge bands and the lamp rims
  // are near-only, but a flat ramp would erase the entire stair.
  for(let i=0;i<count;i++){
    const a=top+i*run,b=a+run,y=green-rise*i+.019
    // Separate horizontal and vertical faces. No overlapping blocks
    // between two consecutive steps.
    m.quad([stair,y,b],[edge,y,b],[edge,y,a],[stair,y,a],
      tile,'paving',undefined,[1.48,1.4,1.19,1.25])
    for(const x of [stair,edge])m.quad([x,y-rise-.022,b],[x,y-rise-.022,a],[x,y,a],
      [x,y,b],0xc0b8a9,'stone')
    m.quad([stair,y-rise,b],[edge,y-rise,b],[edge,y,b],[stair,y,b],
      0xedeef0,'paving',undefined,[.99,.92,1.48,1.48])
    if(detail)m.quad([stair,y-.024,b+.012],[edge,y-.024,b+.012],[edge,y+.002,b+.012],
      [stair,y+.002,b+.012],0xf9f7ee,'stone',undefined,[1.4,1.4,1.57,1.57])
  }
  if(detail){
    for(const z of stations){
      const y=level(z)+lamp
      m.cylinder([rail,y-lamp*.5,z],.033,lamp+.046,warmWhite,'metal',.033,8)
      m.cylinder([rail,y-lamp+.04,z],.075,.102,brushed,'metal',.053,8)
      m.cylinder([rail,y-.03,z],.063,.046,0xffe4ae,'lit',.068,8)
      m.cylinder([rail,y,z],.088,.032,warmWhite,'plaster',.08,8)
    }
  }else{
    for(const z of stations){
      const y=level(z)
      m.box([rail,y+(lamp-.058)*.5,z],[.073,lamp-.058,.073],warmWhite,0,'metal')
      m.box([rail,y+lamp-.03,z],[.126,.056,.126],0xffe4ae,0,'lit')
    }
  }
  artDisplay(m,detail)
}
