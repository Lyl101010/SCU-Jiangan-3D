import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Point } from '../core/types'
import type { Scenery } from '../world/scenery'
import { frameView,homeView,views,type View } from '../core/views'
import { inStair } from '../model/libraryTerrace'
import { shoreHeight } from '../model/shore'
import { sceneById,station,type Scenic,type Station } from './scenic'
import { southLivingHeight } from '../model/southLiving'
import { OrbitWalls } from './orbitWalls'
import { Ground, eyeLevel } from './ground'
import { approachPitch } from './landings'
import { catalog, type Place, stops, visit, walkPoint } from './places'

export type Mode='aerial'|'walk'|'tour'
type Flight={src:View;dest:View;time:number;duration:number;rise:number}
const clamp=T.MathUtils.clamp
function samePose(a:View,b:View){
  const close=(u:number[],v:number[])=>u.every((x,i)=>Math.abs(x-v[i])<.06)
  return close(a.aim,b.aim)&&close(a.eye,b.eye)&&Math.abs((a.fov||48)-(b.fov||48))<.06
}
const forward=new T.Vector3()
const movementKeys=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','ShiftLeft','ShiftRight']
function isEditable(target:EventTarget|null) {
  return target instanceof HTMLElement&&(target.matches('input,textarea,select')||target.isContentEditable)
}

export class Navigator {
  readonly places:Place[]
  readonly index=new Map<string,Place>()
  readonly ground:Ground
  readonly orbit:OrbitControls
  readonly camera:T.PerspectiveCamera
  mode:Mode='aerial'
  paused=false
  selected:Place|null=null
  step=0
  dwell=0
  flight:Flight|null=null
  heading=0
  private pitch=0
  private walkTime=0
  private last=0
  private sway=0
  private stride=0
  private keys=new Set<string>()
  private motion:Point=[0,0]
  private pointer?:{x:number;y:number;id:number;progress:number;startX:number;startY:number}
  private lockTime=-10
  private preset='home'
  private showScenic=false
  private previous?:View
  private speed=0
  private floor=0
  private readonly walls:OrbitWalls
  private readonly lastEye=new T.Vector3()
  private readonly lastAim=new T.Vector3()
  private readonly lift=new T.Vector3()
  change=()=>{}
  message=(_text:string)=>{}
  pick=(_x:number,_y:number)=>{}
  onTourComplete=()=>{}
  reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  constructor(readonly world:Scenery) {
    this.camera=world.camera
    this.places=catalog(world.data)
    this.places.forEach(p=>this.index.set(p.id,p))
    this.walls=new OrbitWalls(world.data)
    this.ground=new Ground(world.data,world.trees.values())
    const orbit=this.orbit=new OrbitControls(this.camera,world.canvas)
    orbit.screenSpacePanning=false
    orbit.enableDamping=true;orbit.dampingFactor=.139
    orbit.rotateSpeed=.65;orbit.panSpeed=1.06
    orbit.minDistance=5.5
    orbit.maxDistance=3750
    orbit.maxPolarAngle=Math.PI*.85
    orbit.minPolarAngle=.02
    orbit.addEventListener('start',()=>this.interrupt())
    this.bind()
  }
  get focus(){return this.orbit.target}
  get position():Point{
    const p=this.camera.position
    return [p.x,p.z]
  }
  get locked(){return document.pointerLockElement===this.world.canvas}
  get homeView(){return homeView(this.camera.aspect)}
  // Reframe only an untouched preset when a phone turns. Keep a freely
  // positioned camera, walking direction and any active input as they are.
  resize(){
    const before=this.camera.aspect
    this.world.resize()
    const after=this.camera.aspect
    if(this.mode==='walk'||Math.abs(before-after)<1e-6)return
    if((this.selected||this.preset!=='home')&&(before<1.1)===(after<1.1)&&Math.abs(before-after)<.14)return
    const preset=(r:number)=>this.selected?visit(this.selected,r):this.view(this.preset,r)
    const prior=preset(before)
    const current=this.flight?.dest??this.snapshot
    if(this.mode!=='tour'&&!samePose(current,prior))return
    this.flight=null
    this.pose(preset(after))
    this.change()
  }
  get route(){return stops}
  get scenic(){
    return this.showScenic&&this.mode==='aerial'&&!this.selected?sceneById(this.preset):undefined
  }
  closeScene(){
    if(!this.showScenic)return
    this.showScenic=false
    this.change()
  }
  get snapshot():View{
    return {eye:this.camera.position.toArray(),aim:this.focus.toArray(),fov:this.camera.fov}
  }
  private bind(){
    const canvas=this.world.canvas
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||this.locked){this.pointer=undefined;return}
      this.pointer={x:e.clientX,y:e.clientY,id:e.pointerId,progress:0,startX:e.clientX,startY:e.clientY}
      if(this.mode==='walk')canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove',e=>{
      const p=this.pointer
      if(!p||p.id!==e.pointerId||this.locked)return
      const x=e.clientX,y=e.clientY
      if(this.mode==='walk'){
        const rate=e.pointerType==='touch'?.0052:.0036
        this.turn((x-p.x)*rate,(p.y-y)*rate)
      }
      p.progress=Math.max(p.progress,Math.hypot(x-p.startX,y-p.startY));p.x=x;p.y=y
    })
    canvas.addEventListener('pointercancel',()=>{this.pointer=undefined})
    canvas.addEventListener('pointerup',e=>{
      const p=this.pointer
      this.pointer=undefined
      if(!p||p.id!==e.pointerId||p.progress>=6||e.button!==0)return
      if(this.mode==='walk'&&e.pointerType==='mouse'){this.lock();return}
      this.pick(e.clientX,e.clientY)
    })
    document.addEventListener('mousemove',e=>{
      if(this.mode==='walk'&&this.locked)this.turn(e.movementX*.00235,-e.movementY*.00235)
    })
    document.addEventListener('pointerlockchange',()=>{
      if(!this.locked){this.stopInput();this.lockTime=performance.now()}
      this.change()
    })
    document.addEventListener('pointerlockerror',()=>this.message('浏览器未开启鼠标锁定，按住画面也可以转向'))
    addEventListener('blur',()=>this.stopInput())
    document.addEventListener('visibilitychange',()=>{this.stopInput();this.last=0})
    document.addEventListener('keydown',e=>{
      if(e.defaultPrevented||isEditable(e.target)||e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return
      if(e.code==='Escape'){
        if(this.mode==='walk'&&(this.locked||performance.now()-this.lockTime<270)){
          if(this.locked)document.exitPointerLock()
          return
        }
        if(this.mode!=='aerial')this.aerial()
        else if(this.selected)this.clear()
        else this.closeScene()
        return
      }
      if(this.mode==='tour'&&e.code==='Space'&&(!(e.target instanceof HTMLButtonElement)||!!e.target.closest('#tourPanel'))){
        e.preventDefault();if(!e.repeat)this.pause();return
      }
      if(this.mode==='walk'&&e.code==='KeyE'){this.pick(innerWidth/2,innerHeight/2);return}
      if(!movementKeys.includes(e.code)||this.mode==='tour')return
      if(!e.code.startsWith('Shift')){
        e.preventDefault()
        this.interrupt()
      }
      this.advanceWalk(e.timeStamp)
      this.keys.add(e.code)
    })
    document.addEventListener('keyup',e=>{
      if(!this.keys.has(e.code))return
      this.advanceWalk(e.timeStamp)
      this.keys.delete(e.code)
    })
  }
  stopInput(){
    this.keys.clear();this.motion=[0,0];this.pointer=undefined;this.speed=0
  }
  private lock(){
    if(this.mode!=='walk'||!this.world.canvas.requestPointerLock)return
    try{this.world.canvas.requestPointerLock()?.catch(()=>{})}catch{this.message('按住画面拖动，可以自由转向')}
  }
  private turn(x:number,y:number){
    this.advanceWalk(performance.now())
    this.heading+=x;this.pitch=clamp(this.pitch+y,-1.345,1.4)
  }
  private resetControls(){
    this.stopInput()
    if(this.locked)document.exitPointerLock()
    this.orbit.enabled=true
    this.orbit.enableDamping=false
    this.orbit.update()
    this.orbit.enableDamping=true
    this.flight=null
    this.paused=false
  }
  private leaveView(){
    this.preset='home'
    this.showScenic=false
  }
  interrupt(){
    if(this.mode==='aerial'){
      const update=this.showScenic
      this.leaveView()
      if(update)this.change()
    }
    if(this.flight)this.flight=null
    if(this.mode==='tour'){
      this.mode='aerial';this.paused=false
      this.selected=null;this.change()
    }
  }
  clear(){this.selected=null;this.change()}
  private rememberEye(){
    this.lastEye.copy(this.camera.position)
    this.lastAim.copy(this.focus)
  }
  private minimum(eye:T.Vector3){
    const bank=inStair(eye.x,eye.z)?shoreHeight(eye.x,eye.z):undefined
    return (bank??southLivingHeight(eye.x,eye.z)??0)+1.44
  }
  private constrainOrbit(){
    const eye=this.camera.position
    const minimum=this.minimum(eye)
    if(eye.y<minimum){eye.y=minimum;this.camera.lookAt(this.focus)}
    const fraction=this.walls.limit(this.lastEye,eye)
    if(fraction===1)return
    // Stop a pan without shortening its arm. When rotating upward against
    // a wall, allow the vertical component so the camera can clear the eaves.
    const y=eye.y
    eye.lerpVectors(this.lastEye,eye,fraction)
    this.focus.lerpVectors(this.lastAim,this.focus,fraction)
    if(y>eye.y+.0001){
      this.lift.set(eye.x,y,eye.z)
      eye.lerp(this.lift,this.walls.limit(eye,this.lift))
    }
    this.camera.lookAt(this.focus)
  }
  private pose(v:View){
    this.focus.fromArray(v.aim)
    this.camera.position.fromArray(v.eye)
    this.rememberEye()
    this.camera.fov=v.fov||48
    this.camera.lookAt(this.focus)
    this.camera.updateProjectionMatrix()
    this.world.reframe()
  }
  private fly(v:View,immediate=false,duration?:number,straight=false){
    const dist=this.camera.position.distanceTo(new T.Vector3(...v.eye))
    if(immediate||this.reduced||dist<.18){this.flight=null;this.pose(v);return}
    const time=duration??clamp(.67+dist*.00165,.67,2.17)
    const rise=straight?0:Math.min(260,dist*.29)*Math.max(.1,1-Math.min(this.camera.position.y,v.eye[1])/490)
    this.flight={src:this.snapshot,dest:v,time:0,duration:time,rise}
  }
  private view(name:string,ratio=this.camera.aspect){
    return frameView(name,ratio)??views[name]
  }
  start(name:string,show=false){
    this.showScenic=show
    this.preset=Object.hasOwn(views,name)?name:'home'
    this.pose(this.view(this.preset));this.orbit.update();this.updateHeading()
  }
  chooseScene(s:Scenic){
    this.resetControls();this.mode='aerial';this.selected=null;this.previous=undefined
    this.world.setSeason(s.season)
    this.world.setWeather(s.weather)
    this.start(s.id,true)
    this.change()
  }
  home(){
    this.leaveView()
    this.resetControls();this.mode='aerial';this.selected=null
    this.fly(this.homeView);this.change()
  }
  campus(){
    this.leaveView();this.resetControls();this.mode='aerial';this.selected=null
    this.preset='overview'
    this.fly(this.view(this.preset))
    this.change()
  }
  aerial(){
    if(this.mode==='walk'){
      this.resetControls();this.mode='aerial';this.selected=null
      // The phone may have rotated during the walk. Reframe a gallery
      // selection instead of flying back through a building to its old eye.
      if(this.showScenic)this.start(this.preset,true)
      else this.fly(this.previous||this.homeView)
      this.previous=undefined
    }else if(this.mode==='tour'){
      this.interrupt();this.resetControls()
    }else this.campus()
    this.change()
  }
  select(p:Place,move=true,immediate=false){
    if(move||this.mode!=='walk')this.leaveView()
    if(move){
      this.resetControls();this.mode='aerial'
      this.fly(visit(p,this.camera.aspect),immediate)
    }else if(this.locked)document.exitPointerLock()
    this.selected=p;this.change()
  }
  walkHere(link=false){
    if(this.selected)return this.walk(this.selected)
    const spot=this.mode==='aerial'&&!this.flight?station(this.ground,this.preset,this.snapshot):undefined
    if(spot)return this.walk(null,spot.point,spot)
    // The home view and the default walking link open on the long bridge.
    if(link||samePose(this.flight?.dest??this.snapshot,this.homeView))return this.walk(this.index.get('long')!)
    return this.walk()
  }
  walk(p:Place|null=this.selected,point?:Point,spot?:Station){
    const existing=this.mode==='walk'
    const aim=this.focus.clone()
    const here=point??(p?walkPoint(p):[aim.x,aim.z])
    const start=this.ground.nearest(here as Point)
    if(!start){this.message('这里超出了可步行范围，请在校园内重新选点');return false}
    const look:Point=spot?.look??p?.look??p?.point??[start[0]+Math.sin(this.heading)*40,start[1]-Math.cos(this.heading)*40]
    if(!existing){
      const src=this.flight?.dest??this.snapshot
      // Recompute an untouched home framing on return after rotation.
      this.previous=samePose(src,this.homeView)?undefined:src
    }
    this.resetControls()
    this.mode='walk';this.orbit.enabled=false
    this.selected=null
    const [x,z]=start
    this.floor=this.ground.at(x,z)??0
    this.camera.position.set(x,this.floor+eyeLevel,z)
    const distance=Math.hypot(look[0]-x,look[1]-z)
    if(distance>.5)this.heading=Math.atan2(look[0]-x,z-look[1])
    this.pitch=spot?.pitch??(p?.block?approachPitch(p.block.height,this.camera.position.y,distance):p?.id==='east'?.12:0)
    this.sway=0;this.stride=0;this.camera.fov=69;this.walkTime=performance.now()
    this.updateWalk(0)
    this.change()
    return true
  }
  teleport(point:Point){
    this.interrupt()
    if(this.mode==='walk')return this.walk(null,point)
    const [x,z]=point
    this.selected=null
    this.fly({eye:[x-Math.sin(this.heading)*135,128,z+Math.cos(this.heading)*135],aim:[x,0,z],fov:48})
    this.change();return true
  }
  stick(x:number,y:number,time=performance.now()){this.advanceWalk(time);this.motion=[x,y]}
  tour(step=0){
    this.leaveView()
    const hold=this.mode==='tour'&&this.paused
    this.resetControls()
    this.paused=hold
    this.mode='tour';this.step=(step+stops.length)%stops.length
    this.dwell=0
    const place=this.index.get(stops[this.step])!
    this.selected=place
    this.fly(visit(place,this.camera.aspect),hold,2.7)
    this.change()
  }
  pause(){
    if(this.mode!=='tour')return
    this.paused=!this.paused
    this.change()
  }
  zoom(sign:number){
    if(this.mode==='walk'){this.camera.fov=clamp(this.camera.fov-sign*8,40,82);return}
    this.interrupt()
    const arm=this.camera.position.clone().sub(this.focus)
    arm.setLength(clamp(arm.length()*(sign>0?.71:1.395),6,3700))
    arm.add(this.focus)
    arm.y=Math.max(arm.y,this.minimum(arm))
    const fraction=this.walls.limit(this.camera.position,arm)
    arm.lerpVectors(this.camera.position,arm,fraction)
    this.fly({eye:arm.toArray(),aim:this.focus.toArray(),fov:this.camera.fov},false,.33,true)
  }
  north(){
    if(this.mode==='walk'){this.heading=0;this.pitch=0;return}
    this.interrupt()
    const arm=this.camera.position.clone().sub(this.focus)
    const d=clamp(arm.length(),22,3600)
    const h=Math.max(.52*d,arm.y)
    this.fly({eye:[this.focus.x,this.focus.y+h,this.focus.z+Math.sqrt(Math.max(1,d*d-h*h))],
      aim:this.focus.toArray(),fov:this.camera.fov},false,.54)
  }
  private updateFlight(dt:number){
    const f=this.flight!
    f.time+=dt
    const u=Math.min(f.time/f.duration,1)
    const k=u*u*(3-2*u)
    const source=f.src,dest=f.dest
    this.focus.fromArray(source.aim).lerp(new T.Vector3(...dest.aim),k)
    this.camera.position.fromArray(source.eye).lerp(new T.Vector3(...dest.eye),k)
    this.camera.position.y+=4*k*(1-k)*f.rise
    this.camera.fov=T.MathUtils.lerp(source.fov||48,dest.fov||48,k)
    this.camera.lookAt(this.focus)
    if(u>=1){this.pose(dest);this.flight=null;this.change()}
  }
  private intent():Point{
    const key=(a:string,b:string)=>Number(this.keys.has(a)||this.keys.has(b))
    const forward=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')+this.motion[1]
    const right=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+this.motion[0]
    const n=Math.max(1,Math.hypot(forward,right))
    return [(Math.sin(this.heading)*forward+Math.cos(this.heading)*right)/n,
      (-Math.cos(this.heading)*forward+Math.sin(this.heading)*right)/n]
  }
  /** Integrate the interval ending at each change of input. Down and up can
   * both arrive between GPU frames. Split long in-focus intervals so a slow
   * driver neither loses the press nor jumps through railings or stairs. */
  private advanceWalk(time:number){
    if(this.mode!=='walk'||time<=this.walkTime)return
    const seconds=Math.min(1.75,(time-this.walkTime)/1000)
    this.walkTime=time
    const steps=Math.max(1,Math.ceil(seconds/.052))
    for(let i=0;i<steps;i++)this.updateWalk(seconds/steps)
  }
  private updateWalk(dt:number) {
    const [dx,dz]=this.intent()
    const moving=Math.hypot(dx,dz)>.036
    const target=moving?(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')?4.12:1.68):0
    this.speed+=(target-this.speed)*(1-Math.exp(-dt*15))
    const length=this.speed*dt
    const floor=this.floor
    const [x,z]=moving?this.ground.move(this.position,dx*length,dz*length,floor):this.position
    const moved=Math.hypot(x-this.camera.position.x,z-this.camera.position.z)
    this.stride+=moved*8.3
    this.sway+=((moved>0&&!this.reduced?.026:0)-this.sway)*(1-Math.exp(-dt*12))
    this.floor=this.ground.at(x,z,floor)??floor
    const y=eyeLevel+this.floor
    const lift=(y-this.camera.position.y)*(1-Math.exp(-dt*19))
    this.camera.position.set(x,this.camera.position.y+lift,z)
    this.camera.rotation.set(this.pitch,-this.heading,0,'YXZ')
    this.camera.position.y+=Math.sin(this.stride)*this.sway*.37
    this.camera.getWorldDirection(forward)
    this.focus.copy(this.camera.position).addScaledVector(forward,12)
    this.rememberEye()
  }
  private updateHeading(){
    this.camera.getWorldDirection(forward)
    this.heading=Math.atan2(forward.x,-forward.z)
  }
  tick(t:number){
    const elapsed=this.last===0?0:Math.min(.85,Math.max(0,t-this.last))
    this.last=t
    const dt=Math.min(.16,elapsed)
    if(this.mode==='walk'){this.advanceWalk(t*1000);return}
    if(this.mode==='tour'&&this.paused)return
    if(this.flight)this.updateFlight(elapsed)
    else if(this.mode==='tour'){
      // On software WebGL, let the full view arrive before counting the
      // time offered to look around. Animated idle refreshes do not reset it.
      if(this.world.settling)return
      this.dwell+=elapsed
      if(this.dwell>5.45){
        if(this.step===stops.length-1){this.home();this.onTourComplete()}
        else this.tour(this.step+1)
      }else if(!this.reduced&&!this.world.software){
        this.camera.position.sub(this.focus).applyAxisAngle(new T.Vector3(0,1,0),.014*elapsed).add(this.focus)
        this.camera.lookAt(this.focus)
      }
    }else{
      const [dx,dz]=this.intent(),step=dt*this.camera.position.distanceTo(this.focus)*.53
      if(dx||dz){
        this.focus.x+=dx*step;this.focus.z+=dz*step
        this.camera.position.x+=dx*step;this.camera.position.z+=dz*step
      }
      // Time-based inertia settles in about the same number of seconds
      // on a high-refresh touch screen and on a slow browser.
      this.orbit.dampingFactor=clamp(1-Math.exp(-9*elapsed),.07,.96)
      this.orbit.update()
      const x=clamp(this.focus.x,-1222,1203)-this.focus.x,z=clamp(this.focus.z,-811,765)-this.focus.z
      if(x||z){
        this.camera.position.x+=x;this.camera.position.z+=z
        this.focus.x+=x;this.focus.z+=z
      }
      this.constrainOrbit()
    }
    this.rememberEye()
    this.updateHeading()
  }
}
