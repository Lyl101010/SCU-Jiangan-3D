# 校园风景与步行起点

在屏幕下方点「风景」，从 [16 幅校园画面](../data/scenic.json)中选择想看的地方。点左右箭头换景，点标题重新选图，点链接图标复制当前风景。点右侧的关闭按钮收起控制条。在键盘上可以使用左右方向键和 Esc。

[明远湖秋色](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=libraryNorth) · [东门晚霞](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=gateDusk) · [亲水石阶](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=libraryStepView) · [长桥夜灯](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=bridgePhoto)

## 相机与步行

- 菜单直接调用三维取景和季节、天气开关。已有的 `?shot=` 取景链接保持原界面。新的 `?scene=` 只认机位表内的标识。地点、原取景链接和巡游分别优先于菜单。手动改变天气和季节时，链接记录与默认值不同的选项，包含夏绿与晴天。
- 点「步行」会沿画面方向落到地面，视高 1.64 米。步行视角较宽，过于陡峭的仰视或俯视会放平一些。明远湖对岸的长焦角度可从岸边直接起步，到水边有碰撞限制。长桥夜景的高空机位用桥面东段起步，图书馆倒影的水面机位用桥上朝向图书馆的视角起步。点「鸟瞰」会回到取景画面。
- 可以[直接从石阶步行](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=libraryStepView&mode=walk)。已有的 `?place=...&mode=walk` 仍使用地点入口。只有步行参数时仍从长桥出发。
- [选景规则](../src/navigation/scenic.ts)按相机下方的地面和当前朝向判断。普通俯视与自由漫游、地点入口、旧版机位并不自动加入菜单。分享保存取景点和环境，手动离开该点后控制条收起。若系统不允许访问剪贴板，页面会选中链接供手动复制。

## 缩略图与核验

[生成工具](../scripts/scenic-cards.mjs)打开项目生产包，按同一编号、天气和季节在 Chromium 中取景。等待地形、材质、近景和反射完成后隐藏界面，将 960 × 600 的画面缩至 384 × 240，保存为 WebP。每张图只预览一个固定构图。手机竖屏会重构部分视角。人物位置和水波随时间变化，树色、天气和夜灯为模拟。地理数据署名与许可见[数据来源](../DATA_SOURCES.md)。

维护时在已配置 Chromium 和项目依赖的环境中执行下列命令。只需替换检查过的图片。站点初次加载不请求这些图片。打开菜单时创建图片，浏览器按可见范围和缓存加载。

```sh
npm run build
node scripts/scenic-cards.mjs
# 可选，只更新两处
node scripts/scenic-cards.mjs libraryNorth,libraryStepView
# 核对 artifacts/scenic 下的结果，再复制选定的图到 public/scenery
npm test
npm run build
node scripts/verify.mjs
node tests/scenic.mjs desktop-scenic desktop
node tests/scenic.mjs phone-scenic mobile all
```

设置 `CAMPUS_URL=https://lyl101010.github.io/SCU-Jiangan-3D/` 可将交互脚本转向正式站。几何测试核对六种宽高比的脚下高度、朝向、前两米及链接参数。浏览器脚本检查图片下载时机、控件命中、菜单滚动、步行和返回、旋转屏幕、复制与重开、切回自由浏览以及低处台阶。

短屏和窄屏的静态检查可执行 `node tests/scenic-layout.mjs`。在 16 种视口上核对卡片间距、图像比例、水平滚动及主要按钮，配合真实应用的交互回归使用。分享链接改变取景时的默认天气和季节后，标题会使用中性的地点名称。

更新秋景树色、天空和树形后，从 `1588d80` 的生产构建重新绘制“明远湖秋色”和“杉林仰望”，共 33,944 字节。16 张预览图共 195,170 字节。构建时核对文件的 WebP 头、声明长度和扩展格式的宽高。浏览器再核对全部图片能实际解码、尺寸正确。初始浏览不请求缩略图。

青春广场入口更新后，从 `c57eb26` 的生产构建重拍[青春广场](https://lyl101010.github.io/SCU-Jiangan-3D/?scene=youthWalk)。可见西园一餐厅、两排树池、红砖步道和商业街一段的转角。缩略图 384 × 240，12,600 字节。16 张合计 197,656 字节。
