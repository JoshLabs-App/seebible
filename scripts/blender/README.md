# 圣经世界（SeeBible）Blender 参数化 3D 模型生成脚本

本目录包含 37 个**独立、离线可运行、零外部贴图依赖**的 Blender Python（`bpy` + `bmesh` + `numpy`）参数化建模脚本，统一按真实圣经 / 考古比例尺（或标注缩尺）生成 PBR 材质与 WEBP 压缩 `.glb` 资产至 `public/models/`，供 Three.js `GLTFLoader` 按需加载。

## 坐标与单位约定

- **比例尺**：默认 `1 场景单位 = 1 米`（按 `1 圣经肘 = 0.45 m` 换算；大型遗址沙盘在脚本头部显式标注缩尺比例）。
- **坐标系**：Blender Z-up（正面朝 `-Y`），导出时统一开启 `export_yup=True`，自动转为 glTF / Three.js 的 Y-up（正面朝 `+Z`，底部贴合 `Y = 0`）。
- **材质规范**：全部采用 `numpy` 程序化生成 Albedo + Normal + ORM（AO / Roughness / Metallic）三图联结 `Principled BSDF`，导出内嵌 WEBP（`quality=80`）。

## 模型清单

| 脚本 | 默认输出 `.glb` | 经文 / 考古依据 | 比例说明 |
| :--- | :--- | :--- | :--- |
| `noah_ark_hull.py` | `public/models/noah-ark-hull.glb` | 挪亚方舟外壳（创 6:14–16） | `300×50×30` 肘 = `100×16.67×10` 单位 |
| `tabernacle.py` | `public/models/tabernacle.glb` | 旷野会幕院与圣所（出 26–27） | 1 肘 = `0.45 m`（外院 `45×22.5 m`） |
| `solomon_temple.py` | `public/models/solomon-temple.glb` | 所罗门第一圣殿含雅斤波阿斯铜柱（王上 6–7） | 1 肘 = `0.45 m`（铜柱高 `23` 肘） |
| `herod_temple.py` | `public/models/herod-temple.glb` | 希律第二圣殿外院与高台（约 2 / 约瑟夫斯） | `1:4` 沙盘比例（`120×75` 单位） |
| `ark_covenant.py` | `public/models/ark-covenant.glb` | 约柜与施恩座二基路伯（出 25:10–22） | 1 肘 = `0.45 m`（`1.125×0.675×0.675 m`） |
| `bronze_sea.py` | `public/models/bronze-sea.glb` | 铜海与十二铜牛底座（王上 7:23–26） | 1 肘 = `0.45 m`（直径 `4.5 m`） |
| `babel_tower.py` | `public/models/babel-tower.glb` | 巴别多层泥砖塔庙雏形含未完工脚手架（创 11:1–9） | `1:1`（底边 `46×46 m`，高 `36 m`） |
| `jericho_walls.py` | `public/models/jericho-walls.glb` | 耶利哥双重石基泥砖城墙与城门（书 6 / 2:15） | `1:1`（`36×26 m` 防线剖段） |
| `galilee_boat.py` | `public/models/galilee-boat.glb` | 1986 吉诺萨尔一世纪加利利古渔船（可 4） | `1:1`（`8.20×2.30×1.22 m`） |
| `capernaum_synagogue.py` | `public/models/capernaum-synagogue.glb` | 加利利玄武岩台基与石灰岩会堂（可 1:21） | `1:1`（主殿 `24.4×18.7 m` + 边院） |
| `areopagus_parthenon.py` | `public/models/areopagus-parthenon.glb` | 雅典卫城帕特农 8×17 多立克神庙体块（徒 17） | `1:2`（`34.75×15.44×6.85` 单位） |
| `ur_ziggurat.py` | `public/models/ur-ziggurat.glb` | 古吾珥阶梯塔庙与三重汇合大斜坡（创 11:31） | `1:1`（`64×45×27 m`） |
| `roman_grain_ship.py` | `public/models/roman-grain-ship.glb` | 一世纪罗马双桅运粮大船含四锚双舵桨（徒 27） | `1:1`（`36×9.6 m`） |
| `golden_incense_altar.py` | `public/models/golden-incense-altar.glb` | 会幕包金香坛与四角扛杠（出 30:1） | `1 肘 = 0.45 m` |
| `bronze_altar.py` | `public/models/bronze-altar.glb` | 会幕包铜燔祭坛与铜网栅栏（出 27:1） | `1 肘 = 0.45 m` |
| `menorah.py` | `public/models/menorah.glb` | 会幕纯金七灯台杏花杯萼（出 25:31） | `1 肘 = 0.45 m` |
| `showbread_table.py` | `public/models/showbread-table.glb` | 包金陈设饼桌与十二饼金碟（出 25:23） | `1 肘 = 0.45 m` |
| `ishtar_gate.py` | `public/models/ishtar-gate.glb` | 巴比伦青金蓝釉砖伊什塔尔城门（但 1 / 王下 25） | 缩尺遗址体块 |
| `persepolis_apadana.py` | `public/models/persepolis-apadana.glb` | 波斯波利斯双牛头柱廊接见大殿（斯 1 / 尼 1） | 缩尺遗址体块 |
| `giza_pyramids.py` | `public/models/giza-pyramids.glb` | 吉萨三大金字塔与狮身人面像（出 1–12 背景） | 缩尺地形台座 |
| `pharaoh_palace.py` | `public/models/pharaoh-palace.glb` | 新王国埃及塔门与纸莎草列柱王宫（出 5） | 缩尺遗址体块 |
| `solomon_throne.py` | `public/models/solomon-throne.glb` | 所罗门象牙包金六阶十二狮宝座（王上 10:18） | `1 肘 = 0.45 m` |
| `carmel_altar.py` | `public/models/carmel-altar.glb` | 迦密山十二天然石块筑坛与蓄水沟（王上 18:31） | `1:1` 现场比例 |
| `city_of_david.py` | `public/models/city-of-david.glb` | 大卫城阶梯石护坡与锡安城堡（撒下 5） | 缩尺山脊台座 |
| `nineveh_gate.py` | `public/models/nineveh-gate.glb` | 尼尼微城墙与人首翼牛门楼（拿 3） | 缩尺遗址体块 |
| `bethlehem_manger_cave.py` | `public/models/bethlehem-manger-cave.glb` | 伯利恒石灰岩客店岩洞与石槽马槽（路 2） | `1:1` |
| `jacobs_well.py` | `public/models/jacobs-well.glb` | 撒玛利亚叙加石头深井与汲水架（约 4） | `1:1` |
| `pool_bethesda.py` | `public/models/pool-bethesda.glb` | 耶路撒冷毕士大双池与五道柱廊（约 5:2） | 缩尺遗址体块 |
| `golgotha_tomb.py` | `public/models/golgotha-tomb.glb` | 一世纪凿岩墓室与可滚大圆石（太 27 / 约 20） | `1:1` |
| `upper_room.py` | `public/models/upper-room.glb` | 耶路撒冷两层石灰岩马可楼（路 22） | `1:1` |
| `ephesus_theater.py` | `public/models/ephesus-theater.glb` | 以弗所半圆形大理石露天大剧场（徒 19:29） | 缩尺遗址体块 |
| `rome_colosseum.py` | `public/models/rome-colosseum.glb` | 罗马弗拉维圆形大斗兽场多层拱廊 | 缩尺遗址体块 |
| `corinth_bema.py` | `public/models/corinth-bema.glb` | 哥林多大市集大理石审判台 Bema（徒 18:12） | `1:1` |
| `patmos_grotto.py` | `public/models/patmos-grotto.glb` | 拔摩岛海崖玄武岩山洞与石桌（启 1:9） | `1:1` |
| `egyptian_chariot.py` | `public/models/egyptian-chariot.glb` | 古埃及六辐轻型双轮战车（出 14:7） | `1:1` |
| `canaan_tent_camp.py` | `public/models/canaan-tent-camp.glb` | 列祖黑山羊绒张拉帐棚营地（创 12/18） | `1:1` |
| `stone_watchtower_vineyard.py` | `public/models/stone-watchtower-vineyard.glb` | 犹大山地垒石葡萄园守望楼与榨酒池（赛 5 / 太 21） | `1:1` |

## 单个脚本运行

```bash
# 默认导出到 public/models/<name>.glb
/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/tabernacle.py

# 或自定义导出路径
/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/tabernacle.py -- --out /tmp/tabernacle.glb
```

## 一键语法检查与全量批量导出命令

```bash
# 1. 纯 Python 语法检查（无需启动 Blender）
python3 -m py_compile scripts/blender/*.py

# 2. 一键无界面批量导出 12 个新增模型至 public/models/
BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
for s in tabernacle solomon_temple herod_temple ark_covenant bronze_sea babel_tower jericho_walls galilee_boat capernaum_synagogue areopagus_parthenon ur_ziggurat roman_grain_ship; do
  "$BLENDER" -b -P "scripts/blender/${s}.py"
done
ls -lh public/models/*.glb
```
