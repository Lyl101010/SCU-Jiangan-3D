import assert from 'node:assert/strict'
import {deflateSync} from 'node:zlib'
import {checkGrid} from '../scripts/route/equal.mjs'
const pack=(data,level=9)=>({version:1,cols:4,rows:2,links:[],
  bytes:deflateSync(Buffer.from(data),{level}).toString('base64')})
const original=[0x41,0x42,0x60,0x70,0x60,0x7a,0,0]
const grid=pack(original)
checkGrid(grid,pack(original,0))
assert.throws(()=>checkGrid(grid,{...grid,links:[[2,3]]}),/extra crossings/)
assert.throws(()=>checkGrid(grid,pack(original.slice(1))),/length/)
assert.throws(()=>checkGrid(grid,pack([0x41,0x43,0x70,0x70,0,0x7a,0,0])),
  /costs 2, edge masks 1, occupancy 1.*\(1,0\) 67 to 66/)
