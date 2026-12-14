import type { Campus } from './core/types'
import { loadData } from './core/assets'

const get=(id:string)=>document.getElementById(id)!
const params=new URLSearchParams(location.search)
const canvas=get('map') as HTMLCanvasElement
function progress(n:number,msg:string) {
  get('stage').textContent=msg;get('percent').textContent=n+'%'
  get('loadingTrack').firstElementChild!.setAttribute('style','width:'+n+'%')
}
function problem(text:string) {
  delete document.body.dataset.ready
  get('ui').hidden=true
  get('loader').classList.add('error')
  get('loader').hidden=false
  get('stage').textContent=text
  get('recovery').hidden=false
  get('flat').hidden=params.has('flat')
}
function ready(state:string){
  progress(100,'已进入江安校区')
  document.body.dataset.ready=state
  if(state!=='white')get('ui').hidden=false
  performance.mark('campus-ready')
  setTimeout(()=>{if(document.body.dataset.ready)get('loader').hidden=true},480)
}
get('retry').onclick=()=>location.reload()
get('flat').onclick=()=>{const url=new URL(location.href);url.searchParams.set('flat','1');location.href=url.href}
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  problem('显卡暂时中断了三维画面。可以重新加载，或切到二维地图。')
})
let startupTimer=window.setTimeout(()=>problem('加载时间较长，请检查网络。连接恢复后可以重试。'),50000)
async function start(){
  progress(8,'打开校园地图')
  const flat=params.has('flat')||!window.WebGL2RenderingContext||
     !canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})
  const code=flat?import('./core/fallback'):params.has('white')?import('./core/white'):import('./core/start')
  const data=await loadData<Campus>('layout.json')
  progress(25,'读取楼宇与道路')
  const module=await code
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
  problem('校园资源没有加载完整，请检查网络后重试。')
}).finally(()=>clearTimeout(startupTimer))
