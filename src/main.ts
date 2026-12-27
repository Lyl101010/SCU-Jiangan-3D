import type { Campus } from './core/types'
import { loadData, warmBase } from './core/resources'
import { openingView,releaseOpening } from './ui/opening'

const get=(id:string)=>document.getElementById(id)!
const params=new URLSearchParams(location.search)
const canvas=get('map') as HTMLCanvasElement
const loader=get('loader'),track=get('loadingTrack'),bar=track.querySelector('span')!
let graphicsLost=false
function progress(n:number,msg:string) {
  if(graphicsLost||loader.classList.contains('error'))return
  get('stage').textContent=msg;get('percent').textContent=n+'%'
  track.setAttribute('aria-valuenow',String(n))
  bar.style.width=n+'%'
}
let quickTimer=0
function stopTimers(){
  clearTimeout(startupTimer)
  clearTimeout(quickTimer)
  get('quickPlan').hidden=true
}
function problem(text:string) {
  stopTimers()
  if(document.pointerLockElement)document.exitPointerLock()
  document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d=>d.close())
  delete document.body.dataset.ready
  get('ui').hidden=true
  canvas.tabIndex=-1
  loader.inert=false
  loader.classList.add('error')
  if(!loader.querySelector('picture'))loader.classList.add('plan')
  loader.hidden=false
  get('stage').textContent=text
  get('recovery').hidden=false
  get('flat').hidden=params.has('flat')
}
function ready(state:string){
  if(graphicsLost)return
  const wasReading=loader.contains(document.activeElement)
  stopTimers()
  loader.classList.remove('error')
  get('recovery').hidden=true
  progress(100,'已进入江安校区')
  canvas.tabIndex=0
  if(wasReading)canvas.focus({preventScroll:true})
  loader.inert=true
  document.body.dataset.ready=state
  if(state!=='white')get('ui').hidden=false
  performance.mark('campus-ready')
  setTimeout(()=>{
    if(!document.body.dataset.ready)return
    loader.hidden=true
    releaseOpening(loader)
  },480)
}
get('retry').onclick=()=>location.reload()
get('quickPlan').onclick=get('flat').onclick=()=>{
  const url=new URL(location.href)
  url.searchParams.set('flat','1')
  const place=document.body.dataset.place
  if(place)url.searchParams.set('place',place)
  location.href=url.href
}
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  graphicsLost=true
  problem('显卡暂时中断了三维画面。可以重新加载，或切到二维地图。')
})
const startupTimer=window.setTimeout(()=>problem('加载时间较长，可继续等待或重新加载。'),50000)
async function start(){
  const delayed=!get('staticPlan').hidden
  if(delayed){
    get('recovery').hidden=true
    get('staticPlan').hidden=true
  }
  progress(8,'打开校园地图')
  // All three views need this file. Start it before probing the GPU.
  const layout=loadData<Campus>('layout.json')
  let flat=params.has('flat')||!window.WebGL2RenderingContext
  if(!flat){
    try{flat=!canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})}
    catch{flat=true}
  }
  const code=flat?import('./core/fallback'):params.has('white')?import('./core/white'):import('./core/start')
  if(!flat&&!params.has('white')){
    // A slow network or an expensive first frame can keep the loader
    // visible. Let the visitor choose the existing lightweight plan.
    // Never change views or start another download on a timer.
    if(delayed)get('quickPlan').hidden=false
    else quickTimer=window.setTimeout(()=>{get('quickPlan').hidden=false},8000)
    warmBase()
  }
  openingView(loader,!flat&&!params.has('white'))
  const [data,module]=await Promise.all([layout.then(data=>{
    progress(25,'读取楼宇与道路')
    return data
  }),code])
  if(graphicsLost)return
  if('fallback' in module){
    module.fallback(canvas,data);ready('fallback')
  }else if('whiteModel' in module){
    module.whiteModel(canvas,data);ready('white')
  }else{
    await module.launch(canvas,data,progress)
    ready('campus')
  }
}
start().catch(error=>{
  console.error(error)
  if(!graphicsLost)problem('校园资源没有加载完整，请检查网络后重试。')
})
