# 网站构建、托管和容量

[正式站点](https://lyl101010.github.io/SCU-Jiangan-3D/)由 [GitHub Pages](https://github.com/Lyl101010/SCU-Jiangan-3D/deployments/github-pages) 静态托管。访问者只需浏览器。网站没有应用服务器、数据库、外部地图密钥或需要保持开启的开发会话。仓库为公开的 [Lyl101010/SCU-Jiangan-3D](https://github.com/Lyl101010/SCU-Jiangan-3D)，发布源为 GitHub Actions。

## 自动构建

[工作流](../.github/workflows/pages.yml)使用 Node.js 24、锁定版本的 Action 和 [npm 依赖锁](../package-lock.json)。主分支的相关变更自动运行。只修改 Markdown 或 docs 目录不重新发布网站。生产构建直接使用仓库中已准备好的派生数据及纹理，无需临时连接学校、地图或影像网站。

1. 在干净环境中执行 `npm ci --no-audit --no-fund`。执行 `npm run check:records` 核对数据来源、逐栋清单和项目记录。
2. `npm test` 检查步行、桥面、障碍物和场地。`npm run build` 先执行 TypeScript 检查，再由 Vite 生成 `dist/`。使用 `base: './'`、相对模块和资源网址，地点、天气和机位存于查询参数。刷新任意地点时，Pages 仍返回项目目录的入口。
3. `node scripts/verify.mjs` 检查生产目录的资源、分区、页面编号、署名与体积。上传的 Pages 包只含 `dist/`。构建作业只能读取仓库与 Pages，发布作业才有 Pages 写入和签发身份令牌的权限。
4. 在 [工作流记录](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/workflows/pages.yml)中核对代码提交与部署结论。部署完成后，用同一提交的生产产物执行 `node scripts/check-site.mjs`。脚本以四路并发访问正式站的页面、脚本、纹理、许可和逐区文件，计算解码后的 SHA-256。云端使用代理时可在 Node 24 传入 `--use-env-proxy`。结果中的文件总字节数与按需加载的首屏网络流量分开记录。
5. 正式站浏览器测试设置 `CAMPUS_URL=https://lyl101010.github.io/SCU-Jiangan-3D/`。桌面、触屏、地图、刷新、性能、巡游按各测试脚本运行。故障注入使用独立生产副本并移除该变量。详见[进度](../PROGRESS.md)。

## 容量与边界

2026-12-14 UTC 查阅 [GitHub Pages 限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) 和 [GitHub 大文件说明](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)。

| 对象 | GitHub 公布的约束 | 本项目的处理 |
|---|---|---|
| 源仓库 | 建议不超过 1 GB | 只保留源码、可分发的源摘录与派生数据、测试、说明和精选渲染。忽略开发依赖、缓存、原图和中间物。 |
| 发布站点 | 不超过 1 GB | 构建时累计文件大小，超出即失败。地理面与参数通过 JSON 表达，大量相似建筑在客户端生成。 |
| 单个文件 | Git 推送超过 50 MiB 有警告，超过 100 MiB 阻止。网页上传限制为 25 MiB。 | 当前通过 Git 推送。生产文件按 100 MiB 检查。无需 Git LFS。 |
| 部署时间 | 超过 10 分钟超时 | 将数据生成与常规网页构建分开。构建作业最长 8 分钟，发布作业最长 10 分钟。 |
| 带宽 | 每月 100 GB 软限制 | 仅在靠近时加载分区、叶片与近景法线纹理。复用浏览器正常缓存。不承诺无限流量。 |
| 发布频次 | 每小时 10 次构建软限制。使用自定义 GitHub Actions 进行构建发布时豁免这一项。 | 当前使用自定义工作流，仍避免仅因文档更新重新部署。 |

实际部署与测量按项目提交追溯。由于网络缓存，刚发布时不同节点可能短暂返回不同版本。若校验不符，先对照部署记录、入口脚本文件名和响应状态，复核后再声明已上线。出现回归时，保留历史并通过更正提交或对受影响提交执行 `git revert` 后重新验证。

## 版本缓存和浏览器实测

构建时，Vite 对 data 和 materials 下的 JSON 和 WebP 取 SHA-256 前 12 位，作为网址的 v 参数。地图、树形、地表、细节分区与近景贴图各有独立版本。内容未变的请求可以继续使用浏览器缓存。新页面按自己的版本取资源，避免把新程序与浏览器上次访问的旧地图混在一起。已经打开的页面不自动锁定服务器快照，跨版本失效时可刷新。站点不注册离线服务或要求持久保存模型。

[正式站检查](../scripts/check-site.mjs)默认使用实际资源网址，并逐一核对完整 SHA-256。加上 `--bare` 可单独核对没有版本参数的直链。运行 [加载测试](../tests/loading.mjs) 时，云端目录 dist 要与目标版本相同。检查进入二维、白模和步行时的真实浏览器请求，核对每个版本号、基础文件的请求次数、旧宿舍链接和页面显示的楼宇数。开发服务器按 Vite 的本地更新机制工作。

## 2026-12-20 · 发布核验

- [6e0f531 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50585604540)构建与部署成功。回读正式站时 `data/tiles/-1_-3.json` 首次遇到 503，随即单独取回 636 字节。再核对全部 87 个文件，类型、内容均与同提交构建一致，共 5,002,718 字节。对同类故障的后续修正及离线模拟见[性能记录](PERFORMANCE.md#2026-12-20--临时网络故障)。
- [ef7c76e 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50587098597)已发布东门、临时错误补载。正式网址回读 87 个文件共 5,008,477 字节，匹配入口、类型与每个文件的 SHA-256。
- [0a12f13 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50588779657)发布了步行入口和第一张图的湖面倒影。干净归档和正式站共 87 个文件的内容与类型匹配，合计 5,009,087 字节。
- [abdb45c 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50591036213)发布水明楼、停车阴影和启智楼周边路缘修复。正式站回读 87 个文件，共 5,017,079 字节，内容、版本及类型匹配。正式电脑端和触屏模拟通过搜索、步行、切换地图和夜景、巡游、刷新检查。另在正式站均衡画质复拍水明楼前、单车、启智楼俯视。
- [edececc 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50593363225)部署启智楼端塔、门廊和庭院。87 个文件由正式网址回读，校验摘要和类型通过，合计 5,033,105 字节。独立构建加载测试验证了二维、白模、三维步行和历史别名。
  正式站桌面和触屏模拟均通过搜索、步行、地图、夜间、巡游、刷新，另在 1024 × 682 均衡档复拍启智楼端塔、院口和门廊。
- [1752ec2 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50593972492)部署夜间树木和启智楼院灯。正式站回读 87 个文件，共 5,037,826 字节，摘要与类型逐项匹配。
  桌面与触屏模拟均完成搜索、步行、地图、切换夜间、巡游及刷新。另在 1024 × 682 均衡画质实拍启智楼院路和水明楼门前夜景。
- [f375f0a 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50595763609)完成首页绘图和慢连接选项部署。正式站 87 个资源共 5,039,663 字节，入口摘要 `5c19ed050e32`，各文件 SHA-256 及内容类型符合干净构建。
  线上桌面流畅与竖屏均衡通过搜索、步行、小地图、夜景、巡游和刷新。另在 1024 × 682 均衡档对照了南门校内与上方视角，作为下一阶段的实际参照。
- [a2d9d68 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50598844828)完成南门和斜向碰撞发布。正式站 87 个资源共 5,050,648 字节，入口 SHA-256 为 `666dfe056912c8e07ed1120b1229cdbb08ce778e74450dc3e1b177ac3ca7cc8d`，各项摘要和 MIME 均匹配。
  桌面流畅与触屏模拟均衡已通过搜索、步行、地图、巡游、夜间和刷新。另用正式站夜间按键实走，南门东侧门洞走到校界停止，退回并横移至中间，再向绿篱前进至被挡。复拍校门、翼廊、黄昏、广场和日夜水面。
- [ef30bcd 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50601048704)部署明远广场石墙和缩放修正。生产包与正式网址的 87 个文件共 5,055,365 字节，类型、SHA-256 全部匹配。入口摘要 `f44f4ab65ffa92269294a5eb7bdec081dc7048833b472c1b8948e10679929764`。桌面流畅与触屏模拟均衡的搜索、步行、全校图、夜间、巡游和刷新均通过。
  正式网址另以 1,024 × 682 均衡档核对 [雨中石墙](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=fountainWall&weather=rain)、[池边](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=fountainSide)及[广场夜间](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=fountainCourt&weather=night)，实际相机位置、视野、天气、画质、季节均符合预设。
- [71c91f7 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50603193383)完成喷泉倒影、南门后方屋顶和二维地图脚本依赖修正。正式站 87 个文件，合计 5,062,186 字节，类型、SHA-256 全部匹配。入口摘要 `ef7eb6799e749e87c4dfad913736b1d3ee5fa6bc7be95fefb36abb9f2ed1334b`。
  桌面和触屏模拟均通过进入、搜索、步行、小地图、夜间和刷新。正式网址逐个验证二维地图、白模与步行开场所需的数据，并检查 8 种地图尺寸、触屏返回三维及保留选择。另以 1024 × 682 均衡档复拍[南门近处](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=southGatePhoto)、[夜间](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=southGatePhoto&weather=night)和[喷泉](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=fountain&weather=night)。
- [73d4bdf 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50605359168)完成白石桥和 11 处跨水路面发布。87 个文件共 5,083,508 字节，类型与 SHA-256 逐个匹配。入口摘要 `93520ad186c00cac44265a5f50762884d473832bf7bff8126937bb9008dafd51`。正式站校验二维、白模、步行和历史入口，并且从[白石桥夜间](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w953612114&mode=walk&weather=night)实际按键走过两处灯杆，右移到栏杆前停止。
  桌面和触屏模拟的搜索、步行、地图切换、夜间、巡游和刷新均通过，另以 1024 × 682 均衡档复查[白石桥站位](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=whitePhoto)、[步道夜间](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=whiteWalk&weather=night)及[雨天](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=whitePhoto&weather=rain)。
- [0311dcb 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50612291306)发布[江安河两岸](RIVER.md)、[白石桥修订](LANDSCAPE.md)及 20 张风景卡。Node 24 从归档安装，构建和 Actions 的构建、部署均成功。2026-12-20 UTC 逐一请求 [正式网址](https://lyl101010.github.io/SCU-Jiangan-3D/) 的 91 个文件，合计 5,161,613 字节。类型、SHA-256 全部匹配，入口摘要 `bbb25e14ae12c714b7df18b366ba447ab6928d263244bf54952636e2c730057a`。这是所有静态文件的解码总量，不等于首屏传输量。
  正式站桌面 1,136 × 720、触屏模拟 390 × 844 都通过进入、搜索、步行、小地图、夜间、巡游和刷新。以 968 × 648、均衡档、晴天从搜索“河边步道”点进[江安河](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w291753949&mode=walk)，向前后右移停在距护栏中心线 0.493 米处。白石桥夜间迈过两处灯杆，横移在距栏轴约 0.602 米处停下。1,024 × 682 均衡档另查两岸、桥面夜间和河道侧视。
  正式站 1,152 × 756 桌面核实选景首次打开才创建 20 张图，全部可解码。四个新入口[江安河畔](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=riverEntry)、[白石桥暮色](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=whiteWalk)、[水明楼](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=shuimingFront)、[启智楼夜径](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=qizhiPath)实际选卡、进入步行和返回时，位置、朝向和天气均按设定。分享、换季、旋转及返回低处机位也已分别测试，触屏选景使用同一归档生产包。旧链接、二维、白模、步行的数据按需加载正常，二维仅请求一份地图，四个脚本共 61,664 字节。
- [6173c65 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50618213137)发布[不高山](HILL.md)。2026-12-20 UTC，以 `6173c6520dd48695c2f6a1fc7d9f958bf5eee649` 归档、Node 24、全新依赖安装，通过记录、6,771 个导航样本、146 面模型、8,741 棵一般树木、构建和路径检查。工作流两项均成功。正式站 91 个静态文件的类型与 SHA-256 逐个匹配，总计 5,191,904 字节。入口摘要 `24b79211586b6a68314aba710ad2a9e1ddc0d3c614aa1624946282a6b0b7494e`。
  在[正式步行入口](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w681334505&mode=walk)验证触屏模拟，桌面从白石桥搜索“不高山石碑”并读回分享链接，再点“到这里步行”。桌面 1032 × 692 的键盘与触屏模拟 390 × 844 的摇杆均从距字面 13.634 米处出发，停在约 0.341 米处，眼高上升约 0.60 米。后退后分别距字面 4.282 和 4.487 米。均衡档、夏季晴天，Chromium 软件绘制。
  同一正式版通过 1136 × 720 桌面和 390 × 844 触屏模拟的首页、搜索、步行、两种地图、夜间、巡游与刷新。以 1024 × 682 另查均衡档的[全景对应机位](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=hillPhoto)、[步道](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=hillWalk)和[月下石碑](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=hillPhoto&weather=night)。
- [b890f84 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50625629290)发布历史文化长廊。以 b890f84b256e127895e264e794eb15258ea9d9c6 的 git 归档重新 npm ci、核对逐栋清单、运行测试、构建、检查独立二维页与三维页。洁净版本已通过实际点选、三座桥桌面晴天与移动模拟夜间步行。作业完成前查询仍是上版首页。部署完成后 `node --use-env-proxy scripts/check-site.mjs --json` 比对正式网址共 91 项 5,231,200 字节，大小、MIME 与散列全部一致。首页 17,117 字节，SHA-256 为 `78afc28a0ab41652cf7a7da446570b43aa9a543b11c26ec34223f07b0d2ebff5`。
  正式站通过 1,136 × 720 桌面和 390 × 844 移动模拟的搜索、切换步行、天气、二维和刷新。在 [东段斜桥](https://lyl101010.github.io/SCU-Jiangan-3D/?place=culture-walk&mode=walk)、[西段斜桥](https://lyl101010.github.io/SCU-Jiangan-3D/?place=culture-west&mode=walk)、[长廊桥](https://lyl101010.github.io/SCU-Jiangan-3D/?place=corridor-bridge&mode=walk)用 1,032 × 692 键盘晴天、390 × 844 摇杆夜间中画质实走。依次通过 16.12、16.47、16.45 米和 16.49、16.66、16.35 米，并测试向桥边移动。二维和三维实体点选检查通过，正式站保存了五个中画质取景（1,024 × 682），长廊桥步道夜景 1,009,038 个三角面。
- [27804d3 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50630220093)发布[法学院](LAW.md)入口、坡道和临水长翼。Node 24 独立目录检查与工作流全部通过。正式站第一次检查 90/91，`assets/plan-G8Oqlu-T.js` 返回 HTTP 503。未换域名或修改产物，第二次检查 91/91 文件类型、长度与 SHA-256 相符，静态文件共 5,249,435 字节，首页 SHA-256 为 `a08f35b534516c68af3161fb2bdf69998b27b18f5ba21735177069928839c9ef`。二维网页初始四段脚本共 66,616 字节。
  正式网址通过 1,136 × 720 桌面和 390 × 844 手机模拟的首页、搜索、步行、天气、地图与刷新。独立二维地图入口 `?flat=1` 的 8 个宽高、触摸搜索、重置和返回三维后选点、天气、季节、画质均通过。另在 1,072 × 712 桌面晴天、390 × 844 手机模拟夜景使用均衡画质，搜索法学院后直行至玻璃门、后退至门外路面并切回鸟瞰。确认了指南针朝北落点。拍摄 1,024 × 682 的 `lawPhoto`、`lawWalk`、`lawEaves`、`lawPorch` 和 `lawGarden`，对应临水远近、入口及坡道。
- [332ace8 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50631657086)发布[法学院夜间入口](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433535&weather=night&mode=walk)和门前反射。Node 24 用 332ace8b2a710cb8da2a96c6bf4df7a04f13289c 归档重装依赖，核对逐栋清单、测试、构建、验证，复核 6,873 个导航样本。正式站 91 项共 5,250,712 字节，逐项 MIME、长度和 SHA-256 与本次归档相同，首页 SHA-256 为 `7d40bfbf95c1c83d8911c7d121e5442b4b78ddaaabfbaf4e11419c94195b4277`。独立二维入口四段脚本共 66,623 字节。
  正式网址桌面和手机模拟通过加载、搜索、步行、地图、夜间、巡游和刷新。独立二维入口 8 个尺寸及回到三维后的选择、天气、季节和画质检查通过。另从法学院门前沿中轴在桌面晴天和手机夜间走过台阶，停在玻璃前，回到铺地并切换视角。均衡档另核对门槛、踏步侧面、雨棚下夜景以及入口和水岸日景。
- [4afc1c9 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50641250526)发布[文襄楼](WENXIANG.md)三段立面、门前步行路线和[仿古校门广场](EAST_APPROACH.md)。可直接看[玻璃转角](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433542)、[一区题字](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w604433538)和[三区的五组窗](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=wenRow)。Node 24 独立安装、清单、测试、构建、资源检查、十处视角和 390 × 844 触屏仿真通过。4afc1c9398ce9ebec220954688c349dfa85bf4f8 部署后核验 91/91 个文件，5,270,920 字节。入口 17,117 字节，SHA-256 为 `e953cdb8fcbb859d607eb50c53038e0838061e862b4b57076d19af24f088f945`。
  正式地址加载、搜索、步行、地图、天气、巡游及刷新通过桌面和手机模拟。二维入口通过八种尺寸和回到三维的切换。桌面 1,072 × 712 从三区卡片依次访问一区和同名文襄楼，步行到门前，后退并返回鸟瞰。1024 × 682 均衡档检查 `wenBridge`、`wenCorner`、`wenReturn`、`wenRow`、`archLookOut`。此时东大门外侧仍保留旧地面，门房待接入。
- [b2d336f 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50645153649)发布[东大门](https://lyl101010.github.io/SCU-Jiangan-3D/?place=east-entrance)、[雨中入口](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=eastPortal&weather=rain)和[夜间通道](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=eastPassage&weather=night)，保留[原牌坊链接](https://lyl101010.github.io/SCU-Jiangan-3D/?place=east)。由 b2d336f8852bd2a7ab94936a4b9f746fcb5b4399 的干净归档重装依赖，运行清单、测试、生产构建与发布资源检查。部署后逐一核对全部 91 个文件的响应类型、字节数和 SHA-256，均与本次归档一致。共 5,288,264 字节，首页 17,117 字节，摘要为 `c202936a7eb139534bbdb1fb84b5752cf6d6e3afa4ea818e560993554f6306b4`。
  正式网址桌面和手机模拟通过首页、检索、步行、地图、天气、切换巡游和刷新。另从二维入口检查八种屏宽和回到三维后的选点及环境。均衡画质下，1,056 × 700 桌面夜景从旧牌坊入口搜索“东门”，进入步行，从门外沿中线直行 74.83 米，停在牌坊西侧的景观水道边。390 × 844 触屏仿真用晴天直达步行链接，向前 18.93 米，退回 16.88 米。均能继续搜索“仿古校门”回到牌坊。另在 1,024 × 682 复核 `eastPortal` 及 `eastPassage` 夜景。
- [fac35ac 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50647890822)发布 [28 张风景卡](SCENIC.md)和 [22 站巡游](https://lyl101010.github.io/SCU-Jiangan-3D/?mode=tour)。Node 24 从 fac35acf1526558c584d697e4977857ea22f71fa 归档重新安装，完成清单、测试、构建和静态核验，测试桌面和手机的选图、步行与分享。在正式网址检查全部 99 个文件，共 5,410,501 字节，响应类型、长度、SHA-256 和干净生产包一致。首页 17,117 字节，SHA-256 为 `b26fe6cba7dfdc83bc9aa0a814538cff6b68b5379953cef770fc3bea2fcb9f3c`。
  正式地址通过桌面 1,136 × 720 与触屏模拟 390 × 844 的首页、搜索、步行、地图、夜景、巡游与刷新。另在正式站验证 28 个缩略图初始不请求、打开后解码，选择景点、落地、进入长桥并分享。电脑用流畅档，手机用均衡档。
- [bd64f61 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50649302151)发布[放大的校园地图](https://lyl101010.github.io/SCU-Jiangan-3D/?flat=1&place=east-entrance)和[竖屏长廊](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=cultureWalk)。Node 24 复核 bd64f618d2e208658c9eaf7bdcf09d33e75c9b06 的归档、清单、测试、生产包和[地图](MAP_VIEW.md)。正式站 99 项资源共 5,415,044 字节，类型、长度与 SHA-256 均与独立构建相同。入口 17,117 字节，SHA-256 为 `7c713fde18cd6018c8b86c1a77794ef99fbbbe01adf7cf94d357625e606f6f8b`。
  正式站 1,136 × 720 桌面和 390 × 844 手机模拟的加载、搜索、步行、地图、夜景、巡游、刷新检查通过。单独测试二维地图八个尺寸与回到三维后的参数，1080 × 720 复查门柱、桥隙和内院的点选，手机以双倍像素密度双指放大和横竖屏切换。手机还在三维页内手动拖动和缩放地图，选择位置，走到实景中。均使用 Chromium 软件渲染。

- [ac1d7a0 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50952440348)于 2026-12-22 UTC 发布[启明楼前的学生](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=qiming)、[夜间门廊](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=qimingDoor&weather=night)与[竖屏西园一餐厅](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=westCafe)。已逐文件比较 `ac1d7a0714c9bb1ea3e7c1ac6e30939623b9345f` 源文件与上次清洁安装通过的归档。Actions 从头安装、检查清单、测试、构建及核验。正式地址 99/99 项类型、长度及 SHA-256 与独立生产包相符，共 5,415,884 字节。首页 17,117 字节，SHA-256 为 `af575444135874f29d1f58678a191cef2ac1dda29fb431566a0a620640d9dfdd`。
  正式站 Chromium 156.0.8078.79、SwiftShader、像素比 1。桌面 1,136 × 720 流畅档及模拟触屏 390 × 844 均衡档均通过搜索、步行、地图、夜景、巡游和刷新。另查 [二维](../tests/flat.mjs)八个尺寸、触屏检索、切回三维和环境保留。均衡档测试 1,024 × 682 晴天启明楼、夜间门廊，1,024 × 668 [门前天气与动态倒影](VISITORS.md#2026-12-22-utc--正式站天气复查)，以及西园一餐厅 390 × 844、320 × 844 和 760 × 960 三个竖屏视角。五字题名都落在安全范围，未被可见按钮挡住。390 宽从场景卡落地，平面差小于 2 厘米、朝向差小于 0.01 弧度。

- [b619746 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50959777624)构建和部署成功，增加[水上报告厅](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=bridgeRail)与近处长桥。2026-12-22 UTC 逐项复核正式地址的 100 个文件，5,436,774 字节，内容与干净构建相同。入口 17,117 字节，SHA-256 `4df51bbff4cc848f2c9ff2814f5d64c7c0f7971588308a881f6d1e479860f04e`。干净安装时 npm 对 esbuild 的安装脚本提示预警，仍可使用已锁定的构建工具。完整测试约 74.57 秒，最大子进程常驻内存约 345.9 MiB，含几何测试，不是浏览器帧率。
  在正式站用 Chromium 156、SwiftShader、像素比 1 实测。1,136 × 720 桌面流畅档和 390 × 844 触屏模拟均衡档均通过步行、地图、搜索、夜间、巡游和刷新。手机还检查 29 幅风景按需解码、旋转、分享、到桥面起步并返回，二维测试覆盖八种尺寸。另检查 1,024 × 682 均衡档长桥步行、报告厅黄昏和夜景。1,040 × 668 均衡档实测灯杆两侧与中间的亮度差，晴、阴、雨、暮、夜、晴为 26.03、5.80、−3.67、1.37、1.33、26.03。

- [045cb55 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50965979060)于 2026-12-22 UTC 完成构建和发布。[长桥晨光](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=bridgeRail&weather=dawn)可用普通链接打开。干净构建与公网全部 100 份文件相同，解码后 5,451,105 字节，入口 SHA-256 为 `245fed602c7a027f0112600ae299e303928fb0c0e391f331090e72cc6de0eae7`。
  正式站 Chromium 156，像素比 1，SwiftShader。1,000 × 667 均衡档[长桥晨光](SCENIC.md)步行侧移约 1.44 米、切回取景、窗面与机位复查通过。390 × 844 均衡档六种天气、八种尺寸二维地图切换，以及 1,136 × 720 桌面流畅档和 390 × 844 竖屏模拟的检索、步行、夜景、巡游与刷新均通过。天气验收中重启了被环境重置中断的一轮，以完整重跑的结果为准。

- [6fa8f41 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50971967893)于 2026-12-22 UTC 完成构建和发布。[全校鸟瞰](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=overview)修正校外江安河、绿地、日影和手持构图。[逐文件比对](../scripts/check-site.mjs)通过 101 / 101，解码后 5,654,114 字节。页面 SHA-256 为 `3d757ade477bbab2020e7464458178349ec4ea3c1dbe810dea6fad7cdece76d0`。归档的 [10 种屏幕旋转检查](CONTEXT.md#屏幕实测)、延迟加载、六种时段天气、八种二维尺寸及横竖屏测试全部通过。
  正式站云端 Chromium 156，SwiftShader 软件绘制，像素比 1。实际检查覆盖 1,136 × 720 桌面流畅档及 390 × 844 触屏均衡档的检索、行走、转身、地图、夜景、巡游和刷新。并行绘制时触屏首帧已显示，完整细节两次超过 60 秒，减少并行负担后原脚本全程通过。另验 5 次连续转屏、缩放及步行后还原、两次街区数据释放与再载入、8 种二维地图尺寸、6 种天气，并实拍 1,024 × 682 全校和长桥晨光。

- [fa38ee8 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50976422496)于 2026-12-22 UTC 发布成功。[夜里的道路](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=overview&weather=night)和[分带的地面查询](PERFORMANCE.md#2026-12-22-utc--脚下地面查询)上线。正式站与无缓存目录生产包 101 / 101 份文件相同，解码后共 5,657,731 字节。入口 SHA-256 为 `5a99fec360b3061fa59152cb4855150a099b2b366b0773d41aab1c0f2f06337c`。桌面及触屏商业街平移、近墙缩放和回家操作对归档复核通过。
  正式站云端 Chromium 156，SwiftShader 软件绘制，像素比 1。1,136 × 720 桌面流畅、390 × 844 触屏模拟均衡完成检索、转身、行走、地图、夜间、巡游和刷新。六种天气、缩放后释放街区数据、八种二维尺寸都通过。另保存全校夜间与长桥晨光的原始画面用于比对。

- [5c81748 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50978440557)于 2026-12-22 UTC 成功。[长桥到图书馆](https://lyl101010.github.io/SCU-Jiangan-3D/?from=long&to=w599647565)使用按需加载的路线数据。独立归档的 105 个文件与公网逐一比对成功，解码后 5,824,863 字节。入口 SHA-256 为 `b1da0423cf8bfdbb186153109e481e5c95dd3988983f030b45ae351596bf1bc8`。
  Chromium 156，DPR 1，云端 SwiftShader。1,136 × 720 桌面流畅与 390 × 844 手机模拟均衡的搜索、步行、转向、地图、夜景、巡游、刷新通过。桌面链接复制、东园两舍间到达、交换端点和隐私约束通过，另用触屏模拟从图书馆详情规划短线、跨区、五次旋转、切换目的地、退出引路与复原大地图，及八种二维地图尺寸切回三维。

- [1fab6a7 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50987196197)构建和部署均成功。[长桥夕照](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=sun)加入风景列表，天气增加夕照。使用同一归档的独立生产构建与公开网址逐文件核对，106 个文件共 5,851,508 字节全部一致。入口 19,776 字节，SHA-256 为 `4842afc1a9d9448305e73f01facb127eab99b4392a65320da3e0301d995506b4`。以上是展开后的全站容量。

- 在 `1fab6a7` 正式网址复查，桌面与仿真触屏均通过搜索、第一人称移动、回鸟瞰、夜间、名称切换、地图、巡游、重置与刷新。1024 × 682 均衡档通过长桥夕照、图书馆及桥上晨光检查。390 × 844 仿真触屏通过 30 张风景小图按需加载、分享、夕照从桥面往返与水上报告厅。1024 × 668 以长桥为固定机位从晴天经晨光、夕照、夜间、雨天、阴天、黄昏回到晴天。雨天地面倒影为 352 × 230 和 239 × 156，两者切到阴天时均释放。

- [b739ebb 的 Pages 作业](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/50998248681) 的构建与部署均于 2026-12-22 UTC 成功。正式网址返回的 106 个文件共 5,868,214 字节，解码后分别与该提交干净归档构建结果相同。入口 19,776 字节，SHA-256 为 `ef489914ed3e4292f4321ab2f240a9993f6df183d45b08366a786ff608900f4a`。修正了[桥墩](AXIAL.md)、[长桥光影](EVENING.md)和[图书馆正立面](LIBRARY.md)。

  正式站 Chromium 156、SwiftShader，桌面 1136 × 720 流畅、仿真手机 390 × 844 均衡完成搜索一教、进入教学楼前、步行、转向、地图和夜间、巡游、重置及刷新。1024 × 682 均衡检查了 [知识广场夕照](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=sun)、[长桥日景](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=bridgePhoto)、[图书馆入口](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=library&weather=golden)。三处均已核对画质、天气、机位、季节和场景几何，未记录资源或脚本错误。

## 2026-12-22 UTC · 启明楼东侧与景行路

[正式部署](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51007823282)对应 [d94d316](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/d94d316afcf80ae007376e7731a52b3a609ca52d)。先从归档安装，清单、几何、6,880 个导航样本、构建、资源引用和三处近景通过。主分支快进后 08:15:30 UTC 报告发布成功。已比较[线上](https://lyl101010.github.io/SCU-Jiangan-3D/)全部 106 个文件，共 5,884,210 字节，差异 0。首页 SHA-256 为 `2cb85d0c52aa569a8f4cfd493c5fb5178352fb0062a3c3ab44e4c8c77b5ff28a`。

线上 Chromium 156，SwiftShader，桌面 1136 × 720 流畅和手机模拟 390 × 844 均衡。均完成搜索启明楼、到达近景、切换步行、转向、地图跳转、切换夜景、巡游及刷新。另以 1024 × 682 均衡在正式站检查[景行路](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=jingxingLine)、[公园夕照](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=jingxingPark&weather=golden)、[教学楼前草坪](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=qimingGarden)与[法学院](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=lawCycles)。均确认视角、时间、夏季、画质和几何。景行路和法学院两张图与此提交归档部署前的 PNG 逐字节相同。公园过道能看到车排之间的留空，草坪视角能看到三排停车区。测试未捕获资源、脚本或绘图错误。

## 2026-12-22 UTC · 明远楼后院与易明楼

[889cf9e](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/889cf9e7acaa83282cd9542b227d9273a1bc7ae1) 从干净归档完成安装、清单、几何、6,880 个导航样本、构建、资源引用和手机点选测试。[构建与发布](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51027468467)均成功。比较[线上](https://lyl101010.github.io/SCU-Jiangan-3D/)全部 106 个文件，共 5,898,545 字节，差异 0。首页 SHA-256 为 `e59c3301d142c2f2e4554e449d37d489a05b50524d822ecebca25e26647dab0c`。

正式站操作验收使用 Chromium 156，SwiftShader。桌面 1136 × 720 流畅、手机仿真 390 × 844 均衡完成搜索启明楼、传送、步行与转向、场景和地图切换、夜间、巡游、重置和刷新。另以 1024 × 682 均衡直达[夕照后院](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=mingyuanCourt&weather=golden)、[树下](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=mingyuanTrees)、[易明楼](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=yimingWalk)、[雨中明远楼](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=mingyuanPhoto&weather=rain)，核对夏季、天气、画质、机位和几何。手机点选易明楼命中。上述测试未捕获资源、脚本或绘图错误。

## 2026-12-22 UTC · 长桥夕照开场

[e1d4c88](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/e1d4c88d53fda95891434f68e7bd60ff3eeb1b11) 的[自动构建与发布](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51031276746)成功。检查[线上](https://lyl101010.github.io/SCU-Jiangan-3D/)全部 108 个文件的内容，共 6,064,208 字节，均与本地独立安装的生产归档一致。首页 SHA-256 为 `09c60678371351755a8d5e2ce1f3c2cd03bfcf460d49bd0987252266c40ebed0`。新增两张按需图片，一次正常启动只需所在方向的一张。

[开场请求及主要操作](../tests/smoke.mjs)在正式站通过。桌面 1136 × 720 流畅仅取 `bridge-wide.webp?v=e39ce3d9f788`，模拟触屏 390 × 844 均衡仅取 `bridge-tall.webp?v=8763927a47f6`。Chromium 156，SwiftShader。两次都确认图片解码、匹配方向、进入后撤下图片源、启明楼点选、实走、转向、夜景、地图、巡游和刷新。另用 [loading.mjs](../tests/loading.mjs) 检查二维、白模各只请求布局文件且不取开场图，三维请求一张横图和 20 个数据或材质文件，江安南区宿舍旧链接可以正确到达 B 组团。正式站三组检查均未捕获资源及浏览器错误。常规截图在浏览器忙于绘制时可能晚到三维开始后，已有网络记录不代表图片在屏幕上的实际停留时长。

## 2026-12-22 UTC · 西园商业街与开场进度

[3fbeb3a](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/3fbeb3a9ac1468e8b40b79242f23bcdba99393a9) 已经[构建和发布](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51046004841)。用这个提交重新安装依赖，检查逐栋清单、几何、寻路、构建资源、路径、夜灯和 11 组加载情形，另拍均衡档 1024 × 682 商业街夜景。两次缺失文件是错误恢复测试主动制造的。线上核对 108 个文件的内容，共 6,075,055 字节，与独立生产构建一致。首页 SHA-256 为 `8d6b7f75f17c2ee18cfe2a4b7b70427e2c80f1f497fe28b29ea1094ffb86c6b3`。

直接以正式站为 `CAMPUS_URL`，从独立生产归档运行 [smoke.mjs](../tests/smoke.mjs) 加 `--opening`。1136 × 720 桌面流畅和 390 × 844 仿真触屏均衡分别只取了一张横屏或竖屏的图，资源就绪后封面释放。两组都通过启明楼搜索与点选、步行与转向、地图、夜景、巡游和刷新，未捕获浏览器或资源错误。手机测试在步行后从设置切至流畅，刷新后回到均衡。[录制开场](HOME.md#正式站的合成帧)另做两次。

## 2026-12-22 UTC · 明远湖夏日

[1a84ca5](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/1a84ca579d5a7756376e03a6aa4b1783d5834c94) [构建和发布](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51075982835)均成功。用独立干净构建对照 [Pages 项目地址](https://lyl101010.github.io/SCU-Jiangan-3D/)，110 个文件全部一致，共 6,186,944 字节。首页 SHA-256 为 `df45f14318436858b8ade90ddda7464723c93e8fd49ced49f1f032343dbce04c`。这是全站文件大小，首屏只取其中一部分。

在正式地址测试[明远湖夏日](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=lakeSummer)与[西岸步行](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=lakeSummer&mode=walk)，通过手机竖屏、横竖旋转、风景菜单、分享链接、前后翻页、晴天切换、西岸起步移动和返回。用 [scenic.mjs](../tests/scenic.mjs) 的 mobile summer 参数。

[正式站回归](../tests/smoke.mjs)使用 Chromium 156.0.8078.79、SwiftShader、DPR 1，各自打开新浏览器。桌面 1136 × 720 流畅和触屏仿真 390 × 844 均衡，分别只取横版 `bridge-wide.webp?v=e39ce3d9f788`、竖版 `bridge-tall.webp?v=8763927a47f6`，就绪后图片已移除。两种布局均通过「一教」搜索、启明楼 A 座地点卡、步行前进和转向、鸟瞰、夜间、标签开关、画质、校园地图、全校、巡游、暂停、前后站、退出、重置与刷新。手机版走动用触摸摇杆和拖动。夜景时切流畅，刷新后回到均衡。二维入口 1136 × 720 通过地图、搜索、查看地点、重置、加减号和打开署名。四组均无未捕获浏览器错误和资源错误。云端软件绘制慢，脚本加长等待上限，不改变操作与断言。

## 2026-12-22 · 午后、岸边和开场

[`cddf798`](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/cddf79816a850f2a1ceab4c597ff754e7b0fe5fb) 的 [Pages 发布](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51090657183)已成功。[正式网站](https://lyl101010.github.io/SCU-Jiangan-3D/)的 110 个文件逐项与独立包的 SHA-256 一致，共 6,192,483 字节，首页 21,957 字节。版本包含 D266–D270，尚未加入体育馆和游泳馆广场高灯。

云端 Chromium 与 SwiftShader 实测。手机竖屏仿真从夏季明远湖进入，分享、上下一景、切换光照、西岸步行并返回已通过。1136×720 桌面低画质从首页搜「一教」、去启明楼 A 座步行、夜景巡游、退出到全图、刷新已通过。无 WebGL 的二维入口通过。390×844 中画质手机仿真也走到刷新，但请求 `data/tiles/1_-2.json?v=f6280b7f0154` 曾收到 HTTP 503，首次整组按错误日志记失败。单独重取同一 URL 得到 HTTP 200，2,029 字节，SHA-256 与归档一致。保留原有错误断言，另开浏览器重测。

同一版本另开新浏览器，390×844 中画质从 `bridge-tall.webp` 开场，进入鸟瞰、「一教」搜索、传送、步行转向、夜间巡游、地图和刷新。第二次整组通过，未检测到 HTTP、页面、资源和着色器错误。没有更改超时或错误判定。

## 2026-12-23 · 江安体育馆与未来游泳馆

从 `d3c70a4` 归档渲染两张导览预览，并在 1040×696、390×844 打开均衡档网页。以 Chromium 156、ANGLE SwiftShader、DPR 1 核对 `gymPhoto`、`gymPass`、阴天 `gymDoors`、夜景 `gymPhoto`、竖屏 `gymWalk` 和夜景 `swimPlaza`。静态画面有实际三角形，取景、天气、相机参数与预设相符，未报页面错误。1024×668 鸟瞰连续操作，三次均在绘制细节时收到下一次转动。重置后回到相同的四个分区和 12 个近处地标，首尾内部尺寸相同。

加入两张预览的 [`59f2179`](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/59f21798ba14bf4cda982487d366fa93c56e412e) 从新目录安装、数值测试、构建、路径校验及 16 个导览栏尺寸全部通过。上传前把提交中每个文件与归档核对一遍，再将 main 从 `cddf798` 快进。GitHub [构建和部署](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51228755381)完成，正式域名共 110 个文件、6,230,242 字节，逐项 SHA-256 一致。首页 21,957 字节，哈希为 `77ff0e6cd2f3f43aa4a19316fdef21242d1d4c17690f17e589bce2d6454c1e10`。包含两馆、灯架和远楼合并，二号运动场仍为原版。

在正式地址运行 [venues](../tests/scenic.mjs) 验收，Chromium 156、SwiftShader、DPR 1。触屏仿真 390 × 844 先打开未来游泳馆，选择江安体育馆并用摇杆前行约 3.36 米。桌面 1152 × 756 先打开江安体育馆、转到未来游泳馆，用键盘前行约 6.39 米。两端均校验直达入口、分享链接、按钮可点击、菜单打开才请求预览图、两幅 WebP 解码、转为步行与返回、刷新恢复原始网址和视角。位移来自按键到松开期间的相机位置变化，软件实现有滞后，不当作实测步速。两组与二维地图均未检测到控制台错误、网络失败或异常状态码。

同版正式站首屏从新浏览器运行 `tests/smoke.mjs`，1136×720 桌面流畅和 390×844 触屏仿真均衡，DPR 1，分别载入对应横竖开场图。搜索「一教」、到启明楼 A 座、步行转向、切回鸟瞰、切换夜景、设置、校园地图、全校、自动巡游和前后站、重置及刷新全部通过。触屏仿真从夜间流畅档刷新回到晴天均衡。两端无脚本记录的控制台错误、异常响应及未捕获异常。软件绘制加长脚本等待上限，未放宽判定条件。

### 2026-12-23 · 二号运动场

[`d35c393`](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/d35c3935554eacd5b08305e61d354a622d00bf69) 在干净目录安装、核对清单、执行几何测试、类型检查、构建和静态验证。100 项引用和 141 项 DOM 标识通过。发布包 6,236,549 字节。离线按 Pages 子目录运行浏览器，1039×693 弯道晴天和午后、390×844 弯道与夜间直道、1024×683 白天直道与西侧球场夜间鸟瞰均成功。逐文件核对归档后快进到 main。[构建和发布成功](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51232948345)。

首次检查 110 个线上文件，有一份 `data/tiles/3_1.json` 返回 HTTP 503。单独重试 200，678 字节，哈希与构建一致。第二次完整检查 110/110 全部匹配，首页 SHA-256 `1cc7cde3b91fd6ed3a82a1b56661b4f409c9147043398d8642ddd1f072661c69`。核对脚本直接报告错误，浏览器走的 [JSON 请求](../src/core/dataRequest.ts) 对 503 已有一次限时重试。

同版 `d35c393` 正式站实际网页再测，桌面 1039×693 弯道晴天、直道夜间，触屏仿真 390×844 弯道午后，均衡、夏、DPR 1。三处均等到细节到齐和静止画面完成后截图。机位和界面符合预期，抓取期间浏览器未检出网络、脚本或 WebGL 错误。

### 2026-12-23 · 南门和分批加载

`d62971e22d3c350a08a04746870279f998a58377` 完成独立安装、清单、完整几何测试、类型、生产构建、静态检查和[开场及行走测试](PERFORMANCE.md#分批加载后的真实按键)。南门晴天、门内阴天及夜间、夜间按键步行、图书馆同机位晴天与午后、首页均通过。后面三张图保留为屋顶比较基线，均为 1280×848、均衡、DPR 1。比对 Git 归档内容后快进 main，GitHub CLI 确认[构建和部署成功](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51250085074)。

首次正式网址验证 110/110 个文件全部与归档一致，解码后 6,256,837 字节，首页 SHA-256 `2bb66f20077dd5617b3bb434ab2e4fca5d7e10e5f0bb090d95afca1f50bf79aa`。图书馆顶盖和树冠衔接还在工作分支。

同一版正式网址，1116×744 均衡南门日景、门内阴天、门洞夜间各自与隔离构建截图逐像素相同。390×844 均衡竖屏南门午后通过。1136×720 流畅桌面通过 [浏览器流程](../tests/smoke.mjs)，含横版开场、搜索启明楼 A 座、步行按键、拖动视角、夜景、标签、地图、刷新和控制台检查。测试环境为 Chromium 156、SwiftShader、DPR 1。

正式站 390×844 均衡、DPR 1、触屏仿真通过竖版开场、搜索与定位、摇杆移动、触摸转向、夜间、标签、切换流畅、全图及刷新。另以 `?flat=1` 验证独立平面地图。六组 `gate / phone / desktop / touch / flat / timing` 均退出成功，未报网络、控制台或 WebGL 错误。[DPR 2 的正式站性能记录](PERFORMANCE.md#南门发布后的正式站)。

在启明楼触控截图中，模拟摇杆向前再向左拖转后可看见侧窗。另开 [A 座正面步行链接](https://lyl101010.github.io/SCU-Jiangan-3D/?mode=walk&place=w604436540&quality=medium)等待完整绘制，390×844、DPR 1。未触碰摇杆时镜头在 (−79.4025, 1.71, 201.9174)，建筑局部坐标 (16.1164, 6.57)。屏幕中间为门扇和台阶，上方有完整「启明楼 A 座」，没有落进墙里。

### 2026-12-23 · 图书馆屋面与岸边视线

从 `git archive 16cf3cf903b1e6eabe7b6f023e16d78d81bb829f` 独立安装，清单、类型、6,888 个通行采样、146 个模型、8,749 棵树、正式构建通过。静态检查 100 个被引用文件及 141 个 DOM 标识，6,263,316 字节，首页 SHA-256 `9b3c83fc526a2293fab807ee5d3c3b16f03b5b3acd7e310b95293e625f3fdc7c`。

浏览器从生产包在项目子目录加载，Chromium 156、SwiftShader、DPR 1。均衡画质 1098×732 岸边倒影与石阶，1280×848 晴天及午后航拍，1194×796 顶环晴天、午后、阴天与夜间，390×844 午后顶环和草坪，1000×667 首页与夕照，共 12 张。另核查桌面和触屏仿真的开场、搜索、步行、切天、地图和刷新，以及二维备用页，八组均通过。发布仅取此次受测归档，后续[移动试验](PERFORMANCE.md#逐点试验)单独检查。

Git 逐文件核对受测归档后，main 快进至 `16cf3cf903b1e6eabe7b6f023e16d78d81bb829f`。GitHub CLI 返回 [51265009228](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51265009228) 构建及部署均成功。[正式站](https://lyl101010.github.io/SCU-Jiangan-3D/) 完整复核 110/110 文件，解码后 6,263,316 字节，首页及资源哈希与上述归档逐项一致。

### 短时样式请求失败

`16cf3cf` 第一次正式站岸边测试中，入口和 JavaScript 正常运行，但 `assets/index-DUfuxCrR.css` 返回 HTTP 503。1098×732 的 `libraryMirror` 截图内三维画布缩在左上角，导航栏失去布局。浏览器捕获到 525 次绘制、912,399 个三角面，仍然是无效结果。同组下一次导航 `libraryStep` 已正常。重新请求原样式文件为 200、34,960 字节。故障未在之前的 110 个文件逐项核对期间发生。

准备在生产包生成时将首页需用的已有三份样式放在 HTML 中，继续按需加载步行导航面板。开发环境保留原来文件。核查子路径字体和静态地图，模拟样式请求全部 503，并用画布尺寸阻止无样式画面通过截图测试。对照原归档的正常结果和故障表现。

[Vite 构建](../vite.config.ts)先在 HTML 内放入 site、opening、gallery 三个样式块，将公共资源路径交给 Vite 处理。开发版仍用原来的链接，构建[静态检查](../scripts/verify.mjs)会拒绝外部首页样式或遗漏的三个关键选择器。[截图脚本](../tests/views.mjs)增加画布位置和宽高检查。首页 21,957 → 58,401 字节，少一次 34,960 字节的样式请求。用 `gzip -n -9` 比较两项合计，7,089 + 9,212 → 16,709 字节，增加 408 字节。这个压缩估计不等于实际网络传输。重复访问时失去了原本独立缓存样式的机会。步行规划面板的样式仍为 4,596 字节，独立按需加载。初次试构建静态检查 99 个链接、141 个标识通过。

故障重现命令 `node tests/entry-style.mjs style /path/to/old/dist`。末参数可选，仅用原归档重现错位。只对本地拦截的生产构建注入故障，不改变正式站。

经独立 `npm ci`、清单、完整几何、类型与生产构建，`5d1ccd8` 首页 SHA-256 为 `79ece823d83349a62d8d364b5c04850913b163578f71f5683d22f88fbe0f41b1`，6,264,775 字节。唯一外部样式是按需步行面板。图书馆生产旧版的在线顶环、草坪、桌面、触屏、二维组通过，石阶、两张顶环、草坪都与归档截图字节一致。还需重试岸边组。

故障试验与成品验证计划按 `5d1ccd8` 归档进行，在同一台云端机器上与旧站性能检查分开运行。

原站 `16cf3cf` 的岸边组重新开启浏览器通过。1098×732 的倒影和石阶、1194×796 的午后顶环、390×844 的午后顶环与草坪，五张图都与本地生产归档逐字节一致。1136×720 流畅及 390×844 均衡的独立流程均确认开场、搜索、转入步行、按键或摇杆、转向、夜景、全图和刷新。另有二维直达和 [DPR 2 取样](PERFORMANCE.md#图书馆顶环发布后的正式站)。七组中六组首次通过，岸边组需重试一次。此条不抵消上面的首次故障。

启明楼 A 座屋面 `15f9c72` 另行归档，重装、清单、完整几何与构建检查通过。静态检查 99 个链接与 141 个标识，6,273,069 字节，较 `5d1ccd8` 增加 8,294 字节。首页 SHA-256 `e8e1b64103c5b3f123f6c75b466e7d1c8230d138d288be2282638f7af080116a`。未作为上述正式站成绩。

### 首页内置样式的断网对比

独立归档 `5d1ccd8928b2dce9361bfa1d5fba8c431c5efcb1`。重装、资料清单、完整测试、构建和静态检查已过。含 6,888 个导航样点、146 个模型、8,749 棵树，99 个链接、141 个标识，6,264,775 字节。首页 SHA-256 为 `79ece823d83349a62d8d364b5c04850913b163578f71f5683d22f88fbe0f41b1`。导航界面按需载入的样式仍单独交付。

[本地模拟](../tests/entry-style.mjs)只对外部样式返回 HTTP 503。上一版二维画布落在 (8, 8)，只有 300 × 150。新版关闭脚本的开场与二维模式均从 (0, 0) 覆盖 1098 × 732、390 × 844，三维倒影覆盖 1098 × 732，三类场景都没有请求外部样式。倒影与原版正常加载时的本地截图文件一致。此测试没有干预正式站流量。

其余六组在云端 Chromium 软件绘制通过。两幅湖边图和手机草坪与上一版文件一致，手机顶环 390 × 844 在左下角区域有 22 像素的 RGB 通道相差 1 至 2 级。1136 × 720 桌面、390 × 844 触屏的开场、步行、地图、夜景和刷新通过。另通过独立二维入口、桌面跨校路线、偏航与恢复。测试只放宽了云端等候时间。发布后重新检查线上文件和实际入口。

### 内置样式发布

`5d1ccd8928b2dce9361bfa1d5fba8c431c5efcb1` 已与测试归档逐项核对并推至 main。[Actions 51270837733](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51270837733) 构建、部署成功。`node --use-env-proxy scripts/check-site.mjs --json` 在 GitHub Pages 检查 109 项、6,264,775 字节，无失败，首页 58,401 字节，哈希与前节相同。仍需浏览器冷开与互动复验。

工作分支 `fea85e6c9399681e14806cc87a4684f1de4bd9e1` 已独立归档、重装、清单核对、完整测试和构建。6,888 个导航样点、146 个模型、8,749 棵树，99 个链接和 141 个标识，6,273,609 字节。较 `15f9c72` 增加 540 字节。首页 SHA-256 为 `e7527e36389c5b2e9be0794cfefe4808f193c49a9d4f49cb8779fe249796c188`。实拍待核。

七组正式站浏览器复查首次均通过。1098 × 732 湖边两张、1194 × 796 顶环、390 × 844 草坪与对应本地截图逐字节一致。390 × 844 午后顶环与 `16cf3cf` 的本地版本相同，和 `5d1ccd8` 本地相差前节的 22 像素。开场、搜索、漫步、按键或虚拟摇杆、转向、夜景、全图及刷新分别在 1136 × 720 流畅与 390 × 844 均衡完成，独立二维入口通过。另测[冷开及按键](PERFORMANCE.md#首页内置样式后的正式站)。没有再出现样式 503。

### 启明 A 座第二轮校色归档

独立解压 `e7d8fd7bd02e72528f9ec2063f1e9476138f40e8`，`npm ci` 后 `npm test` 通过，耗时 67.23 秒，子进程峰值 370.2 MiB。涵盖 6888 个导航检查点、146 个建筑面与 8749 株树。生产包 6,273,610 字节，99 个链接资源与 141 个 DOM 标识通过核验。入口 SHA-256 `2ec1d093f7e79111ca958ca7b09380983a61fa00e3279d694d53164d3e84c1a3`。待独立做画面与交互检查。

### 启明楼 A 座第一轮生产包画面

隔离 `fea85e6` 通过 7 组 17 张图。Chromium 156 软件绘制、均衡画质、夏季。主体正午和下午 1280×848，近景晴阴 1120×740，湖岸和图书馆 1280×848，竖屏 390×844，雨夜 1014×676，门口花坛与湖面 1116×744，B、C、D 参照图 990×660。C 座旧红点投到 A 座上，B 座朝向沿连廊。仅用于定位后续变更与对比，未发布该中间提交。

### 2026-12-23 第五次暂停

`e7d8fd7` 生产包在云端软件绘制的 6 组 14 张图完成，含屋顶与午后 2、细节与阴天 3、湖边 2、竖屏 2、雨夜 2、门口和湖侧地面 3。用户要求暂停时终止桌面检查，触屏和二维未开始。后续三翼改动未经整包验收。正式站仍为 `5d1ccd8`，本次收尾只请求首页，HTTP 200，58,401 字节，SHA-256 与上文一致。见[截图及交接](PAUSE-2026-12-23.md)。

### 2026-12-26 A 座发布前复检

从提交 `e7d8fd7` 逐一比较归档的 896 个文件与独立运行目录，复核生产入口、资源和界面检查。复用已完成的 6 组 14 张图。在既有生产包进行桌面、触屏、二维三组交互，均正常结束，包含地面步行、鸟瞰、地图、天气、画质与刷新。下一步核对远端分支后仅将此快照快进至 main，单独验收正式网址。

### 2026-12-26 A 座上线

`main` 从 `5d1ccd8` 快进至 `e7d8fd7bd02e72528f9ec2063f1e9476138f40e8`，与已检查归档一致。[Pages 作业 51886166860](https://github.com/Lyl101010/SCU-Jiangan-3D/actions/runs/51886166860) 的构建与发布均成功。正式站执行 `node --use-env-proxy scripts/check-site.mjs --json`，109 项一次通过，共 6,273,610 字节。入口 58,401 字节，散列与本地独立归档一致。正式站画面、交互与性能另测。
