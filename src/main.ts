import type { Campus } from './core/types'

async function start() {
  const canvas=document.querySelector<HTMLCanvasElement>('#map')!
  if (!window.WebGL2RenderingContext || !canvas.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true})) {
    await import('./core/fallback')
    return
  }
  const [data,mod]=await Promise.all([fetch('./data/layout.json').then(r=>r.json() as Promise<Campus>),import('./core/white')])
  mod.whiteModel(canvas,data)
}
start().catch(err=>{
  console.error(err)
  document.querySelector('header')!.textContent='校园加载失败，请刷新或检查网络。'
})
