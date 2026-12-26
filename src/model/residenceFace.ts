import type {Point} from '../core/types'
import {frame,type Model,type Surface} from './api'
import {entrances} from './foyerPlan'

export function elevation(m:Model,a:Point,b:Point,scale=1){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0]), w=Math.hypot(a[0]-b[0],a[1]-b[1])/scale
  const {p:place}=frame(a,yaw)
  const p=(x:number,y:number,z:number)=>place(scale*x,y,z)
  const box=(x:number,y:number,z:number,u:number,h:number,d:number,c:number,s:Surface='plaster')=>
    m.box(p(x,y,z),[scale*u,h,d],c,yaw,s)
  // Most window parts are recessed behind balcony fins. A single quad
  // instead of a closed box avoids drawing thousands of invisible backs.
  function face(x:number,y:number,z:number,u:number,h:number,c:number,s:Surface='plaster'){
    const l=x-u*.5,r=x+u*.5,lo=y-h*.5,hi=y+h*.5
    m.quad(p(l,lo,z),p(r,lo,z),p(r,hi,z),p(l,hi,z),c,s)
  }
  function returnWall(x:number,lo:number,hi:number,v:number,u:number,c:number){
    m.quad(p(x,lo,v),p(x,lo,u),p(x,hi,u),p(x,hi,v),c,'plaster')
  }
  function shelf(x:number,y:number,w:number,v:number,u:number,c:number){
    const l=x-w*.5,r=x+w*.5
    m.quad(p(l,y,u),p(r,y,u),p(r,y,v),p(l,y,v),c,'plaster')
  }
  return {p,w,yaw,face,box,returnWall,shelf,scale}
}
export type Face=ReturnType<typeof elevation>

// The varying width of the façade must not distort the virtual hall.
// Use metric displacement from the centreline plus the actual half-width.
export function foyer(m:Model,f:Face,x:number,w:number,h:number,d:number,id:string){
  const half=w/2,l=x-half,r=x+half
  // The upper bits of the second UV component select this entrance.
  const size=half*f.scale,pane=8*entrances.indexOf(id)+size
  m.quad(f.p(l,0,d),f.p(r,0,d),f.p(r,h,d),f.p(l,h,d),0x40666b,'foyerGlass',[-size,pane,size,pane])
}
