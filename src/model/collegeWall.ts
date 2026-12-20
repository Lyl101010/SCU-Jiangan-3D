import {frame,type Model,type Surface} from './api'
import type {Point,Ring,Vec} from '../core/types'

const silver=0xb4bcb9,iron=0x384449,glass=0x507180

/** The anchor pair keeps vertex indices stable across ring rotations/reversals. */
export function ordered(r:Ring,first:Point,next:Point):Ring {
  const d = (a:Point,b:Point) => (a[0]-b[0])**2+(a[1]-b[1])**2
  const start = r.reduce((k,v,i)=>d(v,first)<d(r[k],first) ? i : k,0)
  const at = (i:number) => r[(start+i+r.length)%r.length]
  const direction = d(at(1),next)<d(at(-1),next) ? 1 : -1
  return r.map((_,i)=>at(i*direction))
}

/** X runs along an elevation, Z points outward towards the viewer. */
function plane(m:Model,detail:boolean,o:Point,yaw:number) {
  const {p,q} = frame(o,yaw)
  const box = (x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,c:number,k:Surface='stone') =>
    m.box(p((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),[x1-x0,y1-y0,z1-z0],c,yaw,k)
  const beam = (a:Vec,b:Vec,d:number,h:number,c=silver,k:Surface='metal') =>
    m.beam(p(...a),p(...b),d,h,c,k)
  const quad = (a:Vec,b:Vec,c:Vec,d:Vec,color:number,k:Surface='stone') =>
    m.quad(p(...a),p(...b),p(...c),p(...d),color,k)
  const post = (x:number,z:number,y0:number,y1:number,r:number,c:number,k:Surface='metal') =>
    m.cylinder(p(x,(y0+y1)/2,z),r,y1-y0,c,k,r,detail?20:10)
  const sign = (text:string,x:number,y:number,z:number,w:number,h:number,c:number) => {
    if (detail) m.sign(text,p(x,y,z),w,h,yaw,c)
  }
  return { m,detail,yaw,p,q,box,beam,quad,post,sign }
}
export type Plane = ReturnType<typeof plane>
export function span(m:Model,detail:boolean,a:Point,b:Point) {
  return {...plane(m,detail,a,Math.atan2(a[1]-b[1],b[0]-a[0])),w:Math.hypot(a[0]-b[0],a[1]-b[1])}
}
export function move(f:Plane,x:number,z:number,angle=0) {
  return plane(f.m,f.detail,f.q(x,z),f.yaw+angle)
}

export function panes(f:Plane,l:number,r:number,y0:number,y1:number,z:number,nx:number,ny:number,
  color=glass,frameColor=iron) {
  const {box,detail} = f
  box(l,r,y0,y1,z-.16,z,color,'glass')
  if (detail) for (let i=0;i<=nx;i++) {
    const x = l+(r-l)*i/nx
    box(x-.043,x+.043,y0,y1,z-.03,z+.077,frameColor,'metal')
  }
  for (let j=1;j<ny;j++) {
    const y = y0+(y1-y0)*j/ny
    box(l,r,y-.071,y+.071,z-.026,z+.082,frameColor,'metal')
  }
}
