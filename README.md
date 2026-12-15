# SCU-Jiangan-3D
An interactive 3D digital twin of Sichuan University's Jiang'an Campus, featuring real-world geographic data, realistic rendering, and immersive campus exploration.

## 江安漫游 · 四川大学三维校园

[打开在线校园](https://lyl101010.github.io/SCU-Jiangan-3D/) · [阶段截图](docs/SCREENSHOTS.md) · [版本与暂停记录](docs/PAUSE.md)

已发布的站点可独立访问。开发已于 2026 年 12 月 15 日恢复，最新验证结果见[项目进度](PROGRESS.md)末尾。

基于 OpenStreetMap 和校方公开资料的非官方三维校园导览。工程使用 Three.js、TypeScript、Vite 和静态资源，无需应用服务器，访问者只需浏览器。

开发与托管方使用 Node 22.12 或更高版本，在云端运行 `npm ci` 和 `npm run build`，构建产物位于 `dist`。资源均用相对路径以兼容 GitHub Pages 项目目录。校区资料和估算见 [DATA_SOURCES.md](DATA_SOURCES.md)，阶段状态见 [PROGRESS.md](PROGRESS.md)。

地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，采用 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。校方图文只作核对，不再发布。项目未获校方背书。

## 项目记录

[完整要求](PROJECT_REQUIREMENTS.md) · [接手与恢复](AGENTS.md) · [路线与验收](PROJECT_PLAN.md) · [进度](PROGRESS.md) · [逐栋建模状态](BUILDING_STATUS.md) · [技术决策](DECISIONS.md) · [资料与许可](DATA_SOURCES.md)
