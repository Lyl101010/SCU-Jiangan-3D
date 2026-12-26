from public import *
def search(site,q,pages=1):
 k=base64.b64encode(q.encode()).decode()
 loc={'bwc':'search','xgb':'search_list','jcp':'searchRsultPage','sjc':'ssjgy','cwrh':'ssjg','xcb':'ssjgy','www':'ssjg','hqbzb':'search'}.get(site,'search')
 tree=1356 if site=='www' else 1001
 scope=1 if site in ['www','hqbzb','acem','cpse']else 0
 url=f'https://{site}.scu.edu.cn/{loc}.jsp?'+urlencode({'wbtreeid':tree,'lucenenewssearchkey':k,'_lucenesearchtype':1,'searchScope':scope,'showkeycode':q})
 if site=='yz':url='https://yz.scu.edu.cn/zsxx/search?'+urlencode({'s':q})
 for ii in range(1,pages+1):
  code=f'{site}-{q}-{ii}'
  html=fetch(code,url)
  if not html:return
  s=BeautifulSoup(html,'lxml')
  nxt=None;rows={}
  for a in s.select('a[href]'):
   u=urljoin(url,a['href'])
   if '下一页' in val(a)and u.startswith(f'https://{site}.scu.edu.cn/')and 'currentnum' in u:nxt=u
   if re.search(r'/info/\d+/\d+\.htm|/zsxx/news/',u):
    row=a.find_parent('tr')
    rows[u.split('?')[0]]=[val(a),val(row.find_next_sibling('tr'))if row else '']
  (W/f'{code}.json').write_text(json.dumps(rows,ensure_ascii=False))
  print(code,len(rows),bool(nxt),[k[:23]for k,v in list(rows.values())[:7]],flush=True)
  if not nxt or nxt==url:break
  url=nxt
def byhost(task):
 site,terms=task
 for term in terms:search(site,*term)
def run(jobs):
 with ThreadPoolExecutor(2)as pool:list(pool.map(byhost,jobs.items()))
if __name__=='__main__':
 run({'bwc':[('东园',3),('东苑',1),('江安研究生宿舍',1),('江安校区消防',2)],
      'xgb':[('东园',3),('东苑',2),('东园宿舍',1),('江安校区研究生',1)],
      'xcb':[('东园',2),('东苑',1),('江安学生公寓',1)],
      'yz':[('江安东园',1),('研究生住宿',1)]})
