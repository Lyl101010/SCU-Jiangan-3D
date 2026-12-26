from initial import *
for name in ('hq7457','hq8613'):
 page=BeautifulSoup((W/f'{name}.html').read_bytes(),'lxml')
 for i,im in enumerate(page.select('.v_news_content img[src]')):
  url=urljoin('https://hqbzb.scu.edu.cn/',im['src'])
  if url.startswith('https://hqbzb.scu.edu.cn/__local/'):
   size=url.split('_')[-1].split('.')[0]
   try:
    if int(size,16)>2600000:continue
   except:pass
   print(name,i,len(fetch(f'{name}-{i}',url,'img')),flush=True)
