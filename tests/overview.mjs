/** Resize the same view, including browser chrome height changes that
 * don't cross a CSS breakpoint. Compare the pose, map position, and
 * projected buildings against the real controls on this browser. */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {PerspectiveCamera,Vector3} from 'three'
import {open,entry} from './browser.mjs'

const [tag='overview',sizes='390x844,390x754,360x640,320x897,768x1024,860x1000,1000x1000,1024x768,1360x850,844x390']=process.argv.slice(2)
const screens=sizes.split(',').map(key=>{
  const [width,height]=key.split('x').map(Number)
  return {width,height}
})
const source=await build({entryPoints:['src/core/overview.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {overview}=await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'))
const data=JSON.parse(await readFile('public/data/layout.json','utf8'))
const outside=data.areas.find(a=>a.layer==='campus').plan[0].map(([x,z])=>new Vector3(x,0,z))
const blocks=data.buildings.flatMap(b=>b.plan[0].flatMap(([x,z])=>[new Vector3(x,0,z),new Vector3(x,b.height,z)]))
const {browser,page,errors}=await open({...screens[0],mobile:true})
page.setDefaultTimeout(100000)
const stable=async({width,height})=>{
  await page.waitForFunction(([w,h])=>{
    const m=window.__metrics()
    return w===innerWidth&&h===innerHeight&&!m.flight&&!m.loading&&!m.fast&&!m.drawing&&m.scale===1
  },[width,height])
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
  const m=await page.evaluate(()=>window.__metrics())
  assert(m.district&&m.triangles>0&&m.draws>0)
  assert(Math.hypot(m.mapPoint[0]-m.focus[0],m.mapPoint[1]-m.focus[2])<.001)
  return m
}
const near=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]))<.002
try{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(entry+'?shot=overview&quality=medium&capture=1',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  for(const [i,size] of screens.entries()){
    const {width,height}=size,key=width+'x'+height
    if(i)await page.setViewportSize(size)
    const m=await stable(size)
    const {eye,aim,fov}=overview(width/height)
    assert(near(eye,m.camera)&&near(aim,m.focus)&&Math.abs(fov-m.fov)<.001,key+' '+m.camera)
    const panels=await page.evaluate(()=>['#top','#topRight','#tools','#mini','#modes'].map(s=>{
      const {left,right,top,bottom}=document.querySelector(s).getBoundingClientRect()
      return {s,left,right,top,bottom}
    }))
    const camera=new PerspectiveCamera(m.fov,width/height,34,6400)
    camera.position.fromArray(m.camera)
    camera.lookAt(...m.focus)
    camera.updateMatrixWorld()
    const hidden=p=>{
      const ndc=p.clone().project(camera)
      const x=(ndc.x+1)*.5*width,y=(1-ndc.y)*.5*height
      assert(x>0&&y>0&&x<width&&y<height)
      return panels.find(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)
    }
    const edges=outside.filter(hidden)
    const blocked=blocks.filter(hidden)
    await page.screenshot({path:'artifacts/'+tag+'-'+key+'.png'})
    console.log(key,'covered edge and building points',edges.length,blocked.length,'heading',Math.round(m.heading*180/Math.PI))
    assert.equal(blocked.length,0,key+' '+(blocked[0]?hidden(blocked[0]).s:''))
  }
  const size=screens.at(-1)
  await page.tap('#plus')
  const zoom=await stable(size)
  assert(!near(overview(size.width/size.height).eye,zoom.camera))
  const turn={width:size.height,height:size.width}
  await page.setViewportSize(turn)
  const kept=await stable(turn)
  assert(near(zoom.camera,kept.camera)&&near(zoom.focus,kept.focus),'free camera reset on resize')
  await page.tap('#overview')
  const back=await stable(turn)
  assert(near(back.camera,overview(turn.width/turn.height).eye))
  assert.deepEqual(errors,[])
  console.log('PASS overview rotation, small resizes, map focus, manual zoom and return')
}finally{await browser.close()}
