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
async function move(key,plane,threshold){
  await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  try{
    await page.waitForFunction(([[a,b,nx,nz],h,advance])=>{
      const [x,,z]=window.__metrics().camera
      const d=(x-a)*nx+(z-b)*nz
      return advance?d<h:d>h
    },[plane,threshold,key==='w'])
  }finally{
    await page.keyboard.up(key)
    await page.keyboard.up('Shift')
  }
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
    await move('w',plane,edge+.42)
    const at=await capture(n+'-step')
    const along=(at.camera[0]-a)*nz-(at.camera[2]-b)*nx
    // The Seven camera stands to one side of the threshold. Its
    // approach is oblique, converging on the centre at the wall plane.
    const offset=((start.camera[0]-a)*nz-(start.camera[2]-b)*nx-w/2)
    const axis=({4:18.18,5:w/2,6:23.924,7:w/2+offset*distance(at.camera)/distance(start.camera),8:22.218})[n]
    assert.ok(Math.abs(along-axis)<.08,'East '+n+' should face the doors '+along)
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
