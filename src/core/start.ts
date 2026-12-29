import { Scenery } from '../world/scenery'
import { sceneSettings,stagedPhoto } from '../navigation/scenic'
import { placeId } from '../navigation/places'
import { Navigator } from '../navigation/controller'
import { Interface } from '../ui/interface'
import type { Campus, Quality } from './types'

export async function launch(canvas:HTMLCanvasElement,data:Campus,progress:(value:number,stage:string)=>void){
  const q=new URLSearchParams(location.search)
  progress(35,'准备三维场景')
  const world=new Scenery(canvas,data)
  const quality=q.get('quality') as Quality
  const {scene,preset,weather,season}=sceneSettings(q)
  const small=innerWidth<=640&&navigator.hardwareConcurrency<=4
  world.setQuality(['low','medium','high'].includes(quality)?quality:small?'low':'medium')
  world.setWeather(weather)
  world.setSeason(season)
  await world.init(progress)
  const nav=new Navigator(world)
  nav.start(preset,!!scene)
  if(import.meta.env.VITE_PROFILE==='1')Object.assign(window,{profileScene:world,profileNav:nav})
  const ui=new Interface(nav)
  const place=nav.index.get(placeId(q.get('place')))
  if(place)nav.select(place,true,true)
  if(q.get('mode')==='walk')nav.walkHere(true)
  else if(q.get('mode')==='tour')nav.tour()
  progress(92,'绘制第一帧')
  Object.assign(window,{__metrics:()=>({...world.stats(),mode:nav.mode,place:nav.selected?.id,scene:nav.scenic?.id,
    heading:nav.heading,focus:nav.focus.toArray(),mapPoint:nav.position,fov:nav.camera.fov,flight:!!nav.flight,
    shift:[-.5*nav.camera.projectionMatrix.elements[8],.5*nav.camera.projectionMatrix.elements[9]],
    roll:Math.atan2(nav.camera.matrixWorld.elements[1],nav.camera.matrixWorld.elements[5])*180/Math.PI,
    step:nav.step,paused:nav.paused,locked:nav.locked,labels:ui.labels.enabled,
    visits:nav.places.length})})
  addEventListener('resize',()=>nav.resize())
  const frame=(ms:number)=>{
    const t=ms/1000
    if(!document.hidden&&document.body.dataset.ready==='campus'){
      nav.tick(t)
      ui.frame(t,world.render(t,nav.focus))
    }
    requestAnimationFrame(frame)
  }
  await world.prime(nav.mode==='walk'?'walk':stagedPhoto(nav.activePreset,season,weather)?'photo':false)
  await new Promise(requestAnimationFrame)
  const t=performance.now()*.001
  world.render(t,nav.focus,true)
  performance.mark('campus-submitted')
  ui.frame(t,true)
  await new Promise(requestAnimationFrame)
  requestAnimationFrame(frame)
  if(!place&&!scene&&!q.has('mode')&&q.has('from')&&q.has('to'))
    void ui.sharedRoute(q.get('from')!,q.get('to')!)
}
