/** Check points offset from the text pins on the two overlapping decks.
 * Coordinates were projected from the canalSky and canalGrove cameras at
 * 1032 × 692, then checked against the captured frames. */
import assert from 'node:assert/strict'
import {entry,open} from './browser.mjs'
const [tag='canalPick',quality='medium']=process.argv.slice(2)
const width=1032,height=692
const {page,browser,errors}=await open({width,height})
page.setDefaultTimeout(65000)
const culture='culture-walk',road='corridor-bridge',water='w604526845'
const visit=async(query,flat=false)=>{
  await page.goto(entry+'?quality='+quality+'&'+query,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready='+(flat?'fallback':'campus')+']')
  await page.waitForSelector('#loader',{state:'hidden'})
  if(!flat)await page.waitForFunction(()=>{
    const m=window.__metrics()
    return m.frames&&!m.drawing&&!m.loading&&!m.fast&&!m.flight
  })
}
const click=async(x,y,id,flat=false)=>{
  await page.mouse.click(x,y)
  const target=flat?await page.getAttribute('body','data-place'):await page.evaluate(()=>window.__metrics().place)
  assert.equal(target,id,'pick at '+[x,y])
  if(flat){
    const url=new URL(await page.getAttribute('#openCampus','href'))
    assert.equal(url.searchParams.get('place'),id)
    assert(!url.searchParams.has('flat'))
  }
  await page.click('#closeInfo')
}
const save=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',timeout:45000})
try{
  for(const [id,x,z,hits] of [
    [culture,398.45161,-220.0592,[[396.943,-214.252,culture],[399.696,-224.902,culture],[387.107,-213.367,water]]],
    ['culture-west',116.07632,-3.23532,[[110.076,-3.287,'culture-west'],[121.076,-3.192,'culture-west']]],
    [road,247.65852,-106.34031,[[255.968,-117.845,road],[260.269,-108.57,road]]]
  ]){
    await visit('flat&place='+id,true)
    await page.click('#closeInfo')
    for(let j=0;j<4;j++)await page.click('#plus')
    const k=Math.min(width/2580,height/1670)*22
    for(const [u,v,dest] of hits)await click(width/2+k*(u-x),height/2+k*(v-z),dest,true)
  }
  console.log('PASS flat canal deck, avenue, water and 3D links')
  await visit('shot=canalSky')
  await save('sky')
  for(const [x,y,id] of [[383,444,culture],[408,321,culture],[231,478,water],[476,108,culture],[583,343,culture]])
    await click(x,y,id)
  await visit('shot=canalWest')
  await click(516,530,'culture-west')
  await visit('shot=canalGrove')
  await save('grove')
  await click(830,486,road)
  await click(510,598,road)
  assert.deepEqual(errors,[])
  console.log('PASS 3D diagonal deck, water, calendar, lamp, red stone and sidewalk')
}catch(e){
  await save('failure').catch(()=>{})
  throw e
}finally{await browser.close()}
