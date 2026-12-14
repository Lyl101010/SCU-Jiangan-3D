# 暂停快照 · 2026 年 12 月 14 日 UTC

**已按用户要求暂停。只有用户主动要求继续后才能恢复。** 恢复先读 main 的 AGENTS.md、PROJECT_REQUIREMENTS.md、PROJECT_PLAN.md、PROGRESS.md 和 docs/PAUSE.md，再与本分支对比。本分支以 c174c37 为基底，未配置发布。网站沿用 71eaf8d。

- 五个 src/world 文件保留软件绘制实验。measurements 中 `move1.json` 与 `trace-move.json` 是本地生产包的实际测量，前者以拦截请求的方式读本地文件，传输大小不能代表公网。后者记录两次连续平移。仅 compareMotion 和 motionBench 依赖 VITE_PROFILE=1。调试包不可发布。
- [力学与土木初稿](../../src/model/mechanics.ts)尚未接入模型分类、拾取、碰撞、图层和逐栋清单。对应 w599652567、w337931367 和 w599652561。参见 [楼体依据](north/SUMMARY.md)。
- [西园](west/README.md)、[服务建筑](services/FINDINGS.md)和[西北科研楼](energy/EVIDENCE.md)保留调查草稿。西园推荐入口和局部座标是方案值。新能源主楼的扩建候选、材料实验室和纳米楼分栋仍待确认。收发室、迎宾楼和快递服务点尚无已接入的专项模型。
- 原始图片、影像、缓存、浏览器私有资料及依赖未纳入快照。临时数据脚本保留原云端目录与输入引用，部分输入受许可限制，只能作为查证方法备忘。项目正常运行和部署不依赖这些文件。派生地图坐标按 [项目来源说明](../../DATA_SOURCES.md)署名。© OpenStreetMap contributors，© Overture Maps，ODbL 1.0。Contains modified Copernicus Sentinel data 2026.
