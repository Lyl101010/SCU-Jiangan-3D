import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import { bridgeFrame,gateFrame } from '../src/model/axial'
import { courtBarriers } from '../src/model/courts'
import { Ground } from '../src/navigation/ground'
import { inside } from '../src/core/geometry'
import type { Campus,Point } from '../src/core/types'
import { frame } from '../src/model/api'
const data:Campus=JSON.parse(readFileSync('public/data/layout.json','utf8'))
const trees=JSON.parse(readFileSync('public/data/canopy.json','utf8'))
const ground=new Ground(data,[trees])
let checked=0
function sample(p:Point,open:boolean,desc:string,y?:number){
  const h=ground.at(...p)
  checked++
  assert.equal(h!==null,open,desc+' @ '+p+' y='+h)
  if(y!==undefined)assert.ok(Math.abs(h!-y)<.03,desc+' expected y='+y+', got '+h)
}
assert.equal(data.buildings.length,143)
assert.equal(new Set(data.buildings.map(b=>b.id)).size,143)
for(const a of data.areas)for(const r of a.plan)assert.ok(r.length>=3&&r.every(p=>p.every(Number.isFinite)),a.id)
for(const b of data.buildings){
  if(inside(b.center,b.plan)&&b.kind!=='qiming')sample(b.center,false,b.id+' building centre')
}
const g=gateFrame.q,l=bridgeFrame.q
for(const u of [-6.94,0,6.94])for(let z=-4;z<=4;z+=.2)sample(g(u,z),true,'arch')
for(const u of [-9.7,-3.44,3.44,9.7])sample(g(u,0),false,'pier')
for(const v of [8.5,-8.5])for(let u=-379;u<=0;u+=.4)sample(l(u,v),true,'deck',.18)
for(const u of [-376,-288.35,-201.9,-148.65,-118.45,-78.05,-39.2])for(let v=-8.5;v<8.5;v+=.2)sample(l(u,v),true,'crosslink',.18)
for(const u of [-316,-184,-91,-55,-11]){
  sample(l(u,0),false,'no crossing')
  sample(l(u,13.65),false,'rail')
}
sample([-261,84],false,'lake')
sample([-178.43,323.11],true,'A to B corridor')
sample([112.02,331.64],true,'office corridor')
const door=frame([-107.5,88.225],Math.atan2(60.63,62.72))
sample(door.q(0,1.65),true,'top step',1.5)
sample(door.q(0,4.2),true,'half steps',.75)
sample(door.q(0,-4),false,'library closed')
const view=door.q(0,11)
const end=ground.move(view,-20*Math.sin(.769),-20*Math.cos(.769))
assert.ok(door.local(end)[1]>=.30,'cannot traverse wall even at low FPS')
for(const shape of courtBarriers(data))sample(shape[0][0],false,'sports barrier')
const south=frame([738.5,94.5],Math.atan2(-59,45))
for(let u=-36;u<37;u+=2)sample(south.q(u,0),true,'skybridge')
sample(south.q(0,0),true,'skybridge height',5.96)
assert.equal(ground.nearest([2000,0],20),null)
console.log('Verified '+checked+' navigation samples, '+data.buildings.length+' models, '+trees.length+' trees.')
