# 植被权重图

[weights.png](../data/geo/vegetation/weights.png) 是给场景生成脚本用的单通道数据。一个格子约覆盖 10 米见方，越亮表示三次观测中可见的植被信号越强。它可用于调节树木疏密和草坪颜色。密草、农作物、灌木和树冠都有可能很亮，不能靠这张图辨认树种、树高、株数或精确位置。

**Contains modified Copernicus Sentinel data 2026.** 参见 [Copernicus 使用条款](https://dataspace.copernicus.eu/terms-and-conditions)、[Sentinel 数据法律声明](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice)和 [AWS 开放数据目录](https://registry.opendata.aws/sentinel-2-l2a-cogs/)。2026-12-14 UTC 通过 Earth Search 定位以下公开 Sentinel-2 L2A 数据，仅取江安周边小窗口。仓库只保留 45,851 字节的派生权重和[来源与校验记录](../data/geo/vegetation/sources.json)，未分发原始影像。

| 拍摄日 | Earth Search 场景 | 与缓存真彩色红通道的相关系数 |
|---|---|---:|
| 2026-09-05 | [S2B_48RVU_20260905_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RVU_20260905_0_L2A) | 0.999981 |
| 2026-10-20 | [S2C_48RVU_20261020_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48RVU_20261020_0_L2A) | 0.999980 |
| 2026-11-21 | [S2A_48RUU_20261121_1_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RUU_20261121_1_L2A) | 0.999393 |

## 接入方式

沿用[校园局部坐标](OSM.md)，X 向东，Z 向南，单位为米。图像左上角在西北。宽 308、高 206，外边界为 X ±1540 米、Z ±1030 米，覆盖校内与邻近缓冲区。行列编号从零开始。

```text
像元中心 X = -1535 + 10 × 列
像元中心 Z = -1025 + 10 × 行
采样列 u = (X + 1535) / 10
采样行 v = (Z + 1025) / 10
```

读取灰度整数时保持线性数值，不作 sRGB 转换。用相邻四点双线性插值后除以 255。边缘坐标夹在列 0–307、行 0–205 内。远离该范围时停用校区权重，避免把边缘纹理延伸到城区。

建议先排除建筑、车行道、步道、水面、广场和体育场。对剩余地面连续调节散布概率，并固定随机种子。保持已有行道树、照片核实的种植行和场地边界优先。岸边和狭窄绿化带常混入道路或水体信号，低值也可能来自建筑阴影。

## 计算与核验

1. 从 EPSG:32648 的东距 402420、北距 3382340 米处向东取 3160 米，向南取 2160 米。三期红光 B04 和近红外 B08 均为 316 × 216 个 10 米格，场景分类 SCL 为 158 × 108 个 20 米格。将每个分类格对应到四个细格，保留类别 4、5、6 即植被、非植被和水体，排除无效值、阴影、云和未分类格。
2. 逐期计算归一化植被指数 NDVI = (B08 − B04) / (B08 + B04)。这三期 COG 的场景字段 earthsearch:boa_offset_applied 均为 true，但波段元数据仍列出 −0.1。对缓存真彩色中未饱和的红通道拟合，三期都近似为 0.1016 × B04 + 0.5。若再扣一次 0.1，约 61% 至 74% 的红光样本会成为负反射率。因此使用已校正的值，两个波段共有的 0.0001 比例系数在比值中抵消。此判断限于已校验的九个窗口，其他产品需单独核对。
3. 在原生网格上取三期有效指数的中位数。共 68,256 格，其中 65,528 格有三期有效值，1,956 格有两期，772 格只有一期，没有空格。保留低值水体，避免将岸上植被外推入湖。
4. 按 [WGS84 换算关系](OSM.md)将每个输出格中心还原成经纬度，再投影到 UTM 48N，以双线性插值取样。校园原点约在东距 404000.14、北距 3381266.94 米。若只平移而忽略格网转角，边缘的单轴偏差可达约 14 米。
5. 对插值结果按 round(255 × clamp((NDVI − 0.15) / 0.70, 0, 1)) 量化。0.15 与 0.85 是用于场景着色和散布的经验端点。灰度值不能换算成实测绿化率。

通过投影后的 OSM 地物对齐检查，得到下列统计。草地和公园均先扣除林地与水面。其余样本按指定距离向内收缩，减少混合像元。核验时只抽取权重，未按地类改写任何格子。

| 核验范围 | 输出格数 | 中位灰度 |
|---|---:|---:|
| 林地内缩 5 米 | 1,341 | 211 |
| 草地 | 177 | 143 |
| 公园 | 758 | 144 |
| 底图建筑内缩 8 米 | 459 | 0 |
| 明远湖内缩 15 米 | 615 | 0 |

## 复现

日常生成场景只需读取派生 PNG。离线校验命令核对像元摘要、边界和上述地物对齐关系。浏览者无需运行命令。

```sh
python3 -m pip install -r scripts/requirements.txt
python3 scripts/geo/vegetation.py --check
```

如需从上游重新计算，额外安装 rasterio==1.5.2。以下命令仅读取九个固定窗口，对逐行小端无符号整数样本核对 SHA-256，并与权重图逐像元比较。原始窗口不落入项目目录。

```sh
python3 -m pip install rasterio==1.5.2
python3 scripts/geo/vegetation.py --upstream
```

若已有相同窗口的本地 NumPy 缓存，可改用 `--windows 缓存目录`，文件名格式为 `场景编号_red.npy`、`场景编号_nir.npy`、`场景编号_scl.npy`。两种重建方式均需额外指定 `--write` 才会写入 PNG。来源或输出像元摘要不符时停止写入。本次从三期缓存重新生成的 PNG 与初版逐字节一致。

## 周边街区的绿量

同三期数据增加 [5.2 × 3.8 千米的校外范围](../data/geo/vegetation/ring.json)。上游数据是 Contains modified Copernicus Sentinel data 2026. 处理范围、波段与 SHA-256 见该摘要，时间、分辨率、地址与分类同 [sources.json](../data/geo/vegetation/sources.json)。九个较大的读取窗口裁出原窗口后，原始值摘要全部吻合。UTM 窗口范围内，共有 1,776 个位置只有一期可用，5,388 个有两期，209,916 个有三期。没有空值。

[重建脚本](../scripts/geo/context_green.py)共计算 520 × 380 格，每格 10 米。与校内重合的 308 × 206 格全部逐点一致。在 [ring.png](../data/geo/vegetation/ring.png) 中将中部留空，重建时填回原有的 `weights.png`。校外 [context.json](../public/data/context.json) 的建筑向内 6 米有 8,247 个样本，中位值为 0。绿地向内 6 米有 3,420 个样本，中位值 189.5。水域内缩 7 米有 937 个样本，中位值为 0。数值表示相对植被强度，同样的低值不足以区分屋顶、地面材料或水面。该资料不用来判定具体树冠、路权和地块用途。

```sh
python3 scripts/geo/context_green.py --check
# 需要从上游重算时，使用与前节相同的 Rasterio 版本。
python3 scripts/geo/context_green.py --upstream
```

## 树冠在俯视时的切换

远景和移动中的树用同一株程序树的侧面与上方图像。原着色器根据相机仰角正弦大于每株固定阈值（0.64 到 0.72）选择顶面。树之间有少量错开，单株仍会整体跳变。把现有 `trees.webp` 和 `crowns.webp` 内八组树冠各缩到 96×96，仅按透明度 0.32 检查轮廓，差异占两者并集约 29% 到 48%。不含视角、姿态、风、雾或遮挡。此数值只用于定位问题。

[浏览器隔离测试](../tests/tree-angles.mjs)使用 8 种常规树形和 2 种有明远湖专用纹理的样本。固定风的相位，正交取景从 20° 到 72° 每次升高 0.5°，逐株比较前后轮廓、中心高度、覆盖量与颜色。测试排布是虚拟样本，不会写回校园树表。用 `node tests/tree-angles.mjs base inspect` 记录基线，保留两端画面检查及后续原机位复测。
