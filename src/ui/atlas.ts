import type { Campus, Point, Polygon } from '../core/types'
import {footprint} from '../core/buildingPlan'
import {poolIds} from '../core/elevation'
import {exposed,inside} from '../core/polygon'
import {canalSite} from '../model/canalPlan'
import {gatePlans} from './gatePlan'
import {swimStreet} from '../model/swimSite'

export const extent=[2580,1670]
const cacheScale=.7
const mapColors:Record<string,string>={
  campus:'#dbe7ca',wood:'#bad7ae',grass:'#c3dfb2',water:'#7cbad2',plaza:'#f1dec1',
  road:'#fffefa',path:'#fffdf7',curb:'#eee9db',paving:'#f8efd9',bridge:'#fffef5',sport:'#c7816b'
}
const blocks:Record<string,string>={
  生活服务:'#e2bc93',体育运动:'#d48773',教学科研:'#cccac2',行政办公:'#c0977c'
}

function path(plan:Polygon){
  const line=new Path2D()
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(const ring of plan){
    line.moveTo(...ring[0])
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i]
      if(i)line.lineTo(x,z)
      left=Math.min(left,x);right=Math.max(right,x)
      top=Math.min(top,z);bottom=Math.max(bottom,z)
    }
    line.closePath()
  }
  return {line,left,right,top,bottom}
}
type Curve=ReturnType<typeof path>
type Feature=Curve & {id:string,kind:string,fill:string}
const groundColor=(id:string,kind:string)=>id==='w599562720'?'#80c0d9':id==='w599562722'?'#80ae93':mapColors[kind]

/** The thumbnail and whole-campus view use one small prepainted canvas.
 * At closer scales re-use metre paths directly, clipped to the viewport.
 * A lane marking group is built only when the zoom can show it. */
export class Atlas {
  private map=document.createElement('canvas')
  readonly boundary:Polygon
  private edge:Curve
  private shapes:Feature[]=[]
  private gates=gatePlans()
  private paint:Path2D[]=[]
  constructor(readonly data:Campus){
    this.boundary=data.areas.find(a=>a.layer==='campus')!.plan
    this.edge=path(this.boundary)
    for(const kind of Object.keys(mapColors))for(const a of data.areas){
      if(a.layer!==kind)continue
      if(a.channel)this.shapes.push({...path(a.plan),kind:'bank',id:'',fill:'#b7d2a0'})
      // The canal pools share a place. Its central road bridge also has
      // one entry for the deck and the tapered shoulder.
      const id=poolIds.includes(a.id)?'w604526845':
        a.deck?.way==='w681334498'||a.id==='canal-shoulder'?'corridor-bridge':a.id
      this.shapes.push({...path(exposed(a)),kind,id,fill:groundColor(a.id,kind)})
      if(id==='swim-apron'){
        // The broad road outline would swallow the narrow planting strip.
        const {street,bed}=swimStreet(a.plan)
        this.shapes.push({...path([street]),kind:'lane',id,fill:mapColors.road},
          {...path([bed]),kind:'grass',id,fill:mapColors.grass})
      }
    }
    for(const crossing of canalSite(data)){
      this.shapes.push({...path(crossing.plan),kind:'crossing',fill:mapColors.bridge,
        id:crossing.east?'culture-walk':'culture-west'})
    }
    for(const b of data.buildings){
      this.shapes.push({...path(footprint(b)),id:b.id,kind:'block',fill:blocks[b.category]||'#d3b099'})
    }
    for(const {id,plan,fill} of this.gates)this.shapes.push({...path(plan),id,fill,kind:'gate'})
    const map=this.map
    map.width=Math.round(extent[0]*cacheScale);map.height=Math.round(extent[1]*cacheScale)
    const c=map.getContext('2d')!
    c.fillStyle='#f1eee4';c.fillRect(0,0,map.width,map.height)
    this.vector(c,map.width,map.height,[0,0],cacheScale)
  }
  visible(p:Point){return inside(p,this.boundary)}
  gate(p:Point){return this.gates.find(a=>inside(p,a.plan))?.id}
  draw(c:CanvasRenderingContext2D,w:number,h:number,center:Point,k:number,ratio:number,compact:boolean,id?:string){
    if(!compact&&(k*ratio>cacheScale||id)){
      this.vector(c,w,h,center,k,id)
    }else{
      c.imageSmoothingQuality='high'
      c.drawImage(this.map,w/2-(extent[0]/2+center[0])*k,h/2-(extent[1]/2+center[1])*k,extent[0]*k,extent[1]*k)
    }
  }
  private markings(c:CanvasRenderingContext2D,k:number){
    if(!this.paint.length){
      this.paint=[new Path2D(),new Path2D(),new Path2D()]
      for(const [x,z,u,v,style] of this.data.paint){
        const line=this.paint[style%3]
        line.moveTo(x,z);line.lineTo(u,v)
      }
    }
    c.save();c.lineCap='butt'
    c.globalAlpha=Math.min(1,(k-1.55)*.6)
    for(const [i,line] of this.paint.entries()){
      c.strokeStyle=i===1?'#e3b652':i===2?'#c8bca4':'#d6ccb9'
      c.lineWidth=Math.max([.12,.143,.49][i],.75/k)
      c.stroke(line)
    }
    c.restore()
  }
  private vector(c:CanvasRenderingContext2D,w:number,h:number,[x,z]:Point,k:number,id?:string){
    const dx=w/(2*k)+6,dz=h/(2*k)+6
    c.save()
    c.translate(w/2-x*k,h/2-z*k);c.scale(k,k)
    c.lineJoin='round';c.lineCap='round'
    const outline=(line:Path2D,color:string,width:number)=>{
      c.strokeStyle=color;c.lineWidth=width;c.stroke(line)
    }
    // Paint the boundary and road stripes after the terrain but below
    // buildings. Otherwise the green boundary crosses the South Gate.
    let surfaceReady=false
    const finishSurface=()=>{
      if(surfaceReady)return
      if(k>1.55)this.markings(c,k)
      outline(this.edge.line,'#71936f',Math.min(3.2,2.1/k))
      surfaceReady=true
    }
    for(const item of this.shapes){
      const {line,left,right,top,bottom,kind,fill}=item
      if(left>x+dx||top>z+dz||right<x-dx||bottom<z-dz)continue
      if(kind==='gate'&&k<.72)continue
      if(kind==='block'||kind==='gate'){
        finishSurface()
        if(kind==='block'){
          c.save();c.translate(Math.min(1.6,2/k),Math.min(3.9,4/k))
          c.fillStyle='#c1baaa';c.fill(line,'evenodd');c.restore()
        }
      }
      c.fillStyle=fill;c.fill(line,'evenodd')
      if(kind==='block'||kind==='gate')outline(line,'#978e82',Math.min(1.45,1.12/k))
      else if(kind==='water')outline(line,'#6faec4',Math.min(1.8,1.25/k))
      else if(kind==='road'||kind==='path'||kind==='bridge'){
        outline(line,'#fffefa',Math.min(kind==='path'?1:2.7,1.9/k))
      }else if(kind==='crossing')outline(line,'#c6bda5',Math.min(.32,1/k))
      // Keep bridges and buildings above the selected shoreline. Highlight
      // the East Entrance walls and pavilions, rather than the stone apron.
      if(id!==item.id||(id==='east-entrance'&&kind!=='gate'))continue
      if(kind==='block'||kind==='gate'){
        c.fillStyle='#b62a343b';c.fill(line,'evenodd')
      }
      outline(line,'#fff9f0',3.6/k)
      outline(line,'#a32f30',1.8/k)
    }
    finishSurface()
    c.restore()
  }
}
