import assert from 'node:assert/strict'
import * as T from 'three'
import {clayBays,clayPitch} from '../src/model/qimingArcade'
import {hallFrame,panel} from '../src/model/auditoriumPlan'
import {lighting} from '../src/world/skyPresets'

// Check the fallback projection against actual meshes. Sample inside
// a window reveal for easterly light, on the pier for westerly light.
// Limit the ray to this group. Ignore sub-centimetre coincident faces.
export function checkBayShade(root:T.Group){
  const [ox,oz]=hallFrame.local([0,0])
  const cast=new T.Raycaster()
  cast.near=.03
  cast.far=96
  const slope=(panel.lip-panel.nose)/(panel.top-panel.deck)
  const errors:number[]=[]
  for(const weather of ['dawn','sunny','afternoon','golden','dusk','night'] as const){
    const light=lighting(weather,false).direction
    cast.ray.direction.copy(light)
    const [a,b]=hallFrame.local([light.x,light.z])
    const u=a-ox,v=b-oz
    let diff=0
    for(let i=0;i<clayBays.count;i++)for(let j=0;j<9;j++){
      const x=clayBays.left+clayPitch*i+(v<0?clayBays.first:.375)
      const y=.5+j*1.47,z=v<0?.041:.126
      cast.ray.origin.fromArray(hallFrame.p(x,y,z))
      const hit=cast.intersectObject(root,true)[0]
      // Clip the light ray against each half-space of the long box.
      // The model also has ledges, caps and mullions absent in this test.
      let covered=v<0
      if(v>0&&u>0){
        const side=(panel.b-x)/u,roof=(panel.top+.06-y)/light.y
        const glazing=(panel.nose-z+(y-panel.deck)*slope)/Math.max(.001,v-slope*light.y)
        const far=Math.min(side,roof,Math.max((panel.nose-z)/v,glazing))
        const rise=T.MathUtils.clamp((z+v*far-panel.root)/(panel.bend-panel.root),0,1)
        const bottom=panel.low+(panel.deck-panel.low)*rise-.22
        covered=x+u*far>panel.a&&y+light.y*far>bottom
      }
      if(covered!==!!hit)diff++
    }
    // Dawn and noon must not light up gaps between the windows. Allow
    // a few near-tangencies with the trim in the near-horizontal light.
    assert.ok(diff<=(v<0?0:weather==='dusk'?7:3),weather+' red wall shade misses '+diff)
    errors.push(diff)
  }
  console.log('Qiming red wall',clayBays.count*9,'rays per light, misses',errors.join('/'))
}
