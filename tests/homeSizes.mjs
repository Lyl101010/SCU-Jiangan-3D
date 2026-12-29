// Browser sizes around the breakpoints in site.css and gallery.css.
// Keep the short sweep inside the continuous framing range of the camera.
export function homeSizes(sweep=false){
  const sizes=[
    [320,900],[320,568],[360,740],[360,800],[375,667],[390,844],[400,750],[428,926],[430,932],[480,1010],
    [600,900],[660,780],[700,780],[705,750],[768,910],[768,1024],[1000,862],[1024,768],[1010,703],
    [984,656],[900,598],[840,560],[960,600],[1136,720],[1280,800],[1344,720],[1440,900],[1512,982],
    [1920,1080],[2560,1080],[720,480],[740,360],[800,360],[844,390],[926,428],[932,430],[667,375],[568,320]
  ]
  if(sweep){
    const widths=[320,360,366,390,425,480,481,520,568,600,667,700,701,720,740,768,800,844,915,945,946,1000,1040,1136,1180,1280,1366,1440,1600,1920,2048,2160,2560]
    const heights=[320,360,390,430,455,456,480,520,521,545,560,561,585,600,660,698,720,760,800,844,915,1000,1024,1080,1200,1440]
    for(const width of widths)for(const height of heights){
      if(width/height<.35||width/height>2.4)continue
      if(!sizes.some(([w,h])=>w===width&&h===height))sizes.push([width,height])
    }
  }
  return sizes
}
