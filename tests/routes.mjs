import {build} from 'esbuild'
import {mkdir,readFile} from 'node:fs/promises'
await mkdir('artifacts',{recursive:true})
await build({stdin:{contents:`
  import {checkRoutes} from './tests/routeSteps'
  import {Ground} from './src/navigation/ground'
  import {catalog} from './src/navigation/places'
  export function check(data,trees,all){
    return checkRoutes(new Ground(data,[trees]),catalog(data),all)
  }`,resolveDir:process.cwd(),loader:'ts'},
  bundle:true,platform:'node',format:'esm',external:['three'],outfile:'artifacts/replay.mjs'})
const {check}=await import('../artifacts/replay.mjs')
const read=async name=>JSON.parse(await readFile('public/data/'+name+'.json','utf8'))
await check(await read('layout'),await read('canopy'),process.argv.includes('--all'))
