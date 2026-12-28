# 看到 · 圣经世界 — 真实世界丰富度四波扩张总蓝图

> **执行原则**：**零额外 API 付费**——全部角色多视角生图统一走 Antigravity 订阅内置通道（`image-generator`）+ 本机免费 Python 抠图与步态烘焙脚本（`pack-8dir-sheet.py`、`bake-human-8dir-walk.py`），并采用多线程并行推进；绝不调用付费按量接口。

> **目标**：把「看到 · 圣经世界（SeeBible · 3D Bible Atlas）」从「1 座精装耶路撒冷 + 116 座同一张路人贴图的村落」，分波次升级为**随拉近就能看见各地男女老少、牧人渔夫长老与列邦市民、沿途错落村落、多元活主城与真实人间烟火**的圣经立体世界。

---

## 一、四波演进路线图

| 波次 | 核心目标 | 关键量化指标 | 性能与合规硬预算 |
|---|---|---|---|
| **Wave 1A（本轮上线）** | **9 套真 5×4 活人全图铺开 + 沿途 300+ 座无名 3D 古村落** | 5×4 (`1600×1280`) 8 向活人/骆驼图集由 3 套扩至 **9 套**（新增 `ot_woman_1_8dir`、`ot_elder_8dir`、`shepherd_8dir`、`galilee_fisherman_8dir`、`meso_citizen_8dir`、`greco_roman_citizen_8dir`）；全图 3D 城村扩至 **420+ 座**（含 300+ 座沿途无名古村落）；耶路撒冷与全图城村接入多人群分群 | 每村最多 3 个行人 `InstancedMesh`；`MAX_ACTIVE_VILLAGES = 8`、`MAX_CACHED_VILLAGES = 16`；单文件 `<= 800` 行；全部 9 套 5×4 过像素级 XOR 步态门禁（>=8%） |
| **Wave 1B（纯订阅多线程追发）** | **补齐余下 4 套 8 向人物** | 待订阅生图服务 503 缓解后补出：孩童 `ot_child_8dir`、新约妇人 `nt_woman_1_8dir`、埃及百姓 `egypt_villager_8dir`、罗马士兵 `roman_soldier_8dir` | 零额外费用；过 `pack-8dir-sheet.py` + `bake-human-8dir-walk.py` + `check-world-realism.mjs` 像素门禁 |
| **Wave 2** | **活体牲畜载具 + 第二批职业市民 + 日常微动作** | 新增 8 向绵羊/山羊/毛驴/牛车/渔船 + 祭司/商贩/陶匠；井口打水、打谷场、集市摊位与码头微景 | 牲畜禁弹跳；共享图集进缓存，`dispose()` 不毁共享纹理；复用 `InstancedMesh` 合批 |
| **Wave 3** | **核心圣经大城升级为 AoE2 五层精装活主城** | 复用 `livingCityPrimitives` 分批升级：迦百农渔港、伯利恒/拿撒勒、耶利哥、巴比伦、罗马、雅典/以弗所、亚历山大/歌珊 | 每座活主城配独立 `*Blueprint.ts` 过 `check:cities` 四道反审门禁（出处/时代/0.5m防穿模/360°防倒跑） |
| **Wave 4** | **城际流动生态与昼夜动态** | 古道商队与朝圣客流连通城与城、加利利海/地中海航行渔船商船、黄昏炉火灯影与山野飞鸟 | 不突破 `budget.config.json` 首屏 16KB / 图谱总包 424KB gzip 预算 |

---

## 二、Wave 1 人民与村庄覆盖机制

### 1. 多身份 × 文明分区人群架构（`villagePopulationCatalog.ts` + `israelVillageBuilder.ts`）
- 复用 `loadCityTexture` 跨村共享所有 5×4 贴图，滑出视野释放村级几何与材质时绝不销毁共享纹理。
- 按 7 大文明带与 10 种聚落形态自动分配多组人群并去重合并（每村最多 3 个 `InstancedMesh`），仅在 `near` LOD 挂载与动画步进。

### 2. Step 2 沿途无名 3D 古村落防线（`unnamedVillageCatalog.ts` + `israelVillageStreamer.ts`）
- **静态数据生成**：同文明大区陆路走廊内插点（黎凡特 14–68km / 列邦 14–150km），网格去重得 **300+ 座**，距耶路撒冷 >= 11.8km（避开 11km 精装外环），距有名城邑 >= 4.6km；内置地中海、加利利海（含 2.5km 环湖安全缓冲）、死海、红海/两湾精确水域排除。
- **运行时 DEM 双重熔断**：首次地形采样探测中心与外围 4 向高程，若坡度 `> 0.45`（陡崖）、非裂谷区平海面（`|elev| < 1.2 && maxDiff < 0.35`）或裂谷平坦湖面（加利利海/死海水平面），自动抑制渲染（严格保护约旦河谷/加利利海/死海负海拔岸带陆地聚落）。
