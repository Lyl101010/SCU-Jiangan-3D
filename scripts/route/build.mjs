/** Compile the offline route builder against the production collision code.
 * Outputs an ignored candidate unless --write or --check is specified. */
import {build} from 'esbuild'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {checkGrid} from './equal.mjs'

const result=await build({entryPoints:['scripts/route/grid.ts'],bundle:true,
  platform:'node',format:'esm',write:false})
const {createGrid}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const read=async name=>JSON.parse(await readFile('public/data/'+name+'.json','utf8'))
const [data,trees]=await Promise.all([read('layout'),read('canopy')])
const grid=createGrid(data,trees)
const text=JSON.stringify(grid)
if(process.argv.includes('--check')){
  checkGrid(grid,await read('walk'))
  console.log('PASS rebuilt the same graph')
}else{
  const file=process.argv.includes('--write')?'public/data/walk.json':'artifacts/walk.json'
  await mkdir('artifacts',{recursive:true})
  await writeFile(file,text)
  console.log(file,text.length,'B')
}
