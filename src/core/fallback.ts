import { Atlas, MapPanel } from '../ui/map'
import { get, onclick, initUI, Finder, info } from '../ui/components'
import { catalog,type Place } from '../navigation/places'
import type { Campus, Point } from './types'

/** Locally drawn 2D tour for disabled or unavailable WebGL 2. It uses the
 * exact same building footprints, names, aliases and attribution. */
export function fallback(canvas:HTMLCanvasElement,data:Campus){
  initUI()
  const plan=new MapPanel(canvas,new Atlas(data))
  const places=catalog(data)
  let selected:Place|null=null
  const draw=()=>plan.draw(null,0,places,selected)
  const choose=(p:Place|null,center=false)=>{
    selected=p
    if(p&&center){plan.center=p.point.slice() as Point;plan.zoom=innerWidth<640?7:4}
    info(p);draw()
  }
  const finder=new Finder(places,p=>choose(p,true),()=>choose(null))
  const reset=()=>{plan.center=[0,0];plan.zoom=1;finder.hide();choose(null)}
  const scale=(factor:number)=>{plan.zoom=Math.max(1,Math.min(22,plan.zoom*factor));draw()}
  get('fallbackNote').hidden=false
  get('overview').hidden=true
  get('map').setAttribute('aria-label','江安校区二维地图')
  get('fallbackNote').textContent='二维地图 · 拖动平移，点击建筑查询'
  onclick('closeInfo',()=>choose(null))
  onclick('home',reset);onclick('reset',reset)
  onclick('plus',()=>scale(1.55));onclick('minus',()=>scale(.645))
  onclick('find',()=>choose(selected,true))
  let drag:Point|null=null,origin:Point=[0,0],moved=false
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId)
    drag=plan.point(e.clientX,e.clientY);origin=[e.clientX,e.clientY];moved=false
  })
  canvas.addEventListener('pointermove',e=>{
    if(!drag)return
    if(Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>5)moved=true
    const [x,z]=plan.point(e.clientX,e.clientY)
    plan.center[0]=Math.min(1210,Math.max(-1210,plan.center[0]+drag[0]-x))
    plan.center[1]=Math.min(780,Math.max(-780,plan.center[1]+drag[1]-z))
    draw()
  })
  canvas.addEventListener('pointerup',e=>{
    drag=null
    if(!moved)choose(plan.hit(e.clientX,e.clientY,places)||null)
  })
  canvas.addEventListener('pointercancel',()=>drag=null)
  canvas.addEventListener('wheel',e=>{e.preventDefault();scale(e.deltaY>0?.83:1.21)},{passive:false})
  addEventListener('resize',draw)
  draw()
}
