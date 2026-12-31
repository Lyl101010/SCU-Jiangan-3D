/** Compare two isolated, local VITE_PROFILE=1 builds on the same driver.
 * Both pages finish loading first. Only one page draws at a time. A
 * readback fences each block; these times aren't browser frame rates.
 * First argument is the dist/ directory of the earlier profiling build.
 * Optional sixth argument selects walk or mobile-walk in place of orbit.
 */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {open,entry,viewTimeout} from './browser.mjs'

const [reference,name='paired',location='library',blocks='6',count='8',mode='orbit']=process.argv.slice(2)
assert.ok(reference&&resolve(reference)!==resolve('dist')&&!process.env.CAMPUS_URL)
for(const n of [+blocks,+count])assert.ok(Number.isInteger(n)&&n>1&&n<=80)
const [shot,weather='sunny']=location.split('@')
assert.ok(['orbit','walk','mobile-walk'].includes(mode))
const mobile=mode==='mobile-walk'
const viewport=mobile?{width:390,height:844,mobile,deviceScaleFactor:2}:{width:1024,height:682}
const pages=[]
const rows=[[],[]]
const median=a=>a.toSorted((x,y)=>x-y).slice(Math.floor((a.length-1)/2),Math.floor(a.length/2)+1)
  .reduce((v,x,_,q)=>v+x/q.length,0)
try{
  for(const root of [reference,'dist']){
    const client=await open({...viewport,root})
    pages.push(client)
    const {page}=client
    page.setDefaultTimeout(viewTimeout(30000))
    const query=new URLSearchParams({shot,weather,quality:'medium'})
    if(mode!=='orbit')query.set('mode','walk')
    await page.goto(entry+'?'+query,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]',{timeout:viewTimeout(90000)})
    await page.waitForSelector('#loader',{state:'hidden'})
    await page.waitForFunction(()=>{
      const m=window.__metrics()
      return m.frames&&!m.loading&&!m.fast&&!m.flight&&!m.drawing
    },null,{timeout:viewTimeout(90000)})
    if(mode!=='orbit')assert.equal(await page.evaluate(()=>window.__metrics().mode),'walk')
    await page.evaluate(()=>{
      const w=window.profileScene
      if(!w?.software)throw Error('Expected a local software diagnostic build')
      document.body.dataset.ready='probe'
      const gl=w.renderer.getContext()
      const buffer=new Uint8Array(4)
      const fence=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
      const base=w.camera.position.x
      // Hold simulation time independent of wall time. The reference page
      // may be waiting on an entire second page load between samples.
      let direction=1, t=performance.now()*.001
      window.probeBlock=n=>{
        const submit=()=>{
          t+=.025
          w.camera.position.x=base+direction*.014
          direction=-direction
          if(!w.render(t,window.profileNav.focus,true))throw Error('Missed frame')
        }
        submit()
        fence()
        const start=performance.now()
        for(let i=0;i<n;i++)submit()
        fence()
        const ms=(performance.now()-start)/n
        const {calls,triangles}=w.renderer.info.render
        const programs=w.renderer.info.programs.length
        const maps=w.renderer.info.memory.textures
        return {ms,calls,triangles,programs,maps,eye:w.camera.position.toArray(),mirror:w.water.mesh.material.uniforms.reflectAmt.value,size:[w.canvas.width,w.canvas.height]}
      }
      window.probeBlock(3)
    })
  }
  for(let i=0;i<+blocks;i++){
    for(const j of i%2?[1,0]:[0,1]){
      const m=await pages[j].page.evaluate(n=>window.probeBlock(n),+count)
      assert.deepEqual(m.size,mobile?[284,615]:[512,341])
      assert.ok(m.calls>0&&m.triangles>0)
      rows[j].push(m)
    }
    assert.deepEqual(rows[0].at(-1).eye,rows[1].at(-1).eye)
    console.log(i+1,...rows.map(row=>row.at(-1).ms.toFixed(1)))
  }
  for(const {errors} of pages)assert.deepEqual(errors,[])
  const times=rows.map(q=>q.map(v=>v.ms))
  const report={shot,weather,mode,viewport,blocks:+blocks,frames:+count,medians:times.map(median),rows}
  console.log('Median ms, reference and current',report.medians)
  await writeFile('artifacts/'+name+'.json',JSON.stringify(report,null,2))
}finally{
  for(const {browser} of pages)await browser.close()
}
