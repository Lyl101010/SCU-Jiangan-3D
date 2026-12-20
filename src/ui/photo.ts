import type {Navigator} from '../navigation/controller'
import {get,notify,onclick} from './components'

/** A PNG is made only on an explicit shutter press. Copy the WebGL canvas
 * synchronously in the frame that actually presented the finished image.
 * The browser can discard the drawing buffer immediately afterwards. */
function printFrame(scene:HTMLCanvasElement){
  const copy=document.createElement('canvas')
  const w=copy.width=scene.width,h=copy.height=scene.height
  const pen=copy.getContext('2d',{alpha:false})
  if(!pen||!w||!h)throw Error('Image buffer unavailable')
  pen.drawImage(scene,0,0)
  const line='© OpenStreetMap contributors · openstreetmap.org/copyright'
  const source='江安漫游  ·  非官方导览  ·  lyl101010.github.io/SCU-Jiangan-3D/'
  let size=Math.max(10,Math.min(24,Math.round(Math.max(w,h)/99)))
  const measure=()=>{
    pen.font=size+'px system-ui, sans-serif'
    return Math.max(pen.measureText(line).width,pen.measureText(source).width)
  }
  const length=measure()
  size=Math.min(size,(w-14)*size/length)
  const width=measure(),x=Math.round(size*.58),dy=Math.ceil(size*1.32)
  pen.fillStyle='rgba(9,23,30,.68)'
  pen.fillRect(0,h-2*dy-x,width+2*x,2*dy+x)
  pen.fillStyle='#fff'
  pen.textBaseline='middle'
  pen.fillText(source,x,h-1.5*dy-x/2)
  pen.fillText(line,x,h-.5*dy-x/2)
  return copy
}

export class PhotoMode{
  private shutter=get<HTMLButtonElement>('shutter')
  private preview=get<HTMLDialogElement>('printPhoto')
  private image=get<HTMLImageElement>('printImage')
  private download=get<HTMLAnchorElement>('downloadPhoto')
  private resume=false
  private timer=0
  private request=0
  private waiting=false
  private url=''
  constructor(private nav:Navigator,private closeMenus:()=>void,private refresh:()=>void){
    onclick('takePhoto',()=>this.enter())
    onclick('leavePhoto',()=>this.exit())
    onclick('shutter',()=>this.take())
    // A delayed toBlob callback must not open a modal over the WebGL
    // recovery buttons. The main error handler closes any existing dialog.
    nav.world.canvas.addEventListener('webglcontextlost',()=>this.exit(true))
    this.preview.addEventListener('close',()=>{
      this.release()
      if(nav.framing)this.shutter.focus({preventScroll:true})
    })
    // Run before ordinary keyboard shortcuts. Keep text entry, links,
    // modal controls and browser shortcuts untouched.
    document.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.isComposing||
         e.target instanceof HTMLInputElement||document.querySelector('dialog[open]')||
         document.body.dataset.ready!=='campus')return
      const toggle=e.code==='KeyH'
      if(!toggle&&!nav.framing)return
      if(e.key==='/'){this.exit();return}
      const shoot=e.code==='Space'&&!(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)
      if(!toggle&&e.key!=='Escape'&&!shoot)return
      e.preventDefault()
      if(e.repeat)return
      if(shoot)this.take()
      else if(nav.framing)this.exit()
      else this.enter()
    },true)
  }
  private enter(){
    const nav=this.nav
    if(nav.framing)return
    this.closeMenus()
    nav.stopInput()
    if(nav.locked)document.exitPointerLock()
    nav.framing=true
    this.resume=nav.mode==='tour'&&!nav.paused
    if(this.resume)nav.pause()
    document.body.toggleAttribute('data-framing',true)
    get('cameraBar').hidden=false
    get('toast').hidden=true
    nav.world.canvas.focus({preventScroll:true})
  }
  private exit(recovering=false){
    const nav=this.nav
    if(!nav.framing)return
    this.cancel()
    nav.framing=false
    get('cameraBar').hidden=true
    document.body.removeAttribute('data-framing')
    const resume=this.resume
    this.resume=false
    if(recovering)return
    if(resume&&nav.mode==='tour'&&nav.paused)nav.pause()
    this.refresh()
    nav.world.canvas.focus({preventScroll:true})
  }
  private release(){
    this.image.removeAttribute('src')
    this.download.removeAttribute('href')
    if(this.url)URL.revokeObjectURL(this.url)
    this.url=''
  }
  private cancel(message?:string){
    this.request++
    this.waiting=false
    clearTimeout(this.timer)
    this.shutter.disabled=false
    this.shutter.removeAttribute('aria-busy')
    this.shutter.querySelector('span')!.textContent='拍照'
    if(message)notify(message)
  }
  private take(){
    if(!this.nav.framing||this.shutter.disabled||this.preview.open)return
    this.nav.stopInput()
    this.waiting=true
    this.shutter.disabled=true
    this.shutter.setAttribute('aria-busy','true')
    this.shutter.querySelector('span')!.textContent='正在取景…'
    const world=this.nav.world
    // Do not interrupt an ongoing full-resolution pass or read its tiles.
    const m=world.stats()
    if((!m.drawing||m.peopleActive)&&!m.fast)world.changed()
    this.timer=window.setTimeout(()=>this.cancel('画面还没准备好，请停稳后再拍'),45000)
  }
  frame(){
    if(!this.waiting)return
    const nav=this.nav,world=nav.world,m=world.stats()
    if(m.fast||m.loading||m.scale!==1||m.presentedWeather!==m.weather||m.presentedSeason!==m.season||
       nav.flight&&!(nav.mode==='tour'&&nav.paused))return
    this.waiting=false
    const token=this.request
    const fail=()=>this.cancel('暂时无法生成照片，请重试或使用系统截屏')
    try{
      if(world.renderer.getContext().isContextLost())return fail()
      const copy=printFrame(world.canvas)
      const size=copy.width+' × '+copy.height
      copy.toBlob(blob=>{
        copy.width=copy.height=1
        if(token!==this.request||!nav.framing)return
        if(!blob?.size)return fail()
        try{
          this.release()
          this.url=URL.createObjectURL(blob)
          this.image.src=this.url
          this.download.href=this.url
          get('photoSize').textContent=size
          this.preview.showModal()
          this.cancel()
        }catch{this.release();fail()}
      },'image/png')
    }catch{fail()}
  }
}
