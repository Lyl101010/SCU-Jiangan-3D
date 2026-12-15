# 保卫处院内两排低楼

[校方图与办公目录](../DATA_SOURCES.md#北侧两排低楼)使我们可以确认楼群，能区分两处屋面的边线。无法根据简化轴测图确定各栋的详细用途、沿革或门牌。地图和导览沿用“保卫处”楼群名称，按“江安校区保卫办”也可以检索。

## 图上能看见的部分

位置服务平台的江安分区图中，一侧是成排的宿舍楼，另一侧是靠近科研楼的绿地。前一排低楼是橙褐色楼层带和檐边，后一排是蓝色。窄端大面积留白，长面上层连续点窗，前一排露出的下部也有一排窗。浅屋顶有很窄的边缘。根据宿舍组团和往东的道路方位，将前后排分别对应项目南、北两面。

## 模型如何处理

| [楼群](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=northernRows) | 原轮廓 | 用于导览的假设 |
| --- | --- | --- |
| [北排](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-security-n) | 补绘矩形，约 35.5 × 7.7 米 | 偏白外墙、蓝色楼层带，门朝小路。 |
| [南排](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-security-s) | 同组补绘矩形 | 暖灰外墙、橙褐色楼层带，门朝小路。 |

[外观模型](../src/model/northOffice.ts)按四个角点确定局部轴线。维持原估计两层和 8.8 米总高。两层窗、压顶、腰线均保留到远景。每排长墙按十个开间近似，近看加入窗洞、铝框、压条、雨篷、带板缝的浅色平屋面及落水管。实际窗数、门位、檐高、配色、材质、背面和灯光待核。没有独立楼名、室内或当前办公信息。

## 如何核对

- [院口](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=northernLane)、[两楼之间](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=northernInner)和[南侧](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=northernOuter)用于检查窗沿、檐边和步道。机位仅用于模型观察。
- [测试](../tests/northOffice.ts)对两种细节检查几何范围、窗行、压顶高度、入口一侧和楼群名称状态。以当前 [Ground](../src/navigation/ground.ts) 对院路中心和左右 1.42 米双向采样，1,188 个位置，沿中心逐段走到尽头再返回。临楼[长椅](FURNITURE.md)已挪出墙体，保留原步道路面。
