import type {Model} from './api'
import type {Face} from './residence'

// East Garden completion view. The construction number is not an address.
// Only the long left window and its neighbouring high light are clearly
// resolved. The paired bays to the right are a less certain interpretation.
const alloy=0x657579, shadow=0x343f43
const granite=0xb8beb8, porcelain=0xd4d3ca

/** Three distinct types of opening under the first balcony slab.
 * The wall behind each aperture stays continuous at v=0. The casings
 * and projecting stone sills fit inside the walking clearance. */
export function sixBase(m:Model,f:Face,j:number,x:number,width:number,detail:boolean){
  const {face,p,returnWall,shelf}=f
  function light(cx:number,w:number,lo:number,hi:number,count:number,seed:number){
    const l=cx-w/2,r=cx+w/2,y=(lo+hi)/2,h=hi-lo
    const z=.076
    if(!detail){
      face(cx,y,z,w,h,0x445b60,'darkGlass')
      return
    }
    // Block zero sees sky and planted ground, not the facing walls
    // of the older courtyard. Keep one continuous room across the mullions.
    const a=seed*2
    m.quad(p(l,lo,z),p(r,lo,z),p(r,hi,z),p(l,hi,z),0x35474b,'eastGlass',[a,0,a+1,1])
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
      for(const u of [x-half,x-.66,x+.66,x+half])returnWall(u,.145,2.555,.008,.187,granite)
      face(x,.132,.2,width,.105,0x677170,'stone')
    }
  }
}
