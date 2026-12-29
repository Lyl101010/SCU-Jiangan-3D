/** Compare the actual GLSL against independent 3D intersections. No
 * network, application state or time-dependent image thresholds. */
import assert from 'node:assert/strict'
import {Box3,Ray,Vector3} from 'three'
import {build} from 'esbuild'
import {open} from './browser.mjs'

const program=await build({stdin:{contents:`
  export {underBridge} from './src/world/underBridge'
  export {daylight,sunrise,westSun,sundown} from './src/world/twilight'
  export {bridgeSlab,bridgeSill,bridgeYaw,bridgeLinks,crossingHalfSpan} from './src/model/axialPlan'
  export {lakeLevel} from './src/core/elevation'
`,resolveDir:process.cwd(),loader:'ts'},platform:'node',bundle:true,write:false,format:'esm'})
const {underBridge,daylight,sunrise,westSun,sundown,bridgeSlab,bridgeSill,bridgeYaw,bridgeLinks,
  crossingHalfSpan,lakeLevel}=await import('data:text/javascript;base64,'+Buffer.from(program.outputFiles[0].contents).toString('base64'))
const {start,inner,outer,thickness}=bridgeSlab
const box=(a,b,c,d)=>new Box3(new Vector3(a,bridgeSill-thickness,c),new Vector3(b,bridgeSill,d))
const pieces=[box(start,0,inner,outer),box(start,0,-outer,-inner),
  ...bridgeLinks.map(x=>box(x-crossingHalfSpan,x+crossingHalfSpan,-inner,inner))]
const width=1120,height=196
const {page,browser,errors}=await open({width,height})
const views=[daylight,sunrise,westSun,sundown,new Vector3(0,1,0),new Vector3(-.31,.09,.88).normalize(),
  new Vector3(-1,.046,.03).normalize(),new Vector3(.12,.056,-1).normalize(),
  new Vector3(.11,.52,1).normalize(),new Vector3(.11,.52,-1).normalize()]
try{
  const masks=await page.evaluate(({shader,vectors,width,height})=>{
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    const g=canvas.getContext('webgl2',{antialias:false})
    const p=g.createProgram()
    function compile(type,source){
      const s=g.createShader(type)
      g.shaderSource(s,source)
      g.compileShader(s)
      if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
      g.attachShader(p,s)
    }
    compile(g.VERTEX_SHADER,`#version 300 es
      void main(){
        gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
      }`)
    compile(g.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      uniform vec3 beam;
      out vec4 mask;
      ${shader}
      void main(){
        vec2 uv=vec2(-455.471,-34.637)+gl_FragCoord.xy*vec2(.46,.36);
        vec2 p=vec2(-121.7,184.3)+vec2(uv.x+uv.y*.25,uv.y-uv.x*.25)/sqrt(1.0625);
        vec3 at=vec3(p.x,-2.1,p.y);
        vec3 view=beam*vec3(-1.,1.,-1.);
        vec2 cover=deckCover(at,view,beam,75.);
        vec2 pool=deckCover(vec3(p.x,-.6,p.y),view,beam,75.);
        vec2 other=bridgeShelter(vec3(p.x,-.6,p.y));
        vec2 lip=bridgeLip(at,view);
        vec2 dry=bridgeLip(vec3(p.x,-.6,p.y),view);
        vec2 low=bridgeLip(at,vec3(view.x,.04,view.z));
        // Reserve the upper quarter of alpha for the pool guard.
        float spill=max(max(pool.x,pool.y),max(other.x,max(dry.x,dry.y)));
        spill=max(spill,max(low.x,low.y));
        mask=vec4(cover,bridgeShelter(at).x,spill>0.?1.:.75*lip.x);
      }`)
    g.linkProgram(p)
    if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
    g.useProgram(p)
    g.disable(g.DITHER)
    const out=new Uint8Array(width*height*4),beam=g.getUniformLocation(p,'beam')
    return vectors.map(v=>{
      g.uniform3fv(beam,v)
      g.drawArrays(g.TRIANGLES,0,3)
      g.readPixels(0,0,width,height,g.RGBA,g.UNSIGNED_BYTE,out)
      if(g.getError())throw Error('WebGL readback error')
      const result=new Uint8Array(width*height)
      for(let i=0;i<result.length;i++){
        const j=i*4
        if(out[j+3]>193)throw Error('bridge leaked onto a pool or into the horizon')
        result[i]=+(out[j]>=128)+2*(out[j+1]>=128)+4*(out[j+2]>0)+8*(out[j+2]===255)
          +16*(out[j+3]>0)+32*(out[j+3]>=96)
      }
      return btoa(Array.from({length:height},(_,i)=>String.fromCharCode(...result.subarray(i*width,(i+1)*width))).join(''))
    })
  },{shader:underBridge,vectors:views.map(v=>v.toArray()),width,height})
  let total=0,hits=0,mismatches=0
  const banks=[0,0]
  const yAxis=new Vector3(0,1,0)
  for(const [i,beam] of views.entries()){
    const sample=Buffer.from(masks[i],'base64')
    const ray=new Ray(new Vector3(),new Vector3(...beam.toArray()).applyAxisAngle(yAxis,-bridgeYaw))
    let miss=0
    for(let j=0;j<sample.length;j++){
      ray.origin.set(-455.471+(j%width+.5)*.46,lakeLevel,-34.637+(Math.floor(j/width)+.5)*.36)
      const hit=pieces.some(part=>ray.intersectsBox(part))
      // The breeze is damped throughout the centre slot, except for
      // its ends. Never affect the lake beyond the outer face.
      const {x,z}=ray.origin
      if(x>=start+2&&x<=-2&&Math.abs(z)<=inner)
        assert.ok(sample[j]&8,'open lake wind between the twin spans')
      if(x<start-4||x>4||Math.abs(z)>=outer)
        assert.equal(sample[j]&4,0,'shelter outside the structure')
      // A camera outside the bridge sees less sky at the near edge.
      // Exclude the opposite bank, steep overhead and grazing views.
      const gap=Math.abs(z)-outer
      const slope=-Math.sign(z)*ray.direction.z/Math.max(.02,ray.direction.y)
      if(x<=start-1.5||x>=1.5||gap<=-2.3||gap>=(bridgeSill-lakeLevel)*1.35+4.11||
          slope<=.03||ray.direction.y<=.044){
        assert.equal(sample[j]&16,0,'sky occluded beyond bridge edge')
      }
      if(x>start+1.2&&x< -1.2&&gap>=0&&gap<.7&&slope>.35&&ray.direction.y>.2){
        assert.ok(sample[j]&32,'missing near-edge shelter')
        banks[+(z>0)]++
      }
      if((sample[j]&3)!==3*hit){
        // Only an actual contact within the rounding band is ambiguous.
        // Validate this in 3D, independently of the shader's smooth edge.
        assert.ok(pieces.some(b=>ray.intersectsBox(b.clone().expandByScalar(.0002)))&&
          !pieces.some(b=>ray.intersectsBox(b.clone().expandByScalar(-.0002))),
          'bad water visibility at '+[i,...ray.origin.toArray(),hit,sample[j]])
        miss++
      }
      if(hit)hits++
    }
    total+=sample.length
    mismatches+=miss
    assert.ok(miss<=1,'roundoff at too many edge points for beam '+i)
  }
  assert.ok(banks.every(n=>n>1000),'both banks sampled')
  assert.deepEqual(errors,[])
  console.log('Slab rays',total,'hits',hits,'edge mismatches',mismatches,'near bank samples',banks,'checked sunlight, mirrored view, channel shelter and pool exclusion')
}finally{await browser.close()}
