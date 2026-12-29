/** Verify the lettering in the real encoded screenshot. A local test
 * can hold a presented frame through the same ready flag as motion-glass.
 * The camera, inputs, projection and draw code are unmodified. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL)
const [tag='arcade',device='desktop',root='dist']=process.argv.slice(2)
const mobile=device==='mobile'
const {browser,page,errors}=await open({...mobile?{width:390,height:844,mobile}:{width:1136,height:720},root})
page.setDefaultTimeout(viewTimeout(220000))
const release=()=>page.evaluate(()=>{document.body.dataset.ready='campus'})
const stable=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>1&&!m.fast&&!m.drawing&&!m.loading&&m.scale===1
})
async function sample(label,fast){
  const m=await page.evaluate(()=>window.__metrics())
  assert.equal(m.mode,'walk')
  assert.equal(m.fast,fast)
  assert.ok(m.software)
  if(!fast)assert.ok(m.detail.includes('w604436540'))
  const bytes=await page.screenshot({path:'artifacts/'+tag+'-'+label+'.png',timeout:viewTimeout(60000)})
  const counts=await page.evaluate(async data=>{
    const image=new Image()
    image.src='data:image/png;base64,'+data
    await image.decode()
    const w=image.width,h=image.height
    const ctx=Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d')
    ctx.drawImage(image,0,0)
    const p=ctx.getImageData(0,0,w,h).data
    const counts=[0,0]
    // The two runs of warm characters sit on either side of the central
    // gap. Keep the interface, step edges and ceiling lamps outside.
    for(let y=Math.floor(h*.26);y<h*.45;y++)for(let x=Math.max(0,Math.floor(.5*w-.31*h));x<Math.min(w,.5*w+.31*h);x++){
      const j=4*(y*w+x)
      if(p[j]>140&&p[j+1]>108&&p[j]>p[j+2]+28)counts[+(x>=w/2)]++
    }
    return counts
  },bytes.toString('base64'))
  console.log(label,m.frames,m.camera.map(n=>+n.toFixed(3)),m.fast,counts)
  assert.ok(counts.every(c=>c>40),'Missing gold label on '+label)
  return m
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
  await page.goto(entry+'?mode=walk&place=w604436540&quality='+(mobile?'medium':'low'),{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=probe]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await sample('first',true)
  await release()
  await stable()
  const a=await sample('full',false)
  await page.keyboard.down('w')
  try{
    await page.waitForFunction(start=>{
      const m=window.__metrics()
      if(!m.fast||m.frames<=start.frames||Math.hypot(m.camera[0]-start.x,m.camera[2]-start.z)<.08)return false
      document.body.dataset.ready='probe'
      return true
    },{frames:a.frames,x:a.camera[0],z:a.camera[2]})
  }finally{await page.keyboard.up('w')}
  await sample('moving',true)
  await release()
  await stable()
  await sample('after',false)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
