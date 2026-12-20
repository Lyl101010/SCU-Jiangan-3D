/** Rehearse the public walking link with real keys. The centre leads to
 * a hedge. The new starting position lines up with the stone portal. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
const [tag='southWalk',weather='night',quality='medium']=process.argv.slice(2)
const {browser,page,errors}=await open({width:960,height:644})
const read=async()=>page.evaluate(()=>{
  const {mode,weather,camera:[x,y,z],fast,frames}=window.__metrics()
  const a=x-37.42,b=z-458.06
  return {mode,weather,u:(4*a-b)/Math.sqrt(17),v:(a+4*b)/Math.sqrt(17),y,fast,frames}
})
const settled=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.frames>0&&!m.flight&&!m.fast&&!m.drawing&&!m.loading
},null,{timeout:90000})
const capture=label=>page.screenshot({path:'artifacts/'+tag+'-'+label+'.png',timeout:45000})
async function move(key,axis,threshold,direction,jog=true){
  if(jog)await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  try{
    await page.waitForFunction(([axis,t,dir])=>{
      const [x,,z]=window.__metrics().camera,a=x-37.42,b=z-458.06
      const d=axis==='u'?4*a-b:a+4*b
      return (d/Math.sqrt(17)-t)*dir>=0
    },[axis,threshold,direction],{timeout:28000})
  }finally{
    await page.keyboard.up(key)
    if(jog)await page.keyboard.up('Shift')
  }
  return read()
}
try{
  await page.goto(entry+'?mode=walk&place=n8825322620&weather='+weather+'&quality='+quality,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]',{timeout:90000})
  await page.waitForSelector('#loader',{state:'hidden',timeout:90000})
  await settled()
  const start=await read()
  assert.equal(start.mode,'walk')
  assert.equal(start.weather,weather)
  assert(Math.abs(start.u+9.02)<.02&&Math.abs(start.v+24.5)<.05)
  await capture('start')
  await move('w','v',-1.36,1)
  await settled()
  const portal=await read()
  assert(Math.abs(portal.u+9.02)<.51&&portal.v> -1.46,JSON.stringify(portal))
  await capture('portal')
  await move('w','v',-.18,1,false)
  await settled()
  const edge=await read()
  assert(edge.v<=.02&&edge.v>-.23,JSON.stringify(edge))
  assert(Math.abs(edge.y-1.71)<.04)
  await move('s','v',-6.34,-1)
  await settled()
  const back=await read()
  assert(back.v< -6.25)
  await capture('back')
  const along=await move('a','u',-1.2,1)
  assert(Math.abs(along.u)<4,JSON.stringify(along))
  await move('w','v',-2.72,1)
  await page.keyboard.down('w')
  await page.waitForFunction(f=>window.__metrics().frames>=f+5,(await read()).frames,{timeout:35000})
  await page.keyboard.up('w')
  const hedge=await read()
  assert(hedge.v< -2.48&&hedge.v> -2.61,JSON.stringify(hedge))
  const summary=[start,portal,edge,back,along,hedge].map(({u,v,y})=>[u,v,y].map(n=>Number(n.toFixed(3))))
  assert.deepEqual(errors,[])
  console.log('PASS south gate',weather,quality,JSON.stringify(summary))
}finally{await browser.close()}
