import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {shiftLens} from '../core/lens'
import type { Point } from '../core/types'
import type { Landing } from './router'
import type { Scenery } from '../world/scenery'
import { frameView,homeView,views,type View } from '../core/views'
import { sceneById,scenicFrame,station,type Scenic,type Station } from './scenic'
import { OrbitWalls,arcHeight,orbitMinimum,orbitRange,type Arc } from './orbitWalls'
import { Ground, eyeLevel } from './ground'
import { approachPitch } from './landings'
import { catalog, type Place, stops, visit, walkPoint } from './places'

export const walkSpeed=1.68
export type Mode='aerial'|'walk'|'tour'
type Flight={src:View;dest:View;time:number;duration:number;path:Arc}
const clamp=T.MathUtils.clamp
function samePose(a:View,b:View){
  const close=(u:number[],v:number[])=>u.every((x,i)=>Math.abs(x-v[i])<.06)
  return close(a.aim,b.aim)&&close(a.eye,b.eye)&&Math.abs((a.fov||48)-(b.fov||48))<.06
}
// Read on construction and resize, never while drawing. CSS resolves
// the actual bottom safe area even while the controls are hidden.
function dockBottom(){
  const el=document.getElementById('centerDock')
  return (el&&Number.parseFloat(getComputedStyle(el).bottom))||(innerHeight<=560?21:28)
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
  framing=false
  selected:Place|null=null
  step=0
  dwell=0
  flight:Flight|null=null
  heading=0
  private pitch=0
  private roll=0
  private shift?:Point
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
  private walkScene?:Scenic
  private previous?:View|'overview'
  private speed=0
  private floor=0
  private stepOrigin?:{place:Place,spot:Landing}
  walkId=0
  get walker():Landing|undefined{
    return this.mode==='walk'?{point:this.position,floor:this.floor}:undefined
  }
  get routeOrigin(){
    return this.walker??(this.selected===this.stepOrigin?.place?this.stepOrigin?.spot:undefined)
  }
  private readonly walls:OrbitWalls
  private readonly lastEye=new T.Vector3()
  private readonly lastAim=new T.Vector3()
  private readonly delta=new T.Vector3()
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
    Object.assign(orbit,orbitRange)
    orbit.addEventListener('start',()=>this.interrupt())
    this.bind()
  }
  get focus(){return this.orbit.target}
  get position():Point{
    const p=this.camera.position
    // The eye in the overview can be two kilometres beyond the map.
    // Locate the point the visitor is looking at. Blend as they zoom.
    const k=this.mode==='walk'?0:T.MathUtils.smoothstep(p.y,121,340)
    return [p.x+k*(this.focus.x-p.x),p.z+k*(this.focus.z-p.z)]
  }
  get locked(){return document.pointerLockElement===this.world.canvas}
  private frameHeight=innerHeight
  private dock=dockBottom()
  get homeView(){return homeView(this.camera.aspect,this.frameHeight,this.dock)}
  // Reframe only an untouched preset when a phone turns. Keep a freely
  // positioned camera, walking direction and any active input as they are.
  resize(){
    const before=this.camera.aspect,oldHeight=this.frameHeight,oldDock=this.dock
    this.world.resize()
    this.dock=dockBottom()
    this.frameHeight=innerHeight
    const after=this.camera.aspect
    if(this.mode==='walk')return
    // A gesture releases the scenic selection. While it is still active,
    // changes to the available height can matter even at the same aspect.
    if(this.scenic&&!this.flight){
      this.pose(this.view(this.preset))
      this.change()
      return
    }
    const fitHeight=!this.selected&&this.preset==='home'&&this.mode==='aerial'&&(oldHeight!==this.frameHeight||oldDock!==this.dock)
    if(Math.abs(before-after)<1e-6&&!fitHeight)return
    if((this.selected||this.preset!=='home'&&this.preset!=='overview')&&(before<1.1)===(after<1.1)&&Math.abs(before-after)<.14)return
    const preset=(r:number)=>this.selected?visit(this.selected,r):this.view(this.preset,r)
    const prior=fitHeight?homeView(before,oldHeight,oldDock):preset(before)
    const current=this.flight?.dest??this.snapshot
    if(this.mode!=='tour'&&!samePose(current,prior))return
    this.flight=null
    this.pose(preset(after))
    this.change()
  }
  get route(){return stops}
  get activePreset(){
    if(this.mode!=='aerial'||this.selected||this.flight)return
    return samePose(this.snapshot,this.view(this.preset))?this.preset:undefined
  }
  get sceneOrigin(){
    if(!this.showScenic||this.selected)return
    return this.mode==='walk'?this.walkScene:sceneById(this.preset)
  }
  get scenic(){
    return this.mode==='aerial'?this.sceneOrigin:undefined
  }
  closeScene(){
    if(!this.showScenic)return
    this.showScenic=false
    this.change()
  }
  get snapshot():View{
    return {eye:this.camera.position.toArray(),aim:this.focus.toArray(),fov:this.camera.fov,...(this.roll?{roll:this.roll}:{}),...(this.shift?{shift:this.shift}:{})}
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
      if(this.framing)return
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
  private constrainOrbit(){
    const eye=this.camera.position
    const minimum=orbitMinimum(eye,this.world.data)
    if(eye.y<minimum){eye.y=minimum;this.camera.lookAt(this.focus)}
    const arm=eye.distanceTo(this.focus)
    const rotate=Math.abs(arm-this.lastEye.distanceTo(this.lastAim))<.001
    const pan=rotate&&this.delta.subVectors(eye,this.lastEye).sub(this.focus).add(this.lastAim).lengthSq()<1e-8
    const fraction=this.walls.move(this.lastEye,eye,rotate)
    if(fraction===1)return
    // For pure panning the focal point follows the accepted displacement.
    // A dolly or orbit keeps the pivot fixed.
    if(pan)this.focus.copy(this.lastAim).add(this.delta.subVectors(eye,this.lastEye))
    else this.focus.lerpVectors(this.lastAim,this.focus,fraction)
    this.camera.lookAt(this.focus)
  }
  // Both lookAt and OrbitControls.update give a level camera. Apply the
  // measured image rotation once after either, never on top of itself.
  private bank(degrees=0){
    this.roll=degrees
    if(degrees)this.camera.rotateZ(T.MathUtils.degToRad(degrees))
  }
  private offset(shift?:Point){
    this.shift=shift
    shiftLens(this.camera,shift)
  }
  private pose(v:View){
    this.focus.fromArray(v.aim)
    this.camera.position.fromArray(v.eye)
    this.rememberEye()
    this.camera.fov=v.fov||48
    this.camera.lookAt(this.focus)
    this.bank(v.roll)
    this.offset(v.shift)
    this.camera.updateProjectionMatrix()
    this.world.reframe()
  }
  private fly(v:View,immediate=false,duration?:number,straight=false){
    const end=new T.Vector3(...v.eye),dist=this.camera.position.distanceTo(end)
    const path=immediate||this.reduced||dist<.18?null:straight?{rise:0,lift:0}:this.walls.arc(this.camera.position,end)
    if(!path){this.flight=null;this.pose(v);return}
    const time=duration??clamp(.67+dist*.00165,.67,2.17)
    this.flight={src:this.snapshot,dest:v,time:0,duration:time,path}
  }
  private view(name:string,ratio=this.camera.aspect){
    const gallery=this.showScenic?scenicFrame(name,ratio,innerHeight,this.dock):undefined
    return gallery??frameView(name,ratio,this.frameHeight,this.dock)??views[name]
  }
  start(name:string,show=false){
    this.showScenic=show
    this.preset=Object.hasOwn(views,name)?name:'home'
    this.pose(this.view(this.preset));this.orbit.update();this.bank(this.roll);this.updateHeading()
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
      else if(this.previous==='overview'){
        this.preset='overview'
        this.fly(this.view('overview'))
      }else this.fly(this.previous||this.homeView)
      this.previous=undefined
    }else if(this.mode==='tour'){
      this.interrupt();this.resetControls()
    }else this.campus()
    this.change()
  }
  select(p:Place,move=true,immediate=false){
    const from=this.walker
    this.stepOrigin=from?{place:p,spot:from}:undefined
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
    // Screen shape changes the centre of an untouched overview by several
    // hundred metres. Give it the same starting point as the home screen.
    const src=this.flight?.dest??this.snapshot
    if(link||samePose(src,this.homeView)||samePose(src,this.view('overview')))return this.walk(this.index.get('long')!)
    return this.walk()
  }
  walk(p:Place|null=this.selected,point?:Point,spot?:Station&{floor?:number}){
    const existing=this.mode==='walk'
    const aim=this.focus.clone()
    const here=point??(p?walkPoint(p):[aim.x,aim.z])
    const start=point&&spot?.floor!==undefined&&this.ground.at(...point,spot.floor)!==null?
      point:this.ground.nearest(here as Point)
    if(!start){this.message('这里超出了可步行范围，请在校园内重新选点');return false}
    const look:Point=spot?.look??p?.look??p?.point??[start[0]+Math.sin(this.heading)*40,start[1]-Math.cos(this.heading)*40]
    if(!existing){
      const src=this.flight?.dest??this.snapshot
      // Recompute an untouched home framing on return after rotation.
      this.previous=samePose(src,this.homeView)?undefined:samePose(src,this.view('overview'))?'overview':src
    }
    this.resetControls()
    this.mode='walk';this.orbit.enabled=false
    this.selected=null
    const [x,z]=start
    // Only a verified scenic station can be shared as a walk. Map
    // teleports and route starts must not inherit a previous gallery link.
    this.walkScene=spot?.scene
    this.walkId++
    this.stepOrigin=undefined
    this.floor=this.ground.at(x,z,spot?.floor)??0
    this.camera.position.set(x,this.floor+eyeLevel,z)
    const distance=Math.hypot(look[0]-x,look[1]-z)
    if(distance>.5)this.heading=Math.atan2(look[0]-x,z-look[1])
    this.pitch=spot?.pitch??(p?.block?approachPitch(p.block.height,this.camera.position.y,distance):p?.id==='east'?.12:0)
    this.roll=0
    this.offset()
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
    arm.setLength(clamp(arm.length()*(sign>0?.71:1.395),this.orbit.minDistance,this.orbit.maxDistance))
    arm.add(this.focus)
    arm.y=Math.max(arm.y,orbitMinimum(arm,this.world.data))
    this.walls.move(this.camera.position,arm,false,true)
    this.fly({eye:arm.toArray(),aim:this.focus.toArray(),fov:this.camera.fov},false,.33,true)
  }
  north(){
    if(this.mode==='walk'){this.heading=0;this.pitch=0;return}
    this.interrupt()
    this.fly({eye:this.walls.north(this.camera.position,this.focus),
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
    this.camera.position.y+=arcHeight(f.path,k)
    this.camera.fov=T.MathUtils.lerp(source.fov||48,dest.fov||48,k)
    this.camera.lookAt(this.focus)
    this.bank(T.MathUtils.lerp(source.roll||0,dest.roll||0,k))
    if(source.shift||dest.shift){
      const component=(i:number)=>T.MathUtils.lerp(source.shift?.[i]??0,dest.shift?.[i]??0,k)
      this.offset([component(0),component(1)])
    }
    if(u>=1||!this.walls.clear(this.camera.position.toArray())){this.pose(dest);this.flight=null;this.change()}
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
    const target=moving?(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')?4.12:walkSpeed):0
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
      if(this.roll||this.shift){
        // Ease both roll and optical offset out on manual control.
        const decay=dx||dz||this.preset==='home'&&this.activePreset!=='home'?Math.exp(-14*dt):1
        const angle=this.roll*decay
        this.bank(Math.abs(angle)<.004?0:angle)
        if(this.shift&&decay<1){
          const [u,v]=this.shift
          this.offset(Math.hypot(u,v)*decay<.00004?undefined:[u*decay,v*decay])
        }
      }
    }
    this.rememberEye()
    this.updateHeading()
  }
}
