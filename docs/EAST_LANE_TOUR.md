# 从东园四舍和五舍之间走过

在「风景」里选[东园街景](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=eastLane)，也可以用搜索框输入「东园街景」「东园四五舍」或 `eastLane`。它在「东园一舍」和「西园北望」之间。默认夏季阴天，从三食堂一侧望向两座红白色公寓。

- 点「步行」或打开[东园步行起点](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=eastLane&mode=walk)，沿路口向西北走。四舍在左手边，五舍在右手边。点「鸟瞰」回到原来的高处。手机旋转后会按新的屏幕方向取景。
- 风景栏的链接按钮复制高处视角。进入步行后，打开「显示设置」，点「复制步行起点链接」。朋友打开链接会从路口出发。链接保留当时的天气和季节，不记录走过的轨迹。浏览器限制剪贴板时可直接复制选中的文本。只有从已核验的风景起点出发，设置里才有这个按钮。重新经地图传送或从路线起步时不会误用之前的风景链接。
- [东园全景](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=east)、[东门牌坊](https://lyl101010.github.io/SCU-Jiangan-3D/?place=east)和[西园北望](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=westLane)各自保留。`?scene=east` 是已有东园全景的兼容入口。四舍和五舍仍有各自的建筑搜索和门前步行点，在三维搜索框输入「东园」，街景在第四项。单独搜索「四舍」或「五舍」，仍以对应建筑为首项。风景检索不会增添建筑、地图标记或路线终点。

## 取景和步行

位置取自[既有机位](../src/core/views.ts)、[校方照片对照说明](RESIDENCE.md#东园四至六舍的第二次校准)和[校区模型](../public/data/layout.json)。地图数据 © OpenStreetMap contributors，许可与改动见[资料来源](../DATA_SOURCES.md)。坐标单位为模型米，X 向东，Y 向上，Z 向南。相机为模拟位置，通行检查仅适用于线上导览。

| 状态 | 相机 X、Y、Z | 向哪里看 |
| --- | --- | --- |
| 横屏，宽高比至少 1.1 | 258.366，6.883，−499.526 | 213.216，9.242，−521.009。与原 `?shot=eastLane` 的 57.367° 视角相同 |
| 窄屏风景卡 | 同一位置 | 215.6804，14，−544.7318。对准两栋楼之间，按屏幕比例放宽角度 |
| 步行 | 244.8213，1.685，−510.8327 | 沿 `eastApproach` 原方向，向北偏西约 40.68°，稍微抬头约 1.14° |

步行按原有地面高度 0.045 米加 1.64 米视高，采用常规 69° 视角。沿街前 60 米，在中线和左右各一米处每米取样，验证路口与铺装地面。再按实际碰撞规则连续行走，检查位置有没有被树池、楼墙或座椅挤偏。窄屏投影检查选用四舍与五舍远端内角的墙根和楼顶，给上方搜索栏和下方风景栏留出空间。原对照镜头、建筑轮廓、道路与树木没有变化。

## 复核

初版预览图由 `eada479` 的实际三维生产包绘制，云端 Chromium 软件渲染，均衡档，960 × 600，缩至 384 × 240。夏季阴天版本为 15,152 字节。图集共有 34 张 WebP，共 462,956 字节。预览图随风景菜单按需加载。校方照片只用于比对，不进入发布包。

```sh
npm run build
node scripts/scenic-cards.mjs eastLane
node scripts/verify.mjs
npm test
node tests/scenic-layout.mjs
node tests/scenic.mjs eastPhone mobile east
node tests/scenic.mjs eastDesktop desktop east
```

缩略图生成到 `artifacts/scenic/`，目视核对后再更新 `public/scenery/`。在线复查可为交互脚本设置 `CAMPUS_URL`。脚本默认使用本地生产包模拟 Pages 子目录。这里的直达链接以相应版本完成发布为前提。

## 云端检查

- [几何测试](../tests/scenic.ts)在六种画幅检查全部 34 个取景点，204 组起步与方向均通过。东园额外检查了六组风景检索、十组既有地点、模拟脚下不可走的情况和普通对照镜头。
- [布局测试](../tests/scenic-layout.mjs)核验 320 × 568 至 1536 × 864 的 16 种尺寸。手机交互使用 Chromium 156、SwiftShader、DPR 1 的触屏模拟。初版在 390 × 844 竖屏的垂直视角为 71.75°。点卡片并切换步行，实际操作摇杆向前约 5.04 米，旋转到 844 × 390 后回到 57.367° 的横屏高处。测试松手时间受软件绘制影响，不能用这段距离计算步速。
- 这次手机测试还通过了风景与步行链接的复制、东园与西园前后切换、按“东园街景”检索、步行链接直达、刷新复位、浏览器返回高处。直达两种链接时都没有加载图库预览。测试地址由本地生产包模拟，没有访问线上网站。
- 手机交互使用调整检索顺序与落点校验之前的包。调整后另用实际导航逻辑在横竖两种画幅逐个检查 34 处风景的进入、步行和返回。68 组均通过，另核对了落点受阻时不出现步行分享入口，切换原始镜头、地图跳转、自选路线后不沿用此前的步行链接。

## 2026-12-27 · 从街景走到宿舍门前

[现用卡片](../public/scenery/eastLane.webp)用 877df88 生产归档重新取景。四舍门与西侧通道更接近，四、五舍的花池颜色也有调整。960 × 600、均衡档、夏季阴天的同一机位生成 384 × 240、15,330 字节的 WebP。34 张共 463,134 字节。只在菜单中使用。

| 从哪里开始 | 同地点的浏览器画面 | 还不能确认的部分 |
| --- | --- | --- |
| [三舍树下步道](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=eastThirdAisle&weather=overcast) | [42104d5，960 × 640](screenshots/2026-12-27/42104d5-east-three.png) | [路缘](EAST_THIRD_WING.md)和树距有估算，历史店招不代表现状 |
| [四舍走到五舍](https://lyl101010.github.io/SCU-Jiangan-3D/?from=w923118807&to=w923118700) | [四舍](screenshots/2026-12-26/c022f95-east-four.png) · [五舍](screenshots/2026-12-26/c022f95-east-five.png)，两图拍摄时尚未调整本次花池 | [五舍门位](EAST_PAIR_DOOR.md)采用相近楼型推断 |
| [七舍步行](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w956998275&mode=walk&weather=overcast) | [66185cb，1024 × 668](screenshots/2026-12-27/66185cb-east-seven-walk.png) | [院门与铺装](EAST_SEVEN.md)按校图和步行净空估计 |
| [仰望八舍](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=eastEightOuter&weather=overcast) | [877df88，586 × 734](screenshots/2026-12-27/877df88-east-eight.png) | [施工编号、檐深和植被](EAST_EIGHT_WALK.md)有推断，照片中的吊机与施工现场未复刻 |

这些图来自云端 Chromium 的隔离生产包，按文件名区分提交。三维校园仅供室外导览。

[发布提交 76655cc](https://github.com/Lyl101010/SCU-Jiangan-3D/commit/76655cc665c94ea872556ebc0446b853804d7e94)的独立生产包上，`node tests/scenic.mjs check desktop east` 和 `node tests/scenic.mjs check mobile east` 均通过。桌面 1152 × 756，触屏模拟 390 × 844 切至 844 × 390。通过点选卡片进入步行，复制起点，分别走动 7.81 米、9.64 米。复核方向和返回机位，前后切换到西园、搜索东园街景、重开步行起点、刷新及浏览器后退。两端的公开步行链接直达均未加载图集。
