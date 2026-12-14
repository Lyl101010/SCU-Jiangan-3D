from sat import *
def terrain():
 zi,xi=np.indices(nd.shape[1:])
 longitude,latitude=xfm.transform(402420+10*(xi+.5),3382340-10*(zi+.5),direction='INVERSE')
 return (longitude-103.999)*xk,(30.56-latitude)*zk
def sample():
 xx,zz=terrain()
 out={}
 for k in allK:
  g=shapes[k]; ic=sh.contains_xy(g,xx,zz)
  med=np.nanmedian(nd[:,ic],1)
  out[k]=dict(area=round(g.area,1),pixelCentres=int(ic.sum()),ndvi=np.round(med,3).tolist(),rgbSept=np.round(np.median(tci(xx[ic][None],zz[ic][None],1)[0],0)).astype(int).tolist())
  if k in ['w599535947','w599535946','e-nw-annex']:
   gc=sh.buffer(g,32).difference(sh.union_all([sh.buffer(b,6) for b in shapes.values() if b.distance(g)<40]))
   inc=sh.contains_xy(gc,xx,zz)
   out[k]['contextCount']=int(inc.sum());out[k]['contextNDVI']=np.round(np.nanmedian(nd[:,inc],1),3).tolist()
 print(json.dumps(out,ensure_ascii=False))
 Path('roof-samples.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
 print('NDVI order')
 for fn in sorted(Path('../../gis/veg_work').glob('*_red.npy')):
  v=np.load(fn)
  print(fn.name,v.shape)
if __name__=='__main__':sample()
