/** A matching fragment alone does not imply interchangeable geometry.
 * Count links by vertex input. Names and source indices are local to one
 * page, so comparisons between builds must use totals, not source IDs. */
export function programSummary({probe,submitted}){
  function count(rows){
    const variants=new Map(),classrooms=[]
    for(const row of rows){
      const [vertex,fragment]=row.shaders
      if(!variants.has(fragment.id))variants.set(fragment.id,new Set())
      variants.get(fragment.id).add(vertex.tinted)
      if(fragment.classroom)classrooms.push({link:row.i,triangles:row.total/3,draws:row.draws})
    }
    return {links:rows.length,unused:rows.filter(row=>!row.draws).length,
      mixedInputs:[...variants].filter(([,inputs])=>inputs.size===2).length,classrooms}
  }
  return {first:count(probe.programs.filter(r=>r.at<=submitted)),
    later:count(probe.programs.filter(r=>r.at>submitted))}
}
