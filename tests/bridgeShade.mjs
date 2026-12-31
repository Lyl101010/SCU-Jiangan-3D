/** Compare the projected shaft to paving a short distance either side.
 * The screenshot is from a normal build. Suppress pedestrians with the
 * browser preference so a passing backpack cannot cover a test point. */
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {build} from 'esbuild'
import {mkdir} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'

const [tag='bridgeSun',quality='medium',skies='sunny,dawn,overcast,rain,dusk,night,sunny',side='south']=process.argv.slice(2)
await mkdir('artifacts',{recursive:true})
await build({
  stdin:{contents:`export {bridgeFrame,bridgeSill,bridgeYaw} from './src/model/axialPlan'
    export {shiftLens} from './src/core/lens'
    export {gardenLamps} from './src/model/bridgeBeds'
    export {mast,mastU,railAxis,gripY} from './src/model/bridgeHardware'
    export {daylight,sunrise,afternoonSun,westSun} from './src/world/twilight'`,resolveDir:process.cwd(),loader:'ts'},
  external:['three'],bundle:true,platform:'node',format:'esm',outfile:'artifacts/bridge-sun.mjs'
})
const {bridgeFrame,bridgeSill,bridgeYaw,shiftLens,gardenLamps,mast,mastU,railAxis,gripY,daylight,sunrise,afternoonSun,westSun}=await import('../artifacts/bridge-sun.mjs')
const garden=side==='garden',north=side==='north'
const width=garden?1000:1040,height=garden?667:668
assert.ok(north||garden||side==='south')
function samples(s,sky){
  const light=north&&sky==='afternoon'?afternoonSun:north||garden?westSun:sky==='dawn'?sunrise:daylight
  const c=new PerspectiveCamera(s.fov,width/height,.1,5000)
  c.position.set(...s.camera)
  c.lookAt(...s.focus)
  c.rotateZ((s.roll||0)*Math.PI/180)
  // A fitted photograph can be off-centre. Read the actual projection
  // through __metrics() for both fitted and symmetric lenses.
  assert.ok(s.shift.length===2&&s.shift.every(Number.isFinite))
  shiftLens(c,s.shift)
  c.updateMatrixWorld()
  if(garden){
    // Project three shafts to the paving beyond the raised planters,
    // away from the first lamp that is already in building shade.
    return [1,2,3].flatMap(index=>[-.48,0,.48].map(side=>{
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
  // Near-parallel afternoon light brings the outer flank of a low
  // post sample onto the rail. Require 9 cm beyond its projected top.
  const afternoon=north&&sky==='afternoon'
  const across=Math.abs(light.x*Math.sin(bridgeYaw)+light.z*Math.cos(bridgeYaw))/light.y
  const strip=(post,lo,hi,offset)=>[-offset,0,offset].map(v=>Array.from({length:40},(_,i)=>{
    const h=lo+(hi-lo)*i/39
    if(afternoon)assert.ok(railAxis-mast.v+(h-gripY)*across+v>.09,'row falls within the rail projection')
    const p=new Vector3(...bridgeFrame.p(mastU(post),bridgeSill+h,(north?-1:1)*mast.v+v))
    p.addScaledVector(light,-h/light.y).project(c)
    assert.ok(p.z<1&&p.z> -1&&Math.max(Math.abs(p.x),Math.abs(p.y))<.93)
    return [Math.floor((1+p.x)*width/2),Math.floor((1-p.y)*height/2)]
  }))
  if(afternoon)return [
    ...strip(2,3.75,4.38,.35),...strip(3,3.75,4.38,.35),
    ...strip(2,2.7,4,.20)
  ]
  return strip(north?3:1,1.75,4,.35)
}
const {browser,page,errors}=await open({width,height})
try{
  page.setDefaultTimeout(viewTimeout(95000))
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
    if(north&&sky==='afternoon'){
      assert.equal(avg.length,9)
      for(let row=0;row<9;row+=3){
        const [a,b,c]=avg.slice(row,row+3)
        assert.ok(Math.min(a,c)-b>5,'missing contrast on one side of afternoon strip '+row/3)
      }
    }
    if(garden){
      const gaps=[0,3,6].map(i=>(avg[i]+avg[i+2])*.5-avg[i+1])
      console.log('Lamp contrast',gaps.map(v=>+v.toFixed(2)))
      if(sky==='golden')assert.ok(gaps.every(x=>x>7),'missing lamp shadow on the plaza')
      else assert.ok(Math.abs(gaps.reduce((a,b)=>a+b)/3)<10,'unexpected western shadow in '+sky)
    }
    else if(north&&(sky==='afternoon'||sky==='golden'))assert.ok(gap>5,'western pole shadow missing under '+sky)
    else if(north)assert.ok(Math.abs(gap)<13,'western shadow left in '+sky)
    else if(sky==='sunny')assert.ok(gap>15,'shaft shadow missing')
    else if(sky==='dawn')assert.ok(gap>5,'long shaft shadow missing')
    else assert.ok(Math.abs(gap)<13,'strong shaft shadow left in '+sky)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
