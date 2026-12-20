# 江安的黄昏与夜色

[东门夕照](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=gate&weather=dusk) · [点灯后的长桥](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=bridge&weather=night) · [图书馆夜景](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=library&weather=night)

天气菜单保留晴天、阴天、雨天和夜间，新增黄昏。黄昏时太阳接近西南地平线。云底受暖色光线照亮，高空保持蓝色。场景能在固定视角切换不同光线，日期、开灯时间和灯光强度是模拟值。含黄昏的首次发布以[进度记录](../PROGRESS.md)为准。

## 根据哪些照片判断

| 位置 | 校方图片 | 可见现象与取舍 |
|---|---|---|
| 东门 | [校门夕影](https://www.scu.edu.cn/info/1927/35569.htm) · [日间东校门](https://xcb.scu.edu.cn/info/1029/1701.htm) | 三座拱门正对景观水道。门洞里的天空偏橙，门额与柱脚很暗。保留剪影与砖缝，未给墙面增加上照投光。 |
| 图书馆 | [江安图书馆](https://www.scu.edu.cn/info/1935/35707.htm) · [光和夜雨](https://www.scu.edu.cn/info/1931/35649.htm) · [绿韵环楼，灯暖书香](https://www.scu.edu.cn/info/1927/35545.htm) | 正面左边数层阅览窗有断续光带，右边主要是上排明亮。玻璃门与竖向中缝比基座明显亮。石墙和轮廓压暗，入口照明以门厅内的透光为主。下雨的照片仅借鉴门厅和两翼的亮度关系。 |
| 长桥 | [驻足黄昏时](https://www.scu.edu.cn/info/1931/35625.htm) · [长桥](https://www.scu.edu.cn/info/1927/35607.htm) · [长桥明远湖，夕影伴夜幕](https://www.scu.edu.cn/info/2077/40310.htm) · [长桥夜归](https://www.scu.edu.cn/info/1927/35600.htm) | 从傍晚直到夜间，桥底与两幅桥面之间的水槽都更暗。灯头倾向桥内，亮区之间有暗段。按[灯杆位置](../src/model/axial.ts)估计落在两幅铺装上的暖光。 |
| 明远湖 | [蓝调时刻的明远湖畔](https://www.scu.edu.cn/info/1931/35691.htm) | 树岸下有倒影，左边图书馆和对岸启明楼的亮窗被波纹拉开。水色随天光和观察角变化。 |

照片版权属于原作者或发布机构，仅供核对。未把照片或像素贴片放进站点。另有标题为“行政楼前”的图能辨认出望江校区明德楼，已排除。江安明远楼缺少可独立验证的近景夜照，按窗格分布估计室内亮灯，未推定楼顶或立面灯带。

## 如何复查

[天气测试](../tests/weather.mjs)通过菜单依次切换晴天、黄昏、夜间、雨天、阴天，再返回晴天。每次检查同一位置、已选按钮、画面变化、完整帧、网络及浏览器错误。手工比对时只比较一张图内部的明暗次序。不同照片的拍摄时间、曝光和色调曲线均不相同。

```sh
node tests/weather.mjs light gate desktop medium
node tests/weather.mjs light bridge mobile medium
node tests/views.mjs compare library-night,bridge-night,gate-dusk,lake-dusk 1024 668 medium
```

## 2026-12-20 · 路灯下的树

[启智楼夜间步行带](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=qizhiPath&weather=night) · [水明楼前](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=shuimingFront&weather=night) · [长桥](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=bridgeWalk&weather=night)

从[道路灯](../src/model/streetFurniture.ts)、长桥、图书馆、湖边、启智楼和西园门前的模型取 275 个光源中心。保留原来坡地灯的独立照明。以 15 米查找半径从每株树下看灯，剔除穿过楼体的连线，至多取最近两盏。灯罩上方的枝叶弱化，灯下的叶片、树干按朝向和距离受光。远景按树高在树冠和低处各估两个位置，近景用顶点的实际位置。光照范围由距离进一步收窄。亮度、色温和树叶透光都是画面估计，未取得现场照度数据。遮挡按建筑平面计算，不能表现全部窗洞、连廊和树枝。

[位置检查](../tests/treeLights.ts)中 8,688 个树点有 595 个能找到至少一盏灯，71 个达到两盏。拒绝的 4 条连线经过西园 16、17、20、21 舍。光源相对位置最大编码误差约 0.086 米。每个静态实例增加 8 字节，移动绘制的 34,752 个顶点各增加 8 字节。没有新增灯光贴图请求。地面沿用三个通道合并的贴图，在启智楼分成柔和底光和每盏灯下的亮斑。灯杆、池沿与草坡也使用这一列[灯位](../src/world/labLight.ts)。

云端 Chromium 156，SwiftShader，DPR 1。六处 970 × 508 高清夜景对照包含上述三处、启智楼院口、西园八舍与水边石阶。桌面 1,024 × 668 均衡档用天气菜单从晴天切到黄昏、夜间、雨天、阴天，再回晴天。相机不动，雨天临时镜面为 352 × 230，下一次阴天已释放。390 × 844 触屏仿真流畅档从晴天到夜间后再返回晴天，两次切换前后的画面均有变化。
