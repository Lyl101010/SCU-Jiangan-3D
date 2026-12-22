import './route.css'
import type {Point} from '../core/types'
import {loadData} from '../core/resources'
import {walkSpeed,type Navigator} from '../navigation/controller'
import {categories,popular,search,type Place} from '../navigation/places'
import {approaches,destination} from '../navigation/destination'
import {Guidance,formatLength} from '../navigation/guidance'
import {Network,plan,separation,type Landing} from '../navigation/router'
import type {WalkData} from '../navigation/walkGrid'
import {get,notify,onclick} from './components'
import type {MapPanel} from './map'
import {fitTrail,RouteTrail} from './trail'

type Stop=Landing&{id:string,name:string}
type Directions={from:Stop,to:Stop,guide:Guidance,trail:RouteTrail}
type Current=Directions&{id:number}
const startKey='current-position'
const mapKey='marked-point'
const setText=(id:string,text:string)=>{
  const el=get(id)
  if(el.textContent!==text)el.textContent=text
}

// Loaded only after the visitor asks for directions. Keep preview and
// active guidance separate: dismissing a new plan must preserve the walk.
export class Wayfinder {
  private readonly dialog=get<HTMLDialogElement>('atlas')
  private readonly from=get<HTMLSelectElement>('routeStart')
  private readonly to=get<HTMLSelectElement>('routeEnd')
  private readonly begin=get<HTMLButtonElement>('followRoute')
  private readonly summary=get('routeSummary')
  private readonly stops=new Map<string,Stop>()
  private readonly catalog:Place[]
  private active?:Current
  private draft?:Directions
  private custom=0
  private network?:Network
  private loading?:{request:Promise<Network>,abort:AbortController}
  private search?:AbortController
  private reroute?:AbortController
  private attempt=-Infinity
  private restore?:{zoom:number,center:Point}
  private arrow=get('walkArrow')
  private link=get('routeLink')
  private field=get<HTMLInputElement>('routeUrl')
  get preview(){return !!this.restore&&this.dialog.open}
  get overlay(){return this.preview?this.draft?.trail:this.active?.trail}
  get line(){return this.active?.trail}
  constructor(private nav:Navigator,private map:MapPanel,private redraw:()=>void){
    this.catalog=search(nav.places,'')
    for(const p of this.catalog)this.place(p)
    this.from.onchange=this.to.onchange=()=>void this.compute()
    onclick('swapStops',()=>{
      const id=this.from.value
      this.from.value=this.to.value
      this.to.value=id
      void this.compute()
    })
    onclick('routeLink',async()=>{
      const route=this.draft
      if(!route||!this.nav.index.has(route.from.id)||!this.nav.index.has(route.to.id))return
      const url=new URL(location.pathname,location.origin)
      url.searchParams.set('from',route.from.id)
      url.searchParams.set('to',route.to.id)
      try{
        await navigator.clipboard.writeText(url.href)
        if(this.draft===route)setText('routeNote','已复制路线链接')
      }catch{
        if(this.draft!==route)return
        get('routeNote').hidden=true
        this.field.hidden=false
        this.field.value=url.href
        this.field.focus()
        this.field.select()
      }
    })
    onclick('retryRoute',()=>void this.compute())
    onclick('followRoute',()=>this.follow())
    onclick('endRoute',()=>this.stop('已结束引路，可继续自由步行'))
    onclick('readRoute',()=>this.open())
    this.dialog.addEventListener('close',()=>this.dismiss())
    addEventListener('resize',()=>{if(this.preview)this.fit()})
  }

  private place(p:Place):Stop{
    const point=destination(p),floor=this.nav.ground.at(...point)
    if(floor===null)throw new Error('无法在此处落脚')
    const value={id:p.id,point,floor,name:p.name+(approaches[p.id]?' · '+approaches[p.id][1]:'')}
    this.stops.set(p.id,value)
    return value
  }
  private fill(start:Stop,end:Stop){
    this.stops.set(start.id,start)
    this.stops.set(end.id,end)
    const top=new Set([start.id,end.id,startKey,...popular])
    this.from.replaceChildren()
    for(const id of top){
      const stop=this.stops.get(id)
      if(stop)this.from.add(new Option(stop.name,id))
    }
    for(const category of categories){
      const group=document.createElement('optgroup')
      group.label=category
      const sorted=this.catalog.filter(p=>p.category===category&&!top.has(p.id))
        .sort((a,b)=>a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
      for(const p of sorted)group.append(new Option(this.stops.get(p.id)!.name,p.id))
      if(sorted.length)this.from.append(group)
    }
    this.to.replaceChildren(...Array.from(this.from.children,e=>e.cloneNode(true)))
    this.from.value=start.id
    this.to.value=end.id
  }
  open(destination?:Place,origin?:Place){
    const here=this.nav.routeOrigin
    if(this.nav.locked)document.exitPointerLock()
    this.nav.stopInput()
    if(!this.dialog.open)this.dialog.showModal()
    this.restore??={zoom:this.map.zoom,center:[...this.map.center]}
    for(const id of this.stops.keys())if(id===startKey||id.startsWith(mapKey))this.stops.delete(id)
    const end=destination?this.place(destination):this.active?.to??this.stops.get('w599647565')!
    const start=origin?this.place(origin):here?{...here,id:startKey,name:'当前步行位置'}:
      this.stops.get(end.id==='long'?'w599647565':'long')!
    this.dialog.dataset.routing=''
    get('mapActions').hidden=true
    get('routeStops').hidden=get('routeActions').hidden=false
    setText('atlasTitle','步行路线')
    get('mapFit').setAttribute('aria-label','显示完整路线')
    get('mapFit').title='显示完整路线'
    get('plan').setAttribute('aria-label','校园步行地图，点选或按回车更换终点')
    this.fill(start,end)
    this.from.focus({preventScroll:true})
    void this.compute()
  }
  private dismiss(){
    if(!this.restore||this.dialog.open)return
    this.search?.abort()
    this.draft=undefined
    this.map.zoom=this.restore.zoom
    this.map.center=this.restore.center
    this.restore=undefined
    delete this.dialog.dataset.routing
    this.link.hidden=true
    get('mapActions').hidden=false
    get('routeStops').hidden=get('routeActions').hidden=true
    setText('atlasTitle','江安校区地图')
    get('mapFit').setAttribute('aria-label','显示整张地图')
    get('mapFit').title='显示整张地图'
    get('plan').setAttribute('aria-label','校园地图。用方向键平移，加减键缩放，回车前往中央')
    if(!this.active)this.release()
  }
  private release(){
    this.loading?.abort.abort()
    this.network=this.loading=undefined
  }
  private async graph(){
    if(this.network)return this.network
    if(!this.loading){
      const abort=new AbortController()
      const request=loadData<WalkData>('walk.json',abort.signal).then(data=>new Network(data))
      this.loading={request,abort}
    }
    const current=this.loading
    try{
      const network=await current.request
      if(!current.abort.signal.aborted)this.network=network
      return network
    }finally{
      if(this.loading===current)this.loading=undefined
    }
  }
  choose(point:Point,place?:Place){
    let end:Stop
    if(place)end=this.place(place)
    else{
      const spot=this.nav.ground.nearest(point,6)
      if(!spot){
        setText('routeNote','请在校园内选一处可步行的位置')
        return
      }
      end={id:mapKey+(++this.custom),point:spot,floor:this.nav.ground.at(...spot)!,name:'地图选点'}
    }
    this.fill(this.stops.get(this.from.value)!,end)
    void this.compute()
  }
  fit(){
    if(!this.preview)return
    const line=this.draft?.guide.path.points
    if(this.draft&&line){
      const bounds=line.slice()
      for(const stop of [this.draft.from,this.draft.to]){
        const place=this.nav.index.get(stop.id)
        if(place?.block&&separation(place.point,stop.point)<108)bounds.push(place.point)
      }
      fitTrail(this.map,bounds)
    }
    else{
      const a=this.stops.get(this.from.value),b=this.stops.get(this.to.value)
      if(a&&b)fitTrail(this.map,[a.point,b.point])
    }
    this.redraw()
  }
  private async compute(){
    this.search?.abort()
    const {signal}=this.search=new AbortController()
    const from=this.stops.get(this.from.value)!,to=this.stops.get(this.to.value)!
    this.draft=undefined
    this.link.hidden=this.field.hidden=true
    get('routeNote').hidden=false
    this.begin.disabled=true
    this.begin.hidden=false
    get('retryRoute').hidden=true
    this.summary.textContent='正在规划步行路线…'
    setText('routeNote','点地图换终点 · 仅供三维漫游')
    this.fit()
    if(separation(from.point,to.point)<.01&&Math.abs(from.floor-to.floor)<.01){
      this.summary.textContent='起终点在同一位置'
      return
    }
    try{
      const graph=await this.graph()
      if(signal.aborted)return
      const route=await plan(graph,this.nav.ground,from,to,signal)
      if(signal.aborted||!this.preview)return
      if(!route){
        this.summary.textContent='暂时没有可走的路线'
        setText('routeNote','请换一个起点或终点')
        return
      }
      if(route.length<2.45){
        this.summary.textContent='已在终点附近'
        return
      }
      this.draft={from,to,guide:new Guidance(route,to),trail:new RouteTrail(route.points,true)}
      const seconds=route.length/walkSpeed
      const time=seconds<60?Math.round(seconds)+' 秒':Math.round(seconds/60)+' 分钟'
      this.summary.textContent=formatLength(route.length)+' · 约 '+time
      this.begin.disabled=false
      this.link.hidden=!this.nav.index.has(from.id)||!this.nav.index.has(to.id)
      this.fit()
    }catch{
      if(signal.aborted)return
      this.summary.textContent='路线暂时不可用'
      setText('routeNote','重试或关闭地图后自由步行')
      this.begin.hidden=true
      get('retryRoute').hidden=false
    }
  }
  private follow(){
    if(!this.draft||this.begin.disabled)return
    const {from,guide}=this.draft
    const to=this.draft.to.id===startKey?{...this.draft.to,id:mapKey+(++this.custom),name:'原步行位置'}:this.draft.to
    this.reroute?.abort()
    this.reroute=undefined
    this.active=undefined
    if(!this.nav.walk(null,from.point,{point:from.point,look:guide.first,pitch:-.065,floor:from.floor})){
      this.stop()
      return
    }
    this.active={from,to,guide,id:this.nav.walkId,trail:new RouteTrail(guide.path.points,false)}
    this.attempt=-Infinity
    this.dialog.close()
    this.dismiss()
    document.body.dataset.guided=''
    get('directions').hidden=false
    this.nav.world.canvas.focus({preventScroll:true})
    this.tick()
    this.redraw()
  }
  private stop(message?:string){
    this.active=undefined
    this.reroute?.abort()
    this.reroute=undefined
    if(!this.preview)this.release()
    delete document.body.dataset.guided
    get('directions').hidden=true
    this.redraw()
    if(message)notify(message)
  }
  private async realign(current:Current,here:Landing){
    this.attempt=performance.now()
    const run=this.reroute=new AbortController()
    setText('instruction','正在重新规划…')
    try{
      const graph=await this.graph()
      const route=await plan(graph,this.nav.ground,here,current.to,run.signal)
      if(this.active!==current||run.signal.aborted)return
      if(!route){
        setText('instruction','请回到附近步道')
        return
      }
      current.guide=new Guidance(route,current.to)
      current.trail=new RouteTrail(route.points,false)
      this.redraw()
    }catch{
      if(!run.signal.aborted)setText('instruction','请回到附近步道')
    }finally{if(this.reroute===run)this.reroute=undefined}
  }
  tick(){
    const current=this.active
    if(!current)return
    const here=this.nav.walker
    if(!here||this.nav.walkId!==current.id){this.stop();return}
    if(this.dialog.open||this.reroute)return
    const step=current.guide.update(this.nav.ground,here,this.nav.heading)
    if(!step){this.stop('已到达'+current.to.name+'附近');return}
    this.arrow.style.transform='rotate('+step.angle.toFixed(3)+'rad)'
    const label=this.nav.index.get(current.to.id)?.name||current.to.name
    setText('distance',label+' · '+formatLength(step.remaining))
    if(step.off){
      if(performance.now()-this.attempt>2900)void this.realign(current,here)
      return
    }
    setText('instruction',step.prompt)
  }
}
