import { seeded } from '../core/geometry'
import type { Polygon } from '../core/types'
import { frame } from './api'
import type { Site } from './teaching'

/** Metric estimates from the three views in docs/MINGYUAN.md.
 * Use a single frame for the ten-storey facade above the podium and
 * the walking surface, even when the detail group is unloaded. */
export const officeOrigin:[number,number]=[113.62,343.66]
export const officeYaw=Math.atan2(-24.45,18.58)
export const officeFrame=frame(officeOrigin,officeYaw)
export const lobbyHeight=1.91
const l=-.89,r=13.09,wing=15.41,start=3.71,end=7.97,count=11,paving=.056
const run=(end-start)/count,rise=(lobbyHeight-paving)/count
const left=l+.093,right=r-.093,rear=.12,returnEdge=wing-.096
const hedge=[13.66,30.59,6.41,8.15] as const
export const lampU=16.63,lampV=8.56
export const uplights=[-4.16,14.43,20.45,25.54]
const rimV=7.42,rimU=-17.56
const railMetal=0xbac9ce,railShadow=0x78868d,steel=0x2d424e

/** Lower edge used by the screen-space check against the gallery controls. */
export function officeStepCorners(){
  return [officeFrame.p(l,0,end),officeFrame.p(r,0,end)]
}

/** Match the centre of each tread. Smooth motion avoids eleven camera jolts. */
export function mingyuanHeight(x:number,z:number) {
  if(x<105||z<342||x>124||z>361)return 0
  const [u,v]=officeFrame.local([x,z])
  if(u<l||u>wing||v<0)return 0
  if(v<=start)return lobbyHeight
  if(u>r||v>end+run/2)return 0
  return paving+rise*Math.min(count,(end-v)/run+.5)
}

export function mingyuanBarriers():Polygon[] {
  const {q}=officeFrame
  const rect=(a:number,b:number,z:number,w:number):Polygon=>[[q(a,z),q(b,z),q(b,w),q(a,w)]]
  return [
    rect(l,left+.042,.015,end-.04),rect(l,.073,.02,rear+.038),
    rect(right-.044,r,start-.12,end-.04),rect(right,wing,start-.147,start),
    rect(returnEdge-.04,wing,0,start),
    rect(...hedge),rect(lampU-.124,lampU+.124,lampV-.124,lampV+.124),
    ...uplights.map(x=>rect(x-.33,x+.33,8.21,8.83)),
    rect(rimU,l,rimV-.078,rimV+.078)
  ]
}

function stairRails(s:Site) {
  const {m,p,beam}=s
  const post=(x:number,y:number,z:number)=>{
    m.cylinder(p(x,y+.515,z),.033,1.062,railMetal,'metal',.031,8)
    m.cylinder(p(x,y+.035,z),.071,.071,railShadow,'metal',.064,8)
  }
  const a=start+run*.48,b=end-run*.48,corner=start-.086
  for(const x of [left,right]){
    for(const i of [0,2,4,6,8,10])post(x,lobbyHeight-rise*i,a+run*i)
  }
  for(const z of [rear,.98,1.85,2.72,corner]){
    post(left,lobbyHeight,z)
    post(returnEdge,lobbyHeight,z)
  }
  for(const x of [right,(right+returnEdge)*.5])post(x,lobbyHeight,corner)
  for(const h of [.204,.465,.728,1.036]){
    const w=h>1?.078:.029,c=h>1?0xd4deda:railMetal,hi=lobbyHeight+h
    for(const x of [left,right]){
      beam([x,hi,x===left?rear:corner],[x,hi,a+.012],w,w,c)
      beam([x,hi,a],[x,paving+h+.014,b+.34],w,w,c)
    }
    beam([left,hi,rear],[.08,hi,rear],w,w,c)
    beam([right,hi,corner],[returnEdge,hi,corner],w,w,c)
    beam([returnEdge,hi,corner],[returnEdge,hi,rear],w,w,c)
  }
}

/** The panorama shows a red silhouette over the left rail and its short
 * return. Keep a few post feet visible. The folds are an approximation.
 * The rail beneath it and the walkable limits of the stair are unchanged. */
function railCover({m,p}:Site,detail:boolean){
  const front=start-.046,top=lobbyHeight+1.118,w=.067,tint=0xbf1b18
  // Both sides and the top follow a mitred strip. Openings at the feet
  // are kept below the bottom rail.
  const levels=detail?32:2,tail=detail?8:1
  function row(i:number){
    const around=i>levels,t=around?(i-levels)/tail:i/levels
    const z=around?rear:front+(rear-front)*t
    const u=around?left+(-.119-left)*t:left
    const pleat=detail?Math.sin(i*1.71+.35)*.6+Math.cos(i*2.09)*.4:0
    const slit=(v:number)=>Math.max(0,1-Math.abs(z-v)/.186)
    const hem=lobbyHeight+.041+.431*slit(1.85)+.208*slit(.98)+.022*pleat
    const h=top+.004*pleat
    const side=(k:number,y:number,edge:number)=>{
      const d=k*(w+edge)
      return p(u+(i<=levels?d:0),y,z+(i>=levels?d:0))
    }
    const ext=.013+.008*pleat
    return {
      back:side(-1,hem,ext),a:side(-1,h,0),b:side(1,h,0),
      face:side(1,hem,ext),light:.871+.15*pleat
    }
  }
  let a=row(0)
  m.quad(a.back,a.face,a.b,a.a,tint,'plaster')
  for(let i=1;i<=levels+tail;i++){
    const b=row(i),x=a.light,y=b.light
    m.quad(a.back,a.a,b.a,b.back,tint,'plaster',undefined,[x*.56,x,y,y*.56])
    m.quad(a.a,a.b,b.b,b.a,tint,'plaster')
    m.quad(a.b,a.face,b.face,b.b,tint,'plaster',undefined,[x,x*.64,y*.64,y])
    a=b
  }
  m.quad(a.face,a.back,a.a,a.b,tint,'plaster')
}

function steps(s:Site,detail:boolean) {
  const {box,quad}=s
  box(l,wing,0,lobbyHeight,-.17,start,0xbab8b2,'paving')
  for(let i=0;i<count;i++){
    const v0=start+i*run,v1=v0+run,y=lobbyHeight-i*rise
    box(l,r,0,y,v0,v1,[0x9cabbc,0xb4b9c1,0x929fad,0xa2aabb][i%4],'paving')
    if(!detail)continue
    // Veins of darker stone below the rounded lip, with joints continuing
    // across the vertical faces. Each row is a single collision-free strip.
    box(l-.005,r+.005,y-.047,y+.004,v1-.045,v1+.018,0xd4d1ca,'stone')
    box(l,r,y-.076,y-.047,v1-.008,v1+.006,0x686964,'stone')
    quad([l,y+.002,v1-.061],[r,y+.002,v1-.061],[r,y+.002,v1-.087],[l,y+.002,v1-.087],0x777976)
    for(let j=0;j<12;j++){
      const u=l+(j+(i%2?.59:.12))*(r-l)/12
      quad([u,y+.006,v1+.018],[u+.016,y+.006,v1+.018],[u+.016,y+.006,v0],[u,y+.006,v0],0x747570)
      quad([u,y-rise,v1+.021],[u+.016,y-rise,v1+.021],[u+.016,y,v1+.021],[u,y,v1+.021],0x73746e)
    }
  }
  if(!detail)return
  stairRails(s)
  // Blue directional markers on the stone, small enough to leave
  // the horizontal joints legible when seen from the square.
  for(const [x,i,sign] of [[5.87,4,-1],[10.67,10,1],[12.2,10,1]]){
    const y=lobbyHeight-i*rise+.006,v=start+(i+.53)*run
    box(x-.244,x+.244,y-.009,y,v-.113,v+.113,0x226da9,'metal')
    for(const k of [-1,1])s.beam([x+k*.064,y+.006,v+.012*sign],[x,y+.006,v-.073*sign],.03,.006,0xe7e6de)
    box(x-.013,x+.013,y+.003,y+.011,v-.055,v+.084,0xedefee,'metal')
  }
}

function canopy(s:Site,detail:boolean,anchor:number){
  const {beam,box,quad}=s
  const a=1.42,b=14.2,depth=5.82,h=6.89
  quad([a,h,depth],[b,h,depth],[b,h,-.12],[a,h,-.12],0x68b9c8,'skylight')
  box(a,b,h-.157,h,depth-.089,depth,0x4b6c77,'metal')
  const axis=(i:number)=>a+.22+i*(b-a-.44)/8
  for(let i=0;i<=8;i++){
    const x=axis(i)
    box(x-.056,x+.056,h-.367,h-.028,-.45,depth-.214,0x213847,'metal')
    if(detail){
      for(const y of [h-.397,h-.067])box(x-.114,x+.114,y,y+.04,-.36,depth-.168,steel,'metal')
      box(x-.123,x+.123,h-.42,h-.018,depth-.242,depth-.174,0x506973,'metal')
    }
    if(i%2){
      beam([x,anchor,-.24],[x,h,depth-.54],.091,.091,0xe2e8ef)
      if(detail){
        beam([x,h+.38,depth-1.28],[x,h+.012,depth-.54],.097,.097,0x9aa9a9)
        box(x-.147,x+.147,anchor-.17,anchor+.19,-.36,.068,0x878b87,'metal')
        box(x-.116,x+.116,h-.091,h+.115,depth-.715,depth-.413,0x809093,'metal')
      }
    }
  }
  for(let i=1;i<=6;i++){
    const z=depth*i/7
    box(a+.089,b-.089,h-.178,h-.007,z-.045,z+.045,steel,'metal')
    if(detail)box(a,b,h-.03,h+.027,z-.021,z+.021,0x829499,'metal')
  }
  if(detail)for(let i=0;i<=16;i++){
    const x=axis(i/2)
    box(x-.023,x+.023,h-.013,h+.031,0,depth,0x7b939a,'metal')
  }
}

/** Large glass sheets and slender vertical caps. Doors and entrance signs
 * replace panes and trim at the sill so horizontal beams never cross the doors. */
function lobby(s:Site,detail:boolean,top:number){
  const {box,p,m,yaw}=s
  const y=lobbyHeight
  box(.032,15.4,y-.007,top,-.28,-.092,0x74b5c7,'glass')
  for(const y0 of [4.22,5.43,6.56,7.73,top-.087]){
    box(.023,15.44,y0-.04,y0+.04,-.138,.006,steel,'metal')
  }
  for(let i=0;i<=16;i++){
    const x=.159+.951*i
    if(i%2&&!detail)continue
    const sill=(x>3.18&&x<6.84||x>8.92&&x<12.57)?4.23:y
    box(x-.034,x+.034,sill,top,-.182,.019,steel,'metal')
    if(detail)box(x-.023,x+.023,sill,top,.012,.047,0x536775,'metal')
  }
  for(const x of [5.02,10.74]){
    box(x-1.92,x+1.92,y,4.22,-.154,.046,0x6c9eaa,'darkGlass')
    box(x-1.97,x+1.97,4.17,4.31,-.12,.24,0x6c7578,'metal')
    if(!detail)continue
    for(const dx of [-1.904,-.946,0,.946,1.904]){
      box(x+dx-.026,x+dx+.026,y,4.195,.015,.11,0x465867,'metal')
    }
    for(const dx of [-.216,.216]){
      const u=x+dx
      m.cylinder(p(u,y+1.08,.196),.024,1.27,0xe6d4ac,'metal',.024,8)
      for(const h of [.531,1.62])box(u-.02,u+.02,y+h-.02,y+h+.02,.028,.191,0xb2ad9e,'metal')
    }
    box(x-1.92,x+1.92,y,y+.086,-.07,.101,0x5b686c,'metal')
    box(x-1.904,x+1.904,y+.987,y+1.026,.046,.055,0x91b9b9,'metal')
    if(x>9)for(const dx of [-.94,.94]){
      box(x+dx-.553,x+dx+.553,4.432,4.918,-.083,.064,0x1a67ac,'metal')
      m.sign(dx<0?'出 口':'入 口',p(x+dx,4.674,.082),.819,.302,yaw,0xf3f8f4,'sans-serif',0,.84)
    }
  }
  if(!detail)return
  box(7.226,8.326,2.4,4.008,-.039,.126,0x478fb4,'metal')
  box(7.243,8.309,2.493,3.339,.117,.138,0xa6cdd1,'metal')
  m.sign('明远楼',p(7.776,3.738,.148),.923,.317,yaw,0xf4f4ec,'serif',0,.69)
  for(let i=0;i<4;i++)box(7.37,8.2,2.68+i*.137,2.704+i*.137,.136,.153,0x61829e,'metal')
}

export function towerLobby(s:Site,detail:boolean,level:(i:number)=>number) {
  steps(s,detail)
  railCover(s,detail)
  lobby(s,detail,level(2))
  canopy(s,detail,level(2)+1.86)
  border(s,detail)
  lighting(s,detail)
  if(detail)covers(s)
}

/** Clipped greenery and the side rail visible in the view towards Yiming.
 * Keep the western return open for the existing passage below the skyway. */
function border(s:Site,detail:boolean) {
  const {box,beam,quad}=s
  const [a,b,v,w]=hedge
  box(a,b,.006,.214,v,w,0xbcbbb1)
  box(a+.04,b-.04,.207,.229,v+.045,w-.045,0x54473b)
  box(a+.14,b-.14,.228,1.07,v+.176,w-.156,0x577849,'plaster')
  box(rimU,l,.012,.119,rimV-.114,rimV+.114,0x969589)
  for(const h of [.207,.971,1.105])beam([rimU,h,rimV],[l,h,rimV],.058,.058,railMetal)
  for(let i=0;i<=13;i++){
    const x=rimU+(l-rimU)*i/13
    box(x-.037,x+.036,.109,1.116,rimV-.036,rimV+.036,railShadow,'metal')
    if(detail&&i>0)for(let j=1;j<6;j++){
      const u=x-j*(l-rimU)/78
      box(u-.015,u+.015,.222,.966,rimV-.015,rimV+.015,railMetal,'metal')
    }
  }
  if(!detail)return
  for(let i=1;i<14;i++){
    const x=a+i*(b-a)/14
    box(x-.012,x+.012,.076,.213,w-.047,w+.003,0x838174)
  }
  const r=seeded(36041)
  const foliage=[0x688945,0x79994e,0x627f42,0x8ca754,0xa3bf59,0x586c3b,0x688743]
  for(let i=0;i<104;i++){
    const u=a+.158+i*(b-a-.316)/104
    for(let j=0;j<10;j++){
      const x=u+.12*r(),width=.118+.062*r(),c=foliage[Math.floor(foliage.length*r())]
      if(j<6){
        const y=.274+.139*j+r()*.069,z=w-.178+.064*r()
        quad([x-width,y-.056,z],[x+.011,y-.107,z+.05],
          [x+width*.55,y+.038,z+.112],[x-.026,y+.113,z-.038],c,'plaster')
      }else{
        const y=1.077+r()*.061,z=v+.339+(j-6)*.378+r()*.11
        quad([x-.14,y-.096,z+.11],[x+.007,y+.018,z+.234],
          [x+.136,y,z-.009],[x-.009,y-.035,z-.211],c,'plaster')
      }
    }
  }
}

function lighting(s:Site,detail:boolean) {
  const {box,m,p,beam,quad}=s
  const white=0xe4e4d9
  m.cylinder(p(lampU,3.433,lampV),.097,6.768,white,'metal',.054,10)
  m.cylinder(p(lampU,.264,lampV),.129,.426,railMetal,'metal',.119,10)
  beam([lampU,6.78,lampV],[lampU,6.97,lampV+.47],.103,.09,white)
  box(lampU-.157,lampU+.157,6.894,7.034,lampV+.376,lampV+1.356,railShadow,'metal')
  box(lampU-.129,lampU+.129,6.858,6.904,lampV+.521,lampV+1.223,0xfff3cf,'opal')
  for(const x of uplights){
    const z=8.52
    box(x-.33,x+.33,.389,.463,z-.311,z+.307,white,'metal')
    for(const k of [-1,1]){
      const u=x+k*.279
      beam([u,.422,z-.255],[u,.422,z+.25],.043,.052,white)
      for(const t of [-1,1])box(u-.025,u+.025,0,.422,z+.251*t-.024,z+.251*t+.024,white,'metal')
      box(u-.023,u+.023,.426,.835,z-.067,z+.069,0x9a9c98,'metal')
    }
    // A tilted light on a metal yoke. The pale back faces the observer.
    beam([x,.726,z+.139],[x,.964,z-.158],.514,.416,white)
    if(detail){
      const face=(a:number,b:number,d:number,c:number,e:number,color:number)=>{
        const v=(u:number,y:number):[number,number,number]=>[x+u,.855+y*.78+e*.625,z+y*.625-e*.78]
        quad(v(a,d),v(a,c),v(b,c),v(b,d),color,'metal')
      }
      face(-.279,.279,-.241,.238,.216,railShadow)
      face(-.212,.212,-.173,.171,.219,0xc8cabb)
      for(let j=-3;j<=3;j++)face(-.216,.216,j*.048-.008,j*.048+.007,-.203,railMetal)
      for(const k of [-1,1])box(x+k*.293-.017,x+k*.293+.017,.771,.834,z-.027,z+.027,0x747774,'metal')
    }
  }
}

/** Flush round covers read from the oblique view. Only surface appearance
 * is represented. No service type or pipework is inferred. */
function covers({p,m,box}:Site) {
  for(const [u,v] of [[.45,16.67],[5.57,17.13],[2.24,12.4]]){
    m.cylinder(p(u,.053,v),.397,.019,0x493e34,'metal',.396,32)
    m.cylinder(p(u,.062,v),.361,.008,0x252628,'metal',.361,32)
    m.cylinder(p(u,.067,v),.338,.007,0x72675b,'metal',.338,32)
    for(let k=-5;k<=5;k++){
      const d=k*.054,x=Math.sqrt(.317**2-d*d)
      box(u-x,u+x,.07,.074,v+d-.006,v+d+.006,0x494441,'metal')
      box(u+d-.006,u+d+.006,.071,.076,v-x,v+x,0x524f45,'metal')
    }
    for(const k of [-1,1]){
      const x=u+k*.262
      box(x-.023,x+.023,.071,.078,v-.039,v+.039,0x2a2828,'metal')
    }
    m.cylinder(p(u,.077,v),.082,.009,0x847663,'metal',.081,12)
  }
}
