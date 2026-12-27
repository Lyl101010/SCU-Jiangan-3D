/** Enter through public walk links. Walk to each closed door, check the
 * camera remains outside the actual projected hardware, then back away. */
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {open,entry} from './browser.mjs'

const [tag='eastWalk',which='4,5,6,7,8',weather='sunny',quality='medium']=process.argv.slice(2)
const {buildings}=JSON.parse(readFileSync('public/data/layout.json','utf8'))
const {page,browser,errors}=await open({width:1024,height:668})
page.setDefaultTimeout(Number(process.env.CAMPUS_VIEW_TIMEOUT_MS)||85000)
const stable=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return m.mode==='walk'&&!m.loading&&!m.drawing&&!m.fast&&!m.flight&&m.scale===1
})
const capture=async name=>{
  await stable()
  await page.screenshot({path:'artifacts/'+tag+'-'+name+'.png'})
  return page.evaluate(()=>window.__metrics())
}
async function move(key,plane,threshold,oblique=false){
  let sample
  if(oblique){
    // Use a normal walking pace for the angled path. Keep real input
    // timestamps, including any time the GPU takes to return control.
    await page.evaluate(()=>{
      addEventListener('keydown',e=>{window.walkDown=e.timeStamp},{once:true})
      addEventListener('keyup',e=>{window.walkUp=e.timeStamp},{once:true})
    })
  }else await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  try{
    if(oblique){
      const frame=await page.waitForFunction(([a,b,nx,nz])=>{
        const p=window.__metrics().camera
        return (p[0]-a)*nx+(p[2]-b)*nz<5.5?p:false
      },plane)
      sample=await frame.jsonValue()
      await frame.dispose()
    }
    await page.waitForFunction(([[a,b,nx,nz],h,advance])=>{
      const [x,,z]=window.__metrics().camera
      const d=(x-a)*nx+(z-b)*nz
      return advance?d<h:d>h
    },[plane,threshold,key==='w'])
  }finally{
    await page.keyboard.up(key)
    if(!oblique)await page.keyboard.up('Shift')
  }
  if(oblique)return {sample,seconds:await page.evaluate(()=>(window.walkUp-window.walkDown)/1000)}
}
try{
  for(const n of which.split(',')){
    const id=({4:'w923118807',5:'w923118700',6:'w956998276',7:'w956998275',8:'w956998274'})[n]
    const tower=n==='6'||n==='8',i=n==='8'?0:n==='7'?4:tower?7:3
    const r=buildings.find(b=>b.id===id).plan[0]
    const [[a,b],[u,v]]=r.slice(i,i+2)
    const w=Math.hypot(u-a,v-b),nx=(b-v)/w,nz=(u-a)/w
    const distance=([x,,z])=>(x-a)*nx+(z-b)*nz
    const plane=[a,b,nx,nz]
    await page.goto(entry+'?mode=walk&place='+id+'&quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]')
    await page.waitForSelector('#loader',{state:'hidden'})
    const start=await capture(n+'-front')
    assert.equal(start.weather,weather)
    assert.ok(distance(start.camera)>5)
    const edge=tower?1.02:n==='7'?.74:.57
    const approach=await move('w',plane,edge+.42,n==='7')
    const at=await capture(n+'-step')
    const along=([x,,z])=>(x-a)*nz-(z-b)*nx
    const axis=({4:18.18,5:w/2,6:23.924,7:w/2,8:22.218})[n]
    if(approach){
      // Before contact the oblique approach must converge on the centre.
      // After contact only the component parallel to the door can remain.
      const {sample,seconds}=approach
      const offset=along(start.camera)-axis,depth=distance(start.camera)
      const line=p=>axis+offset*distance(p)/depth
      assert.ok(distance(sample)>edge+.42&&distance(sample)<5.5,'sample before contact')
      assert.ok(Math.abs(along(sample)-line(sample))<.08,'Seven approach points at the doors')
      const limit=1.68*seconds*offset/Math.hypot(offset,depth)
      const slide=line(at.camera)-along(at.camera)
      assert.ok(slide>-.08&&along(start.camera)-along(at.camera)<limit+.08,'Seven wall slide within input')
      assert.ok(Math.abs(along(at.camera)-axis)<.65,'Seven stayed at centre doors')
      console.log('Seven pre-contact error', (along(sample)-line(sample)).toFixed(3),'m, slide',slide.toFixed(3),'m over',seconds.toFixed(2),'s of W')
    }else assert.ok(Math.abs(along(at.camera)-axis)<.08,'East '+n+' should face the doors '+along(at.camera))
    const gap=distance(at.camera)-edge
    assert.ok(gap>.302&&gap<.44,n+' clearance '+gap)
    assert.ok(Math.abs(at.camera[1]-(n==='6'?2.086:n==='7'?1.83:tower?1.8245:1.854))<.06,n+' stair height '+at.camera[1])
    await move('s',plane,3.35)
    const back=await capture(n+'-return')
    assert.ok(distance(back.camera)>3.2&&back.camera[1]<1.78)
    console.log('PASS East',n,weather,'clearance',gap.toFixed(3),'m, eye levels',
      [start,at,back].map(m=>m.camera[1]),'frames',back.frames-start.frames)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
