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
    (preset==='library'||preset==='artGallery')&&weather==='sunny'||
    preset==='artPassage'&&weather==='overcast')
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

// These are the portrait compositions for the gallery menu. Photo
// measurements and shared building views keep their original lenses.
const arts:Record<string,View>={
  artGallery:{eye:[-586.7,2.04,193],aim:[-578.98,4.05,178.07],fov:61},
  artPassage:{eye:views.artPassage.eye,aim:[-541.88,4.73,192.32],fov:91},
  artStairPhoto:{eye:views.artStairPhoto.eye,aim:[-572.19,5.28,126.5],fov:62},
  artSlope:{eye:[-527.93,1.95,275],aim:[-528.32,5.39,228],fov:73}
}
function fitLens(view:View,scale:number){
  return {...view,fov:Math.atan(Math.tan(view.fov!*Math.PI/360)*scale)*360/Math.PI}
}
export function scenicFrame(name:string,ratio:number,height=800,dock=height<=560?21:28):View|undefined{
  if(name==='researchCourt'){
    // Projecting the four roof edges and the lowest tread with unit
    // focal length gives x [-.207, .337], y [-.254, .341]. Hold the
    // viewing position fixed so rotating a phone does not move the eye.
    const h=Math.max(300,height),short=h<=560
    const top=Math.max(.085,(short?61:84)/h)
    const base=1-(dock+(short?124:130))/h
    // Reserve the right edge for the compass and zoom controls.
    const side=Math.min(.21,Math.max(.081,64/(h*ratio)))
    const half=Math.max(.454,.303/Math.max(.33,base-top),.272/(Math.max(.3,ratio)*(.92-side)))
    const narrow=1.-Math.min(1,Math.max(0,(ratio-.69)/.62))
    const centre=(.065/(2*half*ratio)+(side-.08)*.5)*narrow
    return {...views[name],fov:Math.atan(half)*360/Math.PI,
      shift:[-centre,(top+base-1)*.5+.0435/(2*half)]}
  }
  if(name==='mingyuanPhoto'&&(ratio<1.1||height<=560)){
    // The calibrated panorama is wide. The parapet reaches .60
    // focal lengths above centre and the last
    // riser reaches .20 below. Leave both control rows clear.
    // On a wide phone the roof fits in the gap between the headers.
    const short=height<=560
    const top=ratio>=1.6 ? .054 : Math.min(.19,Math.max(.105,(short?64:84)/height))
    const base=Math.min(.74,Math.max(.46,1-(dock+(short?124:144))/height))
    const width=.835/Math.max(.32,ratio)
    const half=Math.max(width,.81/(base-top))
    // Retain the camera's station and heading for the walk. The red
    // railing and the recessed corner are not symmetric about the doors.
    return {...views[name],fov:Math.atan(half)*360/Math.PI,
      shift:[-.055*width/half,(top+base-1)*.5+.20/half]}
  }
  const portrait=ratio<1.1&&Object.hasOwn(arts,name)
  const tall=portrait?fitLens(arts[name],Math.min(1.5,Math.max(.72,.46/ratio))):undefined
  if(name==='artStairPhoto'){
    const v=tall??views.artStairPhoto
    // Both lenses put the lowest riser at most .15 focal units below
    // centre. Fit it above both control rows, holding the top edge fixed
    // to preserve the view through the upper bridges.
    const bottom=.5+.15/Math.tan(v.fov!*Math.PI/360)
    const clear=Math.max(.42,1-(dock+(height<=560?134:130))/height)
    if(bottom<=clear)return v
    const scale=clear/bottom
    return {...fitLens(v,1/scale),shift:[0,(scale-1)*.5]}
  }
  if(tall)return tall
  if(name==='artGallery'){
    // The upper edge of 美 is .392 frame heights above centre at 16:10.
    // Leave at least 22% clear for search on short landscape screens.
    const scale=Math.min(1,ratio/1.6)
    return {...fitLens(views.artGallery,1/scale),shift:[0,Math.max(0,.393*scale-.275)]}
  }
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
