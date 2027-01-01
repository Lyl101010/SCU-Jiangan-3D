import './shader-source.mjs'
import './routeComparison.mjs'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
// Reject even a path to a heavy dependency in the standalone map. The
// browser test also checks the actual chunks chosen by the production build.
const flat=await build({entryPoints:['src/core/fallback.ts'],bundle:true,format:'esm',metafile:true,write:false})
for(const file of Object.keys(flat.metafile.inputs)){
  assert.doesNotMatch(file,/node_modules\/three\/|src\/(?:world\/|core\/(?:geometry|views)\.|navigation\/(?:places|ground|controller)\.)/,'3D dependency in 2D map: '+file)
}
await mkdir('artifacts',{recursive:true})
await build({entryPoints:['tests/navigation.ts'],platform:'node',format:'esm',external:['three'],bundle:true,outfile:'artifacts/navigation.mjs'})
await import('../artifacts/navigation.mjs')
await import('./bikeMotion.mjs')
await import('./bridgeTraffic.mjs')
await import('./teachingTraffic.mjs')
await import('./avenueTraffic.mjs')
await import('./westTraffic.mjs')
await import('./west-grove.mjs')
await import('./eastTraffic.mjs')
