import { Atlas, MapPanel, bindPlan } from '../ui/map'
import { get, onclick, initUI, Finder, info } from '../ui/components'
import { directory,placeId,type Place } from '../navigation/directory'
import type { Campus, Point } from './types'

/** Locally drawn 2D tour for disabled or unavailable WebGL 2. It uses the
 * exact same building footprints, names, aliases and attribution. */
export function fallback(canvas:HTMLCanvasElement,data:Campus){
  initUI(data.buildings.length)
  const plan=new MapPanel(canvas,new Atlas(data))
  const places=directory(data)
  let selected:Place|null=null
  const draw=()=>plan.draw(null,0,places,selected)
  const choose=(p:Place|null,center=false)=>{
    selected=p
    document.body.dataset.place=p?.id||''
    if(p&&center){plan.center=p.point.slice() as Point;plan.zoom=innerWidth<640?7:4}
    info(p);draw()
  }
  const finder=new Finder(places,p=>choose(p,true),()=>choose(null))
  const reset=()=>{plan.center=[0,0];plan.zoom=1;finder.hide();choose(null)}
  const {zoom:scale}=bindPlan(plan,draw,(x,y)=>choose(plan.hit(x,y,places)||null))
  get('fallbackNote').hidden=false
  get('overview').hidden=true
  get('map').setAttribute('aria-label','江安校区二维地图')
  get('fallbackNote').textContent='二维地图 · 拖动平移，点击建筑查询'
  onclick('closeInfo',()=>choose(null))
  onclick('home',reset);onclick('reset',reset)
  onclick('plus',()=>scale(1.55));onclick('minus',()=>scale(.645))
  onclick('find',()=>choose(selected,true))
  addEventListener('resize',draw)
  const place=placeId(new URLSearchParams(location.search).get('place'))
  const start=places.find(p=>p.id===place)
  if(start)choose(start,true)
  else draw()
}
