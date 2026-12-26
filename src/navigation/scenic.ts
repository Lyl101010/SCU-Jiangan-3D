import entries from '../../data/scenic.json'
import { views,type View } from '../core/views'
import { skies,type Point,type Season,type Weather } from '../core/types'
import type { Ground } from './ground'

export interface Scenic {
  id:string
  title:string
  place?:string
  season:Season
  weather:Weather
  landing?:string
  aliases?:string[]
}
export const scenes:readonly Scenic[]=entries as Scenic[]
// Offer selected scenes only inside the 3D finder, without adding
// fictional buildings or routing destinations to the campus directory.
export function scenicSearch(select:(s:Scenic)=>void){
  return scenes.flatMap(s=>s.aliases?[{
    name:s.title,aliases:[s.id,...s.aliases],category:'校园风光' as const,rank:71,open:()=>select(s)
  }]:[])
}
export const sceneById=(id:string|null)=>scenes.find(s=>s.id===id)
/** Only the checked ground-level views can trade the first frame of
 * fine planting for earlier controls on slow software renderers. */
export function stagedPhoto(preset:string|undefined,season:Season,weather:Weather){
  return season==='summer'&&(
    preset==='lakeSummer'&&weather==='afternoon'||
    preset==='bridgePhoto'&&weather==='night'||
    preset==='library'&&weather==='sunny')
}
export function sceneSettings(q:URLSearchParams){
  const id=q.has('place')||q.has('shot')||q.get('mode')==='tour'?null:q.get('scene')
  const scene=sceneById(id)
  const sky=q.get('weather') as Weather
  const season=q.get('season')
  return {
    scene,
    // 'east' is the existing aerial preset. The place with that ID is the gate.
    preset:scene?.id??q.get('shot')??(id==='east'?'east':''),
    weather:skies.includes(sky)?sky:scene?.weather??'sunny',
    season:season==='summer'||season==='autumn'?season as Season:scene?.season??'summer'
  }
}

// Only turn the gallery camera. Keep the calibrated photo and the
// original building view untouched, including on a portrait display.
export function scenicFrame(name:string,ratio:number):View|undefined{
  if(name!=='eastLane'||ratio>=1.1)return
  const [x,,z]=views.eastApproach.aim
  const scale=Math.max(.84,.46/ratio)
  const fov=Math.min(77,Math.atan(Math.tan(72*Math.PI/360)*scale)*360/Math.PI)
  return {eye:views.eastLane.eye,aim:[x,14,z],fov}
}

export type Station={point:Point,look:Point,pitch:number,scene?:Scenic}
/** Choose a standing point under a near-ground camera, even when a long lens
 * focuses hundreds of metres away. Use a verified alternative for scenes
 * viewed from the air or from over the lake. */
export function station(ground:Ground,name:string,current:View):Station|undefined{
  const scene=sceneById(name),landing=scene?.landing
  const {eye:[x,y,z],aim:[u,v,w]}=landing?views[landing]:current
  if(y>6)return
  const floor=ground.at(x,z)
  const distance=Math.hypot(u-x,w-z)
  if(floor===null||distance<.5||y-floor<.35||y-floor>4.25)return
  const pitch=Math.max(-.27,Math.min(.48,Math.atan2(v-y,distance)))
  return {point:[x,z],look:[u,w],pitch,scene}
}
