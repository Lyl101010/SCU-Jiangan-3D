import type {Model,Surface} from './api'
import {backFrame as rear,rearYaw,fromA,slotL,slotR,end} from './qimingArcade'
import {redStart,redEnd,returns,screens} from './qimingReturnPlan'

const pale=0xe8e0d2,edge=0xb4b4ae,trim=0x56616a,dark=0x2e414b
const glass=[0x536e7e,0x647a80,0x425663,0x617886,0x53727f]
const oxide=[0xcf4730,0xd04b32,0xda5036,0xd54732]
const p=(u:number,y:number,d:number)=>rear.p(fromA(u),y,d)
const pane=-.48

/** Use the stations measured towards the lecture hall, with positive
 * depth outward. The normal to the exposed faces points into the walk. */
function surface(m:Model){
  const front=(a:number,b:number,y:number,h:number,d:number,c:number,k:Surface='facingPanel')=>{
    if(a<b&&y<h)m.quad(p(b,y,d),p(a,y,d),p(a,h,d),p(b,h,d),c,k)
  }
  const head=(a:number,b:number,y:number,near:number,far:number,c:number,k:Surface='metal')=>
    m.quad(p(b,y,far),p(a,y,far),p(a,y,near),p(b,y,near),c,k)
  const box=(a:number,b:number,y:number,h:number,d:number,z:number,c:number,k:Surface='metal')=>{
    if(a<b&&y<h&&z>d)m.box(p((a+b)/2,(h+y)/2,(z+d)/2),[fromA(a)-fromA(b),h-y,z-d],c,
      rearYaw,k)
  }
  return {m,front,head,box}
}
type Wall=ReturnType<typeof surface>

function opening(f:Wall,a:number,b:number,y:number,h:number,i:number,detail:boolean,tilted:boolean){
  const {m,front,head}=f
  const shade=oxide[i%4],ink=i%11<3?'lit':'glass'
  // The red surfaces are the returns of the recess, not painted panes.
  m.quad(p(a,y,pane),p(a,y,0),p(a,h,0),p(a,h,pane),shade,'facingPanel')
  m.quad(p(b,y,0),p(b,y,pane),p(b,h,pane),p(b,h,0),shade,'facingPanel')
  head(a,b,y,pane,.011,0xb9aea2)
  head(a,b,h,.005,pane,0x813727)
  front(a,b,y,h,pane,glass[i%5],ink)
  const x=(a+b)/2,z=pane+.039
  const wide=b-a>1.4
  if(wide)front(x-.036,x+.036,y,h,z,trim,'metal')
  front(a,b,h-.754,h-.677,z+.004,trim,'metal')
  if(!detail)return
  for(const [l,r] of [[a,a+.066],[b-.066,b]])front(l,r,y,h,z,trim,'metal')
  for(const v of [y,y+.618,h-.065])front(a,b,v,v+.056,z+.01,trim,'metal')
  front(a-.01,b+.01,y-.049,y+.003,.014,0x9b9390,'metal')
  if(tilted){
    // A narrow outward casement at the wider pier. The fixed side and
    // all four edges use the same hinge. Its outer edge clears the lane.
    const z0=pane+.096,z1=.183,lo=y+.69,hi=h-.792
    const l=b-.08,r=l-.42
    m.quad(p(l,lo,z0),p(r,lo,z1),p(r,hi,z1),p(l,hi,z0),dark,'darkGlass')
    for(const v of [lo,hi])m.beam(p(l,v,z0),p(r,v,z1),.057,.045,trim)
    m.beam(p(r,lo,z1),p(r,hi,z1),.054,.058,trim)
  }
}

function redClassrooms(f:Wall,detail:boolean){
  const {front,head}=f
  for(let j=0;j<4;j++){
    const base=j*4.2,y=base+(j?1.1:.695),h=base+4.2
    const start=j===3?slotR:redStart
    if(j===3){
      // Stop where the opening leads through the building. Its floor
      // and soffit are shared with the lakeside terrace.
      front(redStart,start,base,12.77,0,pale)
      head(redStart,start,12.77,-.59,.01,0x979587)
      f.m.quad(p(start,12.77,-.589),p(start,12.77,0),p(start,16.8,0),p(start,16.8,-.589),0xb4b2a7,'facingPanel')
    }
    front(start,redEnd,base,y,0,j===0?0xd9caba:pale)
    if(!j)front(start,redEnd,.03,.143,.012,0x443c36,'metal')
    // The near pair swaps widths between the ground floor and the
    // next storey. Keep the ends of the light-coloured strips continuous.
    let last=start
    // The near rim cuts through the ground opening in photo 35570.
    // Only its far edge and both sides of the upper opening are visible.
    if(j<2){
      const [a,b]=j===0?[30.035,31.965]:[31.134,31.903]
      front(last,a,y,h,0,pale)
      opening(f,a,b,y,h,83+j,detail,false)
      last=b
    }
    for(const [i,[u,w]] of returns.entries()){
      if(u<start-.01)continue
      const widths=j%2===0?[.916,1.916,w-.66]:[1.99,3.015,w-.867]
      let side=0
      for(const [a,b] of [[Math.max(u,start+.09),u+widths[0]],[u+widths[1],u+widths[2]]]){
        front(last,a,y,h,0,(j+i)%8?pale:0xded5c8)
        opening(f,a,b,y,h,13*j+5*i+side,detail,
          (i===4&&side===1&&j===1)||(i===0&&j===1&&!side)||(i===9&&j===2&&!side))
        last=b
        side++
      }
    }
    front(last,redEnd,y,h,0,pale)
  }
}

/** Folded blades sit *between* continuous corner posts. Keep the dark
 * inner lining clear of the folds, including at the two short ends. */
function enclosures({m,box}:Wall,detail:boolean){
  const enamel=0x923b3b,border=0x843338,lip=0x64282c
  for(const {lo:a,hi:b,back:z,depth:d} of screens){
    const l=a+.037,r=b-.037,front=d+.017,stop=z+.047
    box(a-.02,b+.02,1.685,1.733,z-.005,d+.031,border)
    if(!detail){
      box(a,b,.066,1.685,z,d,0x803134)
      continue
    }
    box(a-.011,b+.011,.061,.099,z,d+.025,lip)
    box(a+.123,b-.123,.098,1.683,z+.054,d-.108,0x42252a)
    for(const x of [a+.013,b-.013]){
      for(const start of [z,d-.053]){
        box(x-.028,x+.028,.094,1.689,start,start+.078,border)
      }
      // Narrow returns in the shadow of the grille. No assumption
      // about the number of machines behind this screen.
      const u=x<a+.1?x+.1:x-.1
      for(const t of [.18,.86]){
        const v=z+(d-z)*t
        box(u-.012,u+.012,.107,1.678,v-.047,v+.047,0xb6a196)
      }
    }
    const mid=(a+b)*.5
    box(mid-.023,mid+.023,.096,1.688,d-.064,d+.024,border)
    for(let j=0;j<17;j++){
      const y=.143+j*.093,h=y+.031,k=y-.031
      const face=j%3?enamel:0x953c3c
      for(const [i,o] of [[l,mid-.018],[mid+.018,r]]){
        m.quad(p(o,k,front),p(i,k,front),p(i,h,front-.051),p(o,h,front-.051),face,'metalLouvre',[0,0,1,1])
        m.quad(p(o,k-.012,front),p(i,k-.012,front),p(i,k,front),p(o,k,front),lip,'metalLouvre',[0,-1,1,0])
      }
      for(const sign of [1,-1]){
        const u=sign>0?a-.006:b+.006,v=u+sign*.049
        const [s,t]=sign>0?[d-.049,stop]:[stop,d-.049]
        m.quad(p(u,k,s),p(u,k,t),p(v,h,t),p(v,h,s),face,'metalLouvre',[2,0,3,1])
        m.quad(p(u,k-.012,s),p(u,k-.012,t),p(u,k,t),p(u,k,s),lip,'metalLouvre',[2,-1,3,0])
      }
    }
  }
}

function curtain({front,box}:Wall,detail:boolean,a:number,b:number,n:number,h:number,sharedStart=false){
  front(a,b,.12,h,.085,dark,'darkGlass')
  const step=(b-a)/n,dy=(h-.12)/16
  for(let i=0;i<=n;i++){
    const u=a+i*step
    if(i||!sharedStart)box(u-.039,u+.039,.089,h,.057,.184,0x374349)
    if(!detail||i===n)continue
    for(let j=0;j<4;j++)
      front(u+.045,u+step-.045,.13+4*j*dy,.103+(4*j+3)*dy,.09,
        glass[(i+j*3)%5],(i*7+j)%11<2?'lit':'glass')
  }
  for(let j=0;j<=16;j++){
    if(!detail&&j%2)continue
    const y=.12+j*dy
    box(a,b,y-.031,y+.031,.073,.169,j%4?trim:0x3e464b)
  }
}

function upper({front,box}:Wall,a:number,b:number,j:number,n:number,detail:boolean){
  const y=4.2*j,w=(b-a)/n
  front(a,b,y,y+4.2,.032,0xdad8d1)
  for(let i=0;i<n;i++){
    const x=a+(i+.5)*w,h=w*.335
    front(x-h,x+h,y+.78,y+3.42,.048,glass[(i+j)%5],(i*7+j)%13<4?'lit':'glass')
    front(x-.039,x+.039,y+.78,y+3.42,.057,edge,'metal')
    if(detail){
      front(x-h,x+h,y+2.73,y+2.807,.063,edge,'metal')
      box(x-h-.06,x+h+.06,y+.712,y+.782,-.03,.166,0xc2c1b7)
    }
  }
  box(a,b,y-.043,y+.071,-.057,.106,0xbebeb5)
}

export function qimingReturn(m:Model,detail:boolean){
  const f=surface(m)
  // Bridge the 2–3 cm GIS tolerance between the paving and the mapped
  // rear face. The plinth is fully inside the wall collision margin.
  f.box(12.48,end,.027,.103,-.017,.137,0x817b72,'stone')
  redClassrooms(f,detail)
  enclosures(f,detail)
  curtain(f,detail,12.47,27.61,10,15.56)
  curtain(f,detail,98.38,end,22,16.78)
  f.box(9.05,12.47,.018,25.42,-.071,.069,0xc9c9be,'facingPanel')
  f.box(12.41,27.61,15.56,16.802,-.063,.24,pale,'facingPanel')
  // The D end sits against glass and a wall pier. Carry the curtain
  // rhythm to the new reveals without an external door or landing.
  curtain(f,detail,27.61,redStart,2,12.77,true)
  for(const [lo,hi] of [[27.61,redStart],[redEnd,98.38]]){
    if(lo===redEnd)f.front(lo,hi,.02,12.77,.031,dark,'glass')
    if(hi>slotR)f.front(lo,hi,12.77,16.8,.031,0x3c505e,'darkGlass')
    else f.front(lo,slotL,12.77,16.8,.031,0xb3aea2)
  }
  f.box(slotL,slotR,20.44,21.03,-.592,.067,0xb4b5ac,'facingPanel')
  upper(f,12.47,slotL,4,5,detail)
  upper(f,slotR,end,4,27,detail)
  upper(f,12.47,end,5,36,detail)
  f.box(9.06,end,25.2,25.59,-.61,.084,0xd6d5ca,'facingPanel')
  f.box(9.04,end,25.5,26.09,-.416,.304,0xe2e0d6,'stone')
}
