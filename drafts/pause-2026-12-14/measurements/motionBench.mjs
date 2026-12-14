import {open,entry} from '../../../tests/browser.mjs'
const {page,browser,errors}=await open({width:1280,height:800})
const [aa='on',mode='aerial']=process.argv.slice(2)
if(aa==='off')await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(n,p){return get.call(this,n,n==='webgl2'?{...p,antialias:false}:p)}
})
try{
  await page.goto(entry+'?mode='+mode+'&quality=medium')
  await page.waitForFunction(()=>window.__metrics?.().loading===0)
  const res=await page.evaluate(async()=>{
    const world=window.profileScene,nav=window.profileNav
    const {renderer,scene,camera}=world
    const captures={}
    document.body.dataset.ready='probe'
    const t=performance.now()*.001
    camera.position.x+=.01;world.render(t,nav.focus,true)
    const gl=renderer.getContext()
    const read=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    read()
    function bench(name){
      const start=performance.now()
      for(let i=0;i<5;i++){
        renderer.info.reset()
        camera.position.x+=.10
        renderer.render(scene,camera)
      }
      read()
      const duration=performance.now()-start
      captures[name]=[Math.round(duration/5),renderer.info.render.triangles,renderer.info.render.calls]
    }
    bench('full')
    for(const obj of scene.children)if(obj.children.some(m=>m.name==='林冠'))obj.visible=false
    bench('noTrees')
    for(const item of world.landmarks)item.coarse.visible=false
    bench('noLandmarks')
    for(const obj of scene.children)if(obj.children.some(m=>m.name==='建筑轮廓、屋顶与门廊'))obj.visible=false
    bench('noBlocks')
    for(const obj of scene.children)if(obj.name==='草地、道路与岸线')obj.visible=false
    bench('noGround')
    world.water.mesh.visible=false
    bench('noWater')
    return {aa:gl.getContextAttributes().antialias,captures}
  })
  console.log(mode,res,errors)
}finally{await browser.close()}
