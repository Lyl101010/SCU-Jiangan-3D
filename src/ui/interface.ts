import type { Weather,Quality } from '../core/types'
import { Atlas, MapPanel, bindPlan } from './map'
import { PhotoMode } from './photo'
import { Gallery } from './gallery'
import { scenes } from '../navigation/scenic'
import { Labels } from './labels'
import { all,Finder,get,icon,info,initUI,modal,notify,onclick,weatherText } from './components'
import type { Navigator } from '../navigation/controller'
import type { Wayfinder } from './wayfinder'

const weather=Object.keys(weatherText) as Weather[]
const levels:Record<Quality,string>={
  low:'降低分辨率，保留基本光影，适合手机或低功耗设备。',
  medium:'近处显示动态阴影、湖面倒影和材质细节。',
  high:'显示更多远景细节，提高阴影和倒影分辨率。'
}
const shown=(id:string,ok:boolean)=>get(id).hidden=!ok
const setLabel=(id:string,title:string)=>{get(id).setAttribute('aria-label',title);get(id).title=title}
function toggle(id:string){
  const state=get(id).getAttribute('aria-checked')!=='true'
  get(id).setAttribute('aria-checked',String(state))
  return state
}

export class Interface {
  readonly finder:Finder
  readonly labels:Labels
  readonly gallery:Gallery
  readonly photo:PhotoMode
  readonly atlas:Atlas
  readonly mini:MapPanel
  readonly plan:MapPanel
  private directions?:Wayfinder
  private watch=0
  private detailSince=-1
  private detailVisible=false
  private shownMode=''
  private helpTimeout=0
  private stickId?:number
  private open=''
  private touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
  constructor(readonly nav:Navigator) {
    const scene=nav.world
    initUI(scene.data.buildings.length)
    this.atlas=new Atlas(scene.data)
    this.mini=new MapPanel(get<HTMLCanvasElement>('miniCanvas'),this.atlas,true)
    this.plan=new MapPanel(get<HTMLCanvasElement>('plan'),this.atlas)
    this.labels=new Labels(get('labels'),nav,p=>{
      this.panels()
      if(nav.mode==='tour')nav.interrupt()
      nav.select(p,false)
    })
    nav.change=()=>this.draw()
    nav.message=notify
    get('stationCount').textContent=String(nav.route.length)
    nav.onTourComplete=()=>notify('已走完全部 '+nav.route.length+' 站，回到明远湖畔')
    nav.pick=(x,y)=>{
      if(nav.framing||this.open||this.finder.open||nav.mode==='tour')return
      const p=this.labels.pick(x,y)
      if(p)nav.select(p,false)
      else nav.clear()
    }
    this.photo=new PhotoMode(nav,()=>{
      this.panels()
      if(this.finder.open)this.finder.hide()
    },()=>{
      this.draw()
      this.labels.draw(performance.now()/1000)
    })
    this.finder=new Finder(nav.places,p=>nav.select(p),()=>{
      if(nav.locked)document.exitPointerLock()
      if(nav.mode==='tour')nav.interrupt()
      nav.stopInput();nav.clear();this.panels()
    },scenes.flatMap(s=>s.aliases?[{
      name:s.title,aliases:[s.id,...s.aliases],category:'校园风光' as const,rank:60,open:()=>nav.chooseScene(s)
    }]:[]))
    this.gallery=new Gallery(nav,()=>{
      this.panels()
      if(this.finder.open)this.finder.hide()
    })
    onclick('weather',()=>this.panels(this.open==='weather'?'':'weather'))
    onclick('settings',()=>this.panels(this.open==='settings'?'':'settings'))
    all('[data-sky]').forEach(b=>b.onclick=()=>{
      const selected=b.dataset.sky as Weather
      if(weather.includes(selected))scene.setWeather(selected)
      this.panels();this.draw()
    })
    all('[data-season]').forEach(b=>b.onclick=()=>{
      scene.setSeason(b.dataset.season==='autumn'?'autumn':'summer')
      this.panels();this.draw()
    })
    all('[data-quality]').forEach(b=>b.onclick=()=>{
      scene.setQuality(b.dataset.quality as Quality)
      this.draw()
    })
    onclick('names',()=>{this.labels.enabled=toggle('names');this.labels.draw(performance.now()/1000)})
    get('visitors').setAttribute('aria-checked',String(scene.showVisitors))
    onclick('visitors',()=>{scene.showVisitors=toggle('visitors')})
    onclick('miniSwitch',()=>{document.body.dataset.mini=toggle('miniSwitch')?'on':'off';this.paintMap()})
    document.addEventListener('pointerdown',e=>{
      if(this.open&&!(e.target as Element).closest('#topRight'))this.panels()
    },true)
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&this.open){e.preventDefault();this.panels()}
    },true)
    for(const id of ['guide','help','sources'])onclick(id,()=>{
      this.panels();modal(id==='sources'?'credits':'manual')
      nav.stopInput()
    })
    onclick('fullscreen',async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
      catch{notify('浏览器没有允许全屏，仍可以在当前窗口浏览')}
    })
    if(!document.fullscreenEnabled)shown('fullscreen',false)
    addEventListener('fullscreenchange',()=>{
      const full=Boolean(document.fullscreenElement)
      get('fullscreen').replaceChildren(icon(full?'Minimize':'Maximize'))
      setLabel('fullscreen',full?'退出全屏':'进入全屏')
      scene.resize()
    })
    onclick('home',()=>{this.finder.hide();nav.home()})
    onclick('overview',()=>nav.campus())
    onclick('reset',()=>nav.home())
    onclick('north',()=>nav.north())
    onclick('plus',()=>nav.zoom(1))
    onclick('minus',()=>nav.zoom(-1))
    onclick('closeInfo',()=>nav.clear())
    onclick('find',()=>{if(nav.selected)nav.select(nav.selected)})
    onclick('walkHere',()=>nav.walk())
    for(const key of ['routeTo','mapRoute'])onclick(key,async()=>{
      const button=get<HTMLButtonElement>(key)
      const selected=nav.selected
      const atlas=get<HTMLDialogElement>('atlas')
      button.disabled=true
      button.setAttribute('aria-busy','true')
      try{
        const routes=await this.routePanel()
        if(key==='mapRoute'?!atlas.open:!selected||selected!==nav.selected||nav.framing)return
        routes.open(key==='routeTo'?selected!:undefined)
      }catch{
        if(atlas.open)get('atlasTip').textContent='路线加载失败，请稍后重试'
        else notify('路线加载失败，仍可直接到这里步行')
      }finally{
        button.disabled=false
        button.removeAttribute('aria-busy')
      }
    })
    onclick('aerial',()=>nav.aerial())
    onclick('walk',()=>{
      if(nav.mode==='walk'){this.hint();return}
      nav.walkHere()
    })
    onclick('tour',()=>nav.tour())
    onclick('exitTour',()=>nav.aerial())
    onclick('pause',()=>nav.pause())
    onclick('prev',()=>nav.tour(nav.step-1))
    onclick('next',()=>nav.tour(nav.step+1))
    for(const id of ['mini','smallMap'])onclick(id,()=>{
      get('atlasTip').textContent=nav.mode==='walk'?'点选位置前往附近步道':'点选前往，拖动或缩放地图'
      nav.stopInput();this.panels();modal('atlas');this.paintMap()
    })
    onclick('bigView',()=>{get<HTMLDialogElement>('atlas').close();nav.campus()})
    const controls=bindPlan(this.plan,()=>this.paintMap(),(x,y)=>{
      const pos=this.plan.point(x,y)
      const hit=this.plan.hit(x,y,nav.places)
      if(this.directions?.preview){this.directions.choose(pos,hit);return}
      if(!hit&&!this.atlas.visible(pos)){
        get('atlasTip').textContent='请在校园边界内选点'
        return
      }
      get<HTMLDialogElement>('atlas').close()
      if(hit){
        if(nav.mode==='walk')nav.walk(hit)
        else nav.select(hit)
      }else nav.teleport(pos)
    })
    onclick('mapPlus',()=>controls.zoom(1.55))
    onclick('mapMinus',()=>controls.zoom(1/1.55))
    onclick('mapFit',()=>this.directions?.preview?this.directions.fit():controls.reset())
    onclick('mapLocate',()=>{
      const [x,z]=nav.position
      this.plan.center=[Math.max(-1200,Math.min(1200,x)),Math.max(-780,Math.min(780,z))]
      this.plan.zoom=nav.mode==='walk'?6:2.55
      this.paintMap()
    })
    const stick=get('stick')
    const update=(e:PointerEvent)=>{
      if(e.pointerId!==this.stickId)return
      const {left,top,width,height}=stick.getBoundingClientRect()
      const x=e.clientX-left-width/2,y=e.clientY-top-height/2,len=Math.max(width*.335,Math.hypot(x,y))
      nav.stick(x/len,-y/len,e.timeStamp)
      stick.firstElementChild!.setAttribute('style','transform:translate('+(x/len*31)+'px,'+(y/len*31)+'px)')
    }
    stick.addEventListener('pointerdown',e=>{
      this.stickId=e.pointerId;stick.setPointerCapture(e.pointerId);e.preventDefault();update(e)
    })
    stick.addEventListener('pointermove',update)
    const stop=(e:PointerEvent)=>{
      if(this.stickId!==e.pointerId)return
      this.stickId=undefined
      nav.stick(0,0,e.timeStamp);stick.firstElementChild!.removeAttribute('style')
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(name,stop as EventListener)
    addEventListener('resize',()=>{this.paintMap();this.draw()})
    addEventListener('tileerror',()=>notify('部分近景暂时未能加载，基础地图仍可使用'))
    this.draw()
  }
  private async routePanel(){
    if(!this.directions){
      const {Wayfinder}=await import('./wayfinder')
      this.directions??=new Wayfinder(this.nav,this.plan,()=>this.paintMap())
    }
    return this.directions
  }
  async sharedRoute(from:string,to:string){
    const start=this.nav.index.get(from),end=this.nav.index.get(to)
    if(!start||!end){notify('这个链接里的地点不存在，可以在校园地图重新选择路线');return}
    try{
      const routes=await this.routePanel()
      if(this.nav.mode==='aerial'&&!this.nav.selected&&!this.nav.framing&&!this.finder.open&&
        !document.querySelector('dialog[open]'))routes.open(end,start)
    }catch{notify('路线加载失败，可以在校园地图里重试')}
  }
  private hint(){
    const nav=this.nav
    const walk=nav.mode==='walk'
    const tip=get('tip')
    clearTimeout(this.helpTimeout)
    if(!walk){tip.hidden=true;return}
    tip.textContent=this.touch?'左侧摇杆移动 · 拖动画面转向':nav.locked?'W A S D 行走 · E 查询 · Esc 释放鼠标':'W A S D 行走 · 拖动转向 · 单击锁定鼠标'
    tip.hidden=false
    this.helpTimeout=window.setTimeout(()=>tip.hidden=true,nav.locked?3800:6200)
  }
  private panels(panel=''){
    this.open=panel
    for(const id of ['settings','weather']){
      shown(id+'Panel',panel===id)
      get(id).setAttribute('aria-expanded',String(panel===id))
    }
    if(panel&&innerWidth<650&&this.nav.mode!=='tour')this.nav.clear()
  }
  private paintMap(){
    const nav=this.nav,p=nav.position
    const route=this.directions
    if(get('mini').clientWidth){
      this.mini.center=route?.line?[Math.round(p[0]),Math.round(p[1])]:[0,0]
      this.mini.zoom=route?.line?16:1
      this.mini.draw(p,nav.heading,[],nav.selected,route?.line)
    }
    if(get<HTMLDialogElement>('atlas').open)
      this.plan.draw(route?.preview?null:p,nav.heading,nav.places,route?.preview?null:nav.selected,route?.overlay)
  }
  private draw(){
    const nav=this.nav,scene=nav.world
    const walk=nav.mode==='walk',tour=nav.mode==='tour'
    document.body.dataset.mode=nav.mode
    document.body.dataset.locked=nav.locked?'yes':'no'
    document.body.dataset.place=nav.selected?.id||''
    for(const id of ['walk','aerial','tour'])get(id).setAttribute('aria-pressed',String(nav.mode===id))
    const stamp=nav.mode+nav.locked
    if(stamp!==this.shownMode){this.hint();this.shownMode=stamp}
    shown('stick',walk&&this.touch);shown('reticle',walk)
    shown('modes',!tour);shown('tourPanel',tour)
    info(tour?null:nav.selected)
    this.gallery.draw()
    this.directions?.tick()
    if(tour){
      get('counter').textContent=String(nav.step+1).padStart(2,'0')+' / '+nav.route.length
      get('tourTitle').textContent=nav.selected?.name||''
      get('pause').replaceChildren(icon(nav.paused?'Play':'Pause'))
      setLabel('pause',nav.paused?'继续巡游':'暂停巡游')
    }
    const [text,glyph,color]=weatherText[scene.weather]
    const autumn=scene.season==='autumn'
    get('skyName').textContent=text
    get('seasonLeaf').hidden=!autumn
    get('skyIcon').replaceChildren(icon(glyph));get('skyIcon').style.color=color
    setLabel('weather','切换天气与季节，当前'+(autumn?'秋色':'夏绿')+'，'+text)
    all('[data-season]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.season===scene.season)))
    all('[data-sky]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sky===scene.weather)))
    all('[data-quality]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quality===scene.quality)))
    get('qualityNote').textContent=levels[scene.quality]
    this.paintMap()
  }
  private indicateDetail(t:number){
    const nav=this.nav
    const start=nav.world.frames===1
    const refining=nav.world.enhancing&&!nav.flight&&!nav.framing
    if(!refining)this.detailSince=-1
    else if(this.detailSince<0)this.detailSince=t
    const visible=refining&&(start||t-this.detailSince>.85)
    if(visible===this.detailVisible)return
    this.detailVisible=visible
    get('brand').toggleAttribute('data-enhancing',visible)
    // Announce the first preview only. Avoid repeated announcements
    // whenever a walker stops to look around.
    if(start&&visible)get('detailStatus').textContent='校园已可操作，正在绘制细节'
    else if(!visible)get('detailStatus').textContent=''
  }
  frame(t:number,render:boolean){
    const nav=this.nav
    this.indicateDetail(t)
    if(nav.framing){
      if(render)this.photo.frame()
      return
    }
    if(render||t>this.watch+.3){
      this.watch=t
      this.directions?.tick()
      get('needle').style.transform='rotate('+(-nav.heading)+'rad)'
      this.paintMap()
      this.labels.draw(t)
    }
    if(nav.mode==='tour'){
      const pos=nav.flight?nav.flight.time/nav.flight.duration*2.7:2.7+nav.dwell
      get('tripBar').firstElementChild!.setAttribute('style','width:'+(pos/8.15*100)+'%')
    }
  }
}
