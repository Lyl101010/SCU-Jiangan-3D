import type {Point} from '../core/types'
import {walkPoint,type Place} from './places'

/** Walk-in starts are viewpoints. For the route planner use a point outside
 * the modelled entrance where the approach has been separately walked.
 * Distances follow the bearing from the saved viewpoint to the entrance,
 * in metres. These are scene measurements, not surveyed door locations. */
export const approaches:Record<string,[number,string]>={
  'w599647565':[32.75,'正门台阶'],
  'w604436540':[7.95,'柱廊入口'],
  'w604461376':[17.2,'门前平台'],
  'w604461377':[7.75,'入口台阶'],
  'w604461378':[18.9,'入口平台'],
  'r9454823':[14.65,'入口台阶'],
  'w573621755':[12.25,'正门前'],
  'w1174250744':[15.7,'入口台阶'],
  'w599571305':[26.4,'门厅前'],
  'w604433535':[8.3,'门前平台'],
  'w604434193':[4.76,'临河通道入口'],
  'w923118807':[10,'门前'],
  // Camera viewpoints are 6–17 m from the façade. End each trip on
  // the shallow paved area in front of the stairs, clear of the treads.
  'w923118700':[10,'门前（估计）'],
  'w956998276':[2.4,'石阶前'],
  'w956998275':[12.57,'院门前（估计）'],
  'w956998274':[4.65,'西南门前（估计）'],
  'w599628789':[9.8,'门前'],
  'w599579631':[12,'院门'],
  'w599573411':[15.5,'院门'],
  // Opposing views are only 3 m apart. Walk to each estimated model door.
  'w599535946':[11.1,'门前（估计）'],
  'w599535947':[11.2,'门前（估计）'],
  'east':[21,'中门'],
  'east-entrance':[14,'门房旁'],
  'n8825322620':[20.5,'校内侧']
}

export function destination(place:Place):Point{
  const p=walkPoint(place),q=place.look
  const approach=approaches[place.id]
  if(!approach||!q)return p
  const x=q[0]-p[0],z=q[1]-p[1],k=approach[0]/Math.hypot(x,z)
  return [p[0]+x*k,p[1]+z*k]
}
