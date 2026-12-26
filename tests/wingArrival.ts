import assert from 'node:assert/strict'
import * as T from 'three'
import type {Building,Point} from '../src/core/types'
import {wingArrival} from '../src/model/wings'
import {inside} from '../src/core/geometry'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'

export function checkArrival(root:T.Group,b:Building,walls:OrbitWalls,ground:Ground){
  const {q,p,k,link,posts,treads}=wingArrival(b)
  const ray=new T.Raycaster(undefined,undefined,0,1.4)
  const top=(xy:Point)=>{
    ray.set(new T.Vector3(xy[0],1.18,xy[1]),new T.Vector3(0,-1,0))
    return ray.intersectObjects(root.children,false)[0]?.point.y??-1
  }
  let samples=0,margin=2
  // From the centre of each landing, cast towards the pillars on
  // each side. Check the concrete/metal and the retained walkway.
  for(const {x,d,r} of posts){
    const foot=q(x,d)
    assert.equal(ground.at(...foot),null)
    assert.ok(inside(foot,treads[3].shape))
    for(const y of [1.74,4.24,7.34]){
      const center=new T.Vector3(...p(-.29,y,d))
      const pt=new T.Vector3(...p(x,y,d))
      const dist=center.distanceTo(pt)
      ray.far=dist+.02
      ray.set(center,pt.clone().sub(center).normalize())
      const side=ray.intersectObjects(root.children,false)[0]
      assert.ok(side&&Math.abs(dist-side.distance-r)<.026,'shaft radius '+[k,d,x,dist,side?.distance,r])
      assert.ok(!walls.clear(p(x,y,d)))
      if(d>.8)assert.ok(walls.clear(p(-.29,y,d)))
      margin=Math.min(margin,side.distance)
      samples++
    }
    // Sample the actual slanted slab, rather than extending a rectangle
    // normal to A. Every bearing circle must be under the bridge.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      const dx=x+r*Math.cos(a),dz=d+r*Math.sin(a)
      assert.ok(inside(q(dx,dz),link.strip(1.76,-.12)),k+' shaft leaves slab '+[x,d])
    }
  }
  ray.far=1.4
  for(const x of [-.37,-.11,.137]){
    for(let i=0;i<4;i++){
      const {near,far}=treads[i]
      const goal=.07+(i+1)*((k==='B'?.643:.704)-.07)/4
      for(let j=0;j<13;j++){
        const z=near+(far-near)*(j+.5)/13
        if(z<.57)continue
        const pt=q(x,z)
        assert.ok(Math.abs(top(pt)-goal)<.007,'floor geometry '+[k,x,z,top(pt),goal])
        assert.equal(ground.at(...pt),goal,'floor collision '+[k,x,z])
        samples++
      }
    }
    const a=q(x,3.42),b=q(x,.624)
    for(const [s,t] of [[a,b],[b,a]]){
      const [u,v]=ground.move(s,t[0]-s[0],t[1]-s[1])
      assert.ok(Math.hypot(t[0]-u,t[1]-v)<.003,'climb '+[k,x,u,v])
    }
    assert.equal(ground.at(...q(x,.3)),null)
  }
  console.log('Arrival',k,samples,'height and pier checks, min centre to post',margin.toFixed(2))
}
