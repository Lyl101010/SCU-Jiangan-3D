// The two independent-input guards surround the ordinary instance
// transform. Production templates may be flush left. Never compare a
// shader with itself or with one missing only half of the guard.
export function independentInput(code){
  let count=0
  const unpaired=code.replace(/^[ \t]*#if defined\(USE_INSTANCING_COLOR\)[^\r\n]*\r?\n(?:[^#\r\n]*\r?\n)*^[ \t]*#endif\r?\n/gm,()=>{
    count++
    return ''
  })
  if(count!==2)throw Error('Expected two input guards, found '+count)
  return unpaired
}

/** Restore the old single shader for an A/B comparison on the same GL
 * context. Both shaders use identical lights, temperatures and materials.
 * Match the source before or after the project's GLSL whitespace pass. */
export function combinedTeaching(source){
  const merged=source
    .replace(/#ifndef TEACHING_SOLID\s*(float classroomShiftAt[\s\S]*?return initial;\s*})\s*#endif/,'$1')
    .replace(/#ifndef TEACHING_SOLID\s*(if\(surface>1\.5\)\s*\{[\s\S]*?#endif\s*}\s*)#endif/,'$1')
    .replace(/#elif defined\(TEACHING_SOLID\)\s*const float surface=1\.;\s*/,'')
    .replace(/#ifdef TEACHING_SOLID\s*uniform bool schoolWall;\s*#elif defined\(TEACHING_GLASS\)\s*const bool schoolWall=false;/,
      '#ifdef TEACHING_GLASS\nuniform bool schoolWall;')
    .replace(/}\s*rgb=classroomLight\((rgb,teachingPoint\(surfacePos\),[^;]+,)step\(1\.5,surface\),!schoolWall\);/,
      (_,args)=>'rgb=classroomLight('+args+'0.,false);\n}else rgb=classroomLight('+args+'step(1.5,surface),true);')
  if(merged.includes('TEACHING_SOLID')||!merged.includes('uniform bool schoolWall;')||
    !merged.includes('uniform float surface;')||merged.split('rgb=classroomLight(').length!==3)
    throw Error('Did not restore the combined teaching shader')
  return merged
}
