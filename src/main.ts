import type { Campus } from './core/types'
import { loadData, warmBase } from './core/resources'

const get=(id:string)=>document.getElementById(id)!
const params=new URLSearchParams(location.search)
const canvas=get('map') as HTMLCanvasElement
let graphicsLost=false
function progress(n:number,msg:string) {
  if(graphicsLost)return
  get('stage').textContent=msg;get('percent').textContent=n+'%'
  get('loadingTrack').firstElementChild!.setAttribute('style','width:'+n+'%')
}
function problem(text:string) {
  if(document.pointerLockElement)document.exitPointerLock()
  document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d=>d.close())
  delete document.body.dataset.ready
  get('ui').hidden=true
  get('loader').classList.add('error')
  get('loader').hidden=false
  get('stage').textContent=text
  get('recovery').hidden=false
  get('flat').hidden=params.has('flat')
}
function ready(state:string){
  if(graphicsLost)return
  progress(100,'已进入江安校区')
  document.body.dataset.ready=state
  if(state!=='white')get('ui').hidden=false
  performance.mark('campus-ready')
  setTimeout(()=>{if(document.body.dataset.ready)get('loader').hidden=true},480)
}
get('retry').onclick=()=>location.reload()
get('flat').onclick=()=>{
  const url=new URL(location.href)
  url.searchParams.set('flat','1')
  const place=document.body.dataset.place
  if(place)url.searchParams.set('place',place)
  location.href=url.href
}
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  graphicsLost=true
  clearTimeout(startupTimer)
  problem('显卡暂时中断了三维画面。可以重新加载，或切到二维地图。')
})
let startupTimer=window.setTimeout(()=>problem('加载时间较长，请检查网络。连接恢复后可以重试。'),50000)
async function start(){
  progress(8,'打开校园地图')
  let flat=params.has('flat')||!window.WebGL2RenderingContext
  if(!flat){
    try{flat=!canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})}
    catch{flat=true}
  }
  const layout=loadData<Campus>('layout.json')
  const code=flat?import('./core/fallback'):params.has('white')?import('./core/white'):import('./core/start')
  if(!flat&&!params.has('white'))warmBase()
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
}).finally(()=>clearTimeout(startupTimer))
