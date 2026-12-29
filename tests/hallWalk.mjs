/** Open the dawn link, look across the lake from a standing position,
 * move sideways and come back to the frame without losing the weather. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
const [tag='hall',quality='medium']=process.argv.slice(2)
const {browser,page,errors}=await open({width:1000,height:667})
page.setDefaultTimeout(viewTimeout(98000))
const metrics=()=>page.evaluate(()=>window.__metrics())
async function settle(mode,name){
  await page.waitForFunction(mode=>{
    const w=window.__metrics()
    return w.mode===mode&&w.frames>0&&!w.fast&&!w.drawing&&!w.loading&&!w.flight
  },mode)
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  const w=await metrics()
  assert.equal(w.presentedWeather,'dawn')
  assert.equal(w.quality,quality)
  assert.equal(w.scene??'',mode==='aerial'?'bridgeRail':'')
  const png=await page.screenshot({path:'artifacts/'+tag+'-'+name+'.png'})
  console.log(name,w.camera.map(x=>x.toFixed(3)).join(','),w.draws,w.triangles,w.textures)
  return {w,png}
}
async function panel(png){
  return page.evaluate(async src=>{
    const im=new Image()
    im.src='data:image/png;base64,'+src
    await im.decode()
    const canvas=document.createElement('canvas')
    canvas.width=im.naturalWidth;canvas.height=im.naturalHeight
    const ctx=canvas.getContext('2d')
    ctx.drawImage(im,0,0)
    const {data}=ctx.getImageData(0,0,canvas.width,canvas.height)
    function box(x0,x1,y0,y1,slope){
      let n=0,r=0,g=0,b=0
      for(let x=x0;x<x1;x++)for(let y=y0;y<y1;y++){
        const j=(Math.floor(y+(x-x0)*slope)*canvas.width+x)*4
        r+=data[j];g+=data[j+1];b+=data[j+2];n++
      }
      return [r,g,b].map(x=>Math.round(x/n))
    }
    return {glass:box(333,457,237,307,.277),wall:box(57,276,257,321,-.024),
      sky:box(501,732,101,266,0),frame:box(82,178,406,442,.067)}
  },png.toString('base64'))
}
try{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(entry+'?scene=bridgeRail&weather=dawn&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const start=await settle('aerial','arrival')
  const rgb=await panel(start.png)
  console.log('display RGB',JSON.stringify(rgb))
  assert(rgb.glass[0]>rgb.wall[0]+38,'warm light should stay on the front glazing')
  assert(rgb.glass[0]-rgb.glass[2]>65)
  assert(rgb.sky[2]>rgb.sky[0]+15)
  assert(rgb.frame[0]>rgb.frame[2]+30,'lobby below the cantilever')
  await page.click('#walk')
  const {w}=await settle('walk','walk')
  assert(Math.abs(w.camera[0]-start.w.camera[0])<.01&&Math.abs(w.camera[2]-start.w.camera[2])<.01)
  await page.keyboard.down('d')
  try{
    await page.waitForFunction(([x,,z])=>{
      const s=window.__metrics()
      return s.fast&&Math.hypot(s.camera[0]-x,s.camera[2]-z)>1.12
    },w.camera)
    const live=await metrics()
    assert.equal(live.presentedWeather,'dawn')
    assert(live.frames>w.frames)
  }finally{await page.keyboard.up('d')}
  const {w:side}=await settle('walk','side')
  assert(Math.hypot(side.camera[0]-w.camera[0],side.camera[2]-w.camera[2])>1)
  await page.click('#aerial')
  const {w:again,png}=await settle('aerial','return')
  assert(Math.hypot(...again.camera.map((v,i)=>v-start.w.camera[i]))<.01)
  const after=await panel(png)
  for(const k of Object.keys(after))
    assert(after[k].every((v,i)=>Math.abs(v-rgb[k][i])<7),'unstable on return '+k)
  assert.deepEqual(errors,[])
  console.log('PASS dawn scenery link, warm glazing, side step and restored view')
}finally{await browser.close()}
