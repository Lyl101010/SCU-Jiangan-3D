import assert from 'node:assert/strict'
import * as T from 'three'
import type {Building,Point} from '../src/core/types'
import {views} from '../src/core/views'
import {wingArrival} from '../src/model/wings'
import {inside} from '../src/core/geometry'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'

export function checkArrival(root:T.Group,b:Building,walls:OrbitWalls,ground:Ground){
  const {q,p,k,link,posts,treads,shoe}=wingArrival(b)
  const ray=new T.Raycaster(undefined,undefined,0,1.4)
  const top=(xy:Point)=>{
    ray.set(new T.Vector3(xy[0],1.18,xy[1]),new T.Vector3(0,-1,0))
    return ray.intersectObjects(root.children,false)[0]?.point.y??-1
  }
  if(k==='D'){
    assert.ok(shoe&&!posts.length&&!treads.length)
    // No wall or elevated floor should be left at the former post feet.
    let clear=0,unobstructed=0
    for(let i=0;i<=16;i++)for(let j=0;j<=12;j++){
      const x=-2.32+i*.257,d=.65+j*.173
      const xy=q(x,d),h=ground.at(...xy)
      assert.ok(h!==null&&h<.121,'D ground '+[x,d,h])
      assert.ok(walls.clear(p(x,1.62,d)),'D ghost pier '+[x,d])
      assert.ok(top(xy)<.121,'D raised floor '+[x,d])
      clear++
    }
    // The shoe has geometry below the soffit, with clear ground below.
    ray.far=10
    for(const x of [-.89,1.12]){
      const base=new T.Vector3(...p(x,.12,.281))
      ray.set(base,new T.Vector3(0,1,0))
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit&&Math.abs(hit.point.y-shoe.low)<.003,'missing D bearing '+x)
      assert.ok(!walls.clear(p(x,shoe.low+.06,.281)))
    }
    const {eye,aim,fov,roll}=views.wingAutumn
    const camera=new T.PerspectiveCamera(fov,1024/731,.1,5000)
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.rotateZ(T.MathUtils.degToRad(roll??0))
    camera.updateMatrixWorld()
    ray.far=39
    for(let x=804;x<1024;x+=4)for(let y=16;y<=730;y+=14){
      ray.setFromCamera(new T.Vector2(2*x/1024-1,1-2*y/731),camera)
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(!hit,'D blocks windows '+[x,y,hit?.object.name])
      unobstructed++
    }
    console.log('Arrival D',clear,'clear samples',unobstructed,'unobstructed window rays')
    return
  }
  assert.ok(!shoe&&posts.length===4&&treads.length===4)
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
