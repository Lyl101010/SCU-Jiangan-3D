/** Hold actual submitted frames for comparison. No changes to the
 * camera, scene, graphics layers, normal loading or input handlers. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='lab',device='desktop',root='dist',shot='shuimingRail',weather='overcast']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL,'Use the local build')
assert.match(tag,/^[\w-]+$/)
assert.ok(['desktop','mobile'].includes(device))
assert.ok(['shuimingFront','shuimingRail','shuimingBikes','mingyuanPlaza','qizhiLane','libraryPath','marketLane','westCycle','lawCycles','wenDoor','street','hillEast'].includes(shot))
assert.ok(['overcast','sunny','night','rain','golden','afternoon','dawn','dusk'].includes(weather))
const mobile=device==='mobile'
const {browser,page,errors}=await open({...mobile?{width:390,height:844,mobile}:{width:1080,height:680},root})
page.setDefaultTimeout(viewTimeout(120000))
const release=()=>page.evaluate(()=>{document.body.dataset.ready='campus'})
const settle=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return !m.fast&&!m.drawing&&!m.loading&&m.scale===1
})
async function sample(stage){
  const m=await page.evaluate(()=>window.__metrics())
  assert.equal(m.mode,'walk')
  assert.ok(m.draws>0&&m.triangles>0)
  assert.equal(m.presentedWeather,weather)
  const bytes=await page.screenshot({path:'artifacts/'+tag+'-'+stage+'.png'})
  console.log(stage,m.fast,m.frames,m.camera.map(n=>+n.toFixed(3)),m.draws,m.triangles)
  return {m,src:'data:image/png;base64,'+bytes.toString('base64')}
}
async function compare(fast,still){
  assert.deepEqual(fast.m.camera,still.m.camera)
  if(mobile)return
  // Half-open CSS pixel bounds in a 1080 × 680 frame, DPR 1. Compare
  // encoded sRGB bytes within each fixed pair, never between cameras.
  const market=[[252,532,673,666],[817,551,1046,651]]
  const bounds={
    // Five patches of the forecourt followed by two on the public walk.
    'shuimingRail@overcast':[
      [40,423,428,536],[9,480,358,550],[56,407,266,459],
      [704,435,1056,495],[687,390,839,429],[185,577,593,660],[765,534,991,627]
    ],
    // Pale path (two samples), red band and grass.
    'libraryPath@overcast':[
      [710,536,814,621],[734,639,927,678],[455,514,540,601],[105,478,320,557]
    ],
    // West dorm entry with an independent brick lane as a control.
    'westCycle@sunny':[[162,480,370,623],[726,490,987,632]],
    'marketLane@overcast':market,'marketLane@sunny':market,
    'marketLane@night':market,'marketLane@rain':market,
    'lawCycles@golden':[[200,438,516,488],[674,430,889,503]]
  }[shot+'@'+weather]
  if(!bounds)return
  const deltas=await page.evaluate(async({srcs,bounds})=>{
    const canvas=document.createElement('canvas')
    canvas.width=1080
    canvas.height=680
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    const images=[]
    for(const src of srcs){
      const image=new Image()
      image.src=src
      await image.decode()
      if(image.width!==1080||image.height!==680)throw Error('Unexpected walk screenshot size')
      ctx.drawImage(image,0,0)
      images.push(ctx.getImageData(0,0,1080,680).data)
    }
    return bounds.map(([x,y,r,b])=>{
      let sum=0
      for(let j=y;j<b;j++)for(let i=x;i<r;i++)for(let c=0;c<3;c++){
        const index=4*(j*1080+i)+c
        sum+=Math.abs(images[0][index]-images[1][index])
      }
      return +(sum/(3*(b-y)*(r-x))).toFixed(2)
    })
  },{srcs:[fast.src,still.src],bounds})
  console.log('Mean absolute RGB difference per patch',deltas)
}
try{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(()=>{
    const observer=new MutationObserver(()=>{
      if(document.body?.dataset.ready!=='campus')return
      observer.disconnect()
      document.body.dataset.ready='probe'
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']})
  })
  await page.goto(entry+'?mode=walk&shot='+shot+'&quality=medium&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=probe]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.addStyleTag({content:'#ui,#labels,#loader{display:none!important}'})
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
  // Street-level rain starts at full detail to prepare wet reflections.
  // The keypress must still enter the motion path for every weather.
  assert.equal(first.m.fast,weather!=='rain')
  assert.ok(moving.m.fast&&!full.m.fast&&!after.m.fast)
  await compare(first,full)
  await compare(moving,after)
  assert.ok(Math.hypot(moving.m.camera[0]-full.m.camera[0],moving.m.camera[2]-full.m.camera[2])>.079)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
