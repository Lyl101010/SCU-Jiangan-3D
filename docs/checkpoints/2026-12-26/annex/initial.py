from query import *
def article(name,url,old=None,photos=False):
 raw=fetch(name,url,prior=old)
 if not raw:return
 soup=BeautifulSoup(raw,'lxml')
 body=soup.select_one('.v_news_content') or soup.select_one('[id*=vsb_content]') or soup
 imgs=list(dict.fromkeys([urljoin(url,t['src'])for t in body.select('img[src]')if '__local/'in t['src']]))
 print(name,'title',val(soup.title)[:32],len(imgs),'photos',flush=True)
 lines=body.get_text('\n',strip=True)
 (W/f'{name}.txt').write_text(lines)
 for a in body.select('a[href]'):
  if any(k in a['href']for k in ('download','.pdf','.doc','.zip')):print('attached',name,val(a)[:55],flush=True)
 if photos:
  for i,u in enumerate(imgs):
   if urlsplit(u).hostname==urlsplit(url).hostname:fetch(f'{name}-{i}',u,'img')
if __name__=='__main__':
 orig=Path('../survey574/artifacts/east-outside/web')
 article('bwc2766','https://bwc.scu.edu.cn/info/1015/2766.htm',orig/'bwc2766.html',True)
 article('www25536','https://www.scu.edu.cn/info/1207/25536.htm',None,True)
 run({'hqbzb':[('污水处理站',2),('污水',2),('启智楼',1),('江安污水',1)],'jcp':[('污水处理',2),('污水站',1),('启智楼',1)],'acem':[('污水处理站',1),('污水站',1)],'bwc':[('污水',1)]})
