import { build } from 'esbuild'
import { mkdir } from 'node:fs/promises'
await mkdir('artifacts',{recursive:true})
await build({entryPoints:['tests/navigation.ts'],platform:'node',format:'esm',external:['three'],bundle:true,outfile:'artifacts/navigation.mjs'})
await import('../artifacts/navigation.mjs')
