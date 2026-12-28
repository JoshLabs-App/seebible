# 舞台剧模式 · 开发与内容手册

给任何接手的 AI 或人。讲「东西在哪、怎么加、怎么验、哪里会踩坑」。当前进度看 `docs/HANDOFF.md` 第 4 节，决定的来龙去脉看 `docs/DECISIONS.md` D-5～D-8、D-11，硬规则看 `AGENTS.md`「舞台剧模式硬规则」。

入口：`https://kd.askbible.me/?seamless=1`（本机 `npm run dev` 后 `http://localhost:5193/?seamless=1`，用手机宽度看；电脑宽度会先进首页的手机 / iPad 选择框）。

---

## 1. 代码地图

| 做什么 | 在哪 |
|---|---|
| 分幕数据（唯一剧本） | `public/data/beats/{卷}.json`，类型 `src/data/beats/types.ts`，加载 `src/data/beats/loadBeats.ts` |
| 场景物件词表（道具 / 牲畜 / 人群） | `src/data/beats/sceneKinds.ts` |
| 人物造型表（谁在哪段经文用哪套美术、通用形象） | `src/data/beats/genLooks.ts` |
| 人物美术登记 | `src/data/personAssets.ts` 的 `PERSON_SPRITE_REGISTRY` |
| 门禁 | `scripts/check-beats.mjs`（`npm run check:beats`，已并入 `npm run fast`） |
| 听读播放（时间轴、连播、常亮、锁屏控制） | `src/hooks/useChapterPlayback.ts`、`src/utils/verseTimings.ts` |
| 导演（按幕运镜、行程幕、三档降级、台前布景） | `src/components/SeamlessAtlasView.tsx` |
| 底栏 / 目录 / 人物卡 / 全文面板 | `StagePlayBar.tsx`、`BookChapterPicker.tsx`、`StagePersonCard.tsx`、`ScriptureAtlasDrawer.tsx` |
| 引擎：运镜、立牌舞台、点选立牌、专属聚落、时代过滤 | `src/engine/SeamlessAtlasEngine.ts`（`flyThenDrift`、`setCastStage`、`pickStageActor`、`GENESIS_SITE_SETS`、`ThreeAnchorSite.eras`）、`src/engine/StageDirector.ts` |
| 人物库（全本 3,054 人） | `public/data/persons/`，由 `scripts/build-canonical-persons.mjs` 生成 |

## 2. 三档降级

1. **精品舞台**：有卡带舞台的章（目前只有创 27），人物按经文进度走位。
2. **分幕**：有分幕索引的卷（目前只有创世记，50 章 158 幕）。按幕飞到发生地；台前摆人物立牌加名牌，两侧摆经文提到的道具，更外侧是牲畜和人群；地标处是专属聚落。
   - **原生态大地舞台（创 1–2 特例）**：创 1 走 `creationChapterSpec.ts` + `CreationPrimevalMapStage.ts`（九幕，太空层 1–19 节 + 海湾/河谷受造舞台 20–31 节）；创 2 走 `edenChapterSpec.ts` + `EdenGardenMapStage.ts`（八幕，伊甸园、四道河、雾气、百兽命名、造女人）。两章都隐藏后世路线与城邑，顶部用同一个 `CreationStepRail` 显示步序与空间铭牌，镜头按节飞。伊甸坐标经文未能确指，创 2 沿用创 1 同一片真实 30m 地形作示意舞台，不宣称是真实伊甸位置。
3. **仅地点**：其余各卷，整章取一个地点缓慢环绕。

## 3. 铺一卷新的分幕索引

1. 照 `public/data/beats/gen.json` 写 `public/data/beats/{卷}.json`。每幕：`from/to`、`title`（≤14 字）、`event`（只写经文记载的）、`placeId`（发生地，不是仅被提及的地）、`placeLabel`、`placeRef`、`cast`，可选 `toPlaceId`（行程）、`approx`（承上文）、`quiet`（家谱 / 名单 / 讲论）、`placeNote`、`scene`（经文明确提到的物件，出处必须在本幕节范围内）。
2. 登记：`loadBeats.ts` 的 `BOOKS_WITH_BEATS`；`check-beats.mjs` 的 `BOOK_META`（节数表 `scripts/data/verse-counts.json` 已含 66 卷）。
3. 人物造型：仿 `genLooks.ts` 为这一卷建造型表；视图里 `beatActors` 目前写死只处理 `gen`，铺新卷时改成按卷取表。
4. 地标聚落：这一卷常去的地标在引擎里仿 `GENESIS_SITE_SETS` 加专属聚落（没加就走通用聚落）。
5. 过门禁：`npm run fast`。
6. **独立审稿**：另起一个只读的 AI，对照和合本（`01AskBible/public/scripture/cuv-simp/{卷}.json`）逐幕查五类问题：事实是否都在本幕经文里、发生地与提及地、在场人物、分幕边界、有无把神或天使列为人物。创世记那次查出 29 处。
7. `scene` 物件另跑一遍「所引那一节里确有其词」的程序核对。

## 4. 补一批美术

样板：`docs/ART-BATCH-1-GENESIS.md`（清单、提示词、存放、抠图、接入全流程）。要点：

1. 先列清单给 JOSHUA 报张数和做法，他点头再出图。出图工具由他定（ChatGPT 网页版或 Antigravity）。
2. 提示词守 `docs/CHARACTER_ART_SPEC.md`：只画经文写了的；零阴影零底板；统一灰绿背景 `#88A690`。
3. 原图存 `~/素材备份待移/圣经世界/人物原图/<批次>/`，不进仓库。
4. 抠图：`python3 scripts/process-person-sprite.py <原图> <成品.webp> --size 768`（建筑 512）。
5. **抠完必查被手臂、器物围住的背景空洞**（如瓶耳、手臂与身体之间）。脚本只清外围，内部空洞会留下灰绿块。查法：统计不透明像素里接近 `#88A690` 的比例，高于 0.1% 的那张把成片的同色区域设为透明。
6. 拼一张缩略总览图看一眼：有无光环、后世服饰、自带阴影、画风是否一致。
7. 接入：`personAssets.ts` 登记 → `genLooks.ts` 的 `GEN_CAST_LOOKS` 加条目并从 `GEN_GENERIC_LOOKS` 删掉 → 建筑放进对应聚落。

## 5. 验证清单

- `npm run fast` 通过（样式门禁、分幕门禁、类型检查）。
- 手机宽度实测：播放后字幕逐节走、换幕飞镜、行程幕先停后飞且立牌跟到目的地、拖动地图出现「回到演出」、点立牌和人名弹人物卡、目录能选卷选章。
- 375 宽与 1280 宽无横向溢出；电脑上目录、全文、人物卡能用滚轮滚动。
- 控制台无报错。

## 6. 部署

```bash
git fetch origin && git merge origin/main
```

```bash
npm run build
```

```bash
NODE_OPTIONS="--import=file://$HOME/bin/cf-wrangler-net.mjs --no-network-family-autoselection" npx wrangler deploy
```

**顺序不能反**：多条会话同时往 main 推，先构建后合并会用旧包盖掉别人刚上线的改动。部署后用 `shasum` 比对线上 `/pack-manifest.json` 的 `bundleId` 和主脚本与本机 `dist/` 一致。

## 7. 踩过的坑

- **时间轴要用 `cuv-v20` 那一套**（`askbible.me/verse-timings/cuv-v20/`），才和 `media.fhl.net/unvdavid` 录音对得上；根目录那套是另一份录音。
- **判断镜头到达要看 `map.isMoving()`**，地图尺寸变化也会发 `moveend`。
- **分幕索引加载中与「这卷没有」要区分**（`beatsReady`），否则会按第三档乱飞一次。
- **AskBible 经文 JSON 里没有注脚的节是纯字符串**，节号是数组下标加一。
- **MapLibre 的 `zoom` 只能在最外层 `interpolate` 里**，按条件覆盖用引擎里的 `zoomFadeWithOverrides`。
- **底层舞台会拦截滚轮**：新加可滚动面板若不在无缝地图层内，要在 `BibleWorldScene.ts` 的 `isInsideScrollableUi` 登记。
- **实景按时代过滤**：新加精雕实景要填 `eras`，否则会出现在别的时代（读创世记时出现圣殿）。
- **人物库同名人物**靠 `build-canonical-persons.mjs` 的 `PERSON_OVERRIDES` 和「图鉴主书卷必须在此人出现的书卷里」区分；在 worktree 里跑要带 `TIPNR_PATH`。中文名来自 `scripts/data/person-zh-names.json`（已入库，重新生成才需联网跑 `build-person-zh-names.mjs`）。
- **编号用 `~/bin/take-id D|O` 取**，不要自己加一；多条会话并行时会重号。

## 8. 每章场景合理性规则

样板：约 21（D-400）。写或改一章的分幕（`public/data/beats`）与场景（`public/data/scenes/<卷>/<章>.json`）时逐条对照：

1. **人物**：只放经文点名或明说在场的人；有总数的群体按经文拆开写（约 21:2 是彼得、多马、拿但业、西庇太两个儿子、另两个门徒，共七人）。神和天使不列为人物。「人物」面板人数要和 cast 一致。
2. **地点**：`placeId` 是事件真正发生的地方。经文只说「海边」「旷野」「山上」这类露天地点、附近又有城镇地标时，在分幕里写 `stage`（台口坐标、`label`、`clearKm`），`placeId` 仍挂最近的地标；台口 `clearKm` 公里内不铺自动村庄、村民和驼队；村庄连城外耕地、耕牛和走动的村民一起算占地，边缘伸进圈也不画（D-403）。`clearKm` 要大到缩小一档看时画面里也没有村庄（约 21 用 5）。坐标是示意时 `approx: true` 并写 `placeNote` 说明依据。
3. **时间**：`time.sun` 跟经文走（约 21:4「天将亮」用 `dawn`）。**时刻光照（D-501）**：对过经文后在 `time` 里写 `"light": true`，挂这一章场景时地图光线跟着时刻走，卸场景（换章、离开听看、进城）恢复平时的光：
   - `dawn` 光从东边低处来（影子朝西拉长），天空偏淡蓝、地平线偏桃色，地图整体略暖略暗；`dusk` 光从西边来、更橙；`night` 暗蓝月光，地图压暗约四成；`noon` 就是平时的光，不写 `light`（门禁拦）。
   - 改的是山体阴影方向 / 高度 / 明暗色、天空与雾的近景色、一层静态调色罩（缩到 3D 场景那一档才显示）、场景立牌色调；全部一次性改样式，不加逐帧动画、不常驻重绘。
   - 颜色只在 `src/styles/special-tokens.css` 的 `--scene-sun-<时刻>-*`（浅色、深色主题各一套）；方位、高度、阴影强度在 `src/engine/scene/sceneSunLighting.ts` 的 `PROFILES`。
   - 先只开约 21；别的章开之前先确认 `time.sun` 合经文（夜里打鱼、黄昏献祭这类），一章一章开，不要批量写。
4. **道具**：只放经文写到的实物，`ref` 指向写到它的那一节；比喻里的东西（「喂养我的羊」）不上台。
5. **按节上台**：场景元素写 `verses`（如 `"6-14"`），只在这几节显示；`ref` 的节号必须落在 `verses` 里。没写 `verses` 的元素整章都在。
6. **地图场景里不立人物（D-509）**：章节场景只摆场景本身（建筑、器物、动植物），像博物馆沙盘、像帝国时代里的一座城；人物只在下方人物栏站着，地图上不立小人、不挂头顶名牌（JOSHUA 2026-12-06 定「人物只在人物栏」，2026-12-16 再定：「这类人物去掉，只展示场景……人物只展示在前面站立这里就好了」，取代 D-401/D-402 约 21 立小人的做法）。场景 JSON 里的人物元素（`person.*`）可以保留作经文记录和镜头 `focus`，引擎一律不画，也不计入场景贴图预算；村镇自带的静止村民属于地景，不在此列。
6a. **统一比例尺（D-510）**：场景里的房子、器物、动植物按真实高度定大小，每米 12 个场景单位（`ChapterSceneMapStage.ts` 的 `UNITS_PER_M`）。高度写在 `scripts/data/asset-real-heights.json`（米，指整张立牌从脚到顶，如迦拿石屋 6、石缸 0.9、绵羊 0.9、橄榄树级的树 4–8），改完跑 `node scripts/apply-real-heights.mjs` 和 `python3 scripts/assets-build.py --shards-only`。新用到的非人物资产必须先写高度，`check:scenes` 会拦。小手持物（书卷、杯、冠冕、钱币）不低于 8 单位（约 0.7 米）以免看不见；城池、山、圣殿、天象最高 120 单位（约 10 米）以免挤满屏幕。元素的 `scale` 只用来在这个比例尺上微调，不再用来补偿尺寸（JOSHUA 2026-12-16：「石缸是不是跟房子比例不对」）。
7. **不要堆数量**：一百五十三条鱼用一张满网的鱼表现，不摆一百五十三个立牌（分幕 `scene` 的数目另有上限）。
8. **门禁**：`npm run check:scenes` 校验 `verses`、`spread` 格式和 `ref` 范围，并统计「场景地点与分幕地点不一致」的章数；`status: "reviewed"` 的章必须地点一致、每个元素都写 `verses`。改成 reviewed 前要另起一个只读 AI 对照和合本审一遍。

### 8.1 场景元素摆位（D-401～D-404、D-507、D-509）

**人物不上地图**：下面第 1–5、7–9 条原是约 21 立小人的做法，D-509 起人物元素不再画在地图上，这几条只对非人物元素（船、网、炭火、水缸等）还有效；不要再给任何章加小人或头顶名牌。文件样板仍是 `public/data/scenes/john/21.json`。

1. **先按经文分段**：每段在场的东西各写一个元素，同一件东西在不同地方出现就写两个元素，用 `verses` 分开。
2. **资产**：新用到的资产要跑 `python3 scripts/assets-build.py --shards-only` 重切分卷目录，否则线上读不到。
3. **短名牌**：`label` 字段只剩数据意义（门禁仍查 ≤4 字），引擎不画名牌。
4. **水陆分清就用 `at` 指定落点**：湖面、湖岸这种要分清水和陆地的场景，元素直接写 `at: [x, z]`（单位同锚点，x 向东、z 向镜头），写了 `at` 必须写 `verses`。船紧贴岸边、可用 `scale` 放大；陆地上的东西不放在水面上（`check:scene-sanity` 查落水）。
5. **`ref` 指向写到这件东西的那一节**，节号必须落在 `verses` 里。
6. **核对落点**：用 `autoLayout` 算出坐标，换算成经纬度后对照湖岸线再提交。人物元素不参与布局，去掉人物后道具的自动落点会变，改场景后重跑 `check:scene-sanity`。
7. **镜头**：`shots` 的 `focus` 填当段主要元素 id。
8. **不在场就不出现**：`verses` 外的段落里这件东西不显示。
9. **平时不动（D-404）**：元素只在换节时按 `enterFrom` / `walk` 挪到经文写的位置，2–3 秒就停，之后不再有逐帧动画。
10. **地图上的立牌不能点（D-507）**：点上去穿透给地图，不弹人物卡；看人物介绍只从下方人物栏点名字（JOSHUA 2026-12-16：点到小人弹出的卡会挡住屏幕）。别再给地图上的立牌加点选。
11. **路线上的行人（D-507）**：徒步 / 被掳路线上移动的是三个村落同款 8 向手绘行人加一块淡影子（`voyageVehicleRuntime.ts` 的 `WALKER_PARTIES`），不用发光锥形、不加脉冲光环；只在路线推进时迈步，停下就站定。这是路线标记，不算场景人物。

## 9. 章节场景大画面（D-491，样板：出 14 过红海）

在听看页读到有大画面的章，地图飞到地点后淡入一幅分层大画面，按经节分段换景。做一章新的大画面：

1. **素材**：在 `scripts/tableau/` 写一个生成脚本（参照 `build_exo14_redsea.py`），天空、水、地面用程序画，人物和器物只拼本站已有立牌，输出到 `public/sprites/tableau/<章>/`，单张 webp ≤ 350 KB。不用网上图片。
2. **卡带**：再写一个卡带脚本（参照 `exo14_cartridge.py`）生成 `public/data/tableaux/<卷>-<章>.json`：图层框 `box`（单位是画面高度、x 从中线起算）、`depth`（0 远 1 近，决定镜头推近时的视差），每段 `from/to/title/ref`、`show`（图层透明度）、`set`（位移/缩放，以图层底边中点为原点）、`cam`（推近倍数和中心）、`labels`。然后在 `src/data/tableaux.ts` 登记章号。
3. **守则**：同第 8 节，只上经文提到的人和物；神和天使不造像。地点有争议要写 `placeNote`。手机上播放条盖住下方约四分之一，重要内容放在画面高度 8%–75% 之间。
4. **统一地面透视（D-492）**：站在地上的人，身高 = `ground.a ×（脚的高度 − ground.h0）`（过红海 a=0.2646、h0=0.252）。所有人物、战车、主角都按它定大小，摩西这样的主角也和身边众人一样大、脚踩同一地面，不另做一张放大的立牌。生成脚本要把每张人物层里抽样的人（x、脚、身高、种类）写进卡带 `figures`，地面 / 水面层标 `surface: 'ground' | 'water'`，每段写主事件 `focus`。
5. **横竖屏与地图衔接（D-492）**：天空、海、岸铺到 `maxAspect`（过红海 2.2），电脑和 iPad 横屏不留黑边；镜头 `cam.fx` 是画面正中看的那一点，推近倍数在宽屏自动打折（公式见 `tableauLayout.ts` 与 `scripts/tableau/tableau_geom.py`，两边必须一致）。卡带写 `anchor: {lat, lon, layer, at}`，把画面里的事件地点对准地图上的同一经纬度：打开时地图以那一点推近、画面从那一点放大推进；「回到地图」时反过来。
6. **省电**：不加常驻动画；画面完全打开后地图停画。

### 9.1 审片清单（每次发布都要过）

能自动查的由 `npm run check:tableaux`（`scripts/check-tableaux.py`，已进 `fast` 门禁）查；其余逐段看审片图人工核。

| # | 查什么 | 怎么查 |
|---|---|---|
| 1 | 经文顺序与位置对：事件按经节先后出现；云柱火柱的位置合经文（出 14:19–20 起转到以色列营后、隔在两营之间，分海后在走廊尽头、以色列人身后，不挡在水墙前面） | 人工，对着经文逐段看 |
| 2 | 只出现经文提到的人和物，神和天使不造像 | 人工 |
| 3 | 同一地面上的人一样大（主角不另放大） | 自动：抽样身高 ÷ 统一地面透视应有身高，在 0.8–1.25 之间 |
| 4 | 脚踩在地上，不悬空、不站在水面上 | 自动：脚底点下面最上层的 surface 必须是 `ground` |
| 5 | 前后遮挡合理：远的被近的挡，不是反过来 | 自动：两个物体层重叠时，后画的落地线不能比先画的更远（水墙用 `base` 给落地线） |
| 6 | 主事件看得清，不被别的东西挡住 | 自动：`focus` 层被后画图层盖住不超过 30% |
| 7 | 手机竖屏、iPad 竖 / 横屏、电脑横屏都看得到主事件，不落到顶部经文字幕、段名框和播放坞后面 | 自动：四种屏幕下主事件重心在顶部经文字幕下沿与段名框上沿之间、不出左右边 |
| 8 | 宽屏不留黑边 | 自动：maxAspect 以内的屏幕，左右边缘的天空、地面都有画 |
| 9 | 与地图衔接：有 `anchor`，地点对得上地图 | 自动查有没有；地点人工核 |
| 10 | 不和页面控件打架（D-493）：大画面打开时是沉浸模式，时代、尺度、人物 / 现场、指北针等地图控件淡出；仍可见的顶部栏、顶部经文字幕、播放坞、底栏与段名框（放在播放坞正上方）互不重叠，名字标签不压它们、不出屏 | 自动：控件位置照抄 CSS 写在 `scripts/tableau/tableau_geom.py` 的 `page_controls`（改了相关 CSS 要同步），四种屏幕逐段算标签胶囊与控件是否重叠；审片图里画出这些控件，人工再看一眼 |

出审片图：`python3 scripts/tableau/preview_tableau.py public/data/tableaux/<卷>-<章>.json /tmp/tp`，生成 `phone / ipad / ipadL / desk` 四种屏幕的逐段图和总表（和网页同一套摆放算法，并画出打开时仍可见的顶部栏、经文字幕、段名框、播放坞和底栏）。**每次发布，把四种屏幕的审片总表发到这一章的工作线程里给 JOSHUA 看，并按上表逐条写出检查结果**（自动项写通过与否，人工项写看了什么）。
