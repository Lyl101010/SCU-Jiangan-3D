# 既有项目及复用判断

核查日期为 2026-12-14 UTC。仓库不分发下述校方图片、第三方全景或未许可的项目文件。

## 江安 BIM 与 VR 项目

[四川大学建筑与环境学院 2019 年报道](https://acem.scu.edu.cn/info/1004/3282.htm)确有《基于BIM与VR技术对创建教学科研系统的探索——以四川大学江安校区主要建筑为例》参展。文字介绍工作坊、教学科研系统和多学科协作方向，两张配图为现场合照、讲解展板。该页未列项目下载、Revit、IFC、网格文件、可重复操作的技术报告或开放授权。以学校、校区、BIM、VR 和英文校名组合检索 GitHub、Zenodo、DataCite，未找到对应模型。Crossref 题名检索的前五项无同名报告。OpenAlex 请求被限流，不计为有效的否定结果。以上只说明这次未能发现具备授权的模型，不能推断团队没有其他成果。

## 全景与航拍

[VR 全景城市介绍](https://www.vrqjcs.com/p/b9d8c89135d727c5)返回 200，确为江安，署名芙蓉城，2023-12-22。介绍中的东门仿古牌楼、景观水道及东西园位置与校方资料相符。[实际内嵌播放器](https://720.vrqjcs.com/t/b9d8c89135d727c5)直接返回“未查询到相关项目”，HTTP 状态虽为 200，无法把文字页当作看过全景的证据。该站注明摄影师个人发布，没有开放再分发许可。替代来源为[学校可视化位置服务平台](https://gis.scu.edu.cn/)的江安校园航拍、学习之旅、生活之旅与校园风景，以及校方宣传部的各角度照片。通过这些画面对照三拱牌楼与校界的距离、长桥横向联络段、图书馆屋顶与幕墙、知识广场折线、明远楼凹角和连廊、不同宿舍组团的层数与材质。只保留研究结论。

## 山河学府

阅读 [huangdijia/3d-campus](https://github.com/huangdijia/3d-campus/tree/7331cdc9c0baa66dbe48a45a2faa8a26ac8df399) 的代码及交付说明。[高校覆盖](https://github.com/huangdijia/3d-campus/blob/7331cdc9c0baa66dbe48a45a2faa8a26ac8df399/docs/data-coverage.md)的四川大学条目 10610 是**望江校区**。未发现通用 LICENSE，GitHub 许可接口返回 404，地形数据单独的许可证据也不等于项目源码授权。没有复制其代码、校徽、校园模型或数据。

| 环节 | 参考工程采用的方法 | 江安工程的独立实现 |
|---|---|---|
| 采集 | fetch-campuses.py 取 OSM 边界与包围盒，缓存响应 | 限定江安 way 342761481 和邻域，保留最小去用户信息的 OSM 摘录，增补层单列 |
| 坐标 | build-campuses.mjs 使用包围盒中心、余弦修正和固定经纬米制系数 | 固定原点，WGS84 椭球上按经纬曲率换算，用 Geod 反算抽查 |
| 轮廓 | 连接关系成员，按外环、孔洞和边界裁切，去重复成员 | 使用 Shapely 处理校界与真实水体、庭院、路面宽度及相交，保留来源 ID |
| 几何 | Three.js 拉伸轮廓，移去重复屋顶，按材质合批，导出 GLB | Three.js ShapeUtils 调用 Earcut 三角化，墙、屋面独立生成，按材质合批并实例化构件。每栋或区域按距离增补细节 |
| 渲染 | React Three Fiber、轨道相机、懒载漫游物理库、按需渲染 | 原生 Three.js、可变相机近裁面、局部几何与地面数据分块。保留独立碰撞数据和来源说明，避免为漫游下载整份重复网格 |

## 其他可复用的工作

检查 [OSM Buildings](https://github.com/OSMBuildings/OSMBuildings)、[OSM2World](https://github.com/tordanik/OSM2World)、[OSM2World 标准材质](https://github.com/tordanik/OSM2World-default-style/tree/3d82b2e97ae924b8e6599ed6664e407e9fe5ed30) 和 [Three.js](https://github.com/mrdoob/three.js)。采用 Shapely 的可靠拓扑处理、Three.js 的 OrbitControls、标准物理材质和其内置的 Earcut 三角化。OSM2World 默认材质库声明为 CC0，含 ambientCG 纹理。建筑的具体几何仍由江安地理数据和照片确定。未引入另一套地图引擎或未获授权的商业底图。

## 2026-12-27 复核

06:01 UTC 从同一云端再次访问。保留以下可重查的线索。

- 建筑与环境学院原报道响应 200，33,581 字节。正文和所列链接中仍未见 Revit、IFC、FBX、OBJ、GLB、压缩包、可下载技术文档或开放授权。公开参展与可再分发需要分别判断。
- 第三方介绍页响应 200，16,747 字节。按该页 iframe 访问播放器，实际正文只有 24 字节的“未查询到相关项目”。校方可视化地图首页可用。继续采用此前能读到的校方实景画面和摄影作品。第三方网页缩略图不作江安校方实景取样。
- 通过 GitHub CLI 复查山河学府默认分支 main，仍是上文的 `7331cdc9`。GitHub 未列出 SPDX 许可标识，根目录未找到 LICENSE。沿用独立实现和重新提取的江安数据。
