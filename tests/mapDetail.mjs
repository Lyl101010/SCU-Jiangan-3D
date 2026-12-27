/** Exercise the real standalone plan. All test points are in the local
 * metre system used by public/data/layout.json, with +z pointing south. */
import {open,entry} from './browser.mjs'
import assert from 'node:assert/strict'

const [tag='detail']=process.argv.slice(2)
const {page,browser,errors}=await open({width:1080,height:720})
page.setDefaultTimeout(Number(process.env.CAMPUS_VIEW_TIMEOUT_MS)||30000)
const canvas=page.locator('#map')
const shot=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png'})
const openPlace=async(id,times=4)=>{
  await page.goto(entry+'?flat=1&place='+id,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=fallback]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.locator('#map+.planScale').waitFor()
  assert.equal(await page.locator('body').getAttribute('data-place'),id)
  for(let i=0;i<times;i++)await page.click('#plus')
  await shot(id)
}
const scale=22*Math.min(1080/2580,720/1670)
const xy=([x,z],[a,b])=>[Math.round(540+(x-a)*scale),Math.round(360+(z-b)*scale)]
const sample=async(center,points)=>canvas.evaluate((el,ps)=>{
  const g=el.getContext('2d')
  const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1])
  const x0=Math.min(...xs),y0=Math.min(...ys)
  const {data,width}=g.getImageData(x0,y0,Math.max(...xs)-x0+1,Math.max(...ys)-y0+1)
  return ps.map(([x,y])=>{
    const i=((y-y0)*width+x-x0)*4
    return Array.from(data.subarray(i,i+3))
  })
},points.map(p=>xy(p,center)))
const click=async(center,point)=>page.mouse.click(...xy(point,center))
const ruler=()=>page.locator('#map+.planScale').evaluate(el=>{
  const r=el.getBoundingClientRect()
  return {pixels:r.width,metres:parseInt(el.textContent),visible:r.right<innerWidth&&r.top>0}
})
const scaleNear=async expected=>{
  const {pixels,metres,visible}=await ruler()
  assert.ok(visible&&Math.abs(metres*expected-pixels)<.08,
    'Incorrect scale '+[pixels,metres,expected])
}
const choice=()=>page.locator('body').getAttribute('data-place')
const resources=[]
page.on('request',req=>resources.push(new URL(req.url()).pathname))
try{
  await openPlace('east-entrance',0)
  for(let i=0;i<4;i++)await page.click('#plus')
  await shot('east-close')
  await scaleNear(scale)
  // The paired stone tablets beside the arch are only a few metres deep.
  // Hit one of them after leaving the outer entrance, then a gatehouse.
  const angle=Math.PI*.5+Math.atan(.7675)
  const offset=(u,v)=>[Math.round(540+scale*(u*Math.cos(angle)+(v-57)*Math.sin(angle))),
    Math.round(360+scale*((v-57)*Math.cos(angle)-u*Math.sin(angle)))]
  await page.mouse.click(...offset(14.8,-1.24))
  assert.equal(await choice(),'east')
  await page.mouse.click(...offset(-8.4,57))
  assert.equal(await choice(),'east-entrance')
  await openPlace('n8825322620')
  await page.click('#closeInfo')
  await page.mouse.click(...xy([60.94,452.4],[37.42,458.06]))
  assert.equal(await choice(),'n8825322620')
  await openPlace('w599647565',2)
  await openPlace('w291753949',2)
  await openPlace('culture-walk',3)
  await openPlace('long')
  const bridge=[-300,228.8]
  const deck=await sample(bridge,[[-280,216],[-280,224],[-280,232],[-308,231]])
  console.log('deck, shore, deck, open water',deck)
  assert.deepEqual(deck,[[255,254,245],[219,231,202],[255,254,245],[124,186,210]])
  await click(bridge,[-280,224])
  assert.notEqual(await choice(),'long')
  await click(bridge,[-280,232])
  assert.equal(await choice(),'long')
  await openPlace('r9454823')
  const wing=[40.29,-64.15]
  const court=await sample(wing,[[65,-80],[5,-30],[49,-35]])
  console.log('two courtyards and wing',court)
  assert.deepEqual(court.slice(0,2),[[219,231,202],[219,231,202]])
  assert.ok(court[2][0]-court[2][1]>20,'Muted red on selected wing')
  await click(wing,[65,-80])
  assert.notEqual(await choice(),'r9454823')
  await click(wing,[49,-35])
  assert.equal(await choice(),'r9454823')
  assert.ok(!resources.some(f=>/\/(?:three-|buildings-|qiming-|surfaces-|start-|geometry-|scenery\/|materials\/|tiles\/)/.test(f)))
  assert.deepEqual(errors,[])
  console.log('PASS plan geometry and clicks',entry)
}finally{await browser.close()}
