import { readFileSync,writeFileSync,existsSync } from 'node:fs'
import {catalog,walkPoint} from '../../../SCU-Jiangan-3D/src/navigation/places'
import {Ground} from '../../../SCU-Jiangan-3D/src/navigation/ground'
import {broadFace} from '../../../SCU-Jiangan-3D/src/model/facade'
import {family} from '../../../SCU-Jiangan-3D/src/model/registry'
const path='../scratch/residence/west/'
const data=JSON.parse(readFileSync('public/data/layout.json','utf8'))
const trees=JSON.parse(readFileSync('public/data/canopy.json','utf8'))
const g=new Ground(data,[trees])
const land={}
function check(start,look,off=0){
 const [x,z]=start,[u,v]=look,dx=u-x,dz=v-z,d=Math.hypot(dx,dz),h=g.at(x,z)
 if(h===null)return {blocked:true}
 const steps=Math.ceil((d-off)*8),step=(d-off)/d/Math.max(1,steps)
 let onRoad=0
 for(let i=0;i<=steps;i++){
  const height=g.at(x+i*dx*step,z+i*dz*step)
  if(height===null)return {blocked:true,at:Math.round(i*d*step*100)/100}
  if(height>0)onRoad++
 }
 const p=g.move(start,dx*4/d,dz*4/d,h)
 const moved=Math.hypot(p[0]-x,p[1]-z)
 return {blocked:false,moved:+moved.toFixed(3),h,hard:+(onRoad/(steps+1)).toFixed(2)}
}
for(const p of catalog(data)){
 const b=p.block
 if(b?.kind!=='west')continue
 const f=broadFace(b),want=walkPoint(p),start=g.nearest(want),face=b.plan[0].findIndex(([x,z],i,list)=>Math.hypot((x+list[(i+1)%list.length][0])/2-f.center[0],(z+list[(i+1)%list.length][1])/2-f.center[1])<.2)
 const look=p.look??p.point
 land[b.id]={want,start,look,face,current:family(b),check:check(start,look,Math.max(0,Math.hypot(start[0]-look[0],start[1]-look[1])-4)),near:check(start,look,.61)}
}
writeFileSync(path+'existing.json',JSON.stringify(land,null,2))
if(existsSync(path+'routes.json')){
 const routes=JSON.parse(readFileSync(path+'routes.json','utf8'))
 const out=routes.map(r=>({...r,checks:r.path.slice(1).map((a,i)=>check(r.path[i],a,r.cut&&i===r.path.length-2?r.cut:0))}))
 writeFileSync(path+'routes-checked.json',JSON.stringify(out,null,2))
 console.log('Total routes',out.length,'blocked',out.filter(r=>r.checks.some(c=>c.blocked)).map(r=>[r.name,r.checks.filter(c=>c.blocked)]))
}
