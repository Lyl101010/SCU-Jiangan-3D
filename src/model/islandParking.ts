import { cars } from '../../data/island-drive.json'
import type { Campus, Point, Polygon } from '../core/types'
import { frame } from './api'
import { islandProfile, roadGrade } from './plazaIsland'

const radians=Math.PI/180

/** Temporary street furniture based on the pairs visible in the oblique
 * reference. Keep locations relative to the mapped lawn, separate from
 * permanent routing and road markings. See docs/PLAZA.md, D852. */
function locate(profile:NonNullable<ReturnType<typeof islandProfile>>,spec:typeof cars[number]){
  const {x,z,radius}=profile
  const {length,width,height,angle,turn,inward,hatch}=spec
  const direction=angle*radians,distance=radius+spec.setback
  const centre:Point=[x+distance*Math.cos(direction),z+distance*Math.sin(direction)]
  // Positive local z points at the front bumper.
  const yaw=Math.PI/2-direction-turn*radians+(inward?Math.PI:0)
  const {q,p,local}=frame(centre,yaw)
  const w=width/2,l=length/2,cut=.165
  const footprint:Polygon=[[
    q(-w,-l+cut),q(-w+cut,-l),q(w-cut,-l),q(w,-l+cut),
    q(w,l-cut),q(w-cut,l),q(-w+cut,l),q(-w,l-cut)
  ]]
  // Tyres sit on the horizontal surfaces either side of the short sloped
  // return, verified against gradeShoulder. The body pitches on its axles.
  const axle=l*(hatch?.616:.601),track=w-.114,tyre=hatch?.307:.321
  const step=roadGrade.shoulder-roadGrade.drive
  const rise=(inward?step:-step)/(2*axle)
  const level=(roadGrade.shoulder+roadGrade.drive)*.5
  const co=1/Math.hypot(1,rise),si=co*rise
  const body=(u:number,y:number,v:number)=>p(u,level+y*co+v*si,v*co-y*si)
  const wheels=[-1,1].flatMap(side=>[-axle,axle].map(v=>({
    side,v,ground:level+v*rise,
    point:(depth:number,y:number,s:number)=>p(side*(track+depth),level+v*rise+y,v+s)
  })))
  return {centre,yaw,w,l,height,paint:spec.paint,hatch,footprint,local,q,body,axle,track,tyre,wheels,top:level+height+.022}
}

export type Car=ReturnType<typeof locate>
const layouts=new WeakMap<Campus,Car[]>()
export function islandCars(data:Campus){
  let result=layouts.get(data)
  if(!result){
    const profile=islandProfile(data)
    result=profile?cars.map(spec=>locate(profile,spec)):[]
    layouts.set(data,result)
  }
  return result
}
