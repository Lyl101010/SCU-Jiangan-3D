from initial import *
def articles():
 for item in ['1023/7631','1023/7658','1020/8613','1179/12046','1179/11861']:
  article('hq'+item[-4:],f'https://hqbzb.scu.edu.cn/info/{item}.htm')
def hq():
 for term,n in [('泵站',2),('排口',1),('污水处理',2),('中水',1),('第一实验楼',1),('污水泵',1),('东南门',1)]:search('hqbzb',term,n)
if __name__=='__main__':
 with ThreadPoolExecutor(2)as pool:list(pool.map(lambda f:f(),[articles,hq]))
