// Daylight sliding down the two narrow end panes of a Qiming bridge.
// The real metal frame, door leaves, lamp, rail and opposite pane remain
// visible through each side, including with the eye below the bridge.
export const linkPane=/* glsl */`
  vec3 ray=normalize(vCampusPos-cameraPosition);
  vec3 face=inverseTransformDirection(normal,viewMatrix);
  vec3 glance=reflect(ray,face);
  float edge=pow(1.-clamp(dot(-ray,face),0.,1.),3.);
  float overhead=smoothstep(-.12,.32,glance.y);
  float cloudsHere=texture2D(linkNoise,glance.xz/(.74+abs(glance.y))*.085).g;
  vec3 sky=mix(vec3(.087,.316,.52),vec3(.337,.663,.829),overhead);
  sky=mix(sky,vec3(.374,.504,.569),clouds*.91);
  sky*=.76+cloudsHere*.52;
  float warm=max(max(twilight,dawn),golden);
  sky=mix(sky,sky*vec3(1.42,.718,.453),warm);
  float sunward=pow(max(0.,dot(glance,sun)),36.);
  sky+=vec3(1.03,.86,.632)*sunward*(1.-clouds);
  vec3 beam=outgoingLight*(.23+.32*edge);
  outgoingLight=beam+sky*(.62+.25*edge)*mix(vec3(1.),vec3(.083,.116,.163),night);
  diffuseColor.a=clamp(.591+.302*edge+.093*rain-.23*night,.31,.98);
`
