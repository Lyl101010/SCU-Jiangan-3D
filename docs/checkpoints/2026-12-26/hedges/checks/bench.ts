import {eastGarden} from '../src/model/eastGarden'
import {courtWall} from '../src/model/eastCourtPlan'
import {supports} from '../src/model/eastStakes'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {checkEastGarden} from '../tests/eastGarden'
const data=JSON.parse(readFileSync('public/data/layout.json','utf8')),trees=JSON.parse(readFileSync('public/data/canopy.json','utf8'))
for(const detail of [false,true]){
 const hash=createHash('sha256')
 let area=0,tri=0,w=0
 eastGarden({quad(...x){
   const [a,b,c,d,color,key,uv]=x
   hash.update(JSON.stringify(x))
   if(key!=='foliage'){w+=2;return}
   tri+=2
   if(uv)area+=Math.hypot(...a.map((v,i)=>v-b[i]))*Math.hypot(...b.map((v,i)=>v-c[i]))
 }},detail)
 console.log(detail,tri,w,area,hash.digest('hex'))
}
console.log('supports',supports().map(s=>[s.u,s.v].map(t=>t.toFixed(2))))
checkEastGarden(data,trees)
