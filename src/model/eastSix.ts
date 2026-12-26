import type {Model} from './api'
import type {Face} from './residenceFace'
import {eastSixGate} from './eastTowerPlan'
import {entryLamps} from './residencePlan'

// East Garden completion view. The construction number is not an address.
// Only the long left window and its neighbouring high light are clearly
// resolved. The paired bays to the right are a less certain interpretation.
const alloy=0x657579, shadow=0x343f43
const granite=0xb8beb8, porcelain=0xd4d3ca

/** Three distinct types of opening under the first balcony slab.
 * The wall behind each aperture stays continuous at v=0. The casings
 * and projecting stone sills fit inside the walking clearance. */
export function sixBase(m:Model,f:Face,j:number,x:number,width:number,detail:boolean){
  const {face,returnWall,shelf}=f
  function light(cx:number,w:number,lo:number,hi:number,count:number,seed:number){
    const l=cx-w/2,r=cx+w/2,y=(lo+hi)/2,h=hi-lo
    const z=.076
    if(!detail){
      face(cx,y,z,w,h,0x445b60,'darkGlass')
      return
    }
    // Keep a continuous room and reflection across the mullions.
    sixGlass(m,f,cx,y,w,h,z,0x35474b,seed,0,false,true)
    for(const u of [l,r]){
      returnWall(u,lo,hi,z,.144,shadow)
      face(u,y,.149,.064,h+.06,alloy,'metal')
    }
    for(const level of [lo,hi]){
      shelf(cx,level,w,z,.151,shadow)
      face(cx,level,.154,w+.064,.055,alloy,'metal')
    }
    for(let k=1;k<count;k++){
      const u=l+w*k/count
      face(u,y,.096,.058,h,shadow,'metal')
      face(u+.018,y,.113,.021,h,alloy,'metal')
    }
    if(h>.87){
      const transom=hi-.489
      face(cx,transom,.121,w,.055,shadow,'metal')
      face(cx,transom+.011,.129,w,.021,alloy,'metal')
    }
    shelf(cx,lo-.01,w+.13,.01,.215,granite)
    face(cx,lo-.041,.215,w+.13,.062,granite,'stone')
    shelf(cx,lo-.072,w+.13,.215,.01,shadow)
    for(const u of [l-.065,r+.065])returnWall(u,lo-.072,lo-.01,.012,.215,granite)
  }
  if(j===0){
    light(x-.36,4.70,.89,2.47,6,6)
  }else if(j===1){
    light(x-1.61,1.89,.85,2.45,2,10)
    light(x+.92,2.04,1.83,2.45,2,15)
  }else{
    const half=width/2
    // The white centre strip continues to the bottom of the pairs on
    // the right. Its depth below the balcony is not known.
    const mid=1.35
    for(const d of [-1,1]){
      light(x+d*1.536,1.61,.34,2.43,2,2*j+d)
      if(detail){
        face(x+d*(half-.075),mid,.187,.15,2.41,porcelain,'residenceTile')
        for(const y of [.556,.777])face(x+d*1.536,y,.193,1.71,.044,alloy,'metal')
        for(const t of [-.746,0,.746])face(x+d*1.536+t,.573,.191,.035,.453,alloy,'metal')
      }
    }
    face(x,mid,.186,1.32,2.41,porcelain,detail?'residenceTile':'mosaic')
    face(x,.236,.184,width,.193,granite,'stone')
    if(detail){
      sixScreen(m,f,x,1.32,.193,2.52,.8,.236)
      for(const u of [x-half,x-.66,x+.66,x+half])returnWall(u,.145,2.555,.008,.187,granite)
      face(x,.132,.2,width,.105,0x677170,'stone')
    }
  }
}

/** Inset anodised profiles with one glass plane for the whole vestibule.
 * Keep the opening, lamps, step footprint and stop plane together. */
export function sixVestibule(m:Model,f:Face,detail:boolean,name:string){
  const {face,box}=f
  const {x,width,d,top,pier,head}=eastSixGate
  const inside=width-2*pier,h=top-head
  const basalt=0x86959a,sash=0x415459,hood=0x465960
  for(const sign of [-1,1]){
    const centre=x+sign*(inside+pier)/2
    box(centre,h/2,d/2,pier,h,d,basalt,'stone')
    if(detail){
      // A recessed inner return is darker than the outward-facing panels.
      const jamb=x+sign*(inside/2-.006)
      m.quad(f.p(jamb,0,.4),f.p(jamb,0,1.018),f.p(jamb,h,1.018),f.p(jamb,h,.4),0x586569,'stone')
      face(centre,.182,d+.018,pier,.364,0x566063,'stone')
      face(centre,.362,d+.027,pier,.036,0x9aabaa,'metal')
      for(let i=1;i<=6;i++)face(centre,i*h/7,d+.012,pier,.021,0x394448,'metal')
      face(centre,.5*(h+.372),d+.024,.028,h-.372,0x394448,'metal')
    }
  }
  box(x,h+head/2,d/2,width,head,d,basalt,'stone')
  box(x,3.20,.604,inside,.209,.44,hood,'metal')
  box(x,.051,.95,inside+.44,.118,1.94,0xc0b9ac,'stone')
  if(!detail)return
  box(x,.141,.815,inside+.22,.087,1.59,0xd6d1c8,'stone')
  const pitch=inside/8
  for(let j=-4;j<=4;j++){
    const u=x+pitch*j
    const main=j%2===0
    box(u,(h+.185)/2,.448,main?.084:.051,h-.185,.116,sash,'metal')
    face(u,(h+.185)/2,.512,main?.048:.022,h-.185,0x7d9292,'metal')
    if(j===-1||j===1){
      for(const side of [-1,1]){
        const a=u+side*.116
        // Four handles, each anchored through the pane at both ends.
        box(a,1.33,.578,.039,.787,.049,0xbdc4bd,'metal')
        for(const y of [1.018,1.642]){
          box(a,y,.483,.042,.041,.181,0x9ca59d,'metal')
          face(a,y,.606,.041,.033,0x80918d,'metal')
        }
        face(u+side*.045,1.355,.516,.027,2.32,0x759290,'metal')
      }
    }
    if(j<4){
      const centre=u+pitch*.5
      const door=j>=-2&&j<2
      face(centre,.267,.423,pitch-.082,.155,door?0x698083:hood,'metal')
      face(centre,.344,.428,pitch-.079,.025,0x96a7a6,'metal')
      if(door)face(centre,2.418,.429,pitch-.082,.078,alloy,'metal')
    }
  }
  box(x,3.236,.78,inside+.04,.092,.188,0x9db5b0,'metal')
  face(x,3.268,.882,inside,.025,0xc6d4cc,'metal')
  for(const y of [.223,2.508,4.466,5.675,5.83]){
    const heavy=y===2.508||y===5.83
    box(x,y,.434,inside,heavy?.075:.048,.079,sash,'metal')
    face(x,y+.014,.482,inside,.015,0x738785,'metal')
  }
  for(const offset of entryLamps(width,true)){
    box(x+offset,3.089,.683,1.21,.062,.24,shadow,'metal')
    face(x+offset,3.069,.814,1.15,.059,0xffe7bf,'opal')
  }
  if(name)m.sign(name,f.p(x,h+head*.5,d+.045),3.11,.623,f.yaw,0xf7eacf,'serif',0,.59)
  for(let k=-6;k<=6;k++)face(x+k*width/13,h+head*.5,d+.012,.022,head,0x455358,'metal')
  face(x,h+.038,d+.016,width,.057,0x46555b,'metal')
  box(x,top+.025,d*.46,width+.14,.085,d*1.25,0x899799,'metal')
  face(x,top-.034,d*1.085+.008,width+.14,.036,0x4e5b60,'metal')
}

/** A folded sheet over the narrow centre of a pair of balconies.
 * Use one texture repeat per storey. The rim and returns give the
 * plate thickness in grazing views without modelling individual holes. */
export function sixScreen(m:Model,f:Face,x:number,width:number,lo:number,hi:number,repeat:number,z=1.112){
  const {p,face,returnWall,shelf}=f
  const edge=.073,l=x-width/2+edge,r=x+width/2-edge
  const back=z-.109
  m.quad(p(l,lo,z),p(r,lo,z),p(r,hi,z),p(l,hi,z),0xf8f9fa,'towerScreen',[0,0,2.4,2.4*repeat])
  for(const side of [-1,1]){
    const u=x+side*width/2
    face(u-side*edge/2,(lo+hi)*.5,z,edge,hi-lo,0xefefee,'residenceTile')
    returnWall(u,lo,hi,back,z,0xc5c6c5)
  }
  shelf(x,lo,width,z,back,0xbdbfbd)
  shelf(x,hi,width,back,z,0xe8e9e6)
}

// The upper galleries are recessed by about 0.9 m. Glass remains
// behind the white screen and steel guards, so the cutout is stable
// at oblique angles. One UV tag represents one room, in both passes.
export function sixGlass(m:Model,f:Face,x:number,y:number,width:number,h:number,depth:number,
  tint:number,seed:number,kind:number,lit:boolean,front:boolean){
  const l=x-width/2,r=l+width,b=y-h/2,t=y+h/2
  const {p}=f
  const room=2*((seed*7+Math.floor(seed/11))%29)
  const flags=2*((front?3:0)+(lit?4:0)+8*kind)
  m.quad(p(l,b,depth),p(r,b,depth),p(r,t,depth),p(l,t,depth),tint,'eastGlass',[room,flags,room+1,flags+1])
}

/** The room pattern is fixed in building space, never random per frame.
 * A mixed sequence avoids repeating a lit diagonal every four windows. */
export function sixLamp(seed:number){
  let t=Math.imul(seed,0x45d9f3b)
  t=Math.imul(t^(t>>>16),0x45d9f3b)
  return ((t^(t>>>16))>>>0)%100<27
}
