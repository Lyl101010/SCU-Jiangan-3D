/** Repeatable whole-site comparison of two revisions of the walking surface.
 * Optional argument is an extracted git archive, not a remote URL. Both use
 * the same layout and trees. Timing excludes compilation and construction. */
import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {build} from 'esbuild'

const read=async name=>JSON.parse(await readFile('public/data/'+name+'.json','utf8'))
const [data,trees]=await Promise.all([read('layout'),read('canopy')])
const points=[]
for(let x=-1213;x<1196;x+=6.2)for(let z=-798;z<750;z+=6.2)points.push([x,z])
const routine=points.length
for(const b of data.buildings)for(const [x,z] of b.plan[0]){
  points.push([x,z],[x+.315,z],[x,z-.315])
}
for(let i=-36;i<=36;i+=.5)for(let j=-4;j<=4;j+=.5){
  const q=Math.hypot(45,59)
  const x=738.5+(45*i-59*j)/q,z=94.5+(59*i+45*j)/q
  points.push([x,z],[x,z,0],[x,z,5.96])
}
for(let i=-105;i<=55;i+=.2)for(let j=157;j<=201;j+=2)points.push([i,j])

async function ground(where){
  const result=await build({entryPoints:[resolve(where,'src/navigation/ground.ts')],
    nodePaths:[resolve('node_modules')],bundle:true,platform:'node',format:'esm',write:false})
  const bundle=Buffer.from(result.outputFiles[0].contents).toString('base64')
  const module=await import('data:text/javascript;base64,'+bundle)
  const t=performance.now()
  const instance=new module.Ground(structuredClone(data),[trees])
  console.log('Prepare surface and copy data',Math.round(performance.now()-t),'ms')
  return instance
}

function measure(surface,expected){
  const results=new Float64Array(points.length)
  const start=performance.now()
  let blocked=0
  for(let i=0;i<points.length;i++){
    const p=points[i]
    results[i]=surface.at(p[0],p[1],p[2])??NaN
    if(Number.isNaN(results[i]))blocked++
  }
  console.log('Tested',points.length,'including',routine,'regular points. Blocked',blocked,'elapsed ms',Math.round(performance.now()-start))
  if(expected)for(let i=0;i<points.length;i++){
    if(!Object.is(expected[i],results[i]))assert.fail('difference at '+points[i]+' '+expected[i]+' vs '+results[i])
  }
  return results
}
const previous=process.argv[2]?await ground(process.argv[2]):null
const current=await ground('.')
const control=previous?measure(previous):null
const now=measure(current,control)
measure(current,now)
if(control)console.log('All surface heights and blocked points match')
