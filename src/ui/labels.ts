import * as T from 'three'
import type { Navigator } from '../navigation/controller'
import type { Place } from '../navigation/places'
import { inside, Triangles } from '../core/geometry'
import { bridgeHeight, gateFrame } from '../model/axial'

type Anchor={place:Place;pin:HTMLButtonElement;pos:T.Vector3;last:boolean}
const lens=new T.Vector3()
const v=new T.Vector3()
const lakeIds=['r9454822','w291753949','w604526845','w836330308']
const emblem='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 1.5 4.4v1h13v-1Zm-5 6v5m3.3-5v5m3.4-5v5m3.3-5v5M1 14h14" stroke="currentColor" fill="none" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>'
export class Labels {
  readonly proxy:T.Mesh
  private ranges:{place:Place;max:number}[]=[]
  private objects:Anchor[]=[]
  private ray=new T.Raycaster()
  private last=-1
  private stamp=''
  enabled=true
  constructor(private host:HTMLElement,private nav:Navigator,private inspect:(p:Place)=>void){
    const g=new Triangles()
    for(const p of nav.places){
      if(p.block){
        g.solid(p.block.plan,0,p.y,0xffffff)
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
      const pos=new T.Vector3(p.point[0],p.y+(lakeIds.includes(p.id)?1:3.2),p.point[1])
      this.objects.push({place:p,pin,pos,last:false})
    }
    this.proxy=new T.Mesh(g.bake(),new T.MeshBasicMaterial({side:T.DoubleSide}))
    this.objects.sort((a,b)=>b.place.rank-a.place.rank)
  }
  private rayPlace(){
    const first=this.ray.intersectObject(this.proxy,false)[0]
    if(!first||first.faceIndex==null)return
    return this.ranges.find(r=>first.faceIndex!<r.max)?.place
  }
  pick(x:number,y:number){
    const cam=this.nav.camera
    this.ray.far=5000
    this.ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),cam)
    const b=this.rayPlace()
    const r=this.ray.ray
    if(r.direction.y>=-.0001)return b
    const p=r.at(-r.origin.y/r.direction.y,new T.Vector3())
    const d=p.distanceTo(cam.position)
    if(b&&d+6>bDistance(cam,b))return b
    const [u,z]=gateFrame.local([p.x,p.z])
    if(Math.abs(u)<=11&&Math.abs(z)<4.8)return this.nav.index.get('east')
    if(bridgeHeight(p.x,p.z)!==undefined)return this.nav.index.get('long')
    const item=this.nav.places.find(q=>q.shape&&!q.block&&inside([p.x,p.z],q.shape))
    return item??b
  }
  draw(t:number){
    const nav=this.nav,cam=nav.camera
    const stamp=[this.enabled,innerWidth,innerHeight,nav.selected?.id,nav.mode].join('/')
    if(this.stamp===stamp&&t-this.last<.056)return
    this.stamp=stamp;this.last=t
    const show=this.enabled&&nav.mode!=='tour'
    this.host.hidden=!show
    if(!show)return
    const w=innerWidth,h=innerHeight,mini=w<680,walk=nav.mode==='walk'
    const max=mini?4:walk?4:w>1350?10:8
    const seen:string[]=[],boxes:number[][]=[]
    const count=nav.selected&&nav.selected.rank?this.objects.find(o=>o.place===nav.selected):null
    const queue=count?[count,...this.objects.filter(o=>o!==count)]:this.objects
    for(const o of queue){
      const {place:p,pin,pos}=o
      if(p.id==='long'){
        if(mini)pos.set(-214,3.2,207.38)
        else pos.set(-275,4.2,222.62)
      }
      const focused=p===nav.selected
      let ok=false
      const test=()=>{
        if(seen.length>=max||seen.includes(p.name))return
        const dist=cam.position.distanceTo(pos)
        if(!focused&&(dist>Math.max(164,cam.position.y*5+246)||dist<(walk?6:8)))return
        if(!focused&&p.rank<53&&dist>Math.max(81,p.y*4.4))return
        if(!focused&&p.rank<80&&cam.position.y>920)return
        lens.copy(pos).project(cam)
        if(lens.z>1||lens.z<0||Math.abs(lens.x)>1||Math.abs(lens.y)>1)return
        const x=w*(lens.x+1)*.5,water=lakeIds.includes(p.id),y=h*(1-lens.y)*.5
        const label=p.label||p.name
        const a=(label.length*(mini?12:13)+(water?16:p.category==='校园风光'?22:43))*.5
        const marginY=water?6:mini?38:48
        if(x<a+11||x>w-a-11||y<marginY+(mini?69:92)||y>h-(mini?101:106))return
        if(!mini&&x<227+a&&y>h-210||x>w-76-a&&y>h-300)return
        if(nav.selected&&!mini&&x<358+a&&y<447)return
        if(mini&&nav.selected&&y>h-324)return
        if(!focused&&walk&&dist<20&&p.block&&p.y>12)return
        const box=[x-a-8,y-marginY-9,x+a+8,y+7]
        if(boxes.some(l=>l[0]<box[2]&&box[0]<l[2]&&l[1]<box[3]&&box[1]<l[3]))return
        // An inexpensive proxy mesh ignores vegetation, but hides labels on
        // the other side of a building, including when walking in a courtyard.
        v.copy(pos).sub(cam.position).normalize()
        this.ray.set(cam.position,v);this.ray.far=dist-2
        const blocker=this.rayPlace()
        if(blocker&&blocker!==p)return
        boxes.push(box)
        seen.push(p.name)
        pin.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%)'
        pin.classList.toggle('current',focused)
        ok=true
      }
      test()
      if(ok!==o.last){pin.hidden=!ok;o.last=ok}
    }
  }
}
function bDistance(cam:T.PerspectiveCamera,p:Place){
  return Math.hypot(p.point[0]-cam.position.x,p.point[1]-cam.position.z,cam.position.y-p.y*.45)
}
