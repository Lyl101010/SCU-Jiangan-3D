import type {Polygon,Ring,Vec} from '../core/types'
import type {frame,Model,Surface} from './api'

// The northeast elevation seen in SCU 37484. Local x points towards
// Shuiming, v decreases from the plaza to the lake. See docs/LIBRARY.md.
type Axes=ReturnType<typeof frame>&{yaw:number}
const ledge:Ring=[[27.72,-26.11],[27.72,-41.09],[25.76,-41.09],[25.76,-26.11]]
const tall:Ring=[[28.28,-49.35],[28.28,-58.48],[25.68,-58.48],[25.66,-47.39],[26.22,-47.39]]
const pier:Ring=[[26.85,-58.48],[26.85,-63.20],[23.25,-64.01],[24.86,-57.42],[25.59,-58.48]]
const shape=(axes:Axes,b:Ring):Polygon=>[b.map(([u,v])=>axes.q(u,v))]
export function eastLibraryBarriers(axes:Axes){
  return [ledge,tall,pier].map(r=>shape(axes,r))
}

export const eastRows={
  low:{base:1.34,pitch:4.42},
  high:{base:1.59,pitch:4.41}
} as const
const low=[-26.11,-26.91,-27.98,-29.10,-30.36,-31.56,-32.82,-34.01,-35.26,-36.46,-37.71,-38.84,-40.03,-41.09]
const high=[-49.35,-50.55,-51.60,-52.70,-53.75,-54.68,-55.54,-56.52,-57.50,-58.48]
const clear=[[1.89,5.39],[6.27,9.96],[10.76,14.43],[15.23,18.89],[19.71,23.36]]
const grid=[[-31.59,-35.47],[-36.29,-40.15],[-40.78,-44.70],[-45.45,-49.28]]
const pane=0x99b7c7,rail=0x42505b,stone=0xd8b293,ash=0x705b4a

export function eastElevation(m:Model,axes:Axes,detail:boolean){
  const {p,yaw}=axes
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,c:number,s:Surface='stone')=>
    m.box(p(u,y,v),[w,h,d],c,yaw,s)
  const panel=(x:number,a:number,b:number,y:number,h:number,c:number,s:Surface='metal')=>
    m.quad(p(x,y,a),p(x,y,b),p(x,h,b),p(x,h,a),c,s)
  const beam=(a:Vec,b:Vec,w=.062,h=.062,c=rail)=>m.beam(a,b,w,h,c,'metal')

  // Stone joints in the side wall above the podium. Recess the panes
  // between a sill, two short returns and a head.
  if(detail){
    for(let i=0;i<29;i++){
      const y=25.69-.87*i
      panel(26.17,-19.32,-49.11,y-.014,y+.014,ash)
      for(let j=0;j<24;j++){
        const z=-19.33-1.26*(j+(i%2)*.5)
        if(z< -49.1)break
        panel(26.17,z,z-.021,y-.854,y-.017,ash)
      }
    }
    panel(26.179,-28.16,-29.77,22.62,23.25,0x433f39,'darkGlass')
    for(let j=0;j<5;j++)panel(26.20,-28.17,-29.76,22.69+.111*j,22.73+.111*j,rail)
  }

  // Wide stone side fields surround a narrow strip of stair glazing.
  function slit(u:number,a:number,b:number,y:number,h:number,count:number){
    panel(u,a,b,y,h,0x6f8c99,'glass')
    if(!detail)return
    for(let j=0;j<=count;j++){
      const z=a+(b-a)*j/count
      panel(u+.038,z+.031,z-.031,y,h,rail)
    }
    for(let k=0;k<6;k++){
      const t=2.42+k*4.41
      if(t>y&&t+.59<h)panel(u+.009,a,b,t,t+.59,0x647480,'darkGlass')
      for(const level of [t,t+.59,t+2.21,t+3.96]){
        if(level>y+.04&&level<h-.04)panel(u+.026,a,b,level-.038,level+.038,rail)
      }
    }
    beam(p(u,y,a),p(u,y,b),.12,.1)
    beam(p(u,h,a),p(u,h,b),.12,.1)
  }
  slit(26.26,-19.98,-21.10,2.06,23.50,1)

  for(const [i,[a,b]] of grid.entries())for(const [level,[y,h]] of clear.entries()){
    if(i<2&&level<4)continue // These bays are hidden by the lower projection.
    panel(26.27,a,b,y,h,level===4?pane:0x557180,level===4?'lit':'glass')
    if(!detail)continue
    const w=Math.abs(a-b)
    for(const v of [a,b])box(26.288,(y+h)/2,v,.206,h-y,.076,0xb88d71)
    box(26.288,h+.029,(a+b)/2,.206,.058,w,0xcda788)
    box(26.31,y-.053,(a+b)/2,.25,.106,w,0xd1ac8e)
    for(let j=1;j<4;j++){
      const z=a+(b-a)*j/4
      panel(26.302,z+.033,z-.033,y,h,rail)
    }
    for(const t of [y+.04,y+1.08,h-.99,h-.05])panel(26.33,a,b,t-.035,t+.035,rail)
    if(level===4)panel(26.38,a,b,h-.082,h,rail)
  }

  // Each projection has its own soffit, returned sides and sloping
  // cover. Keep the floor bands in the moving model. The plate behind
  // the narrower north projection also masks the end of the stone wall.
  m.prism(shape(axes,ledge),0,1.98,0xae937c)
  m.prism(shape(axes,tall),0,1.98,0xb09880)
  m.prism(shape(axes,pier),0,27.65,stone)
  function projection(u:number,posts:number[],start:number,end:number,upper:boolean){
    const a=posts[0],b=posts[posts.length-1],foot=1.98
    const top=(z:number)=>start+(end-start)*(z-a)/(b-a)
    const side=upper?26.22:25.98
    const z0=upper?-47.39:a,z1=b
    const ret=upper?27.87:start
    const corner=p(u,start,a),other=p(u,end,b)
    const inner=p(side,ret,z0),back=p(upper?25.68:side,end,z1)
    m.quad(inner,corner,other,back,0x82786f,'roof')
    m.quad(p(side,foot,z0),p(u,foot,a),corner,inner,0x778fa5,'glass')
    m.quad(p(u,foot,b),p(upper?25.68:side,foot,z1),back,other,0x718398,'glass')
    if(upper){
      m.quad(p(25.68,24.7,z1),p(side,24.7,z0),inner,back,0x838b90,'metal')
      m.quad(p(side,foot,z0),p(25.68,foot,z1),p(25.68,24.7,z1),p(side,24.7,z0),0x716862,'stone')
    }
    const front=(z:number,y:number,offset=0)=>p(u+offset,y,z)
    m.quad(front(a,foot),front(b,foot),other,corner,pane,'lit')
    const row=upper?eastRows.high:eastRows.low
    for(let i=0;i<(upper?6:4);i++){
      // The dark strips centre about half a metre below the head of
      // each adjacent stone opening in the side photograph.
      const h=row.base+row.pitch*i
      const lo=Math.max(h-.43,foot)
      if(h+.60>lo)panel(u+.013,a,b,lo,h+.60,0x617d8d,'darkGlass')
      if(!detail)continue
      for(const y of [lo+.028,h+.61,h+1.53,h+3.09]){
        if(y<foot+.026)continue
        panel(u+.035,a,b,y-.032,y+.032,rail)
        beam(p(side,y,z0),p(u,y,a),.065,.061)
        if(!upper)beam(p(u,y,b),p(side,y,z1),.065,.061)
      }
    }
    if(!detail)return
    for(const z of posts){
      const left=z+.026,right=z-.026
      m.quad(front(left,foot,.052),front(right,foot,.052),front(right,top(right),.052),
        front(left,top(left),.052),rail,'metal')
      if(z===a||z===b)beam(front(z,foot),front(z,top(z)),.12,.12)
    }
    beam(corner,other,.14,.13)
    beam(inner,corner,.14,.13)
    beam(other,back,.14,.13)
    for(const at of [.25,.5,.75]){
      const x=side+at*(u-side),z=z0+(a-z0)*at
      beam(p(x,foot,z),p(x,ret+at*(start-ret),z))
    }
    if(upper){
      for(const y of [25.07,26.72,27.15]){
        panel(u+.031,a,b,y-.034,y+.034,rail)
        beam(p(side,y,z0),p(u,y,a))
      }
    }else{
      panel(u+.018,a,b,18.55,19.02,0x658199,'darkGlass')
      for(const y of [18.95,19.89])panel(u+.037,a,b,y-.04,y+.04,rail)
      // Small vents immediately behind the low parapet.
      for(const v of [-31.12,-38.88]){
        box(26.92,20.73,v,.83,.55,.73,0x918978,'metal')
        panel(27.35,v+.24,v-.24,20.49,20.90,rail)
      }
    }
  }
  projection(27.72,low,20.47,20.47,false)
  projection(28.28,high,29.37,27.59,true)
  slit(26.92,-59.63,-62.60,1.86,26.75,3)
  if(detail){
    for(let i=0;i<30;i++){
      const y=.74+i*.9
      panel(26.86,-58.5,-63.2,y,y+.025,ash)
    }
    box(26.86,27.695,-60.84,.29,.102,4.86,0xbaa38c)
  }

  // Side return of the high atrium. It is visible from Shuiming above
  // the side parapet and connects the curved front to the roof ring.
  const q=(z:number,y:number)=>p(3.32,y,z)
  const v0=-19.03,v1=-30.49
  m.quad(q(v0,27.24),q(v1,27.24),q(v1,29.30),q(v0,29.66),0x94b3c6,'glass')
  m.quad(q(v0,29.66),q(v1,29.30),p(2.89,29.30,v1),p(2.89,29.66,v0),rail,'metal')
  if(detail){
    for(let j=0;j<=10;j++){
      const v=v0+(v1-v0)*j/10
      beam(q(v,27.26),q(v,29.66-.036*j))
    }
    beam(q(v0,28.12),q(v1,28.12),.11,.11)
    beam(q(v0,29.66),q(v1,29.30),.12,.097)
  }
}
