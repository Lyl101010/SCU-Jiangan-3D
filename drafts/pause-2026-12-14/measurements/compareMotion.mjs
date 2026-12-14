import {open,entry} from '../../../tests/browser.mjs'
const [tag='compare',mode='aerial',weather='sunny']=process.argv.slice(2)
const {page,browser,errors}=await open({width:1280,height:800})
try{
  await page.goto(entry+'?mode='+mode+'&quality=medium&weather='+weather)
  await page.waitForFunction(()=>window.__metrics?.().loading===0)
  const once=await page.evaluate(()=>{
    const world=window.profileScene,nav=window.profileNav
    document.body.dataset.ready='probe'
    const t=performance.now()*.001
    world.camera.position.x+=.01
    world.render(t,nav.focus,true)
    // Freeze in motion in front of the same camera for visual inspection.
    return world.stats()
  })
  await page.screenshot({path:'artifacts/'+tag+'-'+mode+'-'+weather+'.png',timeout:50000})
  const res=await page.evaluate(()=>{
    const w=window.profileScene,nav=window.profileNav
    const {renderer,scene,camera}=w
    const captures={}
    let t=performance.now()*.001
    const gl=renderer.getContext()
    const read=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    function bench(name,n=6){
      const start=performance.now()
      for(let i=0;i<n;i++){
        camera.position.x+=.10;t+=.08;w.render(t,nav.focus,true)
      }
      read()
      const duration=performance.now()-start
      captures[name]=[Math.round(duration/n),renderer.info.render.triangles,renderer.info.render.calls]
    }
    bench('warm',3)
    bench('full',10)
    for(const obj of scene.children)if(obj.children.some(m=>m.name==='林冠'))obj.visible=false
    bench('noTrees')
    for(const item of w.landmarks)item.coarse.visible=false
    bench('noLandmarks')
    for(const obj of scene.children)if(obj.children.some(m=>m.name==='建筑轮廓、屋顶与门廊'))obj.visible=false
    bench('noBlocks')
    for(const obj of scene.children)if(obj.name==='草地、道路与岸线')obj.visible=false
    bench('noGround')
    w.water.mesh.visible=false
    bench('noWater')
    return {aa:gl.getContextAttributes().antialias,captures}
  })
  console.log(tag,mode,once.width,once.height,res,errors)
  if(errors.length)process.exitCode=1
}finally{await browser.close()}
