import { resource } from '../core/resources'
import type { Navigator } from '../navigation/controller'
import { scenes,type Scenic } from '../navigation/scenic'
import { all,get,icon,notify,onclick,weatherText } from './components'

export class Gallery{
  private dialog=get<HTMLDialogElement>('gallery')
  private grid=get('sceneGrid')
  private field=get<HTMLInputElement>('sceneUrl')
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
    onclick('sceneLink',async()=>{
      const url=this.href
      if(!url)return
      try{
        await navigator.clipboard.writeText(url)
        if(this.href===url)notify('风景链接已复制')
      }catch{
        if(this.href!==url)return
        this.field.hidden=false;this.field.value=url;this.field.select()
        notify('请复制已选中的风景链接')
      }
    })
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
    const {scenic:s,world}=this.nav
    const url=new URL(location.pathname,location.origin)
    if(s){
      url.searchParams.set('scene',s.id)
      if(s.season!==world.season)url.searchParams.set('season',world.season)
      if(s.weather!==world.weather)url.searchParams.set('weather',world.weather)
    }
    const href=s?url.href:''
    if(href===this.href)return
    this.href=href
    this.field.hidden=true
    get('sceneStrip').hidden=!s
    document.body.toggleAttribute('data-scenic',!!s)
    const original=s?.season===world.season&&s.weather===world.weather
    get('sceneTitle').textContent=(original?s.title:s?.place||s?.title)||''
    get('walk').title=s?.landing==='bridgeWalk'?'从长桥桥面起步':
      s?.landing==='lakeBend'?'从明远湖西岸起步':
      s?.landing==='libraryStep'?'从长桥起步，面向图书馆':
      s?.landing==='westWalk'?'从六舍与七舍之间起步':
      s?.landing==='southGateWalk'?'从南门内侧起步':
      s?.landing?'从附近步道起步':s?'从取景处起步':'进入步行'
    for(const btn of all('#sceneGrid button'))btn.setAttribute('aria-current',String(btn.dataset.sceneId===s?.id))
  }
}
