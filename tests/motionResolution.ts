import assert from 'node:assert/strict'
import {MotionResolution} from '../src/world/motionResolution'

export function checkMotionResolution(){
  const motion=new MotionResolution()
  let t=0,current=1
  function frame(ms:number,active=true,moving=true){
    t+=ms*.001
    current=motion.before(active,moving,current)
    if(active&&moving)motion.submitted(t)
    return current
  }
  function run(ms:number,n:number){
    for(let i=0;i<n;i++)frame(ms)
    return current
  }
  // The first interval includes the cost of bringing an unseen scene in.
  // A single later hitch, or two missed frames, cannot force a resize.
  frame(16);frame(1600)
  for(const ms of [500,50,16,16,16,16,16,720])assert.equal(frame(ms),1)
  for(const ms of [8,16,33.33])assert.equal(run(ms,96),1)
  for(const ms of [50,150,499,501,850,1800]){
    motion.reset()
    // Two warm-up submissions, then four gaps per decision. The target
    // only takes effect on the next moving frame.
    assert.equal(run(ms,6),1)
    assert.equal(run(ms,4),.87)
    assert.equal(run(ms,4),.74)
    assert.equal(run(ms,36),.61)
    assert.equal(run(33.33,24),.61)
    assert.equal(run(16.67,24),.61)
    assert.equal(run(16.67,24),.74)
    assert.equal(run(16.67,24),.87)
    assert.equal(frame(16.67),1)
  }
  motion.reset()
  run(80,6)
  // A lower level was selected, but no motion follows. A callback with
  // no change in pose must not trigger an extra canvas allocation.
  for(let i=0;i<15;i++)assert.equal(frame(16,true,false),1)
  assert.equal(frame(30,false,false),1)
  assert.equal(frame(16),1)
  for(let i=0;i<90;i++){
    frame(16,true,false)
    assert.equal(frame(65),1)
  }
  motion.reset()
  assert.equal(run(150,17),.61)
  // Tab change, quality switch, resize and a fresh preset restart at full
  // resolution without carrying any old samples into the new gesture.
  motion.reset()
  assert.equal(frame(30000),1)
  assert.equal(run(16,48),1)
  assert.equal(run(150,17),.61)
  assert.equal(frame(15,true,false),.61)
  assert.equal(frame(280,false,false),1)
  assert.equal(frame(16),1)
  console.log('Hardware motion resolution, submission gaps and recovery passed')
}
