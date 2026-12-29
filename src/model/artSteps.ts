import type { Model,Surface } from './api'
import {courtStep} from './artStepPlan'

const {west,foot,width,run,landing,base,rise,rear,lip,thickness,high,rail,count}=courtStep
const east=west+width,mid=foot-run,second=mid-landing,top=second-run
const crest=base+2*rise
const wall=0xb6bbbe,cap=0xc7c9ca,face=0xb6b2aa,tread=0xc8c6c0
const metal=0xe5ebed,trim=0x424448

// The inner court has one continuous paving map. Repeat its campus UVs
// and colour here, lifted by 9 mm. The factors below approximate reduced
// sky under the gallery and beside the retaining walls. No shadow image.
function contact(m:Model){
  const outer=west-thickness,tip=foot+lip,end=top-.55,y=.114
  const xs=[-576.60,-576.28,-575.46,outer,west,west+.26,west+1.31,
    east-.42,east,east+.23,east+.69,east+1.72]
  const zs=[rear-1.42,rear,rear+.41,114.8,rear+1.42,end-1.38,end-.27,end,
    foot,foot+.19,foot+.69,tip,tip+.15,tip+.53,tip+1.53,137.45,138.03]
  const shade=(x:number,z:number)=>{
    const distance=(u:number,v:number)=>Math.hypot(Math.max(0,u),Math.max(0,v))
    const wall=distance(Math.max(outer-x,x-west),Math.max(end-z,z-tip))
    const body=distance(Math.max(west-x,x-east),Math.max(end-z,z-foot))
    const pier=distance(Math.max(east-.42-x,x-east),Math.max(rear-z,z-rear-.41))
    const d=Math.min(body,wall,pier,x-xs[0])
    const fade=(v:number)=>Math.min(1,Math.max(0,v))
    const cover=fade(Math.min((east+1.72-x)/1.72,(z-rear+1.42)/2,(end+.02-z)/.24))
    const corridor=fade(Math.min((outer+.79-x)/1.74,(138.03-z)/1.61,(z-114.8)/1.75))
    const roof=1-.5*Math.max(cover,corridor)
    const edge=1-.66*Math.max(0,1-d/1.48)**4
    return roof*edge
  }
  for(let j=1;j<zs.length;j++)for(let i=1;i<xs.length;i++){
    const x=xs[i-1],u=xs[i],z=zs[j-1],v=zs[j]
    if(x>=outer&&u<=east&&z>=end&&v<=foot)continue
    if(x>=outer&&u<=west&&z>=foot&&v<=tip)continue
    if(u<=outer&&z<114.8)continue
    const a=shade(x,v),b=shade(u,v),c=shade(u,z),d=shade(x,z)
    if(Math.min(a,b,c,d)<.999)
      m.quad([x,y,v],[u,y,v],[u,y,z],[x,y,z],0xcebfac,'paving',[x,v,u,z],[a,b,c,d])
  }
}

/** The open stair against the courtyard elevation of the Arts College.
 * A high stone return, dark kerbs and paired tubular rails are visible
 * in image 4. The underside of the upper platform is a real opening. */
export function artSteps(m:Model,detail:boolean){
  const block=(a:number,b:number,c:number,d:number,y:number,t:number,
               color:number,surface:Surface='plaster')=>
    m.box([(a+b)/2,(y+t)/2,(c+d)/2],[b-a,t-y,d-c],color,0,surface)
  if(detail)contact(m)
  // The western wall projects beyond the first riser. Its exposed face
  // has a rough course and a pale cap, unlike the tiled right parapet.
  block(west-thickness,west,top,foot+lip,.084,base+high-.07,0xbcbdbd,'artStone')
  block(west-thickness-.013,west+.022,top,foot+lip+.019,base+high-.07,base+high,cap,'stone')
  const right=east-.18
  const start=west+.132,end=right-.126
  const guard=(p:number,q:number,y:number,t:number)=>{
    const u=east-.106
    m.beam([u,y+rail,p],[u,t+rail,q],.069,.071,metal)
    const n=Math.ceil((p-q)/1.46)
    if(!detail){
      const h=rail-.245,x=u-.06
      m.quad([x,y+h-.026,p],[x,t+h-.026,q],[x,t+h+.026,q],[x,y+h+.026,p],metal,'metal')
      for(let j=0;j<=n;j++){
        const z=p+(q-p)*j/n,d=y+(t-y)*j/n
        m.quad([u,d+.645,z-.025],[u,d+.645,z+.025],[u,d+rail,z+.025],[u,d+rail,z-.025],metal,'metal')
      }
      return
    }
    m.beam([u-.06,y+rail-.245,p],[u-.06,t+rail-.245,q],.052,.052,metal)
    m.beam([u-.055,y+rail-.025,p],[u-.055,t+rail-.025,q],.034,.036,0x797f82)
    for(let j=0;j<=n;j++){
      const z=p+(q-p)*j/n,d=y+(t-y)*j/n
      block(u-.026,u+.026,z-.025,z+.025,d+.645,d+rail,metal,'metal')
      block(u-.082,u,z-.022,z+.022,d+rail-.267,d+rail-.216,metal,'metal')
      if(j<n)for(let k=1;k<6;k++){
        const f=(j+k/6)/n,v=p+(q-p)*f,h=y+(t-y)*f
        block(u-.009,u+.009,v-.008,v+.008,h+.682,h+rail-.021,0x849195,'metal')
      }
    }
  }
  for(const [z,y] of [[foot,base],[second,base+rise]]){
    const far=z-run,raised=y+rise
    // Solid side of the rising parapet, both faces alongside the walk.
    for(const u of [east,right]){
      const upper=y+.72
      const a:[number,number,number]=[u,.095,z],b:[number,number,number]=[u,.095,far]
      const c:[number,number,number]=[u,upper+rise,far],d:[number,number,number]=[u,upper,z]
      if(u===east)m.quad(a,b,c,d,wall,'plaster',undefined,[.67,.67,.94,.94])
      else m.quad(b,a,d,c,wall,'plaster',undefined,[.64,.64,.87,.87])
    }
    m.beam([east-.09,y+.71,z],[east-.09,raised+.71,far],.196,.067,cap,'stone')
    m.beam([west+.067,y+.106,z],[west+.067,raised+.106,far],.145,.245,trim,'stone')
    m.beam([right-.057,y+.106,z],[right-.057,raised+.106,far],.13,.245,trim,'stone')
    guard(z,far,y,raised)
    // A continuous backing joins both landings, with actual tread and
    // riser surfaces at close range. No coincident sloping top face.
    if(!detail){
      // Retain the tread edges when walking. A single ramp turns
      // the whole flight into a dark triangle between the rails.
      m.beam([(west+right)/2,y-.126,z],[(west+right)/2,raised-.126,far],right-west,.22,face,'stone')
      for(let i=0;i<count;i++){
        const low=y+i*rise/count,h=low+rise/count+.013
        const a=z-run*i/count,b=z-run*(i+1)/count
        m.quad([start,low-.017,a],[end,low-.017,a],[end,h,a],[start,h,a],
          face,'plaster',[0,low,end-start,h],[.36,.56,.76,.56])
        m.quad([start,h,a],[end,h,a],[end,h,b],[start,h,b],
          tread,'plaster',[0,0,end-start,a-b],[.89,1.1,.91,.66])
      }
    }else{
      m.beam([(start+end)/2,y-.126,z],[(start+end)/2,raised-.126,far],end-start,.24,face,'stone')
      for(let i=0;i<count;i++){
        const low=y+i*rise/count,high=low+rise/count
        const a=z-run*i/count,b=z-run*(i+1)/count
        // Approximate how much of the diffuse sky the tall west
        // return hides. Evaluate it once at the corners, keeping the
        // mobile and desktop shaders unchanged. Split across the width
        // so the shadow falls away gradually towards the open rail.
        const exposure=(u:number)=>{
          const h=base+courtStep.high-high,dx=.49+1.51*(u-west)
          return 1-(.49+.154*(crest-high)/(2*rise))*h*h/(h*h+dx*dx)
        }
        const xs=[start,west+.89,west+2.16,end]
        const bottom=i===0&&z===foot ? .087:low-.006
        const ledge=high-.021,level=high+.013
        for(let j=1;j<xs.length;j++){
          const l=xs[j-1],r=xs[j],s=exposure(l),t=exposure(r)
          const u=l-start,v=r-start
          m.quad([l,bottom,a],[r,bottom,a],[r,ledge,a],[l,ledge,a],
            face,'plaster',[u,low,v,ledge],[.823*s,.823*t,t,s])
          m.quad([l,ledge,a+.021],[r,ledge,a+.021],[r,level,a+.021],[l,level,a+.021],
            0xe7e2d5,'stone',[u,.32,v,.354],[s,t,t,s])
          m.quad([l,level,a+.021],[r,level,a+.021],[r,level,b],[l,level,b],
            tread,'plaster',[u,0,v,a+.021-b],[s,t,.73*t,.73*s])
          m.quad([l,ledge,a],[r,ledge,a],[r,ledge,a+.021],[l,ledge,a+.021],
            0x868680,'stone',[u,.32,v,.341],[s,t,t,s])
        }
        block(start+.036,end-.036,a-.045,a-.023,level,level+.003,0x737571,'metal')
      }
    }
    if(detail)for(const j of [2,9]){
      const v=z-j*run/count,h=y+j*rise/count+.33
      block(west+.001,west+.021,v-.064,v+.064,h-.05,h+.05,0xbebbb0,'metal')
      block(west+.021,west+.024,v-.05,v+.05,h-.025,h+.024,0x514f4d,'metal')
    }
  }
  block(right,east,foot-.064,foot+.006,.095,base+.705,wall)
  block(west,right,second,mid,.095,base+rise,tread,'stone')
  const turn=base+rise+.73
  block(right,east-.075,second,mid,.095,turn,wall)
  m.quad([east,.095,mid],[east,.095,second],[east,turn,second],[east,turn,mid],
    wall,'plaster',undefined,[.67,.67,.94,.94])
  block(east-.12,east,second,mid,turn-.057,turn,cap)
  for(const u of [west,right-.131])block(u,u+.131,second,mid,base+rise,base+rise+.214,trim,'stone')
  guard(mid,second,base+rise,base+rise)
  // Keep the transverse space at the top clear for pedestrians below it.
  block(west-thickness,east,top-.55,top,.09,crest,wall)
  block(east-.42,east,rear,rear+.41,.09,crest-.71,wall)
  block(west-thickness,west,rear,rear+.41,.09,crest-.71,wall)
  block(west-.16,west,rear,top,crest,crest+rail-.02,wall)
  block(west-thickness,east,rear,top-.55,crest-.65,crest,wall)
  block(west-thickness,east,rear,top-.55,crest-.71,crest-.65,0x868a8c)
  block(right,east,rear,top,crest,crest+rail-.02,wall)
  block(west-thickness,right,rear,rear+.18,crest,crest+rail-.02,wall)
  if(detail){
    block(west-thickness,right,rear+.18,top,crest,crest+.017,tread,'stone')
    block(right-.017,east+.017,rear,top,crest+rail-.02,crest+rail+.025,cap,'stone')
    block(west-thickness,right,rear-.01,rear+.19,crest+rail-.02,crest+rail+.025,cap,'stone')
  }
}
