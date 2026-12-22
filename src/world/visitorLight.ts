/** Read the same baked light field as the walkway. Compare the intensity
 * along a facing normal with the intensity directly under the traveller:
 * a sleeve facing a nearby lamp receives more light than the other side.
 * No new lights, shadow passes or per-person texture uploads. */
export const visitorLight=/* glsl */`
vec3 walkLight(sampler2D field,vec2 groundUV,vec3 normalW,vec3 dye){
  float level=texture2D(field,groundUV).b;
  float toward=texture2D(field,groundUV+1.14*normalW.xz/vec2(3072.,-2048.)).b;
  float dome=.71+.29*normalW.y;
  float direct=max(0.,level*.56+.93*(toward-level))*max(0.,.82+normalW.y);
  return vec3(1.,.737,.467)*(.014+.63*dye)*(.33*level*dome+direct);
}
`
