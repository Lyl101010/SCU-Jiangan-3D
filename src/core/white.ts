import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {canalSite} from '../model/canalPlan'
import {blockVolumes} from './buildingPlan'
import { exposed } from './polygon'
import { Triangles } from './geometry'
import type { Campus } from './types'

export function whiteModel(canvas:HTMLCanvasElement,data:Campus) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  const scene=new T.Scene()
  scene.background=new T.Color(0xdce5e4)
  const camera=new T.PerspectiveCamera(44,1,.5,5800)
  const controls=new OrbitControls(camera,canvas)
  controls.maxPolarAngle=Math.PI*.49
  controls.target.set(-50,0,0)
  camera.position.set(510,1680,1650)
  const geo=new Triangles()
  for(const b of data.buildings)blockVolumes(b,(plan,h)=>geo.solid(plan,.01,h,0xc6c8cc,0xfafafa))
  const buildings=new T.Mesh(geo.bake(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  buildings.castShadow=true
  scene.add(buildings)
  const land=new Triangles()
  const surfaces={campus:[0,0xdee1de],water:[.16,0x81b6cf],sport:[.08,0xd6b1a2],road:[.26,0xa2a7ab],paving:[.18,0xdcdee4],grass:[.01,0xc2d2c3],wood:[.02,0xb5ccb9],plaza:[.10,0xeae6db],path:[.19,0xf5f5f5],bridge:[.48,0xfffee0],curb:[.05,0xe3e4e7],pool:[.1,0x7cbace],track:[.05,0xe59e91],bank:[.05,0xcdc6b5]}
  for(const a of data.areas) {
    const [y,c]=surfaces[a.layer]
    land.face(exposed(a),y,c)
  }
  for(const crossing of canalSite(data))land.face(crossing.plan,...surfaces.bridge as [number,number])
  const mesh=new T.Mesh(land.bake(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.receiveShadow=true
  scene.add(mesh)
  const sun=new T.DirectionalLight(0xfff8ef,2.15)
  sun.position.set(-980,1350,810)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-1570,right:1570,bottom:-1410,top:1410,near:10,far:3900})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.0004
  sun.shadow.normalBias=.14
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  scene.add(sun,new T.HemisphereLight(0xe5f3ff,0xbac3c2,1.68))
  function render() {
    camera.near=Math.max(.1,camera.position.distanceTo(controls.target)/60)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
  }
  function resize() {
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    controls.update()
    render()
  }
  controls.addEventListener('change',render)
  window.addEventListener('resize',resize)
  resize()
  document.body.dataset.ready='white'
}
