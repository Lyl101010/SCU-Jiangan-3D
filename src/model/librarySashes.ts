import type {Vec} from '../core/types'
import type {Model} from './api'

// Panel boundaries read in the frontal photograph at the level of the
// second row. Use one smooth redistribution of stations for both wings
// while preserving the two measured ends and the curved glass envelope.
export const wingBays=[20,21] as const
export const stationShift=[.042,-.011] as const
export function wingStation(t:number){
  const a=t*Math.PI
  return t+stationShift[0]*Math.sin(a)**2+stationShift[1]*Math.sin(2*a)
}

// Representative opening angles in degrees, arranged by vertical
// window bay, bottom to top. The three photographs have different
// opening patterns. See docs/LIBRARY.md for what is and isn't measured.
const left:Record<number,number[]>={
  2:[17,9,6],4:[18,8,14],6:[7,14,13],9:[6,10,18],
  11:[0,15,9],13:[8,11,20],15:[0,14,16],17:[0,6,14],19:[0,0,8]
}
const right:Record<number,number[]>={
  2:[0,6,8],4:[0,13,18],6:[8,16,13],10:[0,6,20],
  12:[0,11,15],14:[0,0,8],16:[0,7,13],18:[0,10,15],20:[0,14,17]
}

// A bit marks each open panel. These six small integers also drive
// the low-resolution software pass without a second list of openings.
export const sashMasks=[left,right].map(columns=>[0,1,2].map(row=>
  Object.entries(columns).reduce((bits,[col,angles])=>
    angles[row]?bits|(1<<(Number(col)-1)):bits,0)))

type SurfacePoint=(t:number,y:number,depth:number)=>Vec

/** A top-hung light with a real projected lower edge, frame, underside
 * and the two dark tapered gaps inside the reveals. The backing pane
 * remains closed so no part of the roof can be seen through the slot.
 * Strips go into the same static batches as the fixed glass and rails. */
export function wingSashes(m:Model,side:0|1,column:number,width:number,at:SurfacePoint){
  const angles=(side?right:left)[column]
  if(!angles)return
  const margin=.054/width,rail=.039/width
  const l=margin,r=1-margin
  const frame=0x47545d,rubber=0x212931
  for(let row=0;row<3;row++){
    if(!angles[row])continue
    const theta=angles[row]*Math.PI/180
    const hinge=13.36+4.75*row
    const y=hinge-1.64*Math.cos(theta)
    const z=.074+1.64*Math.sin(theta)
    const point=(x:number,t:number,d=0)=>at(x,y+t*(hinge-y),z+t*(.074-z)+d)
    function strip(a:number,b:number,t:number,k:number){
      m.quad(point(a,t,.012),point(b,t,.012),point(b,k,.012),point(a,k,.012),frame,'metal')
    }
    m.quad(point(l,0),point(r,0),point(r,1),point(l,1),0x7198ae,'glass')
    strip(l,r,0,.034)
    strip(l,r,.974,1)
    strip(l,l+rail,.034,.974)
    strip(r-rail,r,.034,.974)
    // At eye height the dark lower edge is more visible than the sky.
    m.quad(at(l,y,.035),at(r,y,.035),point(r,0),point(l,0),rubber,'metal')
    m.quad(point(l,0),point(l,1),at(l,hinge,.035),at(l,y,.035),rubber,'metal')
    m.quad(point(r,1),point(r,0),at(r,y,.035),at(r,hinge,.035),rubber,'metal')
  }
}
