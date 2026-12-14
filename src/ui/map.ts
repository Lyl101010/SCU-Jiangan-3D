import type { Campus, Point, Polygon } from '../core/types'
import type { Place } from '../navigation/places'
import { inside } from '../core/geometry'

const extent=[2580,1670]
const mapColors:Record<string,string>={
  campus:'#dbe7ca',wood:'#bad7ae',grass:'#c3dfb2',water:'#7cbad2',plaza:'#f1dec1',
  road:'#fffefa',path:'#fffdf7',curb:'#eee9db',paving:'#f8efd9',bridge:'#fffef5',sport:'#c7816b'
}
function outline(c:CanvasRenderingContext2D,plan:Polygon){
  c.beginPath()
  for(const ring of plan){
    c.moveTo(ring[0][0],ring[0][1])
    for(let i=1;i<ring.length;i++)c.lineTo(...ring[i])
    c.closePath()
  }
}
export class Atlas {
  readonly map=document.createElement('canvas')
  readonly boundary:Polygon
  constructor(readonly data:Campus){
    const map=this.map,c=map.getContext('2d')!
    map.width=1806;map.height=1169
    c.setTransform(.7,0,0,.7,map.width/2,map.height/2)
    c.lineJoin='round';c.lineCap='round'
    c.fillStyle='#f1eee4';c.fillRect(-1500,-1000,3000,2000)
    const layers=Object.keys(mapColors)
    this.boundary=data.areas.find(a=>a.layer==='campus')!.plan
    for(const name of layers)for(const a of data.areas){
      if(a.layer!==name)continue
      outline(c,a.plan)
      c.fillStyle=a.id==='w599562720'?'#80c0d9':a.id==='w599562722'?'#80ae93':mapColors[name]
      c.fill('evenodd')
      if(['road','path','bridge'].includes(name)){
        c.strokeStyle='#fffefa';c.lineWidth=name==='path'?1:2.7;c.stroke()
      }
      if(name==='water'){c.strokeStyle='#6faec4';c.lineWidth=1.8;c.stroke()}
    }
    for(const b of data.buildings){
      c.save();c.translate(1.6,3.9)
      outline(c,b.plan);c.fillStyle='#c1baaa';c.fill('evenodd')
      c.restore();outline(c,b.plan)
      c.fillStyle=b.category==='生活服务'?'#e2bc93':b.category==='体育运动'?'#d48773':
        b.category==='教学科研'?'#cccac2':b.category==='行政办公'?'#c0977c':'#d3b099'
      c.strokeStyle='#978e82';c.lineWidth=1.45;c.fill('evenodd');c.stroke()
    }
    c.strokeStyle='#71936f';c.lineWidth=3.2
    outline(c,this.boundary);c.stroke()
  }
  visible(p:Point){return inside(p,this.boundary)}
}
type Label={rect:number[];p:Place}
export class MapPanel {
  readonly ctx:CanvasRenderingContext2D
  private labels:Label[]=[]
  private scale=1
  private w=1
  private h=1
  private last=''
  zoom=1
  center:Point=[0,0]
  constructor(readonly canvas:HTMLCanvasElement,readonly atlas:Atlas,readonly compact=false) {
    this.ctx=canvas.getContext('2d')!
  }
  point(x:number,y:number):Point{
    return [this.center[0]+(x-this.w/2)/this.scale,this.center[1]+(y-this.h/2)/this.scale]
  }
  hit(x:number,y:number,places:Place[]){
    const entry=this.labels.find(({rect:[l,t,r,b]})=>x>=l&&x<=r&&y>=t&&y<=b)
    if(entry)return entry.p
    const p=this.point(x,y)
    return places.find(item=>item.block&&item.shape&&inside(p,item.shape))||
      places.find(item=>!item.block&&item.shape&&inside(p,item.shape))
  }
  draw(point:Point|null,heading:number,places:Place[],selected:Place|null=null){
    const el=this.canvas,c=this.ctx,w=el.clientWidth,h=el.clientHeight
    if(!w||!h)return
    const hash=[w,h,this.zoom,this.center.join(','),point?.map(Math.round).join(','),heading.toFixed(2),selected?.id].join('/')
    if(this.last===hash)return
    this.last=hash
    const dpr=Math.min(2.5,devicePixelRatio||1),ratio=this.compact?Math.max(2,dpr):dpr
    if(w!==this.w||h!==this.h||el.width!==Math.round(w*ratio)){
      this.w=w;this.h=h
      el.width=Math.round(w*ratio);el.height=Math.round(h*ratio)
    }
    c.setTransform(ratio,0,0,ratio,0,0)
    c.fillStyle='#f1eee4';c.fillRect(0,0,w,h)
    const k=this.scale=Math.min(w/extent[0],h/extent[1])*this.zoom
    const toX=(v:number)=>(v-this.center[0])*k+w/2
    const toY=(v:number)=>(v-this.center[1])*k+h/2
    c.imageSmoothingQuality='high'
    c.drawImage(this.atlas.map,toX(-extent[0]/2),toY(-extent[1]/2),extent[0]*k,extent[1]*k)
    this.labels=[]
    if(!this.compact){
      const size=w<600?11:12.5
      c.textBaseline='middle';c.textAlign='center'
      c.font='600 '+size+'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif'
      const candidates=places.filter(p=>p.rank>0).sort((a,b)=>{
        if(a===selected)return -1
        if(b===selected)return 1
        return b.rank-a.rank
      })
      for(const p of candidates){
        if(p!==selected&&p.rank<(k>.66?22:k>.34?55:72))continue
        const a=toX(p.point[0]),b=toY(p.point[1])
        const label=p.label||p.name,s=c.measureText(label).width+9
        const rect=[a-s/2,b-10,a+s/2,b+10]
        if(a<6||b<9||a>w-6||b>h-9||this.labels.some(({rect:l})=>l[0]<rect[2]&&rect[0]<l[2]&&l[1]<rect[3]&&rect[1]<l[3]))continue
        this.labels.push({p,rect})
        if(p===selected){
          c.fillStyle='#a32f30'
          c.beginPath();c.roundRect(a-s/2-2,b-10,s+4,20,6);c.fill()
          c.fillStyle='#fff'
        }else{
          c.lineJoin='round';c.strokeStyle='#fffdf3';c.lineWidth=3.1
          c.strokeText(label,a,b)
          c.fillStyle=p.category==='校园风光'?'#245c51':'#494341'
        }
        c.fillText(label,a,b)
      }
    }
    if(selected){
      const x=toX(selected.point[0]),y=toY(selected.point[1])
      if(this.compact){
        c.fillStyle='#a72a34';c.strokeStyle='white';c.lineWidth=1.4
        c.beginPath();c.arc(x,y,3.8,0,Math.PI*2);c.fill();c.stroke()
      }
    }
    if(point){
      const x=Math.min(w-6,Math.max(6,toX(point[0]))),y=Math.min(h-6,Math.max(6,toY(point[1])))
      c.save()
      c.translate(x,y);c.rotate(heading)
      const reach=this.compact?26:46
      const grad=c.createRadialGradient(0,0,3,0,0,reach)
      grad.addColorStop(0,'rgba(184,43,50,.6)');grad.addColorStop(1,'rgba(184,43,50,0)')
      c.fillStyle=grad;c.beginPath();c.moveTo(0,0);c.arc(0,0,reach,-2.20,-.94);c.fill()
      c.fillStyle='#b02d39';c.strokeStyle='#fff';c.lineWidth=1.65
      c.shadowColor='#5b353377';c.shadowBlur=5
      c.beginPath();c.moveTo(0,-9);c.lineTo(6.1,6);c.lineTo(0,3.1);c.lineTo(-6.1,6);c.closePath()
      c.fill();c.stroke();c.restore()
    }
  }
}
