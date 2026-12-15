# 明远湖水面、南门水池与路灯

## 哪些有资料依据

- [校方校工会全景](https://www.scu.edu.cn/info/1935/35780.htm)、[蓝调时刻](https://www.scu.edu.cn/info/1876/37519.htm)、[湖景](https://www.scu.edu.cn/info/2077/40421.htm)和[临湖一侧的图书馆](https://xcb.scu.edu.cn/info/1029/1703.htm)用于比较岸边的树丛、水面远近色差与倒影。[湖岸说明](SHORE.md)列出地形和平台依据。
- [学校可视化位置服务平台](https://gis.scu.edu.cn/)的「南大门广场」能看到水池红棕色边沿和浅色广场。池面来自 [OpenStreetMap way 604463312](https://www.openstreetmap.org/way/604463312)，属性为喷泉。参照图不能证明喷泉运行时的高度、喷水位置与时段。现场布置和开关状态未知。[查看水景示意](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604463312)。
- [长桥白天照片](https://xcb.scu.edu.cn/info/1029/1700.htm)可见两列银色立杆和向桥面内侧倾斜的灯头。间隔根据照片近端的相对比例估计。其余道路灯杆和灯光强度以街道宽度、朝向和夜间可读性为依据，不能用于照度测量或判断实际开放情况。

## 场景处理

[水面](../src/world/water.ts)按[局部高度](../src/core/elevation.ts)分组。明远湖、相接的长水道与西侧河段共三个面采用 [−2.10 米](SHORE.md#湖岸和桥下净空复核)。另十二个水面包括喷泉池，保留 −0.60 米。临近岸边以该组为镜像平面。远离两组时，按到各组的平面距离在两种标高间平滑过渡。当两个面同时可见，次要水面只保证远方天空方向正确，近处物体的倒影位置会有偏差。校外背景简化层仍为地表色块，边缘可能有高差。主画面绘制波纹，均衡与高清档在合适距离额外绘制一次镜像相机的场景，边缘逐渐过渡到水色，避免移出画面时的硬边。镜面中显示主要楼体和树冠。部分近景构件、路人和喷泉不重复进入倒影。雨滴在近处形成随机错开的波圈，离开雨天便停止。水色、波速和高程均为估计。

[水生植物位置](../src/model/reeds.ts)以岸线和两座岛屿的顶点作基准。当前有 723 个根部位置，每处都要在底图的水域多边形中，避开岛屿与长桥。分布、种类和高度只作景观示意。近距离复用[枝叶图集](../scripts/near_trees.py)的最后两个格子，每簇用两片相交的透明裁剪叶片表现，随风轻摆。三维场景不加载原始照片。

[喷泉](../src/world/waterside.ts)从矩形池的四角求出中心与朝向，按中心一组、前后各一组生成 47 束水柱。约 6,700 个水滴由同一次绘制提交。每滴按抛物线运动，用重力加速度 9.81 m/s² 换算飞行时间，在预计落水处产生一圈扩散泡沫。模型最高水柱相对水面约 5 米。喷头数量、射程、着色和夜景效果均为创作细节。首次靠近且朝向水池时才生成，离开可见范围后不再绘制。

[灯罩光晕](../src/world/lights.ts)使用可被墙体遮挡的点精灵。长桥 58 盏灯与东桥头 7 盏灯按[灯具几何](../src/model/axial.ts)计算中心，道路上的其余光源随[分区](../src/world/planting.ts)装卸。地面光斑在[景观处理](../scripts/landscape.py)中生成，夜间与玻璃窗、灯罩和天空同步启用。没有为每盏灯单独计算全场阴影。

## 复查

| 检查内容 | 对应机位或命令 |
|---|---|
| 湖面倒影、雨滴、草岸 | `?shot=lake`、`?shot=shore&weather=rain`、`?shot=woodPier` |
| 水池和灯光 | `?shot=fountain`、`?shot=poolside&weather=night` |
| 桥上路灯和桥头 | `?shot=bridgeWalk&weather=night`、`?shot=bridge&weather=night` |
| 岸线与喷泉位置 | `npm test` 检查实景落点、水岸和植被，`scripts/geo/audit.py --navigation` 检查路网、桥面和水体 |

地理数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
