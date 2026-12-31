/** Hold actual submitted frames for comparison. No changes to the
 * camera, scene, graphics layers, normal loading or input handlers. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
import {PerspectiveCamera,Vector3} from 'three'
import {build} from 'esbuild'
const [tag='covered',device='mobile',root='dist']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open({...mobile?{width:390,height:844,mobile}:{width:1080,height:680},root})
page.setDefaultTimeout(viewTimeout(120000))
const release=()=>page.evaluate(()=>{document.body.dataset.ready='campus'})
const settle=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return !m.fast&&!m.drawing&&!m.loading&&m.scale===1
})
const source=await build({entryPoints:['src/model/canalDisplay.ts'],bundle:true,platform:'node',format:'esm',write:false})
const {displayRow}=await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'))
async function sample(stage){
  const m=await page.evaluate(()=>window.__metrics())
  assert.equal(m.mode,'walk')
  assert.ok(m.software)
  const {width,height}=page.viewportSize()
  const camera=new PerspectiveCamera(m.fov,width/height,.1,2000)
  camera.position.set(...m.camera)
  camera.lookAt(...m.focus)
  camera.updateMatrixWorld()
  // Project only the interior of the library illustration. Exclude the
  // coloured border, columns and header. An empty case has <10 levels
  // of contrast here, the drawing has >100 on the same sunny route.
  const positions=[]
  for(let i=0;i<=48;i++)for(let j=0;j<=14;j++){
    const v=new Vector3(...displayRow.p(5.06+3.38*i/48,.67+.91*j/14,.134)).project(camera)
    assert(Math.abs(v.x)<.98&&Math.abs(v.y)<.91)
    positions.push([(1+v.x)*.5,(1-v.y)*.5])
  }
  const bytes=await page.screenshot({path:'artifacts/'+tag+'-'+stage+'.png'})
  const stats=await page.evaluate(async ({png,positions})=>{
    const img=new Image()
    img.src='data:image/png;base64,'+png
    await img.decode()
    const w=img.width,h=img.height
    const ctx=Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d')
    ctx.drawImage(img,0,0)
    const p=ctx.getImageData(0,0,w,h).data
    const grey=positions.map(([x,y])=>{
      const j=4*(Math.floor(y*h)*w+Math.floor(x*w))
      return Math.round(.2126*p[j]+.7152*p[j+1]+.0722*p[j+2])
    }).sort((a,b)=>a-b)
    return [grey[36],grey[367],grey[698]]
  },{png:bytes.toString('base64'),positions})
  console.log(stage,m.fast,m.detail.includes('park-display'),m.frames,m.camera.map(n=>+n.toFixed(3)),m.draws,m.triangles,stats)
  return {m,range:stats[2]-stats[0]}
}
try{
  await page.addInitScript(()=>{
    const observer=new MutationObserver(()=>{
      if(document.body?.dataset.ready!=='campus')return
      observer.disconnect()
      document.body.dataset.ready='probe'
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']})
  })
  await page.goto(entry+'?mode=walk&shot=canalDisplay&quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=probe]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const first=await sample('first')
  await release()
  await settle()
  const full=await sample('full')
  await page.keyboard.down('w')
  try{
    await page.waitForFunction(start=>{
      const m=window.__metrics()
      if(!m.fast||m.frames<=start.frames||Math.hypot(m.camera[0]-start.x,m.camera[2]-start.z)<.08)return false
      document.body.dataset.ready='probe'
      return true
    },{frames:full.m.frames,x:full.m.camera[0],z:full.m.camera[2]})
  }finally{await page.keyboard.up('w')}
  const moving=await sample('moving')
  await release()
  await settle()
  const after=await sample('after')
  assert.ok(first.m.fast&&moving.m.fast&&!full.m.fast&&!after.m.fast)
  for(const {range} of [first,full,moving,after]){
    assert.ok(range>50,'Blank board at the centre of the display')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
