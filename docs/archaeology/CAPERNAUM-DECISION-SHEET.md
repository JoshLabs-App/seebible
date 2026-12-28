# 迦百农 S 级考古定案与圣经博物馆同源决断单（`D-361`）

> 唯一真源：`src/data/archaeology/capernaum.dossier.json`  
> 冻结史料：`docs/sources-frozen/capernaum/manifest.json`（OpenBible Geo / 和合本四福音书 / 约瑟夫斯《犹太战史》3.10.8 / 艾杰里亚朝圣记 / Corbo & Loffreda 方济各会发掘 / 1986 基诺萨尔古船）

---

## 一、核心史实与防穿越硬锁（7 项硬锁）

| 编号 | 定案要点 | 冻结史料依据 | 确定度 |
| :--- | :--- | :--- | :--- |
| 1 | 坐落于海拔约 **-212 m** 加利利海西北岸约旦裂谷火山岩岸，全村无城防高墙、清一色**未琢黑色火山玄武岩**民居与木梁芦苇泥顶（可 2:4 可拆通房顶） | 太 4:13；可 2:4；Corbo Insulae 报告 | `考古确凿` |
| 2 | **一世纪黑玄武岩会堂（22×16.5 m）vs 四世纪白石灰岩大礼堂（24.2×18.5 m）严禁混层**：福音书场景绝不展示晚三百年的白色石灰岩哥林多柱殿 | 可 1:21；路 7:5；Corbo 地层发掘 | `主流拟定` / `考古确凿` |
| 3 | **彼得之家（Insula I）**：会堂以南约 30 m，内部约 5.8×6.45 m 的方室于 1 世纪下半叶改作 *domus ecclesiae* 聚会处；5 世纪中后期上盖**拜占庭八角纪念堂** | 可 1:29–33；艾杰里亚朝圣记；Loffreda | `主流拟定` / `考古确凿` |
| 4 | **1986 基诺萨尔一世纪木质渔船**：雪松船板 + 橡木肋骨榫卯工艺，实测 **8.2 m × 2.3 m × 1.3 m**，碳-14 定年公元前 50–公元 50 年 | 可 4:35–41；路 5:1–11；Yigal Allon 馆 | `考古确凿` |
| 5 | 村内广泛出土**玄武岩驴拉大磨石（*mola asinaria*）与榨油石臼**，对应太 18:6 警世比喻与加利利渔农经济 | 太 18:6；迦百农遗址室外发掘 | `考古确凿` |
| 6 | **沿海大道 Via Maris 与马太税关（*telōnion*）**：迦百农紧贴安提帕与腓力领地边境咽喉，合理置设税关与百夫长小队 | 太 9:9；可 2:14；太 8:5–10 | `主流拟定` |
| 7 | 约瑟夫斯所述浇灌革尼撒勒平原之**「迦百农泉」**（塔布加七泉 vs 近村古泉）保持诚实标注，不强作单一结论 | 约瑟夫斯《犹太战史》3.10.8 | `两说并陈` |

---

## 二、既有 3D GLB 资产绑定

1. `/models/capernaum-synagogue.glb`：锁定节点 `synagogue_basalt_stylobate`, `synagogue_cedar_doors`, `synagogue_limestone_walls`, `synagogue_terracotta_roof`，注明其呈示底层 1 世纪玄武岩基台与上层 4 世纪白石灰岩柱墙的双层叠压结构。
2. `/models/galilee-boat.glb`：锁定节点 `galilee_hull_planks`, `galilee_oak_frames_rig`, `galilee_sail_nets`, `galilee_stern_cushion`，1:1 对标 1986 年基诺萨尔出土渔船实物形制。
