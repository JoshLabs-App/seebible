# 圣经世界 · 首屏深度优化路线图 & 对标苹果/谷歌地图提速架构

> 记录时间：2026-12-07（紧接第二轮优化 `3e0b6d4` / `D-340` 线上上线之后）  
> 目的：沉淀当前线上瀑布流诊断数据、三档可继续下探的优化方案（A / B / C），以及向 **Apple Maps / Google Maps** 学习的 8 项地图引擎级提速策略与硬门禁升级建议，供后续持续迭代直接按表施工。

---

## 一、第二轮上线后（`3e0b6d4`）线上实测基线与瀑布流拆解

### 1.1 当前线上速度表现（`https://kd.askbible.me/`）
- **`speed-check.mjs`（真 Chrome 5 轮中位数）**：
  - 首页 HTML 接口：**80 ms**（红线上限 `400 ms`）
  - 手机首屏画面（地图画布）：**594 ms**（红线上限 `1000 ms`）
  - 电脑首屏画面（含体验框）：**358 ms**（红线上限 `1200 ms`）
  - 手机地图瓦片就绪：**373 ms**（红线上限 `1200 ms`）
- **单次多网络场景实测**：
  - 手机 Wi-Fi 冷开：地图就绪 **1,419 ms**（首轮冷边缘缓存下 46 请求 / 903 KB 传输，0 失败）；温开 **541 ms**（画布 **353 ms**）。
  - 电脑 Wi-Fi 冷开：地图就绪 **915 ms**（外框 FCP 416 ms / 内框 224 ms / 体验框 475 ms，70 请求 / 984 KB）。
  - 手机 4G（1.6 Mbps / 150 ms RTT）冷开：地图就绪 **3,575 ms**（46 请求 / 537 KB 传输，0 失败）。

### 1.2 线上 54 请求 / 920.5 KB 瀑布流瓶颈拆解
通过 Chrome DevTools Protocol 抓包 `https://kd.askbible.me/`，当前剩余耗时由以下 5 个可定位瓶颈构成：

| 瓶颈项 | 实测数据（线上瀑布流） | 拖慢根因 |
| :--- | :--- | :--- |
| **1. 7 级串行瀑布流** | HTML → `index.js` → `SeamlessRoot/app` → `vendor-maplibre`（晚了 494 ms 才开始下）→ `maplibre-worker`（晚 1.81 s）→ 8 张 DEM（晚 1.90 s）→ `fonts/0-255.pbf`（晚 2.22 s） | `bootPreloadPlugin` 排除了 `vendor-maplibre`，导致 4G 下光串行等网络往返（RTT）就耗掉 **~1 秒** |
| **2. 8 张 DEM PNG 占整页 35%** | **324.1 KB**（6 张 `z=3` 占 243 KB + 2 张 `z=2` 占 81 KB） | PNG 无损压缩率已到极限，单靠 DEM 瓦片就比整个 MapLibre 内核（306 KB）更大 |
| **3. 应用 JS 仍偏重** | 应用 JS 20 个分块共 **194 KB**（`app-*.js` **80.9 KB** + `SeamlessAtlasView-*.js` **66.1 KB**） | 66 卷目录、地标元数据、多抽屉逻辑以及非首屏图层（`historicalAtlasLayers`、`worldCivilizations`、比例尺等）在进首屏时同步拉取 |
| **4. 地图初始化阶段并发干扰** | `sync.askbible.me` 2 个接口、`askbible.me/verse-timings/cuv-v20/GEN-1.json`（耗时 1,022 ms）、`beacon.min.js`（10.2 KB）、缺失 `fonts/Noto Sans Regular/8192-8447.pbf` 触发 404 回源 OpenFreeMap、以及 `bootPreloadPlugin` 产生的 5 个重复 CSS 预加载请求 | 在地图最吃紧的前 1 秒抢占 HTTP/2 并发通道与主线程解析时间 |
| **5. 引擎硬底线期间纯色等待** | `vendor-maplibre`（306 KB）+ `maplibre-worker`（~170 KB）加载编译期间 | `.boot-splash` 目前只是纯色背景，4G 下仍会呈现 2–3 秒纯色过渡 |

---

## 二、还可以往深里挖的 3 档进阶优化方案（A / B / C）

### 方案 A：打平瀑布 + 清零拖累（改动最小、零视觉变动、最稳）
1. **7 级串行打平成 2 级并行**：在 `index.html`（及 Cloudflare Worker 响应头）同波并行预加载 `vendor-maplibre`、`maplibre-gl-worker`、创 1 视口核心 DEM 瓦片、`data/beats/gen.json`、`data/packs/modern-borders-low.json` 与 `fonts/Noto Sans Regular/0-255.pbf`，消除 4–5 个串行 RTT。
2. **非关键请求全部推迟到首帧之后**：把 `sync.askbible.me` 2 个同步接口、`historicalAtlasLayers`、`worldCivilizations`、`SeamlessScaleOverlay`、`AltitudeScaleRuler` 全部延后到 `map.loaded()` 之后再加载；把 0.8 KB 的 `GEN-1.json` 经文时间轴内联进创 1 快照；补收本地 `fonts/Noto Sans Regular/8192-8447.pbf` 消灭最后一个回源 OpenFreeMap；修掉 `bootPreloadPlugin` 的 5 个重复 CSS 预加载请求。
- **预期效果**：手机 Wi-Fi 地图就绪压到 **~350–450 ms**，4G 冷开从 **3.57 s → ~2.1–2.4 s**。

### 方案 B：方案 A + 瘦身重包 + 1:1 封面秒开（推荐，体感跃升最大）
在方案 A 基础上增加三项：
1. **DEM 瓦片 PNG → 无损 WebP（`cwebp -lossless -z 9`）**：保持 100% 原始 RGB Terrarium 编码零精度损失，324 KB 预计压到 **~180–210 KB**。
2. **拆瘦 `app-*.js`（80.9 KB）和 `SeamlessAtlasView`（66.1 KB）**：把 66 卷目录、地标检索、非当前章抽屉 UI 拆出为交互点击时懒加载，首屏应用 JS 再砍掉 **60–80 KB**。
3. **1:1 创世记 1 章静态封面无缝接管**：在 `.boot-splash` 内嵌一张 **~10 KB AVIF/WebP**（与真实 3D 初始机位严丝合缝对齐），HTML 到达后 **150–250 ms 立刻出完整地球/海陆画面**，背后 WebGL 地图 `loaded()` 后 200 ms 淡出接管。
- **预期效果**：体感出画面 **< 250 ms（Wi-Fi）/ < 600 ms（4G）**，真实 3D 可交互 **~300–400 ms（Wi-Fi）/ ~1.5–1.8 s（4G）**，首屏流量压到 **~650–700 KB**。

### 方案 C：架构极限（创 1 首页先不装 MapLibre，首屏 < 120 KB）
结合 `D-339`「创 1–7 用纯展示页、创 8 亚拉拉山起进地图」的边界：如果默认首页（创 1）先走超轻展示层，**首屏不下载 306 KB `vendor-maplibre` + 170 KB `worker` + 324 KB DEM**，改为首帧出来后在浏览器空闲期预热 MapLibre（或进入第 8 章等地图章节时瞬间加载）。
- **预期效果**：首屏总流量从 **920 KB 降至 < 120 KB**，4G 真冷开进 **0.6–0.9 秒**，Wi-Fi **< 250 ms**。代价是需重塑创 1 首页展示视觉与切换过渡。

---

## 三、向 Apple Maps / Google Maps 学习的 8 项工业级地图提速架构

大厂地图（Apple Maps、Google Maps）之所以能做到「点开 0ms 出图、缩放零白屏、飞镜不卡顿」，靠的不是让 WebGL 硬等网络，而是以下 **8 个工程机制**。结合圣经世界现有技术栈（`MapLibre + pmtiles + Cloudflare Workers + Vite + iOS/Android 轻壳`），按落地优先级与 ROI 整理如下：

### 1. 首帧静态/上次停留快照 + 无缝淡出接管（体感 0ms 秒开 · ROI 最高）
- **大厂做法**：Apple Maps / Google Maps 启动瞬间永远先贴上一次退出时的低分屏幕快照（或内置初始地球底图），同时隐藏控件交互就绪态，等背后金属/WebGL 引擎首帧就绪后 150–200 ms 叠化替换。
- **圣经世界落地**：首次访问在 `.boot-splash` 贴 1:1 创 1 静态封面（~10 KB AVIF/WebP）；复访用户在页面 `visibilitychange` / 离开前用 `canvas.toDataURL('image/webp', 0.65)` 截取一张 ~15 KB 缩略图存 `localStorage` 或 IndexedDB，下次打开 50 ms 先铺上次视角画面。

### 2. 单包瓦片协议取代碎请求（PMTiles / Boot Pack + `addProtocol` · ROI 极高）
- **大厂做法**：不会让首屏并发 8–16 个独立 PNG 瓦片（HTTP 请求头、排队与跨图片压缩浪费严重），而是打包成单个带空间索引的紧凑二进制包，通过一次 Range/单包请求拿到整个视口所需的瓦片集合。
- **圣经世界落地**：仓库已经安装了 `pmtiles` 依赖，无需引新包！把 `z0–z4` 115 张 DEM 无损 WebP（或至少创 1 视口 `z2–z3` 8 张）合并为一个 `boot-dem-z0-4.pmtiles` 或单文件 `boot-dem-pack.bin`，通过 `maplibregl.addProtocol('seebible-dem', ...)` 内存切片解压：8 个请求变 **1 个请求**，还能吃到跨瓦片字典压缩红利，省下数个 TLS/HTTP2 队列往返。

### 3. 渐进式低清先亮（Overzooming）+ 飞行中冻结高 Zoom 拉取（ROI 高）
- **大厂做法**：缩放到新区域或高速飞镜时，优先用低级已缓存瓦片放大糊一层兜底（保证永远先有地形不白屏），飞镜途中**绝不沿途下载中间 Zoom 的一次性废瓦片**，等相机落地静止（`moveend`）再拉当前落点高清瓦片。
- **圣经世界落地**：
  - 首屏先喂 2 张 `z=2`（仅 ~45 KB）立刻点亮全中东地球轮廓，再异步补 `z=3` 高清细节；
  - 在 `SeamlessAtlasEngine` 跨章长途 `flyTo` 时临时挂起 `z>=5` 外部瓦片/矢量拉取，飞行全程纯用本地常驻 `z0–z4` 丝滑过渡，落地后才按需拉取局部高精度层，彻底避免 4G 下飞镜中途拥堵卡死。

### 4. 基于圣经章幕顺序的预测式预取（Predictive Prefetch · 圣经世界独有优势）
- **大厂做法**：根据用户高频通勤目的地和缩放方向预测下一块瓦片。
- **圣经世界落地**：我们比普通地图拥有**100% 确定性的经文剧情线**（66 卷 / 1,189 章 / 2,291 幕）！在当前幕 `idle` 空闲期（且非 `navigator.connection.saveData` 省流模式下），静默预热下一幕发生地的 4 张邻近瓦片 + 下一章 `beats/*.json` 与关键立牌，实现用户点「下一章 / 下一幕」时 **0ms 瞬切**。

### 5. 二进制紧凑矢量 + Worker 零拷贝（MVT / TypedArray · ROI 中高）
- **大厂做法**：所有国界、道路、水系、标签全用 Protobuf 矢量瓦片（MVT）在独立 Worker 线程直接解码进 WebGL `VertexBuffer`，主线程 0 `JSON.parse`、0 GC 卡顿。
- **圣经世界落地**：把 `modern-borders-low.json`（17 KB）、古水系、保罗/亚伯拉罕古道、聚落圆点逐步迁到静态 `.pmtiles` 矢量瓦片或紧凑二进制 `Float32Array`（用 `Transferable` 零拷贝传给 Worker），消灭主线程 GeoJSON 解析与 Worker 跨线程结构化克隆开销。

### 6. 冷启极简 Style + 延迟 Shader 编译（Shader Pre-warming 拆分 · ROI 中）
- **大厂做法**：首屏初始化只编译当前画面真正可见的着色器（Shader），卫星模式、3D 建筑、热力/专题覆盖层全部延迟到需要时再挂载。
- **圣经世界落地**：初始传给 `new maplibregl.Map({ style })` 的图层仅保留创 1 全局视角必需的 3–4 个核心层（海洋基底、羊皮纸地形山影、古海/现代国界低缩线），把卫星图 source、聚落层、历史文明层、`Three.js` CustomLayer 推迟到 `map.once('idle')` 或用户进入对应 Zoom/模式后再 `addSource` / `addLayer`，大幅削减低端手机首次编译 WebGL Shader 导致的 150–300 ms 主线程卡顿。

### 7. Cloudflare 边缘 `103 Early Hints` + HTTP/3（QUIC）（ROI 中）
- **大厂做法**：服务端在吐出 HTML 主文档之前或同时，通过 `103 Early Hints` 提前告诉浏览器去拉核心 JS 与静态包，把 HTML TTFB 等待时间变成并行下载时间。
- **圣经世界落地**：`worker/index.js` 在处理 `/` 文档响应时追加核心依赖的 `Link: </assets/...>; rel=modulepreload` 及 `/dem-tiles/...` 预加载头，配合 Cloudflare 默认开启的 HTTP/3 (QUIC)，把当前等待 HTML 返回的 ~80–150 ms 窗口直接复用起来。

### 8. 五端薄壳本地协议直出 + SW 核心壳 CacheFirst（ROI 极高）
- **大厂做法**：App 端基础风格包、全球 `z0–z4` 轮廓与通用字形随 App 打包直读闪存，实现真正的 0 网络冷开。
- **圣经世界落地**：
  - iOS / Android 原生轻壳通过 `WKURLSchemeHandler` / `WebViewAssetLoader` 将核心 JS、本地字形、以及 `z0–z4` WebP 瓦片包直接从本地资源目录拦截返回（零 HTTP 往返）；
  - Web 端让 `public/sw.js` 在激活期按轻量核心清单预缓存 `index` + `SeamlessRoot` + `vendor-maplibre` + `z2` 基础瓦片，确保复访（Warm Open）稳定压进 **< 200 ms**。

---

## 四、后续落地时同步升级的硬门禁建议（接续 `D-340`）

每次按上述方案推进一轮后，同步把红线写进自动化门禁防止回退：
1. **`scripts/check-budget.mjs`**：增加首屏 HTML `bootPreloadPlugin` 清单校验——禁止重复注入同名 CSS，且严禁超过预算阈值。
2. **`scripts/check-contracts.mjs`**：新增「首屏零外部域名阻断」与「最大串行资源链条校验」，并锁死 `z0–z4` DEM 瓦片包总体积上限（如转型为无损 WebP/PMTiles 后锁死 `<= 220 KB`）。
3. **`scripts/speed-check.mjs`**：随着方案 A/B 落地，分阶段把上限从 `400 / 1000 / 1200 / 1200` ms 继续下探至 `300 / 600 / 800 / 700` ms。

---

## 五、第三～五轮已落地结果（`D-341` / `D-342` / `D-343`，2026-12-07）

- **第三轮（`D-341`）**：全量 115 张 DEM 转无损 WebP + `boot-pack.bin`（`dempack://`）+ 飞行冻结 + 拆分 `bibleAllRoutesData` + 延迟卫星/聚落/同步/比例尺 + 1:1 封面 + Early Hints。
- **第四轮（`D-342`）**：`z=2,3` 量化 + 11 瓦片单包 `boot-pack.bin`（190.5 KB）+ Worker `as="fetch"` Blob 零重复预热 + `10.3 KB` 内联封面 + HTML `<head>` 瀑布重排 + `worker/index.js` `/fonts/*.pbf` 压缩。
- **第五轮（`D-343`）**：`public/_headers` `/fonts/*` 启用 Cloudflare 边缘压缩 + 清空非首屏 `BOOT_AUX_FETCH_PRELOADS`；`z=0..3` DEM 高程域保海岸线 128×128 重打 `boot-pack.bin`（**67.96 KB**）；`postBootLayers` / `worldSoundscapeEngine` / `sceneSoundProfiles` / `SeamlessLandmarkCard` 拆包懒加载（`SeamlessAtlasView` **49.46 KB gz**、`app` **29.97 KB gz**）；创 1 单章内联分幕 `GEN1_INLINE_BEATS`；并全面收紧 `budget.config.json` / `check-budget.mjs` / `check-contracts.mjs` / `check-beats.mjs` 永久红线。
- **第六轮（`D-344`，Web 端现有架构终极收口）**：删除死依赖 `pmtiles`（`vendor-maplibre` 降至 **288.26 KB**）；古水系 6 图层迁入 `postBootLayers`；`askbibleAuth` / `sceneKinds` / `bookRoute` / `StagePersonCard` 全部拆包懒加载（`SeamlessAtlasView` 降至 **38.53 KB gz**，并行预加载总图谱降至 **413.4 KB**）；`maplibre-gl-worker` 补入 `103 Early Hints`；构建期向 `dist/sw.js`（`seebible-v8`）自动注入全部首屏核心静态资产；门禁全线收紧锁死。
