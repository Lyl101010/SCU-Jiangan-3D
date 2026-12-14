import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Scenery } from '../world/scenery'
import { views } from './views'
import type { Campus, Quality, Weather } from './types'
export async function launch(canvas:HTMLCanvasElement,data:Campus,progress:(value:number,stage:string)=>void){
  const q=new URLSearchParams(location.search)
  const world=new Scenery(canvas,data)
  world.setQuality((q.get('quality')||'medium') as Quality)
  world.setWeather((q.get('weather')||'sunny') as Weather)
  const camera=world.camera
  const orbit=new OrbitControls(camera,canvas)
  orbit.maxPolarAngle=Math.PI*.496
  orbit.maxDistance=3300
  const v=views[q.get('shot')||'home']||views.home
  orbit.target.fromArray(v.aim)
  camera.position.fromArray(v.eye)
  camera.fov=v.fov||46
  orbit.update()
  await world.init(progress)
  Object.assign(window,{__metrics:()=>world.stats()})
  window.addEventListener('resize',()=>world.resize())
  function loop(t:number){
    orbit.update()
    world.render(t*.001,orbit.target)
    requestAnimationFrame(loop)
  }
  world.render(performance.now()*.001,orbit.target,true)
  document.body.dataset.ready='campus'
  document.querySelector('header')!.textContent='四川大学 · 江安校区'
  requestAnimationFrame(loop)
}
