# 从东园四舍和五舍之间走过

在「风景」里选[东园街景](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=eastLane)，也可以用搜索框输入「东园街景」「东园四五舍」或 `eastLane`。它在「东园一舍」和「西园北望」之间。默认夏季阴天，从三食堂一侧望向两座红白色公寓。

- 点「步行」或打开[东园步行起点](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=eastLane&mode=walk)，沿路口向西北走。四舍在左手边，五舍在右手边。点「鸟瞰」回到原来的高处。手机旋转后会按新的屏幕方向取景。
- 风景栏的链接按钮复制高处视角。进入步行后，打开「显示设置」，点「复制步行起点链接」。朋友打开链接会从路口出发。链接保留当时的天气和季节，不记录走过的轨迹。浏览器限制剪贴板时可直接复制选中的文本。
- [东园全景](https://lyl101010.github.io/SCU-Jiangan-3D/?shot=east)、[东门牌坊](https://lyl101010.github.io/SCU-Jiangan-3D/?place=east)和[西园北望](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=westLane)各自保留。`?scene=east` 是已有东园全景的兼容入口。四舍和五舍仍有各自的建筑搜索和门前步行点，风景检索不会增添建筑、地图标记或路线终点。

## 取景和步行

位置取自[既有机位](../src/core/views.ts)、[校方照片对照说明](RESIDENCE.md#东园四至六舍的第二次校准)和[校区模型](../public/data/layout.json)。地图数据 © OpenStreetMap contributors，许可与改动见[资料来源](../DATA_SOURCES.md)。坐标单位为模型米，X 向东，Y 向上，Z 向南。相机为模拟位置，通行检查仅适用于线上导览。

| 状态 | 相机 X、Y、Z | 向哪里看 |
| --- | --- | --- |
| 横屏，宽高比至少 1.1 | 258.366，6.883，−499.526 | 213.216，9.242，−521.009。与原 `?shot=eastLane` 的 57.367° 视角相同 |
| 窄屏风景卡 | 同一位置 | 215.6804，14，−544.7318。对准两栋楼之间，按屏幕比例放宽角度 |
| 步行 | 244.8213，1.685，−510.8327 | 沿 `eastApproach` 原方向，向北偏西约 40.68°，稍微抬头约 1.14° |

步行按原有地面高度 0.045 米加 1.64 米视高，采用常规 69° 视角。沿街前 60 米，在中线和左右各一米处每米取样，验证路口与铺装地面。再按实际碰撞规则连续行走，检查位置有没有被树池、楼墙或座椅挤偏。窄屏投影检查选用四舍与五舍远端内角的墙根和楼顶，给上方搜索栏和下方风景栏留出空间。原对照镜头、建筑轮廓、道路与树木没有变化。

## 复核

[预览图](../public/scenery/eastLane.webp)由 `eada479` 的实际三维生产包绘制，云端 Chromium 软件渲染，均衡档，960 × 600，缩至 384 × 240。夏季阴天版本为 15,152 字节。图集共有 34 张 WebP，共 462,956 字节。预览图随风景菜单按需加载。校方照片只用于比对，不进入发布包。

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
