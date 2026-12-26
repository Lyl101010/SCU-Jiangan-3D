from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import urlsplit,urljoin,urlencode
from concurrent.futures import ThreadPoolExecutor
import requests,json,base64,re,time
D=Path(__file__).resolve().parent
W=D/'web';W.mkdir(exist_ok=True)
def fetch(k,url,ext='html',prior=None):
 if prior and prior.is_file():return prior.read_bytes()
 if not re.match(r'https://[a-z0-9\-]+[.]scu[.]edu[.]cn/',url):raise ValueError('non public site')
 if re.search(r'(?:webvpn|sso|passport|login|token=|authserver)',url,re.I):return b''
 out=W/f'{k}.{ext}'
 if out.exists():return out.read_bytes()
 try:
  time.sleep(.7)
  r=requests.get(url,timeout=13,allow_redirects=False)
  if r.status_code!=200:
   print(k,r.status_code,'redirect',r.headers.get('location','').split('?')[0][:76],flush=True);return b''
  if ext=='html' and ('用户登录' in r.text[:260] or 'name="password"' in r.text[:280] or '登录认证' in r.text[:300]):return b''
  out.write_bytes(r.content)
  with (D/'sources.tsv').open('a')as f:print(k,url,len(r.content),sep='\t',file=f)
  return r.content
 except Exception as e:print(k,type(e).__name__,flush=True);return b''
def val(t):return re.sub(r'\s+','',t.get_text(strip=True))if t else ''
def home(host):
 data=fetch(host,f'https://{host}.scu.edu.cn/')
 if not data:return
 s=BeautifulSoup(data,'lxml')
 print(host,val(s.title),len(data),[(a.get('action','').split('?')[0],[(b.get('name'),b.get('value','')[:30])for b in a.select('input')if b.get('name','') in ('wbtreeid','_lucenesearchtype','searchScope')])for a in s.select('form')][:3],flush=True)
 print(host,[(val(a)[:15],a['href'].split('?')[0][:70])for a in s.select('a[href]')if re.search('消防|学生|新闻|图片|校园|社区|公寓|宿舍|风光|安全教育|学院风采|后勤|录取|快讯|毕业|活动|园区',val(a)[:25])][:10],flush=True)
if __name__=='__main__':
 import sys
 with ThreadPoolExecutor(2)as pool:list(pool.map(home,sys.argv[1:]))
