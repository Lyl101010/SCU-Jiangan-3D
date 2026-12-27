import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'

// Compare uncompressed cells. Formatting a deep diff of two 938k buffers
// can consume more than a gigabyte even if just a few costs changed.
export function checkGrid({bytes:a,...current},{bytes:b,...saved}){
  assert.deepEqual(current,saved,'Walk grid dimensions, version or extra crossings differ')
  const unpack=s=>inflateSync(Buffer.from(s,'base64'))
  const x=unpack(a),y=unpack(b)
  assert.equal(x.length,y.length,'Unpacked grid length changed')
  if(x.equals(y))return
  let costs=0,links=0,occupation=0
  const samples=[]
  for(let i=0;i<x.length;i++)if(x[i]!==y[i]){
    if((x[i]^y[i])&240)costs++
    if((x[i]^y[i])&15)links++
    if(!x[i]||!y[i])occupation++
    if(samples.length<4){
      samples.push('('+i%current.cols+','+Math.floor(i/current.cols)+') '+y[i]+' to '+x[i])
    }
  }
  assert.fail('Walk grid changes in costs '+costs+', edge masks '+links+', occupancy '+
    occupation+'. Column/row samples '+samples.join(', '))
}
