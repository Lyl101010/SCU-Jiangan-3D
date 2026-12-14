# 进度与恢复

日期采用 UTC。个人访问不需要运行任何工程命令。

## 2026-12-14 · 调查及地理数据检查点

- 已核实校方地图、命名公告和多角度照片。OSM 提取了 119 个建筑要素（121 片面）、163 条道路要素、9 个水面要素，只有 4 项标了楼层，均缺高度。GIS 脚本支持离线重建，先保留一版平面底图用于对照。
- 江安三拱牌楼对应东校门。望江基础教学楼与江安的第二基础教学实验楼要分别处理。东部独立地块、江安南区与北侧新建区域待补证。正在逐一核查可用外观与名称。
- GitHub 当前账号未列出本项目。创建专用仓库时 GraphQL 返回 Resource not accessible by integration，REST 返回 403。目标远端尚未可用，未修改其他仓库。暂未同步到 GitHub，另已登记独立托管项目。
- 下一步以校界和 OSM 经纬度搭全域白模，检查长桥两条桥面和水中小岛。后续按 PROJECT_PLAN.md 推进。
- 云端恢复先运行 git log -5 和 git status，核对 git ls-remote origin，再运行 npm ci、npm run build。地理摘录正常时无需重新联网。若需重建 GeoJSON，运行 python3 scripts/geo/extract.py，使用 Shapely 2。

## 2026-12-14 · 全域白模

- 调查提交 b75f20e 已核对备用私有源码库的对应提交 b3741c6，GitHub 推送返回 Repository not found。独立源码库和 GitHub 为不同远端。
- 已按米制投影生成建筑、道路、水面、长桥、广场和运动场。121 片公开建筑面外，游泳馆按公开运动区内缩 3 米估计。生成阶段裁去与西园两个商业体相交的车道路面。根据校方水上报告厅照片，校正了其悬挑部分下方的湖岸。
- 在生产包上用 Playwright 运行 Chromium，测试拦截静态文件按项目子路径返回。1380 × 850 截图已复核，初次阴影条纹经分离地表接收与建筑投射修正。内置 Sites 预览转发器两次等待超时，此次测试只验证构建产物，不代表线上发布。
- 运行 npm run build、node tests/inspect.mjs '?white=1' white 1380 850 可复核。scripts/prepare.py 使用 Shapely 生成 public/data/layout.json。
- 即将进入耗时的环境与建筑精细化阶段。保留可调试的白模，继续补全东南区、湖面、植被和道路环境。

## 2026-12-14 · 接入指定的 GitHub 仓库

- 用户已提供 https://github.com/Lyl101010/SCU-Jiangan-3D 。读到现有公开 main 分支、初始提交 22f7a87 和已配置的 Pages 工作流模式。保留初始 README 和提交历史，将调查与白模一起合入，无需修改可见性。
- 先同步白模基线，下一阶段合入建筑模型、分区植被与实景核对后的修正。Pages 地址需要在工作流完成后实测。

## 2026-12-14 · 地理补全与模型资源

- 已核对 GitHub main 提交 8197af2，初始说明、调查与白模历史均可远端读取。
- 增补层按校方公开资料、OSM、Overture 和 Copernicus 交叉核查，增加 21 处建筑体量、30 条线及运动场、铺装。现共 143 个建模体量。离线重建和相交检查通过。
- 核对新增的 BIM 参展报道、失效的 VR 内嵌项目、3d-campus 项目实际校区与许可。转用学校可视化位置平台的真实全景与校园航拍，详见 docs/RELATED_PROJECTS.md。已保留地标双精度模型函数与可重复生成的树木、光照、36 个近景分区和压缩材质。
- 当前默认入口仍为白模。下一步接入生产实时渲染、地标和交互，逐个对照机位。恢复时先核对 git log、git status、git ls-remote origin，然后 npm ci 和 npm run build。若要重做地表，使用 python3 scripts/landscape.py 和 python3 scripts/trees.py。

## 2026-12-14 · 实时场景首次合成

- 45922d8 已推送并核对 GitHub。已将 143 个体量、校内道路、草地、林冠、程序化砌面、太阳、天气、水面反射和重点地标接入默认入口。保留 ?white=1 作为白模复查。
- 生产构建和 1280 × 800 Chromium 首张实景渲染通过。初始中画质载入 4 个近景块。初次截图暴露草纹过亮、远处方形天际线、首屏正面的图书馆细节不足、广场斜线越过环道等问题，尚未验收。接下来按实景机位分别复核并改善明暗层次、场馆、道路、植被和性能。
- 云端可运行 npm run build 及 node tests/inspect.mjs '?shot=library' library 1200 800。后续需完善漫游交互、加载降级、搜索与小地图，接入 Actions 并验证 Pages。
