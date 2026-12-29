/** Compare a release to its real public deployment, using the same URLs as the app.
 * Run after GitHub Actions has completed, on the exact build being tested.
 * --guide checks the distinct public links in README and docs/SCENIC.md
 * against the deployed HTML. Browser checks still cover the on-page actions.
 * Requires Node 22.12+. Node 24 can use the cloud's --use-env-proxy flag. */
import {readdir,readFile,stat} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const root=new URL('https://lyl101010.github.io/SCU-Jiangan-3D/')
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const guide=process.argv.includes('--guide')
const files=[]
if(guide){
  const links=new Set()
  for(const page of ['README.md','docs/SCENIC.md']){
    const text=await readFile(page,'utf8')
    for(const [,href] of text.matchAll(/\]\(([^\s)]+)\)/g)){
      if(!href.startsWith(root.href+'?'))continue
      const query=new URL(href.replaceAll('&amp;','&')).search
      if(query)links.add(query)
    }
  }
  const scenes=JSON.parse(await readFile('data/scenic.json','utf8'))
  for(const {id} of scenes)assert(links.has('?scene='+id),'Missing guide link '+id)
  assert(links.size,'No public links to check')
  files.push(...links)
}else{
  for(const file of await readdir('dist',{recursive:true})){
    if((await stat(join('dist',file))).isFile())files.push(file)
  }
  assert(files.includes('index.html'),'Build the production site first')
}
const summary=[],failures=[]
const check=async key=>{
  const file=guide?'index.html':key
  const url=new URL(key==='index.html'?'':key,root)
  const expected=await readFile(join('dist',file))
  // Apply the same content-based key the application uses on Pages. A
  // bare URL remains useful for checking direct links to the source data.
  if(!process.argv.includes('--bare')&&/^(?:data|materials|scenery|opening)\//.test(file))
    url.searchParams.set('v',digest(expected).slice(0,12))
  const response=await fetch(url,{signal:AbortSignal.timeout(30000),redirect:'error'})
  assert.equal(response.status,200,file+' HTTP '+response.status)
  const type=response.headers.get('Content-Type')||''
  if(file.endsWith('.js'))assert.match(type,/javascript/)
  if(file.endsWith('.css'))assert.match(type,/text\/css/)
  if(file.endsWith('.webp'))assert.match(type,/image\/webp/)
  if(file.endsWith('.json'))assert.match(type,/application\/json/)
  if(file.endsWith('.html'))assert.match(type,/text\/html/)
  const actual=Buffer.from(await response.arrayBuffer())
  const hash=digest(actual)
  assert.equal(hash,digest(expected),file+' differs from this release')
  summary.push({file,query:url.search,bytes:actual.length,sha256:hash,mime:type})
}

const queue=files.slice().sort()
const worker=async()=>{
  while(queue.length){
    const file=queue.shift()
    try {await check(file)}
    catch(e){failures.push({file,message:e.message})}
  }
}
await Promise.all(Array.from({length:4},worker))
summary.sort((a,b)=>a.file.localeCompare(b.file)||a.query.localeCompare(b.query))
if(process.argv.includes('--json'))console.log(JSON.stringify({url:root.href,summary,failures},null,2))
else{
  console.log(root.href,summary.length,'of',files.length,guide?'guide URLs identical,':'files identical,',
    summary.reduce((sum,r)=>sum+r.bytes,0),'bytes after decoding.')
  console.log('index.html',summary.find(r=>r.file==='index.html')?.sha256)
  for(const f of failures)console.error(f.file,f.message)
}
if(failures.length)process.exitCode=1
