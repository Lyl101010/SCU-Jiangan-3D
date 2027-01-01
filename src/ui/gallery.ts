import { resource } from '../core/resources'
import type { Navigator } from '../navigation/controller'
import { scenes,type Scenic } from '../navigation/scenic'
import { all,get,icon,notify,onclick,weatherText } from './components'

export class Gallery{
  private dialog=get<HTMLDialogElement>('gallery')
  private grid=get('sceneGrid')
  private field=get<HTMLInputElement>('sceneUrl')
  private walkField=get<HTMLInputElement>('walkUrl')
  private href=''
  constructor(private nav:Navigator,before:()=>void){
    const show=()=>{
      before()
      nav.stopInput()
      if(nav.locked)document.exitPointerLock()
      if(!this.grid.childElementCount)for(const s of scenes)this.add(s)
      this.dialog.showModal()
      const selected=this.grid.querySelector<HTMLButtonElement>('[aria-current="true"]')
      if(selected)selected.scrollIntoView({block:'nearest'})
      else this.grid.scrollTop=0
    }
    onclick('scenic',show)
    onclick('sceneTitle',show)
    onclick('sceneBack',()=>this.next(-1))
    onclick('sceneNext',()=>this.next(1))
    onclick('sceneClose',()=>nav.closeScene())
    const copy=async(field:HTMLInputElement,label:string)=>{
      const url=this.href
      if(!url)return
      try{
        await navigator.clipboard.writeText(url)
        if(this.href===url)notify(label+'已复制')
      }catch{
        if(this.href!==url)return
        field.hidden=false;field.value=url;field.select()
        notify('请复制已选中的'+label)
      }
    }
    onclick('sceneLink',()=>copy(this.field,'风景链接'))
    onclick('walkLink',()=>copy(this.walkField,'步行起点链接'))
    document.addEventListener('keydown',e=>{
      if(!nav.scenic||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||
        document.querySelector('dialog[open]')||e.target instanceof HTMLInputElement)return
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
      e.preventDefault()
      if(!e.repeat)this.next(e.key==='ArrowLeft'?-1:1)
    },true)
  }
  private add(s:Scenic){
    const b=document.createElement('button')
    const img=document.createElement('img')
    const caption=document.createElement('span')
    const [sky,glyph]=weatherText[s.weather]
    b.dataset.sceneId=s.id
    b.setAttribute('aria-current',String(this.nav.scenic===s))
    b.setAttribute('aria-label',s.title+'，'+sky+(s.season==='autumn'?'，秋色':''))
    img.alt='';img.width=384;img.height=240
    img.decoding='async';img.loading='lazy'
    img.onerror=()=>img.hidden=true
    img.src=resource('scenery/'+s.id+'.webp')
    caption.append(document.createTextNode(s.title),icon(glyph))
    b.append(img,caption)
    b.onclick=()=>{
      this.dialog.close()
      this.nav.chooseScene(s)
    }
    this.grid.appendChild(b)
  }
  private next(step:number){
    const active=this.nav.scenic
    if(active)this.nav.chooseScene(scenes[(scenes.indexOf(active)+step+scenes.length)%scenes.length])
  }
  draw(){
    const {scenic:s,world,sceneOrigin:origin}=this.nav
    const walk=!!origin&&this.nav.mode==='walk'
    const url=new URL(location.pathname,location.origin)
    if(origin){
      url.searchParams.set('scene',origin.id)
      if(walk)url.searchParams.set('mode','walk')
      if(origin.season!==world.season)url.searchParams.set('season',world.season)
      if(origin.weather!==world.weather)url.searchParams.set('weather',world.weather)
    }
    const href=origin?url.href:''
    if(href===this.href)return
    this.href=href
    this.field.hidden=true
    this.walkField.hidden=true
    get('walkLink').hidden=!walk
    get('sceneStrip').hidden=!s
    document.body.toggleAttribute('data-scenic',!!s)
    const original=s?.season===world.season&&s.weather===world.weather
    get('sceneTitle').textContent=(original?s.title:s?.place||s?.title)||''
    get('walk').title=s?.landing==='bridgeWalk'?'从长桥桥面起步':
      s?.landing==='hallBridgeWalk'?'从长桥起步，面向水上报告厅':
      s?.landing==='lakeBend'?'从明远湖西岸起步':
      s?.landing==='libraryStep'?'从长桥起步，面向图书馆':
      s?.landing==='eastApproach'?'从四舍与五舍之间的路口起步':
      s?.landing==='westWalk'?'从六舍与七舍之间起步':
      s?.landing==='researchDoorWalk'?'从网安学院门前起步':
      s?.landing==='southGateWalk'?'从南门内侧起步':
      s?.landing?'从附近步道起步':s?'从取景处起步':'进入步行'
    for(const btn of all('#sceneGrid button'))btn.setAttribute('aria-current',String(btn.dataset.sceneId===s?.id))
  }
}
