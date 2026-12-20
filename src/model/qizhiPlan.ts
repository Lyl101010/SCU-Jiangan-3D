import {frame} from './api'
import type {Building,Point,Polygon,Ring} from '../core/types'

export const qizhiYaw=Math.atan2(98.83,127.94)
export const qizhiFront=frame([193.89,222.36],qizhiYaw)
const {q}=qizhiFront

/** The outer rings start at a reference corner and run with the exterior to the right. */
export function orient(ring:Ring,first:Point,second:Point): Ring {
  const dist = (p:Point,t:Point) => (p[0]-t[0])**2+(p[1]-t[1])**2
  const i = ring.reduce((best,v,j) => dist(v,first)<dist(ring[best],first) ? j : best,0)
  const at = (n:number) => ring[(i+n+ring.length)%ring.length]
  const dir = dist(at(1),second)<dist(at(-1),second) ? 1 : -1
  return ring.map((_,n)=>at(dir*n))
}

/** Recess the southeast-facing chemistry entrance in the
 * same outline for navigation, mesh and landing. No edits to the OSM ring. */
export function qizhiPlan(b:Building){
  const r=orient(b.plan[0],[193.89,222.36],[199.56,229.6])
  const inset=[q(94.4,76.8),q(94.4,64.93),q(117.2,64.93),q(117.2,76.76)]
  return {r,outline:[...r.slice(0,10),...inset,...r.slice(10)]}
}

export function* qizhiBarriers(b:Building):Generator<Polygon>{
  const rect=(a:number,b:number,c:number,d:number):Polygon=>[[q(a,c),q(a,d),q(b,d),q(b,c)]]
  const round=(u:number,v:number,r:number):Polygon=>[Array.from({length:24},(_,i)=>
    q(u+r*Math.cos(i*Math.PI/12),v+r*Math.sin(i*Math.PI/12)))]
  yield [qizhiPlan(b).outline]
  // Both planters and the exposed edge of the first landing.
  yield rect(93.52,96.05,76.31,82.46)
  yield rect(106.45,113.1,76.31,82.46)
  yield rect(113.04,117.2,76.59,76.83)
  yield rect(97.06,108.75,64.85,65.44)
  yield rect(112.1,117.26,65,75.03)
  yield round(107.83,70.26,3.75)
  yield round(97.58,71.46,2.28)
  yield rect(97.46,102.14,69.1,73.8)
  for(const u of [94.82,116.76])yield round(u,76.73,.78)
  // Southwest tower, stone gallery and outermost return of the white frame.
  yield rect(1.58,7.55,58.36,61.91)
  yield rect(1.72,3.08,61.89,63.63)
  yield rect(2.04,2.79,63.6,76.85)
  yield rect(7.4,25.42,57.5,58.85)
  yield rect(23.14,25.42,51.2,57.92)
  yield rect(23.1,40.82,50.26,52.11)
  yield round(43.74,51.05,3.18)
  yield round(51.4,19.5,2.92)
  for(const [x,z] of [[180.8,20.36],[158,76.07]])yield round(x,z,x===158?3.26:2.72)
  for(const u of [154.25,161.82])yield rect(u-.38,u+.38,76,78.31)
}
