/** Sample one lap per rain umbrella. Expose the rig in the test bundle
 * only. No browser hook or debug API in the production application. */
import {build} from 'esbuild'
import {mkdir,readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {Vector3} from 'three'
await mkdir('artifacts',{recursive:true})
const source=await readFile('src/world/visitors.ts','utf8')
await build({
  stdin:{contents:source+'\nexport {Joint,position,forearm,pairCover,singleCover}',resolveDir:process.cwd()+'/src/world',loader:'ts'},
  external:['three'],bundle:true,platform:'node',format:'esm',outfile:'artifacts/pose-source.mjs'
})
const {Visitors,Joint,position,forearm,pairCover,singleCover}=await import('../artifacts/pose-source.mjs')
const crowd=new Visitors({},JSON.parse(await readFile('public/data/layout.json','utf8')))
const {people,pose,at}=crowd
const {Sunshade,RightHand,RightLower,Head}=Joint
for(const pair of [true,false]){
  let overhead=Infinity,margin=Infinity,palm=0,wrist=0,n=0,samples=0
  for(const [i,a] of people.entries()){
    if(a.ride||a.glance===-1||(!a.glance&&a.shade>=.909)||!!a.glance!==pair)continue
    const {speed,lap}=a.course
    const {lip,radius}=pair?pairCover:singleCover
    const joint=(j,x=0,y=0,z=0)=>new Vector3(x*a.scale,y*a.scale,z*a.scale).applyMatrix4(pose.bones[j])
    if(pair)assert.equal(people[i+1].glance,-1)
    n++
    for(let t=0;t<lap/speed;t+=.11){
      position(at,a,t)
      crowd.walk(a,t,true,2)
      const center=joint(Sunshade,0,lip)
      palm=Math.max(palm,joint(RightHand,0,-.06,0).distanceTo(joint(Sunshade)))
      wrist=Math.max(wrist,joint(RightHand).distanceTo(joint(RightLower,0,-forearm)))
      // Use the maximum tilt of a rib and a conservative inscribed circle.
      // Measure a 10 cm horizontal radius around the centre of the hair.
      const m=pose.bones[Sunshade].elements
      const tilt=Math.hypot(m[1],m[9])
      const rim=center.y-radius*a.scale*tilt
      const coverage=.91*radius*a.scale*m[5]
      const checkHead=person=>{
        samples++
        const h=new Vector3(0,.302*person.scale,0).applyMatrix4(pose.bones[Head])
        margin=Math.min(margin,coverage-.1-Math.hypot(h.x-center.x,h.z-center.z))
        overhead=Math.min(overhead,rim-h.y)
      }
      checkHead(a)
      if(pair){
        const b=people[i+1]
        position(at,b,t)
        crowd.walk(b,t,false,2)
        checkHead(b)
      }
    }
  }
  console.log(pair?'Shared':'Single',{n,samples,palm,wrist,margin,overhead})
  assert.ok(n>0&&samples>0&&palm<.002&&wrist<.001&&margin>0&&overhead>0)
}
