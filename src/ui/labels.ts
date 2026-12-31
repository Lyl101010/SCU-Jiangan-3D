import * as T from 'three'
import {blockVolumes} from '../core/buildingPlan'
import {aerialAnchors,entranceAnchors,wingAnchor} from './anchors'
import type { Navigator } from '../navigation/controller'
import type { Place } from '../navigation/places'
import { lakeLevel,poolLevel,canalWater,poolIds } from '../core/elevation'
import { inside, Triangles } from '../core/geometry'
import {canalHit} from '../model/canalPlan'
import {marketAxis} from '../model/marketLane'
import { bridgeHeight, gateFrame } from '../model/axial'
import { southLivingHeight } from '../model/southLiving'
import { batchId } from '../model/registry'
import { westCourtGateOwner } from '../model/westCourts'
import {panel} from '../model/auditoriumPlan'
import {qimingFrame} from '../model/qimingArcade'
import type { Point } from '../core/types'
const aliases:Record<string,string>={plaza:'w920925179',canal:'corridor-bridge',white:'w953612114',youth:'w925856181',
  'history-entry':'w920925179','canal-west':'culture-west','canal-law':'culture-walk','canal-gym':'culture-walk','canal-arch':'culture-walk',
  'shore-library':'r9454822','shore-island':'r9454822','shore-canal':'r9454822','shore-quay':'r9454822'}


type Anchor={place:Place;pin:HTMLButtonElement;pos:T.Vector3;last:boolean;x:number;y:number}
function pinAt(pin:HTMLButtonElement,x:number,y:number){
  pin.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%)'
}
const lens=new T.Vector3()
const v=new T.Vector3()
const lakeIds=['r9454822','w291753949','w604526845','w836330308']
type FaceRange={place:Place;max:number}

/** A pin needs the first opaque building along a finite ray. Keep the
 * original triangle order for exact ties and the picker’s full proxy intact. */
export class LabelOcclusion {
  private readonly mesh:T.Mesh
  private readonly hits:T.Intersection[]=[]
  private readonly blocks:{place:Place;box:T.Box3;start:number;count:number}[]=[]
  constructor(proxy:T.Mesh,ranges:FaceRange[]){
    const original=proxy.geometry,index=original.index!,position=original.attributes.position
    // The proxy is in world coordinates. A separate draw range can reuse
    // its exact float vertices and indices without changing click picking.
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',position)
    geometry.setIndex(index)
    geometry.boundingSphere=original.boundingSphere
    this.mesh=new T.Mesh(geometry,proxy.material)
    let start=0
    const point=new T.Vector3()
    for(const {place,max} of ranges){
      const box=new T.Box3(),end=max*3
      for(let i=start;i<end;i++)box.expandByPoint(point.fromBufferAttribute(position,index.getX(i)))
      // Allow for roundoff when a ray just touches an edge.
      if(end>start)this.blocks.push({place,box:box.expandByScalar(.001),start,count:end-start})
      start=end
    }
  }
  first(caster:T.Raycaster){
    const {mesh,hits,blocks}=this,{ray}=caster
    let place:Place|undefined,far=caster.far
    for(let i=0;i<blocks.length;i++){
      const block=blocks[i]
      if(!ray.intersectsBox(block.box)||block.box.distanceToPoint(ray.origin)>far)continue
      mesh.geometry.setDrawRange(block.start,block.count)
      mesh.raycast(caster,hits)
      for(let j=0;j<hits.length;j++){
        const d=hits[j].distance
        if(!place||d<far){place=block.place;far=d}
      }
      hits.length=0
    }
    return place
  }
}

const emblem='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 1.5 4.4v1h13v-1Zm-5 6v5m3.3-5v5m3.4-5v5m3.3-5v5M1 14h14" stroke="currentColor" fill="none" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>'
export class Labels {
  readonly proxy:T.Mesh
  private ranges:FaceRange[]=[]
  private readonly occlusion:LabelOcclusion
  private objects:Anchor[]=[]
  private ray=new T.Raycaster()
  private bounds=new T.Sphere()
  private basic=new Set<string>()
  private groups=new Map<string,Place[]>()
  private last=-1
  private stamp=''
  private placed:Anchor[]=[]
  enabled=true
  constructor(private host:HTMLElement,private nav:Navigator,private inspect:(p:Place)=>void){
    this.ray.layers.enable(1)
    this.ray.layers.enable(2)
    for(const b of nav.world.blocks)this.basic.add(b.id)
    const g=new Triangles()
    for(const p of nav.places){
      if(p.block){
        if(!this.basic.has(p.id)){
          const group=batchId(p.block)
          if(group){
            if(!this.groups.has(group))this.groups.set(group,[])
            this.groups.get(group)!.push(p)
          }
        }
        blockVolumes(p.block,(plan,h)=>g.solid(plan,0,h,0xffffff))
        this.ranges.push({place:p,max:g.indices.length/3})
      }
      if(p.rank<22)continue
      const pin=document.createElement('button')
      pin.className='landmark'+(lakeIds.includes(p.id)?' lake':p.category==='校园风光'?' park':'')
      pin.id='pin-'+p.id;pin.dataset.place=p.id
      pin.setAttribute('aria-label','查看'+p.name)
      pin.hidden=true
      const label=document.createElement('span')
      if(p.category!=='校园风光')label.innerHTML=emblem
      label.append(document.createTextNode(p.label||p.name))
      pin.appendChild(label)
      pin.addEventListener('click',()=>inspect(p))
      host.appendChild(pin)
      const water=lakeIds.includes(p.id)
      const level=p.id==='r9454822'||p.id==='w291753949'?lakeLevel:poolIds.includes(p.id)?canalWater:poolLevel
      const pos=new T.Vector3(p.point[0],water?level+.07:p.y+3.2,p.point[1])
      if(p.block?.kind==='wing')pos.fromArray(wingAnchor(p.block))
      this.objects.push({place:p,pin,pos,last:false,x:0,y:0})
    }
    this.proxy=new T.Mesh(g.bake(),new T.MeshBasicMaterial({side:T.DoubleSide}))
    this.occlusion=new LabelOcclusion(this.proxy,this.ranges)
    this.objects.sort((a,b)=>b.place.rank-a.place.rank)
  }
  private landmark(id:string,{x,z}:T.Vector3) {
    const p:Point=[x,z]
    const group=this.groups.get(id)
    if(group){
      // Pick the actual block inside a group of merged dorms or shops.
      // For a sign or balcony outside the footprint, use the closest one.
      const inPlan=group.find(m=>m.shape&&inside(p,m.shape))
      if(!inPlan&&id.startsWith('west-court-')){
        const owner=westCourtGateOwner(group[0].id,p)
        if(owner)return this.nav.index.get(owner)
      }
      const d=(m:Place)=>Math.hypot(x-m.point[0],z-m.point[1])
      return inPlan??group.reduce((a,b)=>d(a)<d(b)?a:b)
    }
    if(id==='w604436540'){
      const [u,v]=qimingFrame.local(p)
      if(u>panel.a-.45&&u<panel.b+.45&&v>=panel.root-.1&&v<panel.lip+.66)id='hall'
    }
    if(id==='south')id=z<427?'w604463312':'n8825322620'
    return this.nav.index.get(aliases[id]||id)
  }
  /** Use the displayed triangles for special landmarks. The cheap hulls
   * are still used for name occlusion and ordinary extruded buildings.
   * Checking distance to the ground prevents hits through the floor. */
  pick(x:number,y:number){
    const cam=this.nav.camera,r=this.ray.ray
    this.ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),cam)
    const down=r.direction.y<-.0001
    // Rays from inside the sunken court, or through its open ceiling, may
    // legitimately hit geometry more than three metres below the campus.
    const ground=down?r.at(Math.max(0,-r.origin.y/r.direction.y),new T.Vector3()):null
    const lower=ground&&(r.origin.y<0||southLivingHeight(ground.x,ground.z)!==undefined)
    const shore=this.nav.index.get('r9454822')?.shape
    const lake=ground&&shore&&inside([ground.x,ground.z],shore)
    const floor=lower?-3.75:lake?lakeLevel:poolLevel
    this.ray.far=down?Math.min(5000,(floor-r.origin.y)/r.direction.y):5000
    let nearest:Place|undefined
    for(const hit of this.ray.intersectObject(this.proxy,false)){
      if(hit.faceIndex==null)continue
      const p=this.ranges.find(r=>hit.faceIndex!<r.max)?.place
      if(!p||!this.basic.has(p.id))continue
      this.ray.far=hit.distance;nearest=p;break
    }
    for(const o of this.nav.world.landmarks){
      this.bounds.center.set(o.center[0],11,o.center[1])
      this.bounds.radius=o.radius*1.3+33
      if(!r.intersectsSphere(this.bounds)||this.bounds.distanceToPoint(r.origin)>this.ray.far)continue
      const visible=o.current.visible?o.current:o.coarse
      const hit=this.ray.intersectObject(visible,true)[0]
      if(!hit)continue
      const p=this.landmark(o.id,hit.point)
      if(p){this.ray.far=hit.distance;nearest=p}
    }
    if(nearest||!ground||r.origin.y<0)return nearest
    const p=ground
    const [u,z]=gateFrame.local([p.x,p.z])
    if(Math.abs(u)<=11&&Math.abs(z)<4.8)return this.nav.index.get('east')
    if(bridgeHeight(p.x,p.z)!==undefined)return this.nav.index.get('long')
    const id=canalHit(this.nav.world.data,[p.x,p.z])
    if(id)return this.nav.index.get(id)
    return this.nav.places.find(q=>q.shape&&!q.block&&inside([p.x,p.z],q.shape))
  }
  // Move visible dots on each frame. Re-use the occlusion and collision
  // checks only while pins remain inside their reserved screen margins.
  private follow(cam:T.PerspectiveCamera){
    for(const o of this.placed){
      lens.copy(o.pos).project(cam)
      const x=innerWidth*(1+lens.x)*.5,y=innerHeight*(1-lens.y)*.5
      if(lens.z<0||lens.z>1||Math.abs(x-o.x)>6||Math.abs(y-o.y)>6)return false
      pinAt(o.pin,x,y)
    }
    return true
  }
  draw(t:number){
    const nav=this.nav,cam=nav.camera
    const stamp=[this.enabled,innerWidth,innerHeight,nav.selected?.id,nav.mode].join('/')
    if(this.stamp===stamp&&t-this.last<.056&&this.follow(cam))return
    this.placed.length=0
    this.stamp=stamp;this.last=t
    const show=this.enabled&&nav.mode!=='tour'
    this.host.hidden=!show
    if(!show)return
    const w=innerWidth,h=innerHeight,mini=w<680,walk=nav.mode==='walk'
    const compact=w<=700||h<=520
    // A short landscape viewport uses the 111 × 76 inset map. Include
    // room for the gesture area and the medium-width side margins.
    const mapRight=h<=560?186:227,mapHeight=h<=560?152:210
    const max=mini?4:walk?4:w>1350?10:8
    const seen:string[]=[],boxes:number[][]=[]
    // From the street the arch frames the distant water. Hide the bridge
    // pin in that tiny opening until the visitor reaches the inner plaza.
    const [gateX,gateZ]=gateFrame.local([cam.position.x,cam.position.z])
    const approach=cam.position.y<10&&gateZ>2.5&&gateZ<108&&Math.abs(gateX)<24
    // From beneath the arcade the pin on Youth Plaza projects over
    // the upper walkway. Keep it once past the bridge, or if selected.
    const [streetU,streetV]=marketAxis.local([cam.position.x,cam.position.z])
    const beforeLink=cam.position.y<9&&streetU> -42&&streetU<20&&Math.abs(streetV)<12
    const count=nav.selected&&nav.selected.rank?this.objects.find(o=>o.place===nav.selected):null
    const queue=count?[count,...this.objects.filter(o=>o!==count)]:this.objects
    for(const o of queue){
      const {place:p,pin,pos}=o
      const focused=p===nav.selected
      let ok=false
      const test=()=>{
        if(approach&&!focused&&p.id==='culture-walk')return
        if(beforeLink&&!focused&&p.id==='w925856181')return
        if(seen.length>=max||seen.includes(p.name))return
        const dist=cam.position.distanceTo(pos)
        if(!focused&&(dist>Math.max(164,cam.position.y*5+246)||dist<(walk?6:8)))return
        if(!focused&&p.rank<53&&dist>Math.max(81,p.y*4.4))return
        if(!focused&&p.rank<80&&cam.position.y>920)return
        lens.copy(pos).project(cam)
        if(lens.z>1||lens.z<0||Math.abs(lens.x)>1||Math.abs(lens.y)>1)return
        const x=w*(lens.x+1)*.5,water=lakeIds.includes(p.id),y=h*(1-lens.y)*.5
        const label=p.label||p.name
        // Water names have a larger typeface, .34em letter spacing and
        // horizontal padding. The hit target must fit, including both edges.
        const a=water?Math.ceil((label.length*1.34*(compact?16:18)+(compact?16:20))*.5):
          (label.length*(mini?12:13)+(p.category==='校园风光'?22:43))*.5
        const marginY=water?(compact?39:44):mini?38:48
        if(x<a+11||x>w-a-11||y<marginY+(compact?69:92)||y>h-(mini?101:106))return
        if(!mini&&x<mapRight+a&&y>h-mapHeight||x>w-76-a&&y>h-300)return
        if(nav.scenic&&Math.abs(x-w/2)<154+a&&y>h-149)return
        if(nav.selected&&!mini&&x<358+a&&y<447)return
        if(mini&&nav.selected&&y>h-324)return
        if(!focused&&walk&&dist<20&&p.block&&p.y>12)return
        // A low viewing angle projects the text onto the grass and the
        // opposite bank. Reserve lake names for views that look down on water.
        if(!focused&&water&&(cam.position.y-pos.y)/dist<.16)return
        const box=[x-a-8,y-marginY-9,x+a+8,y+7]
        if(boxes.some(l=>l[0]<box[2]&&box[0]<l[2]&&l[1]<box[3]&&box[1]<l[3]))return
        // An inexpensive proxy mesh ignores vegetation, but hides labels on
        // the other side of a building, including when walking in a courtyard.
        v.copy(pos).sub(cam.position).normalize()
        this.ray.set(cam.position,v);this.ray.far=dist-2
        const blocker=this.occlusion.first(this.ray)
        if(blocker&&blocker!==p)return
        boxes.push(box)
        seen.push(p.name)
        o.x=x;o.y=y;this.placed.push(o)
        pinAt(pin,x,y)
        pin.classList.toggle('current',focused)
        ok=true
      }
      const options=aerialAnchors(p.id,cam.aspect,cam.position.y)??entranceAnchors(p.id,cam.position)
      if(options){
        for(const candidate of options){
          pos.fromArray(candidate)
          test()
          if(ok)break
        }
      }else{
        // Restore the ordinary centre after leaving the entrance or roof view.
        if(p.id==='w604436540'||p.id==='w604434193'||p.id==='w599647565')pos.set(p.point[0],p.y+3.2,p.point[1])
        if(p.id==='long'){
          if(mini)pos.set(-214,3.2,207.38)
          else pos.set(-275,4.2,222.62)
        }
        if(p.id==='east-entrance'){
          if(approach&&!mini&&gateZ>61)pos.fromArray(gateFrame.p(-8.15,5.37,56.8))
          else pos.set(p.point[0],p.y+2.35,p.point[1])
        }
        if(p.id==='r9454822')pos.set(p.point[0],lakeLevel+.07,p.point[1])
        test()
      }
      if(ok!==o.last){pin.hidden=!ok;o.last=ok}
    }
  }
}
