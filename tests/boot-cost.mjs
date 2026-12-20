/** Developer-only Chrome CPU sampling of a fresh local build. Run
 * npx vite build --minify false in a separate archive to keep method
 * names readable. Time represents intervals in the renderer process.
 * Do not compare numbers from this run with normal production timing. */
import {open,entry} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'

const [tag='start-cost',query='quality=medium']=process.argv.slice(2)
assert.ok(!process.env.CAMPUS_URL,'Local build required')
const {page,browser,errors}=await open()
try{
  const session=await page.context().newCDPSession(page)
  await session.send('Profiler.enable')
  await session.send('Profiler.start')
  await page.goto(entry+'?'+query,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.body.dataset.ready==='campus',undefined,{timeout:85000})
  const {profile}=await session.send('Profiler.stop')
  await session.detach()
  assert.deepEqual(errors,[])
  const table=new Map()
  for(const {id,callFrame,children} of profile.nodes){
    const {functionName,url,lineNumber}=callFrame
    const row={self:0,total:0,name:functionName||'(module)',file:url.split('/').at(-1),line:lineNumber+1}
    table.set(id,{row,children})
  }
  for(const [parent,{children}] of table)for(const i of children??[])table.get(i).parent=parent
  let sum=0
  for(const [i,id] of profile.samples.entries()){
    const dt=profile.timeDeltas[i]/1000
    let node=table.get(id)
    node.row.self+=dt
    sum+=dt
    while(node){
      node.row.total+=dt
      node=table.get(node.parent)
    }
  }
  const rows=Array.from(table.entries(),([id,{row,parent}])=>({id,parent,...row,
    self:Math.round(row.self),total:Math.round(row.total)})).filter(row=>row.total>=1)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify({tag,query,ms:Math.round(sum),rows},null,2))
  for(const {name,file,line,self,total} of rows.sort((a,b)=>b.self-a.self).slice(0,20))
    console.log(self,total,name,file,line)
}finally{await browser.close()}
