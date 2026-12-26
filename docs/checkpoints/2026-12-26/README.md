# 暂存成果

[第六次暂停交接](../../PAUSE-2026-12-26.md)列出恢复顺序。这里的代码保留为独立副本，当前站点不引用这些文件。各副本中的相对链接按原工程目录解析。与基准比较后逐项择取，避免直接覆盖新版本。未归档原始校图、新闻照片、依赖、访问凭证与下载缓存。

- [绿篱](hedges/src/model/eastGarden.ts)来自 968b9a0 的独立实验。保留 src/model 三个文件和 tests/eastGarden.ts。checks 下的 bench、browser、delta 与两个旧版对照文件原来放在副本的 artifacts 下。近景树篱 8,894 → 8,820 个三角形，支杆 1,188，远景 396，类型、局部几何与构建已过。额外几何比较和浏览器对照中断。恢复后对照 eastDiningFace、eastFourDoor 和紫篱近景。实验未合入。
- [分包方案](chunks/docs/START_CHUNKS.md)来自 5c13d16，另有 vite.config.ts、scripts/verify.mjs 和 tests/mapDetail.mjs。独立套用到 17c5314 后能构建，启动块 643.08 kB、建筑块 639.60 kB、表面块 90.74 kB。二维加载 4 脚本 85,396 字节，静态检查 103 处链接和 143 个 DOM 标识通过。只改六舍门框颜色的试验能减少再次传输，首次多一个请求，换分包当次缓存会大范围失效。仍需验证 loading、mapDetail、冷启动和再次访问。
- [服务点定位](service/docs/EAST_SERVICE_LOCATION.md)及[脚本](service/scripts/geo/check_east_service.py)基于 e3121be 的首轮研究。两张教材发行旧图各 11 组拟合、105 条视线和九期卫星数据已作复核。**文中保留推断名是阶段意见**。第二轮发现校方 GIS 斜视图购物车标记在三舍低翼附近，OSM 便利店点在墙轴约 −34.33 米。两处相隔数十米，不能证明同名、同一地点或当前用途。待复核是否将折角楼回退为未命名，并单独记录原 POI。
- [附屋调查](annex/)基于 968b9a0。local.py、chart.py、maps.py、en.py、gis.py、sight.py 为读点及位置核对，temporal.py 未审查，其余为临时查询辅助。中英文两图可见屋面位置支持 e-east-grove-w/e，与 e-east-annex 最小约隔 9.3 / 7.4 米。两图可能同源。没有据此给附屋新增用途、名称或外形。复核脚本以对应原项目目录和已授权的公开资料为准。
- 八舍楼顶对照的未定读数沿用[校方 17707](https://www.scu.edu.cn/info/1207/17707.htm)的 586 × 734 画幅。六段较清晰的透天开口横向像素约 261–293、308–344、370–384、404–424、442–460、477–489。第一段被裁。梁的进深和高度互相影响，未据此变更几何。
