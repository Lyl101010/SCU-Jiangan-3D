# 用两套建筑高度估计复查江安楼体

2026 年 12 月 20 日 UTC。复查对象为 `bd64f61` 的 146 个建筑面。两套资料都以 2020 年为目标年份，适合寻找值得复查的楼群。它们都存在年代、屋面与树影混合的误差。本次没有据此修改场景高度。

## 六个保留通用模型的建筑面

表内长度为米。第一组数字是原始格心个数和格中估高中位数。将楼廓沿两个轴分别移动 −3、0、3 米再取中位数，列出九次取样的范围。交并比为两面重合面积除以合并面积。只在最大交并比至少 70% 时抄录对应轮廓的估高。这个门槛用于排除明显错配，不能保证高度可靠。空缺不按零高处理。

| 地点 | 模型 | CNBH 格数 / 中位数 | 移动后范围 | 最大交并比 | 3D-GloBFP |
|---|---:|---:|---:|---:|---:|
| [w599535946](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599535946) | 12.85 | 7 / 12.74 | 12.21–12.74 | 62.5% | — |
| [w599535947](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599535947) | 12.85 | 6 / 14.67 | 14.57–14.81 | 76.9% | 28.53 |
| [w599537884](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599537884) | 4.8 | 2 / 14.01 | 14.01–14.84 | 33.0% | — |
| [w599652563](https://lyl101010.github.io/SCU-Jiangan-3D/?place=w599652563) | 5.5 | 6 / 13.28 | 13.05–13.46 | 17.5% | — |
| [e-east-annex](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-east-annex) | 8.8 | 0 / — | — | 99.9% | 10.86 |
| [e-east-services](https://lyl101010.github.io/SCU-Jiangan-3D/?place=e-east-services) | 8.8 | 0 / — | — | 99.9% | 10.91 |

- [西北两排](NORTHWEST_LABS.md)中，947 的网格与多期 Sentinel-2 视差约 12 至 18 米的主要读数相容。另一套值偏大。946 的格子和现有高度相近，无法消除大面积铺地和屋顶难分的疑问。保留材料实验室的推断等级，另一处不补楼名。
- [两处低屋](LOW_ROOFS.md)的一个轮廓只有一至三个有效样本，另一个近年的亮度明显变化。CNBH 在校区窗口内连最低的正值也接近 10 米。仅凭网格把低屋增到三层会放大这个偏差。
- [东园两处](EAST_SERVICES.md)的九次取样均无正值。另一个来源虽有高度，平面却和现有补绘近乎重合。全校重叠超过 99% 的 12 面都在补绘组，不能当成十二次独立测量。没有据此推断入口、用途或现在的门店。

## 用地标检查适用范围

- 启明楼 A、B、C、D 的网格中位数依次为 25.38、21.48、20.91 和 20.10。与[按实景建的四翼](TEACHING.md)高度 26、21.5、21.5、21.5 接近。
- [图书馆](LIBRARY.md)的 56 个格子给出 21.8，场景的主体高度记录为 37。最佳单面与馆区轮廓只重叠 26.75%，无法对齐整馆。明远楼的 10 个格子给出 17.95，轮廓模型给出 48.32，均不能区分[塔楼和裙房](MINGYUAN.md)。
- [文襄楼二区](WENXIANG.md)最大交并比 76.74%，轮廓估高依然达 104.60，格网给出 24.55，校方照片和层数估算约 24.85。由此可见只看轮廓也会误判。

在校区研究矩形内，从两幅图中去重 66 个格心，得到 14,867 个正值格心。共有 130 个建筑面在原位有正值，16 面缺值。按轮廓检查 1,629 个候选面，39 个校内建筑面达到 70% 门槛。同一校区不同时期的拆建、楼群边界和上层退台都可能影响对应关系。这是模型与两套估计的比较，无法算出以实测为准的精度。

## 重现方法

[数据及许可](../DATA_SOURCES.md#2026-12-20-utc--两套楼高估计)列出来源和研究的精度说明。云端另备 CPython 3.12、GDAL 的 `ogr2ogr` 和[可选依赖](../scripts/geo/requirements-height.txt)。[核查脚本](../scripts/geo/height_check.py)读取三个下载原件所在目录，先检查发布者提供的摘要。只读取校区窗口，按 EPSG:32648 格心转换到 WGS84，使用[项目米制变换](../scripts/geo/extract.py)对齐地面，保留庭院。重复格心要求数值一致。逐面结果只写标准输出，浏览器和网站构建无需这些文件。

```sh
python scripts/geo/height_check.py "$SOURCE_DIR" > artifacts/height-check.csv
```

- Wanben Wu, 2023, [CNBH-10 m](https://doi.org/10.5281/zenodo.7923866). `CNBH10m_X103Y31.tif`, `CNBH10m_X105Y31.tif`.
- Che Yangzi et al., [3D-GloBFP](https://doi.org/10.5281/zenodo.15487037), [Part IX v4](https://doi.org/10.6084/m9.figshare.28904453.v4). `2181_103.75_30.0_105.0_31.25_sichuanCN.zip`.
- 两组数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)裁切、换算、匹配和汇总。校园轮廓 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 与 [Overture Maps](https://docs.overturemaps.org/attribution/)，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)，含 [Qian Shi 等 (2023)](https://doi.org/10.5281/zenodo.8174931)的 CC BY 4.0 轮廓。
