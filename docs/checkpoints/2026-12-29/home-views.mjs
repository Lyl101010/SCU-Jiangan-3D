import {open,entry,viewTimeout} from '../../../tests/browser.mjs'
import {candidate,choices} from './home-cases.mjs'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'

assert(!process.env.CAMPUS_URL)
const [tag='n1059view',source='diagnostic',cases='AC,AD',sizes='1136x720,390x844,705x750,844x390'] = process.argv.slice(2)
const frames={}
for(const size of sizes.split(',')){
 const [width,height]=size.split('x').map(Number)
 const {browser,page,errors}=await open({width,height,mobile:width<700,root:source})
 page.setDefaultTimeout(viewTimeout(300000))
 const still=async (start=0)=>page.waitForFunction(start=>{
  const m=window.__metrics?.()
  return m&&m.frames>start&&m.mode==='aerial'&&!m.fast&&!m.loading&&!m.drawing&&!m.flight&&m.scale===1
 },start)
 try{
  await page.goto(entry+'?quality=medium',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await still()
  const known=new Set()
  for(const k of ['old',...cases.split(',')]){
   const target=candidate(choices[k],width/height)
   const key=JSON.stringify(target)
   if(known.has(key))continue
   known.add(key)
   if(k!=='old'){
    const last=await page.evaluate(v=>{
      const n=window.profileNav
      const start=window.__metrics().frames
      n.pose(v);n.orbit.update();n.bank(n.roll);n.updateHeading();n.change()
      return start
    },target)
    await still(last)
   }
   const info=await page.evaluate(async()=>{
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))
    const m=window.__metrics(),pins={}
    for(const id of ['w599647565','long','r9454822']){
      const p=document.getElementById('pin-'+id)
      const {left,top,width,height}=p.querySelector('span').getBoundingClientRect()
      if(!p.hidden&&width>0&&p.contains(document.elementFromPoint(left+width/2,top+height/2)))pins[id]=[Math.round(left+width/2),Math.round(top+height/2)]
    }
    return {fov:m.fov,eye:m.camera,aim:m.focus,draws:m.draws,triangles:m.triangles,width:m.width,height:m.height,pins}
   })
   const dt=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
   assert(dt(info.eye,target.eye)<.002&&dt(info.aim,target.aim)<.002&&Math.abs(info.fov-target.fov)<.002,'camera drift')
   const name=tag+'-'+size+'-'+k
   await page.screenshot({path:'artifacts/'+name+'.png'})
   frames[name]=info
   await writeFile('artifacts/'+tag+'.json',JSON.stringify(frames,null,2))
   console.log(name,info.draws,info.triangles,JSON.stringify(info.pins))
   assert.deepEqual(errors,[])
  }
 }finally{await browser.close()}
}
