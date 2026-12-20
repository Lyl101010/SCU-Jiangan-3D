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
  const query=new URLSearchParams(location.search)
  const enter=get<HTMLAnchorElement>('openCampus')
  // A manual switch back is only useful if the user specifically opened a
  // flat map. Do not offer a reload loop on a failed WebGL context.
  const canReturn=query.has('flat')&&!!window.WebGL2RenderingContext
  enter.hidden=!canReturn
  const updateLink=(p:Place|null)=>{
    if(!canReturn)return
    const link=new URL(location.pathname,location.origin)
    for(const key of ['quality','weather','season']){
      const value=query.get(key)
      if(value)link.searchParams.set(key,value)
    }
    if(p)link.searchParams.set('place',p.id)
    enter.href=link.href
    enter.setAttribute('aria-label',p?'在三维校园中查看'+p.name:'进入三维校园')
  }
  let selected:Place|null=null
  const draw=()=>plan.draw(null,0,places,selected)
  const choose=(p:Place|null,center=false)=>{
    selected=p
    document.body.dataset.place=p?.id||''
    if(p&&center){plan.center=p.point.slice() as Point;plan.zoom=innerWidth<640?7:4}
    updateLink(p);info(p);draw()
  }
  const finder=new Finder(places,p=>choose(p,true),()=>choose(null))
  const reset=()=>{plan.center=[0,0];plan.zoom=1;finder.hide();choose(null)}
  const {zoom:scale}=bindPlan(plan,draw,(x,y)=>choose(plan.hit(x,y,places)||null))
  get('fallbackNote').hidden=false
  get('overview').hidden=true
  get('map').setAttribute('aria-label','江安校区二维地图')
  get('fallbackNote').textContent=canReturn?'二维地图 · 拖动平移，点击建筑查询':'三维暂不可用 · 二维地图可点选建筑'
  onclick('closeInfo',()=>choose(null))
  onclick('home',reset);onclick('reset',reset)
  onclick('plus',()=>scale(1.55));onclick('minus',()=>scale(.645))
  onclick('find',()=>choose(selected,true))
  addEventListener('resize',draw)
  const place=placeId(query.get('place'))
  const start=places.find(p=>p.id===place)
  choose(start??null,true)
}
