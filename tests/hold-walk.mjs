import assert from 'node:assert/strict'

/** Pause the application loop for a screenshot, without changing input or
 * the camera. A key-up advances the controller to the event timestamp. If
 * this moved the eye, the last submitted image predates the camera pose. */
export async function holdWalkFrame(page,full){
  let held
  await page.keyboard.down('w')
  try{
    const sample=await page.waitForFunction(start=>{
      const m=window.__metrics()
      if(!m.fast||m.frames<=start.frames||Math.hypot(m.camera[0]-start.x,m.camera[2]-start.z)<.08)return false
      document.body.dataset.ready='probe'
      return {frames:m.frames,eye:m.camera}
    },{frames:full.frames,x:full.camera[0],z:full.camera[2]})
    held=await sample.jsonValue()
    await sample.dispose()
  }finally{await page.keyboard.up('w')}
  const result=await page.evaluate(async held=>{
    const delta=Math.hypot(...window.__metrics().camera.map((n,i)=>n-held.eye[i]))
    if(delta>1e-7){
      document.body.dataset.ready='campus'
      await new Promise((resolve,reject)=>{
        let retries=0
        const submitted=()=>{
          if(++retries>12)return reject(Error('No frame after releasing W'))
          if(window.__metrics().frames===held.frames)return requestAnimationFrame(submitted)
          document.body.dataset.ready='probe'
          resolve()
        }
        requestAnimationFrame(submitted)
      })
    }
    // Let the compositor present this frame. Navigation stays paused.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const m=window.__metrics()
    return {delta,frames:m.frames,fast:m.fast,scale:m.scale}
  },held)
  console.log('Key-up travel (m), submitted frames',+result.delta.toFixed(5),held.frames,result.frames)
  assert.equal(result.frames,held.frames+Number(result.delta>1e-7))
  assert.ok(result.fast&&result.scale<1,'expected the submitted moving image')
}

export function checkWalkPose(a,b){
  // Allow less than one micrometre of vertical smoothing on a kerb.
  for(const k of ['camera','focus']){
    assert.equal(a[k][0],b[k][0],k+' X changed')
    assert.equal(a[k][2],b[k][2],k+' Z changed')
    assert.ok(Math.abs(a[k][1]-b[k][1])<1e-6,k+' height changed')
  }
  for(const k of ['heading','fov','shift','roll'])assert.deepEqual(a[k],b[k],k+' changed')
}
