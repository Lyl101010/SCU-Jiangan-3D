import assert from 'node:assert/strict'
import {projectedRow,rows,rowScale} from '../src/world/cycleShade'

export function checkCycleShade(){
  let pixels=0,tubes=0,feet=0
  for(const row of Object.values(rows)){
    const texelsPerMetre=rowScale(row)
    const {x,z,width,height,lines,tyres}=projectedRow(row)
    assert.ok(width<=512&&height<=512)
    assert.equal(tyres.length,row.length*2)
    for(const tire of tyres){
      const [a,b]=tire
      const near=lines.some(({a:[x1,z1],b:[x2,z2],stroke})=>
        Math.min(Math.hypot(x1-a,z1-b),Math.hypot(x2-a,z2-b))<stroke+.018)
      assert.ok(near,'projection misses a contact point')
    }
    for(const {a,b,stroke} of lines)for(const [u,v] of [a,b]){
      const i=(u-x)*texelsPerMetre,j=(v-z)*texelsPerMetre
      assert.ok(Math.min(i,j,width-i,height-j)>(stroke*.5+.17)*texelsPerMetre)
    }
    pixels+=width*height;tubes+=lines.length;feet+=tyres.length
  }
  assert.equal(feet,30+126)
  assert.ok(pixels<262144*2&&tubes>8200)
  console.log('Stationary cycle shading',feet,'wheels',tubes,'parts',pixels,'texels')
}
