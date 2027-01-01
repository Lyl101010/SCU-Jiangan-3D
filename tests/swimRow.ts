import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Campus} from '../src/core/types'
import {pavingLevel} from '../src/core/elevation'
import {serviceLane} from '../src/model/swimDrive'
import {swimFrame} from '../src/model/swimPlan'
import type {Ground} from '../src/navigation/ground'
import {specimenAt,specimenParts} from '../src/world/grove'
import {crownScale,plantRoots,type Plant} from '../src/world/planting'
import {swimCrown} from '../src/world/swimCrown'
import {swimTree,swimTrees} from '../src/world/swimRow'

export function checkSwimRow(data:Campus,ground:Ground,trees:Plant[]){
  const base=plantRoots(data)
  const {q,local}=swimFrame
  const {left,planting:[a,b,c,d]}=serviceLane
  const forms=JSON.parse(readFileSync('public/data/boughs.json','utf8'))
  let count=0,open=0,nearest=Infinity,fork=Infinity,clear=Infinity,overhang=0
  for(const p of trees){
    const [x,z,h,k]=p
    const [u,v]=local([x,z])
    const item=swimTree(x,z)
    assert.equal(!!item,u>a&&u<b&&v>c&&v<d,'unexpected white trunk')
    if(!item)continue
    count++
    const height=base(x,z),width=crownScale(x,z)
    assert.deepEqual([h,k,width,height],[item.h,item.kind,item.width,pavingLevel.plaza])
    assert.equal(ground.at(x,z),null)
    assert.equal(ground.at(...q(u+.61,v)),.07)
    assert.ok(Math.min(u-a,b-u,v-c,d-v)>.5,'tree outside the verge')
    nearest=Math.min(nearest,left-u)
    const tree=specimenAt(p,height)
    const cs=Math.cos(tree.angle)*width*h,sn=Math.sin(tree.angle)*width*h
    if(item.open){
      assert.equal(k,5)
      open++
    }
    const parts=specimenParts(item.open?swimCrown():forms[k],k)
    for(const [i,g] of parts.entries()){
      const positions=g.getAttribute('position')
      for(let j=0;j<positions.count;j++){
        const x0=positions.getX(j),z0=positions.getZ(j)
        const [m]=local([x+cs*x0+sn*z0,z-sn*x0+cs*z0])
        const y=positions.getY(j)*h
        if(m>left-.18)clear=Math.min(clear,y)
        if(i===1)fork=Math.min(fork,y)
        if(item.open)overhang=Math.max(overhang,m-left)
      }
      g.dispose()
    }
  }
  console.log('Swim verge',count,'stems, kerb, lowest leaf, headroom, corner reach m',
    [nearest,fork,clear,overhang].map(n=>n.toFixed(2)))
  assert.equal(count,swimTrees.length)
  assert.equal(open,1)
  assert(nearest>.89&&clear>2.26&&fork>1.99&&overhang>.76&&overhang<2.8)
}
