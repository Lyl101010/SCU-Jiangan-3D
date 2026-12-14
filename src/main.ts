import type { Campus } from './core/types'
import {loadData} from './core/assets'

async function start() {
  const canvas=document.querySelector<HTMLCanvasElement>('#map')!
  const params=new URLSearchParams(location.search)
  if (!window.WebGL2RenderingContext || !canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})) {
    await import('./core/fallback')
    document.body.dataset.ready='fallback'
    return
  }
  const progress=(n:number,msg:string)=>{document.querySelector('header')!.textContent=msg+'  '+n+'%'}
  progress(12,'读取江安校区底图')
  const data=await loadData<Campus>('layout.json')
  if(params.has('white'))(await import('./core/white')).whiteModel(canvas,data)
  else await (await import('./core/start')).launch(canvas,data,progress)
}
start().catch(err=>{
  console.error(err)
  document.querySelector('header')!.textContent='校园加载失败，请刷新或检查网络。'
})
