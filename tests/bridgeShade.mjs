/** Compare the projected shaft to paving a short distance either side.
 * The screenshot is from a normal build. Suppress pedestrians with the
 * browser preference so a passing backpack cannot cover a test point. */
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {build} from 'esbuild'
import {mkdir} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

const [tag='bridgeSun',quality='medium',skies='sunny,dawn,overcast,rain,dusk,night,sunny',side='south']=process.argv.slice(2)
await mkdir('artifacts',{recursive:true})
await build({
  stdin:{contents:`export {bridgeFrame,bridgeSill} from './src/model/axialPlan'
    export {gardenLamps} from './src/model/bridgeBeds'
    export {mast,mastU} from './src/model/bridgeHardware'
    export {daylight,sunrise,afternoonSun,westSun} from './src/world/twilight'`,resolveDir:process.cwd(),loader:'ts'},
  external:['three'],bundle:true,platform:'node',format:'esm',outfile:'artifacts/bridge-sun.mjs'
})
const {bridgeFrame,bridgeSill,gardenLamps,mast,mastU,daylight,sunrise,afternoonSun,westSun}=await import('../artifacts/bridge-sun.mjs')
const garden=side==='garden',north=side==='north'
const width=garden?1000:1040,height=garden?667:668
assert.ok(north||garden||side==='south')
function samples(s,sky){
  const light=north&&sky==='afternoon'?afternoonSun:north||garden?westSun:sky==='dawn'?sunrise:daylight
  const c=new PerspectiveCamera(s.fov,width/height,.1,5000)
  c.position.set(...s.camera)
  c.lookAt(...s.focus)
  c.rotateZ((s.roll||0)*Math.PI/180)
  c.updateMatrixWorld()
  if(garden){
    // Project three shafts to the paving beyond the raised planters,
    // away from the first lamp that is already in building shade.
    return [-.48,0,.48].map(side=>[1,2,3].flatMap(index=>{
      const [u,v]=gardenLamps[index]
      return Array.from({length:60},(_,i)=>{
        const h=2.22+2.32*i/59
        const p=new Vector3(...bridgeFrame.p(u,h,v))
        p.z+=side
        p.addScaledVector(light,(.065-h)/light.y).project(c)
        assert.ok(p.z<1&&p.z> -1&&Math.max(Math.abs(p.x),Math.abs(p.y))<.93)
        return [Math.floor((1+p.x)*width/2),Math.floor((1-p.y)*height/2)]
      })
    }))
  }
  // The nearer pole's shorter 32° shadow is behind this view. Pick the
  // next visible post along the bridge for the afternoon comparison.
  const post=north?(sky==='afternoon'?2:3):1
  return [-.35,0,.35].map(v=>Array.from({length:40},(_,i)=>{
    const h=1.75+2.25*i/39
    const p=new Vector3(...bridgeFrame.p(mastU(post),bridgeSill+h,(north?-1:1)*mast.v+v))
    p.addScaledVector(light,-h/light.y).project(c)
    assert.ok(p.z<1&&p.z> -1&&Math.max(Math.abs(p.x),Math.abs(p.y))<.93)
    return [Math.floor((1+p.x)*width/2),Math.floor((1-p.y)*height/2)]
  }))
}
const {browser,page,errors}=await open({width,height})
try{
  page.setDefaultTimeout(95000)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(entry+'?quality='+quality+'&shot='+(garden?'sun':north?'bridgeReturn':'bridgeWalk'),{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  for(const [i,sky] of skies.split(',').entries()){
    const before=await page.evaluate(()=>window.__metrics())
    if(before.weather!==sky){
      await page.click('#weather')
      await page.locator('[data-sky='+sky+']').click()
    }
    await page.waitForFunction(wx=>{
      const s=window.__metrics()
      return s.frames>0&&s.presentedWeather===wx&&!s.fast&&!s.drawing&&!s.loading&&!s.flight&&s.scale===1
    },sky)
    const s=await page.evaluate(()=>window.__metrics())
    assert.equal(s.visitors,false)
    assert.equal(s.quality,quality)
    const image=await page.screenshot({animations:'disabled',path:'artifacts/'+tag+'-'+i+'-'+sky+'.png'})
    const avg=await page.evaluate(async({png,lines})=>{
      const img=new Image()
      img.src='data:image/png;base64,'+png
      await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=img.width;canvas.height=img.height
      const ctx=canvas.getContext('2d')
      ctx.drawImage(img,0,0)
      const p=ctx.getImageData(0,0,canvas.width,canvas.height).data
      return lines.map(row=>row.reduce((sum,[x,y])=>{
        const k=(y*canvas.width+x)*4
        return sum+.2126*p[k]+.7152*p[k+1]+.0722*p[k+2]
      },0)/row.length)
    },{png:image.toString('base64'),lines:samples(s,sky)})
    const gap=(avg[0]+avg[2])*.5-avg[1]
    console.log(sky,quality,'mean 8-bit luma',avg.map(v=>+v.toFixed(2)),'difference',+gap.toFixed(2))
    if(garden){
      if(sky==='golden')assert.ok(gap>7,'garden lamps are not casting onto the plaza')
      else assert.ok(Math.abs(gap)<10,'unexpected western shadow in '+sky)
    }
    else if(north&&(sky==='afternoon'||sky==='golden'))assert.ok(gap>5,'western pole shadow missing under '+sky)
    else if(north)assert.ok(Math.abs(gap)<13,'western shadow left in '+sky)
    else if(sky==='sunny')assert.ok(gap>15,'shaft shadow missing')
    else if(sky==='dawn')assert.ok(gap>5,'long shaft shadow missing')
    else assert.ok(Math.abs(gap)<13,'strong shaft shadow left in '+sky)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
