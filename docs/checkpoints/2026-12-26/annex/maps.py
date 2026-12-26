from chart import *
ref=np.array(B['w604461378']['plan'][0])
def design(X):
 X=np.array(X);return np.c_[X,X[:,0]*0+1]
def fit(world,marks,label=''):
 X=design(world);P=np.array(marks)
 H=np.linalg.lstsq(X,P,rcond=None)[0]
 Q=X@H;err=np.linalg.norm(Q-P,axis=1)
 print(label,'matrix',np.round(H,3),'rms',round(np.sqrt((err@err)/len(err)),2),'err',err.round(1))
 def ipx(xs):return (np.array(xs)-H[-1])@np.linalg.inv(H[:2])
 def pix(xz):return design(xz)@H
 return ipx,pix
def report(W,P,blocks):
 ipx,pix=fit(W,P)
 for k in targets:
  q=np.array(B[k]['plan'][0]);print(k,'project',pix(np.array([B[k]['center']])).round(1),pix(q).round(1).flatten())
 for block in blocks:
  p=sh.Polygon(ipx(block))
  print('block',np.array(p.centroid.coords).round(1),'uv',uv(p.centroid.coords[0]).round(1),round(p.area),[(round(p.distance(R[k]),1),round(p.intersection(R[k]).area))for k in targets])
old={0:[46,390],1:[59,408],2:[41,421],3:[63,445],4:[243,301],8:[139,488],9:[165,518],11:[536,250],12:[563,231],13:[566,235],14:[586,221],15:[518,125],16:[468,161],17:[510,214],22:[348,325],34:[505,110],35:[476,70]}
blocks=[[[484,417],[518,392],[553,440],[520,465]],[[532,381],[570,352],[606,400],[569,428]]]
if __name__=='__main__':
 report(ref[list(old)],list(old.values()),blocks)
