# 进度与恢复

日期采用 UTC。个人访问不需要运行任何工程命令。

## 2026-12-14 · 调查及地理数据检查点

- 已核实校方地图、命名公告和多角度照片。OSM 提取了 119 个建筑要素（121 片面）、163 条道路要素、9 个水面要素，只有 4 项标了楼层，均缺高度。GIS 脚本支持离线重建，先保留一版平面底图用于对照。
- 江安三拱牌楼对应东校门。望江基础教学楼与江安的第二基础教学实验楼要分别处理。东部独立地块、江安南区与北侧新建区域待补证。正在逐一核查可用外观与名称。
- GitHub 当前账号未列出本项目。创建专用仓库时 GraphQL 返回 Resource not accessible by integration，REST 返回 403。目标远端尚未可用，未修改其他仓库。暂未同步到 GitHub，另已登记独立托管项目。
- 下一步以校界和 OSM 经纬度搭全域白模，检查长桥两条桥面和水中小岛。后续按 PROJECT_PLAN.md 推进。
- 云端恢复先运行 git log -5 和 git status，核对 git ls-remote origin，再运行 npm ci、npm run build。地理摘录正常时无需重新联网。若需重建 GeoJSON，运行 python3 scripts/geo/extract.py，使用 Shapely 2。
