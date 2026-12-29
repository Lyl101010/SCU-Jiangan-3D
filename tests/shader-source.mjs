import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {compactShaders} from '../scripts/shader-source.mjs'
import {independentInput} from './motion-guards.mjs'

// Compare the same branch used in the browser test before and after
// production processing, including a checkout with Windows newlines.
const motionPath='src/world/motion.ts'
const motion=readFileSync(motionPath,'utf8')
for(const source of [motion,compactShaders(motion,motionPath)]){
  for(const separator of ['\n','\r\n']){
    const program=source.replace(/\r?\n/g,separator)
    const test=independentInput(program)
    assert.doesNotMatch(test,/if\(instanceColor\.r>=0\.\)|defined\(USE_INSTANCING_COLOR\)/)
    assert.match(test,/p=instanceMatrix\*p;/)
    assert.match(test,/tint\*=instanceColor;/)
    assert.throws(()=>independentInput(test),/found 0/)
    assert.throws(()=>independentInput(program.replace('defined(USE_INSTANCING_COLOR)','defined(OTHER)')),/found 1/)
  }
}

// Literal text, JS inserted at a line boundary, replacement sentinels,
// comments used by tools, macro continuations and licence notices.
const sample=[
  'const original=`', '  // This stays intact.', '  float n;', '`',
  'const program=/* glsl */`',
  '  // A short description.',
  '  // Copyright 2026 the author',
  '  // GROUND_CONTACT',
  '  #ifdef USE_COLOR',
  '  float n = ${format(`  // Inside an expression.`)}  ; // in line',
  '  #endif',
  '`',
  'const multiline=/* glsl */`', '  /*', ' // Text with several words */','  float h;', '`',
  'const directive=/* glsl */`','  #define LIGHT \\', '    vec3(1.)','`'
]
for(const separator of ['\n','\r\n']){
  const source=sample.join(separator)
  const result=compactShaders(source,'sample.ts')
  const expected=[...sample]
  expected[5]=''
  for(const i of [6,7,8,10])expected[i]=expected[i].trimStart()
  assert.equal(result,expected.join(separator))
  assert.equal(compactShaders(source,'sample.js'),source)
}

// Check every project template. A complete line can only lose leading
// indentation or be an emptied full-line comment. Check insertion
// markers independently of any individual material.
let changed=0
for(const dir of ['src/world','src/model']){
  for(const name of readdirSync(dir).filter(f=>f.endsWith('.ts'))){
    const path=dir+'/'+name
    const before=readFileSync(path,'utf8')
    const after=compactShaders(before,path)
    if(before===after)continue
    changed++
    const a=before.split('\n'),b=after.split('\n')
    assert.equal(a.length,b.length,path)
    for(let i=0;i<a.length;i++){
      if(a[i]===b[i]||a[i].trimStart()===b[i].trimStart())continue
      const at=path+' line '+(i+1)
      assert.equal(b[i].trim(),'',at)
      assert.match(a[i],/^\s*\/\//,at)
      assert.doesNotMatch(a[i],/^\s*\/\/\s*\w+\s*$|copyright|licen[sc]e|spdx|@preserve|\$\{/i,at)
    }
    assert.equal(compactShaders(after,path),after,path)
  }
}
assert.ok(changed>0)
console.log('Shader source checks passed for',changed,'compacted modules')
