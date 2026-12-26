from initial import *
def articles():
 for item in ['1023/6203','1023/6666','1025/3716','1020/7457','1025/3198']:
  article('hq'+item.split('/')[1],f'https://hqbzb.scu.edu.cn/info/{item}.htm')
def q():
 for term in ['雨污','排污','中水站','启智','川大路','实验楼','动力中心','泵房','第二实验楼','东区污水']:
  search('hqbzb',term,1)
if __name__=='__main__':
 with ThreadPoolExecutor(2)as pool:list(pool.map(lambda f:f(),[articles,q]))
