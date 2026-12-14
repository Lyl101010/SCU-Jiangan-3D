from geo import *
from shapely import LineString as Line,Point as P
from shapely.ops import nearest_points
plans={
 1:('E','w484351219',[-67.48,69.74],[-83,70.7]),
 3:('E','w484351215',[106.2,70.7],[96,72]),
 4:('W','w484351215',[140.9,71.4],[152,72]),
 5:('W','w484351215',[138.91,-.88],[151.2,-.3]),
 8:('W','w484351211',[60.6,-29.9],[72.3,-30.2]),
 9:('W','w604500132',[141.4,-76],[154.8,-75.45]),
 10:('E','w599573409',[-35.1,-198.4],[-49.64,-198.2]),
 11:('W','w599573409',[-6.67,-181.04],[4.3,-181.2]),
 12:('W','w604500132',[88.2,-229.51],[104,-229.4]),
 13:('W','w599571307',[167.9,-310.8],[181,-311.28]),
 14:('E','w599571307',[144.0,-326.6],[132,-326.54]),
 15:('E','w604500132',[54.6,-290.4],[39.2,-291.6]),
 16:('E','w599562716',[21.64,-422.7],[7.2,-423.4]),
 17:('E','w859542689',[-75.65,-425.64],[-91.5,-426]),
 18:('E','w599573409',[-40.3,-335.38],[-58,-335.54]),
 19:('E','w599573409',[-43.2,-261.3],[-60,-261.5]),
 20:('E','w859542689',[-70,-528.73],[-85,-529.35]),
 21:('E','w859542689',[-67.4,-627.5],[-81,-628.2]),
 22:('W','w859542689',[-13.34,-528.6],[-1,-528.5]),
}
pile=sh.union_all([Polygon(b) for b in site['buildings'] if b['center'][0]<-420 and b['center'][1]>-240])
growth=sh.MultiPoint([(x,z) for x,z,_,_ in trees if x<-430 and z>-240]); treePoints=[(x,z,h,j) for x,z,h,j in trees if x<-430 and z>-240]
major={way['id']:Line(way['path']) for way in site['ways'] if len(way['path'])>1}
def nearestAtV(path,g):
 u,v=g
 p=Line([globe([u-70,v]),globe([u+70,v])]).intersection(path)
 if not p.is_empty:
  p=nearest_points(p,P(globe(g)))[0]
 else:p=nearest_points(path,P(globe(g)))[0]
 return clean(pt(p))
def close(line):
 return round(pile.distance(line),2),round(growth.distance(line),2)
def clearance(p):return close(Line(p))
def use(n,side,id,g,t):
 road=major[id];gate=clean(globe(g));inside=clean(globe(t));center=clean(pt(centers[n]));launch=nearestAtV(road,g)
 path=[launch,gate,inside,center];line=Line(path)
 print(n,'walk',clean(calc(launch)),'gate',g,'dist',round(math.dist(gate,launch),1),'clear',clearance(path[:3]),'court',clearance(path[2:]), 'nearest', clean(calc(nearest_points(line,growth)[1])))
 return {'name':'gate'+str(n),'n':n,'side':side,'road':id,'walk':launch,'look':gate,'inside':inside,'center':center,'path':path,'clearance':clearance(path),'width':2.8}
def sites():return [use(n,*plan) for n,plan in plans.items()]
if __name__=='__main__':
 ga=sites()
 Path('routes.json').write_text(json.dumps(ga,ensure_ascii=False,indent=2))
