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
}
export const scenes:readonly Scenic[]=entries as Scenic[]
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
  const scene=q.has('place')||q.has('shot')||q.get('mode')==='tour'?undefined:sceneById(q.get('scene'))
  const sky=q.get('weather') as Weather
  const season=q.get('season')
  return {
    scene,
    weather:skies.includes(sky)?sky:scene?.weather??'sunny',
    season:season==='summer'||season==='autumn'?season as Season:scene?.season??'summer'
  }
}

export type Station={point:Point,look:Point,pitch:number}
/** Choose a standing point under a near-ground camera, even when a long lens
 * focuses hundreds of metres away. Use a verified alternative for scenes
 * viewed from the air or from over the lake. */
export function station(ground:Ground,name:string,current:View):Station|undefined{
  const landing=sceneById(name)?.landing
  const {eye:[x,y,z],aim:[u,v,w]}=landing?views[landing]:current
  if(y>6)return
  const floor=ground.at(x,z)
  const distance=Math.hypot(u-x,w-z)
  if(floor===null||distance<.5||y-floor<.35||y-floor>4.25)return
  const pitch=Math.max(-.27,Math.min(.48,Math.atan2(v-y,distance)))
  return {point:[x,z],look:[u,w],pitch}
}
