# CODE_MAP — 圣经世界代码地图

> 由 `npm run map` 自动生成，开工先读本图按需切片。`npm run check:map` 检查是否过期（已挂进 `npm run fast`）。

## 不许手改 / 改前必读

| 路径 | 原因 |
| :--- | :--- |
| `docs/CODE_MAP.md` | 生成文件，`npm run map` 重生成 |
| `dist/pack-manifest.json · dist/dlc-manifest.json` | 构建生成 |
| `apps/*/app-pack` | `npm run android:sync` / `ios:sync` 生成 |
| `public/data/kandao-chapter-index.json` | `npm run index` 生成 |
| `scripts/boundaries.config.json` | 依赖方向门禁，放宽须写 DECISIONS（D-13） |
| `scripts/budget.config.json` | 体积预算门禁，放宽须写 DECISIONS（D-321） |
| `public/sw.js` | 改缓存策略要同时想清旧外壳/旧 chunk 兜底（D-322） |
| `src/utils/assetUrl.ts · scripts/gen-pack-manifest.mjs` | Core Pack 收录规则两处必须一致 |

## 同名防坑（同名不同文件，改前确认是哪一个）

| 文件名 | 位置 |
| :--- | :--- |
| `gospels.ts` | `src/data/chapterShots/gospels.ts` / `src/data/routes/gospels.ts` |

另：精灵图同图异路径统一走根目录，见 `src/data/spriteAliases.ts`。

## 文件职责

| 文件路径 | 职责摘要 |
| :--- | :--- |
| `src/App.tsx` | 圣经世界主舞台（上世界 · 下三段阻尼抽屉） |
| `src/PlatformGate.tsx` | 官网首页入口（Platform Gate） |
| `src/audio/cosmicJourneyScore.ts` | 宇宙之旅配乐引擎（事项 216 第三轮）：全部由浏览器现场合成（Web Audio），不用音频文件、不调任何模型或接口。 |
| `src/audio/genesis1SoundSynth.ts` | 《创世记》第 1 章 · 零体积纯 WebAudio 程序化神圣声景与触控和声合成器 |
| `src/audio/sceneSoundProfiles.ts` | 圣经世界 · 全本 66 卷 1,189 章 · 160 项声景画像解析器（Scene Soundscape Profiles v3） |
| `src/audio/soundCatalog.ts` | 圣经世界 · 全本 66 卷 1,189 章 · 160 项声音资产总目录与多端流式寻址器 |
| `src/audio/soundscapeState.ts` | 场景声景轻量开关状态（零音频引擎与剧本依赖，供顶栏首帧渲染使用，D-343） |
| `src/audio/worldSoundscapeEngine.ts` | 圣经世界 · 《帝国时代 II》级纯净双层声景混音引擎（WorldSoundscapeEngine v4） |
| `src/cartridges/acts/athens.ts` | 《使徒行传》第 17 章 · 雅典亚略巴古与卫城山下 3D 实景卡带（保罗第二次宣教行程） |
| `src/cartridges/exodus/sinai.ts` | 《出埃及记》14 & 19 & 40 章 · 西奈山何烈旷野与会幕安营 3D 实景卡带 |
| `src/cartridges/gen/ch27.ts` | 《创世记》第 27 章零运行时声明式剧本卡带（别是巴 · 以撒帐棚四幕剧） |
| `src/cartridges/gen/ch33.ts` | 《创世记》第 33 章零运行时声明式剧本卡带（经真实圣经历史地理严格核审版） |
| `src/cartridges/gen/creation.ts` | 《创世记》第 1 章 · 创世之前至六日受造 3D 实景卡带 |
| `src/cartridges/gen/moriah.ts` | 《创世记》第 22 章 · 摩利亚山献以撒（耶和华以勒）3D 实景卡带（列祖时代 · 约前 2050 年） |
| `src/cartridges/gospels/calvary.ts` | 《路加福音》23–24 章 /《约翰福音》19–20 章 · 各各他与园中滚石空坟墓 3D 实景卡带（第一世纪 · 约主后 30–33 年） |
| `src/cartridges/gospels/galilee.ts` | 《马可福音》第 4 章 / 《马太福音》4–5 章 · 加利利海与迦百农 3D 实景卡带 |
| `src/cartridges/kingdom/carmel.ts` | 《列王纪上》第 18 章 · 迦密山十二石坛与求火祈雨 3D 实景卡带（南北王国时期 · 约前 860 年） |
| `src/cartridges/kingdom/temple.ts` | 《列王纪上》第 8 章 · 耶路撒冷所罗门圣殿落成 3D 实景卡带（王国时代 · 约前 959 年） |
| `src/cartridges/loadCartridge.ts` | 零首包体积 · 章节 3D 卡带按需动态加载器（Dynamic Cartridge Micro-Loader） |
| `src/cartridges/revelation/patmos.ts` | 《启示录》第 1 & 21 章 · 拔摩海岛与亚细亚七教会 3D 实景卡带（新约完成 · 约公元 95 年） |
| `src/cartridges/stageRegistry.ts` | 舞台剧第一档精品卡带注册表（按需动态懒加载版） |
| `src/cartridges/types.ts` | 零运行时章节卡带强类型定义（Cartridge Schema） |
| `src/components/AltitudeScaleRuler.tsx` | 地图两侧共用的垂直拉杆（右：远近尺度；左：时代；太空页：宇宙尺度）。 |
| `src/components/AskBibleLoginSheet.tsx` | 邮箱识别码登录抽屉（iPhone 原生底部抽屉样式） |
| `src/components/AudioSeekBar.tsx` | 整章音频进度条（100% 对齐 AskBible ReadScripturePlaybackDock）： |
| `src/components/BibleAtlasHud.tsx` | 全圣经 32 条路线（创世记至启示录含保罗四次旅行）与同时期世界主要文明对照地图浮层（BibleAtlasHud） |
| `src/components/BibleBooksDrawer.tsx` | 全圣经 66 卷交互书卷目录与历史年代排布抽屉（BibleBooksDrawer + BibleBookNoteCard） |
| `src/components/BibleCharactersDrawer.tsx` | 圣经人物馆抽屉（BibleCharactersDrawer） |
| `src/components/BiblicalStructure3DViewer.tsx` | 圣经核心建筑 3D 交互剖面解剖展台（BiblicalStructure3DViewer） |
| `src/components/BookChapterPicker.tsx` | 圣经目录选择弹层在看到里的接线。界面、操作、文案、书卷名与分类色全在共用组件 |
| `src/components/BottomSheet.tsx` | 苹果原生手感三段阻尼资料抽屉（Bottom Sheet） |
| `src/components/CosmicTelemetryHud.tsx` | 地球至无限 · 实时动态宇宙遥测数字与生命脉搏引擎（CosmicTelemetryHud） |
| `src/components/CosmosKindTag.tsx` | 共用小标签（事项 243）：一个很小的圆角字标，写明眼前的画面是实拍、合成纹理、示意还是艺术家构想。 |
| `src/components/CreationStepRail.tsx` | 章节步序导览条与空间铭牌（创 1 受造九幕、创 2 伊甸八幕共用） |
| `src/components/EraTimelineRuler.tsx` | 左侧「时代」拉杆：和右侧远近拉杆是同一个组件（AltitudeScaleRuler），只是档位换成时代。 |
| `src/components/ExplorePageView.tsx` | 独立「探索」页（与 AskBible 探索页对齐）： |
| `src/components/GenesisAtlasHud.tsx` | 《创世记》全境古邦国、全部 10 条史诗路线、城邑建筑与地理特色导览浮层（GenesisAtlasHud） |
| `src/components/GenesisCreationCanvas.tsx` | 《创世记》第 1 章 · 全场景交互式 Three.js 舞台组件（支持读经模式内嵌与独立全屏圣殿共用） |
| `src/components/HistoryElevationPanel.tsx` | 历史纵深与圣地真实海拔剖面面板（HistoryElevationPanel） |
| `src/components/IosSheet.tsx` | iPhone 原生式控件集（单一来源）：底部抽屉（grabber + 导航栏「完成」）、分组列表行、 |
| `src/components/JourneyCatalogDrawer.tsx` |  |
| `src/components/LinkedRows.tsx` | 人物与文物互通的列表（D-523）：人物卡「相关文物」与展品页「相关人物」共用同一种行， |
| `src/components/PersonScriptureRefItem.tsx` | 人物详情卡片中的 AskBible 核心经文条目： |
| `src/components/ScriptureAtlasDrawer.tsx` | 全文读经抽屉（舞台剧模式的「切到文字」一面）。 |
| `src/components/SfIcons.tsx` |  |
| `src/components/ShellErrorBoundary.tsx` |  |
| `src/components/StageCastStrip.tsx` | 地图底部人物立牌栏 + 一枚小圆键收起 / 展开（左下角的胶囊已让给「时代」拉杆）。 |
| `src/components/StagePersonCard.tsx` | 舞台人物浮动详卡：点 3D 立牌或地图人物名弹出。 |
| `src/components/StagePlayBar.tsx` | 全局统一读经播放坞（100% 对齐 AskBible ReadScripturePlaybackDock + ScriptureDockNowPlaying + D-320/D-322）： |
| `src/components/bibleCharacters/CharacterFootprintsView.tsx` |  |
| `src/components/bibleCharacters/characterLabels.ts` |  |
| `src/components/castSpriteBox.ts` | 人物栏立绘的大小与占位（纯函数，单测 tests/cast-sprite-box.test.mjs）。 |
| `src/components/railDragSession.ts` | 远近拉杆「一根杆拉到底」的跨画面拖动会话（D-538）。 |
| `src/data/ancientWaterways.ts` | 圣经核心古水系轻量矢量（~4 KB）： |
| `src/data/apostles/apostlesPart1.ts` | 十二使徒专辑（上）：彼得、安得烈、西庇太的儿子雅各、约翰、腓力、巴多罗买。 |
| `src/data/apostles/apostlesPart2.ts` | 十二使徒专辑（下）：多马、马太、亚勒腓的儿子雅各、达太、奋锐党的西门、加略人犹大， |
| `src/data/apostles/index.ts` | 博物馆「十二使徒」专辑：入口数据与地图机位换算（纯数据）。 |
| `src/data/apostles/types.ts` | 博物馆「十二使徒」专辑的数据类型与几何小工具（纯数据，不引用 engine / 界面层）。 |
| `src/data/appVersion.ts` | 应用版本号与构建时间（统一供设置页展示，严禁外露在主界面） |
| `src/data/archaeology/museumHallByLandmark.ts` | 地图地名 / 城标对应的博物馆展馆（D-389）：点这些地名就地弹展馆详情（简介 + 全馆照片瀑布流 + 各展品）， |
| `src/data/archaeology/museumHome.ts` | 博物馆首页目录（D-524）的按需加载与搜索：人物、考古、场景三类，供三排货架、完整列表和搜索共用。 |
| `src/data/archaeology/museumMapPick.ts` | 3D 地图点建筑 / 地标，弹出对应博物馆展品（D-382）：地图到博物馆的反向入口。 |
| `src/data/archaeology/museumModels.ts` | 博物馆展品卡「3D 转着看」对应的模型（public/models/museum/*.glb）。 |
| `src/data/archaeology/museumPackLoader.ts` | 圣经博物馆资料库静态微包按需加载器（D-12 / D-341） |
| `src/data/archaeology/museumPeople.ts` | 文物与圣经人物对应表（D-523）的按需加载与查询。 |
| `src/data/archaeology/museumSiteCameras.ts` | 《圣经博物馆》3D 地图细节现场机位真源 |
| `src/data/archaeology/types.ts` | 圣经考古审理定案卡 & 圣经博物馆资料库 · 唯一强类型 Schema（纯数据，严禁引用 three 或 src/engine/） |
| `src/data/architectureLab.ts` | 真实长度/跨度（米） |
| `src/data/askbibleFigures.ts` | 01AskBible 全量 104 位圣经人物图鉴索引（外置按需加载，数据位于 /data/packs/askbible-figures.json） |
| `src/data/assetLibrary/loadCatalog.ts` | 按卷资产目录与章节场景索引加载器（纯数据层，避免全量下载 192KB+ 总目录及无场景章 404）。 |
| `src/data/assetLibrary/types.ts` | 资产库目录（public/assetlib/catalog.json，由 scripts/assets-build.py 生成）与章节场景描述 |
| `src/data/beats/allBookCastLooks.ts` | 全书 66 卷人物立牌统一路由与时代分期造型表 |
| `src/data/beats/bookLooks.ts` | 按卷路由人物立牌造型表（创世记 / 出埃及记精细分节表 + 其余 64 卷全书统一路由） |
| `src/data/beats/bookRoute.ts` | 全卷章节路线生成器（数据唯一来自经文分幕索引 BookBeats + 地标库 BIBLE_LANDMARK_BY_ID） |
| `src/data/beats/castEnglishNames.ts` | 人物栏名牌的英文名（JOSHUA 2026-12-20，D-556）：英文界面下名牌显示英文名。 |
| `src/data/beats/castTier.ts` | 人物栏的三级分层（JOSHUA 2026-12-15「人物主动展示，主要人物出来」）： |
| `src/data/beats/exoLooks.ts` | 出埃及记人物立牌造型表：某人在某段经文里用哪一套已有美术（personAssets.ts 的 variantId）， |
| `src/data/beats/gen1InlineBeats.ts` | 创世记第 1 章内联分幕数据（D-343）：首屏同步可用，无需冷开提前下载 78 KB 全卷 beats/gen.json。 |
| `src/data/beats/genLooks.ts` | 创世记人物立牌造型表：某人在某段经文里用哪一套已有美术（personAssets.ts 的 variantId）。 |
| `src/data/beats/loadBeats.ts` | 经文分幕索引按卷懒加载器（内存缓存；没有数据的卷返回 null，播放器自动降级） |
| `src/data/beats/sceneKinds.ts` | 分幕「场景物件」词表：一幕里经文明确提到的道具、牲畜、人群，用已有美术摆到台前。 |
| `src/data/beats/shortCastName.ts` | 人物栏名牌的极简短名（JOSHUA 2026-12-12「人物的名字应该极简」）： |
| `src/data/beats/types.ts` | 经文分幕索引（Scene Beats）强类型定义 —— 舞台剧模式的唯一剧本数据源（DECISIONS D-7） |
| `src/data/bibleAllRoutes.ts` | 全圣经地理与全部 32 条历史路线统一总库轻壳（创世记至启示录） |
| `src/data/bibleAllRoutesData.ts` | 全圣经地理与全部 32 条历史路线数据本体（按需懒加载模块） |
| `src/data/bibleBooks66.ts` | 全圣经 66 卷地理坐标、双轨排序（正典顺序 1–66 / 真实历史年代排布 1–66）与路线地标总库 |
| `src/data/bibleCharacters.ts` | 圣经人物馆核心数据（O-4：选一人走完一生 + 同代人物图谱 + 救赎家谱） |
| `src/data/bibleWorldTypes.ts` | 全圣经地理与历史路线统一数据结构（创世记至启示录 66 卷通用契约） |
| `src/data/books/ntGeneralAndRevelation.ts` | 新约：普通书信与启示录（58–66） |
| `src/data/books/ntGospelsActs.ts` | 新约：四福音书与教会历史（40–44） |
| `src/data/books/ntPaulAndGeneral.ts` | 新约：保罗书信（45–57） |
| `src/data/books/otLawHistory.ts` | 旧约：摩西五经与历史书（1–17） |
| `src/data/books/otMinorProphets.ts` | 旧约：小先知书（28–39） |
| `src/data/books/otPoetryMajorProphets.ts` | 旧约：诗歌智慧书与大先知书（18–27） |
| `src/data/books/types.ts` | 全圣经 66 卷地理坐标、双轨排序（正典顺序 1–66 / 真实历史年代排布 1–66）与路线地标总库 |
| `src/data/chapterShots/acts.ts` | 使徒行传按章运镜数据（D-539 样板卷）。 |
| `src/data/chapterShots/backdrops.ts` | 嵌入路线图的整条背景路线（事项 45，D-578）：本章没有命名路线时，AskBible 读经页的路线图在本章几段之下 |
| `src/data/chapterShots/chronicles.ts` | 历代志上下按章运镜数据（O-69 铺开收尾第二批，2026-12-21，D-557）。 |
| `src/data/chapterShots/conquest.ts` | 约书亚记、士师记按章运镜数据（O-69 铺开第二批，2026-12-20，D-557）。 |
| `src/data/chapterShots/corridors.ts` | 按章运镜共用的陆路走廊（O-45 事项 45，2026-12-24，D-578）：把「两点连直线」改成沿大路走。 |
| `src/data/chapterShots/custom.ts` | 按章运镜的单章定制登记处（O-69，JOSHUA 2026-12-19：大部分章用统一运镜，每一章可以按内容单独优化）。 |
| `src/data/chapterShots/drawPace.ts` | 按章运镜的路线走多快（D-550，JOSHUA 2026-12-19「太快，要缓慢地走」）。 |
| `src/data/chapterShots/genesis.ts` | 创世记、路得记按章运镜数据（O-69 铺开收尾第一批，2026-12-21，D-557）。 |
| `src/data/chapterShots/gospels.ts` | 四福音按章运镜数据（O-69 试做，2026-12-19）。 |
| `src/data/chapterShots/index.ts` | 按章运镜数据入口（D-539）：哪几卷有数据、按需取。 |
| `src/data/chapterShots/kings.ts` | 列王纪上下按章运镜数据（O-69 铺开第四批，2026-12-20，D-557）。 |
| `src/data/chapterShots/postexile.ts` | 以斯拉记、尼希米记、以斯帖记按章运镜数据（O-69 铺开收尾第二批，2026-12-21，D-557）。 |
| `src/data/chapterShots/prophets.ts` | 先知书（大小先知 17 卷）与启示录按章运镜数据（O-69 铺开收尾，2026-12-21，D-557）。 |
| `src/data/chapterShots/samuel.ts` | 撒母耳记上下按章运镜数据（O-69 铺开第三批，2026-12-20，D-557）。 |
| `src/data/chapterShots/shotPlanner.ts` | 按章运镜的纯计算（D-539）：一章的路线怎么切、换章拉多高、停留时拉到多远。 |
| `src/data/chapterShots/stationary.ts` | 诗歌、智慧书、书信按章运镜数据（O-69 铺开最后一批，2026-12-21，D-557）。 |
| `src/data/chapterShots/torah.ts` | 利未记、申命记按章运镜数据（O-69 铺开收尾第一批，2026-12-21，D-557）。 |
| `src/data/chapterShots/types.ts` | 按章运镜数据（D-539）：一章停在哪里、属于哪一段行程、走到第几站。 |
| `src/data/chapterShots/wilderness.ts` | 出埃及记、民数记按章运镜数据（O-69 铺开第一批，2026-12-20，D-557）。 |
| `src/data/cityTimelapseExtras.ts` | 扩展城市千年时光切片（巴比伦 / 以弗所 / 罗马 + 耶路撒冷目录统一） |
| `src/data/coastalLagoons.ts` | 尼罗河三角洲与西奈北岸的沿海潟湖，以及两河下游的干陆范围（事项 45，D-578）。 |
| `src/data/cosmicJourney/deepPath.ts` | 出太阳系以后的飞行路径（事项 216 第四轮）：层级 2.45 到 5.7，全在银河坐标里（见 galactic.ts）。 |
| `src/data/cosmicJourney/distance.ts` | 宇宙之旅的仪表读数（事项 216 第三轮）：层级换算成「距地球多远」，再由它得出光行时间、 |
| `src/data/cosmicJourney/galactic.ts` | 银河坐标系里的世界（事项 216 第四轮）：银河模型、本星系群、宇宙网、近邻恒星都在这一个坐标系里，位置固定。 |
| `src/data/cosmicJourney/galacticMain.ts` | 主场景包要用的银河坐标数字（事项 216 第四轮，D-574）。由 scripts/gen-cosmic-path-table.mjs 从 galactic.ts 算出，不要手改。 |
| `src/data/cosmicJourney/nearStarCatalog.ts` | 近邻恒星与全天亮星（事项 216 第四轮）。 |
| `src/data/cosmicJourney/nebulaCatalog.ts` | 路上掠过的星云与星团（事项 216 第五轮，D-582；只在按需下载的飞行包里用，主场景包和界面包都不引）。 |
| `src/data/cosmicJourney/pathDistanceTable.ts` | 深空路径上「离太阳多远」的查表版本（事项 216 第四轮，D-574）。由 scripts/gen-cosmic-path-table.mjs 生成，不要手改。 |
| `src/data/cosmicJourney/script.ts` | 宇宙之旅镜头脚本（事项 216）：从地球一路飞到无限，中途不停。 |
| `src/data/cosmicJourney/skyMap.ts` | 真实全天星图的坐标与层级（事项 243 · T3）：只有数字和换算，不引入三维库，单测直接用。 |
| `src/data/cosmicJourney/strings.ts` | 宇宙之旅界面上的字（中英成对，界面用 pickLocaleText 取） |
| `src/data/cosmicJourney/textureTier.ts` | 太空段天体贴图的升降档规则（事项 243 · T2；纯数字，单测 tests/cosmos-bodies.test.mjs）。 |
| `src/data/cosmicJourney/verseLayout.ts` | 宇宙之旅经文的分行（事项 216 第三轮）：太空里经文以屏幕正中为轴，尽量不断行。 |
| `src/data/cosmicJourney/verses.ts` | 宇宙之旅配的经文（事项 216）。 |
| `src/data/cosmicScriptures.ts` | 星球与宇宙尺度配套经文典藏库（和合本 CUV 原文 + 严谨天文实测参数） |
| `src/data/cosmos/cosmosExhibits.ts` | 宇宙天文馆图集记录（事项 243 · T5a）：读 public/data/packs/cosmos/exhibits.json（T4 做的，字段说明见 docs/COSMOS-EXHIBITS.md）。 |
| `src/data/cosmos/cosmosHallEntry.ts` | 博物馆首页里「宇宙天文馆」的入口数据（事项 243 · T5a）：首页只多这一条，馆本身（照片记录、界面）都是点开才下载的按需包。 |
| `src/data/cosmos/cosmosSources.ts` | 「图片与数据来源」页的数据（事项 243 · T7）：把本应用用到的每一张图、每一份数据的作者、授权、改动列全。 |
| `src/data/cosmosKinds.ts` | 画面里的小标签：这一幅是「实拍」「合成纹理」「示意」还是「艺术家构想」（事项 243，D-584 起，JOSHUA 定：画面角落标很小的标签，详细说明放讲解卡）。 |
| `src/data/creationChapterSpec.ts` | 《创世记》第 1 章 · 九幕三十一节「所得即所见」天地宇宙山海与丰饶伊甸园全尺度导览规约 |
| `src/data/downloadLinks.ts` |  |
| `src/data/edenChapterSpec.ts` | 《创世记》第 2 章 · 伊甸园与造男造女「所得即所见」导览规约 |
| `src/data/elevationProfilesExtras.ts` | 扩展圣地真实海拔剖面路线（O-7 圣地海拔剖面仪深化） |
| `src/data/eraRulerSpec.ts` | 左侧「太初 至 未来」10 档离散磁吸年代标尺规范（圣经救赎史 × 人类文明史双坐标） |
| `src/data/gen1Verses.ts` | 创世记第 1 章和合本经文内置快照（仅 ~1.2 KB gzip），消除首屏拉取整卷 62 KB GEN.json 的 4G 阻塞 |
| `src/data/genesis1InteractiveSpec.ts` | 《创世记》第 1 章（含 2:1–3 安息结语）三维互动圣殿完整规约 |
| `src/data/genesisWorldAtlas.ts` | 《创世记》1–50 章全境古邦国、城邑、标志建筑与地貌特色考据总库 |
| `src/data/genesisWorldAtlasRoutes.ts` | 《创世记》1–50 章全部 10 条完整史诗迁徙与历史路线（按经文时间轴编排，零杜撰，句句有据） |
| `src/data/historicalAtlasLayers.ts` | 历史纵深与圣地真实海拔剖面数据层 |
| `src/data/homeShowcaseScenes.ts` | 首页动态单场景展映池（纯数据，不引入路线大包与界面层） |
| `src/data/israelSettlementCatalog.ts` | 全圣经世界城邑与古村落统一目录（去重、避让耶路撒冷精装圈、按 7 大历史生态文明带自动分区） |
| `src/data/jerusalem/realCityEra.ts` | 书卷章节对应真实耶路撒冷时代（D-355）。纯函数，书卷 id 与 src/data/books 一致（小写英文，如 1kgs）。 |
| `src/data/jerusalem/realCityPlanFirstTemple.ts` | 第一圣殿时期：所罗门、希西家（D-355 数据线），取值约定见 ./realCityShared.ts 顶部注释。 |
| `src/data/jerusalem/realCityPlanSecondTemple.ts` | 第二圣殿时期：尼希米、希律（D-355 数据线），取值约定见 ./realCityShared.ts 顶部注释。 |
| `src/data/jerusalem/realCityPlans.ts` | 真实比例耶路撒冷四个时代的平面数据汇总（D-355 数据线）。契约 ./realCityTypes.ts，取值约定 ./realCityShared.ts。 |
| `src/data/jerusalem/realCityShared.ts` | 真实比例耶路撒冷（D-355 数据线）共用锚点与取值。四个时代见 realCityPlanFirstTemple.ts / realCityPlanSecondTemple.ts，汇总在 realCityPlans.ts。契约见 ./realCityTypes.ts。 |
| `src/data/jerusalem/realCityTypes.ts` | 真实比例耶路撒冷（D-355）数据契约：数据线（realCityPlans.ts）与引擎线（engine/seamless/cities/realJerusalem/）共用的唯一类型。 |
| `src/data/journeys/loadJourneys.ts` | 按需加载全书 66 卷固定路线转场表（public/data/packs/journey-transitions.json） |
| `src/data/journeys/types.ts` | 圣经全书「从 A 到 B」固定路线转场数据结构（与 public/data/beats/*.json 绑定） |
| `src/data/landmarkPads.ts` | 地名图片的地形底座（D-559）：由 scripts/gen-landmark-pads.py 生成，不要手改。 |
| `src/data/landmarkPictures.ts` | 地图近景的地名图片（D-518）：地名 id 对应 /sprites/map/ 里的小图（304×304 透明底，底边即落地线）。 |
| `src/data/modernPlaceZhHansMap.ts` | 现代参考图层（OpenFreeMap / OSM 矢量瓦片）高频繁体/港台地名 -> 大陆规范简体中文对照表。 |
| `src/data/person-assets/archetypes.ts` | 11 档历史时代通用原型回退池（严禁跨时代穿帮回退） |
| `src/data/person-assets/edenToIsaacSprites.ts` | 太初受造至以撒时期人物专属立牌 |
| `src/data/person-assets/egyptAndMosesSprites.ts` | 埃及寄居、约伯与摩西早期人物专属立牌 |
| `src/data/person-assets/exileReturnSprites.ts` | 被掳巴比伦与波斯归回时期人物专属立牌 |
| `src/data/person-assets/extendedCastPack.ts` | 高频圣经人物补图全量扩展包（Batch C13–C46 统一注册） |
| `src/data/person-assets/extendedCastSprites.ts` | 高频补充人物（Batch C8 起） |
| `src/data/person-assets/extendedCastSprites2.ts` | 高频补充人物（Batch C12 起） |
| `src/data/person-assets/jacobAndJosephSprites.ts` | 雅各家族与约瑟时期人物专属立牌 |
| `src/data/person-assets/kingdomProphetsSprites.ts` | 王国时期君王与先知专属立牌 |
| `src/data/person-assets/ntSprites.ts` | 新约福音书与使徒行传人物专属立牌 |
| `src/data/person-assets/spriteFacing.ts` | 全人物立牌原始水平朝向登记表（Single Source of Truth） |
| `src/data/person-assets/t1CompletePack.ts` | T1 全量补齐资产包（58 位新出立牌 + 30 位已有图 ID 别名映射） |
| `src/data/person-assets/wildernessAndJudgesSprites.ts` | 旷野会幕、进迦南与士师时期人物专属立牌 |
| `src/data/personAssets.ts` | 标准圣经人物美术资产注册表与统一解析器 |
| `src/data/personRegistryTypes.ts` | 标准圣经人物库强类型 Schema（Canonical Bible Person Registry） |
| `src/data/postBiblicalCivs.ts` | 轴心列国补充与后圣经「传世」时代（公元 100–1900）人类文明与圣经传播坐标 |
| `src/data/readingPlan.ts` | 每日读经计划状态与本地持久化（零外部依赖，支持按卷顺序逐章打卡） |
| `src/data/routeChapterCoverage.ts` | 路线经文标签覆盖判定：某条路线的 bookTag（如「路 9–24 · 约 11–21」「撒上 19–撒下 2」「徒 15:36–18:22」） |
| `src/data/routeComparePresets.ts` | 经典路线多选对比预设组 & 地标反查途经路线（纯数据，零引擎/UI 依赖） |
| `src/data/routes/actsPaul.ts` | 使徒行传、保罗宣教旅程与启示录亚细亚七教会历史地理数据（徒 1–28 · 启 1–3） |
| `src/data/routes/actsPaulLandmarks.ts` |  |
| `src/data/routes/gospels.ts` | 四福音书（马太福音—约翰福音）主耶稣生平全轨迹地理考据库 |
| `src/data/routes/otExodus.ts` | 《出埃及记》《民数记》《申命记》《约书亚记》《士师记》《撒母耳记上 1–7》 |
| `src/data/routes/otKingdomExile.ts` | 旧约王国时代、先知行程与亚述/巴比伦/波斯被掳归回地理总库（撒上 19 – 尼 13） |
| `src/data/routes/samuelLandmarks.ts` | 撒母耳记上下专属地点与同期周边文明（D-333～D-335）：非利士五城、亚扪、埃及第二十一王朝。 |
| `src/data/scaleRulerSpec.ts` | 右侧「远近拉杆」真源：一根杆从 3D实景 一路拉到无限（D-538）。 |
| `src/data/sfIconNames.ts` | SF Symbols 风格图标名（纯类型，供 data 层与组件层共用） |
| `src/data/specials/catalog.ts` | 可触发该特别章的连续章节列表 |
| `src/data/specials/types.ts` | 八套圣经电影情绪色板宪法（全部映射到 tokens.css 变量） |
| `src/data/spriteAliases.ts` | 精灵图去重（单一来源）：下列 genesis/ 文件与根目录同名文件字节完全相同。 |
| `src/data/tableaux.ts` | 章节场景大画面（出埃及记 14 章过红海等）：哪些章有分层大画面，卡带放在哪里。 |
| `src/data/thematicAtlasLayers.ts` | 圣经专题地图图层数据库（十二支派分地疆界 · 六座逃城 · 三大古商道） |
| `src/data/tribeAllotmentJourney.ts` | 十二支派「分地」旅程：按《约书亚记》分地的先后，一站一个支派带人走一遍。 |
| `src/data/twelveTribes.ts` | 以色列十二支派分地（《约书亚记》13–19 章，利未见 21 章）：支派清单 + 各块地业的近似疆界。 |
| `src/data/unnamedVillageCatalog.ts` | Step 2 沿途无名 3D 古村落生成器（纯数据模块，严禁依赖 src/engine/） |
| `src/data/worldCivilizations.ts` | 世界古代文明与圣经历史年代对照考据库 |
| `src/data/worldMonumentAssets.ts` | 全圣经与同时期世界文明 2.5D 《帝国时代》奇观建筑精灵总映射表 |
| `src/data/worldSettlementRegions.ts` | 圣经全域（埃及 / 美索不达米亚与亚述波斯 / 希腊罗马地中海 / 旷野半岛）地理分区分流表 |
| `src/engine/BibleWorldScene.ts` | 圣经世界 Three.js WebGL2 微缩沙盘核心引擎（V2 · 真实 30m DEM + 片元 PBR 砂岩层理法线 + 真人形轮廓软阴影） |
| `src/engine/BiblicalCaravanSystem.ts` | 创世记 32–33 章古近东真实游牧迁徙长龙与部落行军编队系统（GPU InstancedMesh） |
| `src/engine/BiblicalStructures3D.ts` | 圣经核心建筑 1:1 圣经肘制精美 3D 引擎（轻量异步入口） |
| `src/engine/CosmicUniverseSystem.ts` | 圣经世界八阶无极对数宇宙连续缩放总控系统（四路天体物理与全域地理仿真总装版） |
| `src/engine/ExtraDioramaScenes.ts` | 额外重点 3D 微缩实景构建器（ExtraDioramaScenes） |
| `src/engine/GenesisLandmarksBlueprints.ts` | 《创世记》地标建筑群：建筑部件规格、聚落蓝图数据与放置条目类型（自 GenesisLandmarksBuilder 拆出）。 |
| `src/engine/GenesisLandmarksBuilder.ts` | 《创世记》1–50 章《帝国时代 II: 决定版》风格 HD-2D 复合古文明建筑群与分级大小比例引擎 |
| `src/engine/GenesisLandmarksRoutes.ts` | 《创世记》1–50 章古商道地形丝带构建（自 GenesisLandmarksBuilder 拆出，逻辑原样）。 |
| `src/engine/MiniDioramaRenderer.ts` | 全圣经多时代 3D 微缩实景渲染器（MiniDioramaRenderer） |
| `src/engine/NoahArkHullGeometry.ts` | 挪亚方舟船体放样几何与歌斐木纹理辅助函数（自 NoahArkMuseumBuilder 原样拆出）。 |
| `src/engine/NoahArkHullGlb.ts` | 方舟外壳 Blender 模型（public/models/noah-ark-hull.glb，由 scripts/blender/noah_ark_hull.py 生成）。 |
| `src/engine/NoahArkMuseumBuilder.ts` | 挪亚方舟 · 博物馆级主流巨舰工程 1:1 3D 精雕模型（NoahArkMuseumBuilder） |
| `src/engine/NoahArkMuseumHullSections.ts` | 挪亚方舟博物馆模型：船台、船壳、首尾鳍、舱门与屋顶分段构建（自 NoahArkMuseumBuilder 原样拆出）。 |
| `src/engine/NoahArkMuseumInteriorSections.ts` | 挪亚方舟博物馆模型：内部甲板与人物比例参照分段构建（自 NoahArkMuseumBuilder 原样拆出）。 |
| `src/engine/SeamlessAtlasEngine.ts` | 无缝 3D 圣经世界地球引擎（总控类） |
| `src/engine/StageDirector.ts` | 通用无缝地球舞台导演（StageDirector） |
| `src/engine/TabernacleMuseumBuilder.ts` | 西奈旷野会幕 · 博物馆级 1:1 圣经肘制 3D 精雕模型（TabernacleMuseumBuilder） |
| `src/engine/bibleWorld/cameraFlights.ts` |  |
| `src/engine/bibleWorld/cosmicControls.ts` |  |
| `src/engine/bibleWorld/inputEvents.ts` |  |
| `src/engine/bibleWorld/pinProjection.ts` |  |
| `src/engine/bibleWorld/riversFoliage.ts` |  |
| `src/engine/bibleWorld/settlements.ts` |  |
| `src/engine/bibleWorld/storyActions.ts` |  |
| `src/engine/bibleWorld/terrainBuild.ts` |  |
| `src/engine/bibleWorld/tickLoop.ts` |  |
| `src/engine/bibleWorld/worldHelpers.ts` | 程序化生成柔和接地暗晕贴图（Contact Shadow Blob）与水草簇贴图（Alpha Foliage Tuft） |
| `src/engine/cosmic/CosmicPhysicsOverlay.ts` | 圣经世界 · 宇宙定律与天体物理现象三维渲染器（CosmicPhysicsOverlay） |
| `src/engine/cosmic/DeepCosmosRenderer.ts` | 银河系之外的深空（事项 216）：本星系群 到 星系场 到 宇宙网 到 一点微光。 |
| `src/engine/cosmic/ImperialTerritoryOverlay.ts` | 4K 地球古帝国疆域球面叠加层（ImperialTerritoryOverlay） |
| `src/engine/cosmic/MiddleEastAtlasShaders.ts` |  |
| `src/engine/cosmic/MiddleEastAtlasSystem.ts` | 全圣经 3D 球面历史地理与 32 条曲折古道/海航系统（MiddleEastAtlasSystem · 全圣经 66 卷总装版） |
| `src/engine/cosmic/MiddleEastAtlasTypes.ts` |  |
| `src/engine/cosmic/MilkyWayRenderer.ts` | 哈勃 / ESO / Gaia UGC 12158 级四旋臂棒旋银河系高保真三维渲染器。 |
| `src/engine/cosmic/MilkyWayShaders.ts` |  |
| `src/engine/cosmic/SolarRenderer.ts` | 行星半径按真实比例（地球 = 0.2）：木星 11.2 倍、土星 9.45 倍、天王星 4.0 倍、海王星 3.9 倍、 |
| `src/engine/cosmic/SolarShaders.ts` |  |
| `src/engine/cosmic/ThematicMapOverlay.ts` | 地球球面主题图层：十二支派疆界、逃城、古商道；数据在第一次打开图层时才下载（D-398） |
| `src/engine/cosmic/asteroidBelt.ts` | 小行星带（事项 216 第三轮；第四轮改外观）：火星与木星轨道之间的一段岩块，飞行路径从中穿过。 |
| `src/engine/cosmic/backgroundStarfield.ts` | 满天恒星：从地球到星系群始终是同一批星（跟着镜头走，只慢慢变暗），不是每层各撒一把。 |
| `src/engine/cosmic/celestialLabels.ts` | 太空段的天体名称（事项 216 第三轮）：看得到的天体都标名字，跟着天体走，靠近屏幕边缘淡出， |
| `src/engine/cosmic/cosmicShared.ts` | 从 CosmicUniverseSystem 原样搬出的共享常量与工具函数 |
| `src/engine/cosmic/cosmosTexturesPack.ts` | 太空段真实贴图的共用加载模块（事项 243 · T3；按需下载的飞行包里，不进主场景包和界面包）。 |
| `src/engine/cosmic/deepNebulae.ts` | 路上掠过的星云与星团（事项 216 第五轮，D-582；在按需下载的飞行包里）。 |
| `src/engine/cosmic/deferredTextureGate.ts` | 宇宙层大贴图延后加载闸门（D-496，AM 准则：按需分级加载）。 |
| `src/engine/cosmic/earthMoonShell.ts` | 从 CosmicUniverseSystem 原样搬出的地球/月球外壳构建（this 为 CosmicUniverseSystem 实例） |
| `src/engine/cosmic/farWeb.ts` | 远方的宇宙网与终点微光（事项 216 第五轮，D-582；在按需下载的飞行包里）。 |
| `src/engine/cosmic/flightPath.ts` | 太阳系里的飞行路径（事项 216 第三轮）：镜头真的向前飞，行星靠透视从身边掠过。 |
| `src/engine/cosmic/flightRig.ts` | 飞行镜头总装（事项 216 第三轮；按需下载，不进引擎主包）：把太阳系里的飞行路径、掠过的微粒、小行星带和随速度变化的 |
| `src/engine/cosmic/galaxyGlow.ts` | 从银盘里面看出去的银河光带（事项 216 第四轮；在按需下载的飞行包里）。 |
| `src/engine/cosmic/nearStars.ts` | 近邻恒星（事项 216 第四轮；在按需下载的飞行包里）：出太阳系后从身旁掠过的那一层星。 |
| `src/engine/cosmic/passingField.ts` | 掠过的微粒与速度拖影（事项 216 第三轮）：一小盒微粒始终罩在镜头周围，镜头往哪飞， |
| `src/engine/cosmic/realSkySphere.ts` | 真实全天星图天球（事项 243 · T3；按需下载的飞行包里，主场景包和界面包都不引）。 |
| `src/engine/cosmic/realTextures.ts` | 太空段月球、太阳、八大行星的真实贴图（事项 243 · T2；按需下载的飞行包里，主场景包不引）。 |
| `src/engine/creation/CreationCosmicAbyssStarsSections.ts` | 创世天象：太初活水流体场、渊面水波、分水粒子流与第四日深空星海分段构建（自 CreationCosmicSolarMoonBuilder 原样拆出）。 |
| `src/engine/creation/CreationCosmicSolarMoonBuilder.ts` | 《创世记》第 1 章 · 太初渊水 + 第四日星空银河、太阳系八大行星、地球月亮构筑器 |
| `src/engine/creation/CreationCosmicSolarSections.ts` | 创世天象：第四日太阳系、普照光流与地月系统分段构建（自 CreationCosmicSolarMoonBuilder 原样拆出）。 |
| `src/engine/creation/CreationEdenEcosystemPlacements.ts` | 伊甸园林植物、飞禽、百兽与始祖立牌分布清单（自 CreationEdenSanctuaryBuilder 原样拆出）。 |
| `src/engine/creation/CreationEdenSanctuaryBuilder.ts` | 《创世记》第 1 章 · 伊甸丰饶园境地景、四道清泉活水、繁花草茵与彩蝶游鱼生态构建器 |
| `src/engine/creation/CreationPrimevalMapStage.ts` | 《创世记》第 1 章 · 第五至六日真实 3D 圣地山海与丰饶伊甸园生态舞台 |
| `src/engine/creation/EdenGardenMapStage.ts` | 《创世记》第 2 章 · 伊甸园原生态舞台 |
| `src/engine/genesis1/Genesis1InputController.ts` | 《创世记》第 1 章 · 手机多指触控、鼠标轨道球、惯性阻尼与 3D 水面射线投射控制器 |
| `src/engine/genesis1/Genesis1LivingEcosystem.ts` | 《创世记》第 1 章 · 航拍比例细密真三维森林绒冠（14,000 簇）、河谷兽群与圣山台地构建器 |
| `src/engine/genesis1/Genesis1SeaSkyLife.ts` | 《创世记》第 1 章 · 宏观航拍级海空生灵构建器（外海巨鲸群、大陆架鱼群、V 字迁徙雁阵与花谷流萤） |
| `src/engine/genesis1/Genesis1TerrainAndCosmos.ts` | 《创世记》第 1 章 · 百里超大陆连绵山脉、大江入海三角洲、峡谷云海与天穹构建器 |
| `src/engine/genesis1/Genesis1WorldEngine.ts` | 《创世记》第 1 章 · 主交互三维世界引擎（Three.js WebGL2 + 半分辨率 HDR 辉光 + 手机多指手势） |
| `src/engine/genesis1/genesis1PostAndStarShaders.ts` | 《创世记》第 1 章 · 第四日光谱繁星、等离子日冕与半分辨率 HDR ACES 辉光后处理着色器 |
| `src/engine/genesis1/genesis1Shaders.ts` | 《创世记》第 1 章 · 史诗航拍级超大陆山河林海着色器群组 |
| `src/engine/levantTerrain.ts` | 双层无缝真实地球高程场加载与插值采样器（《创世记》1–50 章全境大沙盘 + 33章 30m 高精核区） |
| `src/engine/miniDiorama/sceneHelpers.ts` | 从 MiniDioramaRenderer 原样搬出的方法（this 为 MiniDioramaRenderer 实例） |
| `src/engine/miniDiorama/sceneScale.ts` | 统一 3D 实景比例标尺（严格以单人身高 = 2.0 沙盘单位为基准，强制拉开体量层次！）： |
| `src/engine/miniDiorama/scenesA.ts` | 从 MiniDioramaRenderer 原样搬出的方法（this 为 MiniDioramaRenderer 实例） |
| `src/engine/miniDiorama/scenesB.ts` | 从 MiniDioramaRenderer 原样搬出的方法（this 为 MiniDioramaRenderer 实例） |
| `src/engine/museumModelStage.ts` | 博物馆单件展品「3D 转着看」小舞台（O-64）：点开才动态加载本模块与 three，关闭即全部释放。 |
| `src/engine/routeBeaconVisual.ts` | 博物图册级路线动态方向导航标（RouteNavigationBeacon） |
| `src/engine/scene/AssetStreamer.ts` | 资产流式加载器（D-326 第 3、6 条 + D-328 第 16 条）。 |
| `src/engine/scene/ChapterSceneMapStage.ts` | 将章节场景描述（ChapterSceneSpec）接入无缝地球主地图 StageDirector 舞台。 |
| `src/engine/scene/ChapterSceneRenderer.ts` | 章节 2.5D 纸片场景渲染器（全书资产架构样板，创 18）。 |
| `src/engine/scene/asyncImageDecoder.ts` | 后台线程图片解码（D-327 第 14 条）：优先通过 fetch + createImageBitmap 在后台线程完成 WebP/PNG 解码， |
| `src/engine/scene/autoLayout.ts` | 场景自动排布（D-327 第 12 条）：只读场景描述里的锚点与数量，算出每个实例的地面坐标。 |
| `src/engine/scene/deviceQuality.ts` | 设备自适应画质档位（D-327 第 13 条）：按硬件并发、内存、省流模式、最大纹理尺寸与像素比 |
| `src/engine/scene/nextChapterPrefetch.ts` | 下一章空闲预取（D-326 第 4 条）： |
| `src/engine/scene/perfTelemetry.ts` | 章节场景性能遥测环缓（D-327 第 15 条）： |
| `src/engine/scene/sceneSunLighting.ts` | 章节场景时刻光照（D-501，样板：约 21 清晨） |
| `src/engine/scene/sceneWalk.ts` | 场景小人按经文换节走位（D-404）：平时站定不动，只在换节时沿直线走 2–3 秒到经文写的位置， |
| `src/engine/seamless/anchorPrimitives.ts` | 3D 实景锚点基础材质、立牌精灵、羽化土石底盘与 GPU InstancedMesh 群体原语 |
| `src/engine/seamless/ancientWaterwaysLayers.ts` | 古圣地水系与约旦河裂谷图层（延迟至首帧空闲后随 postBootLayers 挂载，减少冷启 Shader 编译，D-344） |
| `src/engine/seamless/apostleMissionLayer.ts` | 博物馆「十二使徒」专辑的地图图层：一次只画一位使徒的传道区域与相关地点。 |
| `src/engine/seamless/apostleMissionWatch.ts` | 盯住 state/apostleMission：第一次有使徒要显示时才加载图层模块（十二使徒数据跟着它一起分包）， |
| `src/engine/seamless/atmosphere/aerialAtmosphereLayer.ts` | 空中俯视大气生态层（单群自主飞鸟 + 柔和漂移流云）。 |
| `src/engine/seamless/basemapStyleBuilder.ts` | MapLibre 古近东羊皮纸 / 地形 / 卫星底图样式 JSON 与古水系图层配置 |
| `src/engine/seamless/basemapTransition.ts` | 古沙盘 ⇄ 卫星图平滑切换控制器： |
| `src/engine/seamless/birdGeometry.ts` | 飞鸟剪影几何（零贴图 1 DrawCall InstancedMesh，D-498）。 |
| `src/engine/seamless/bookChapterOverlay.ts` | 地图全卷章节标牌的弱化、点击短暂预览与播放第 1 节短显控制器 |
| `src/engine/seamless/cameraApproach.ts` | 换章进场镜头（D-319，JOSHUA 2026-12-05 镜头方案 B）： |
| `src/engine/seamless/canvasPinSprites.ts` | HiDPI Canvas 圣经章序徽章与轻薄高空云雾贴图绘制器（地名已改 MapLibre 矢量文字，见 labelScale.ts） |
| `src/engine/seamless/chapterShotController.ts` | 按章运镜（D-539）：进入一章先飞到本章地点，路线从起点一段段画出来、镜头跟着走， |
| `src/engine/seamless/cities/aoeProceduralTextures.ts` | AoE2 决定版风格程序化 PBR 做旧贴图与凹凸法线工厂（128x128 无缝平铺，全站共享缓存 userData.shared = true） |
| `src/engine/seamless/cities/circlingBirds.ts` | 圣地城邑与圣殿山上空盘旋飞鸟（极轻 1 DrawCall InstancedMesh，零外部贴图，100% 消费 tokens.css） |
| `src/engine/seamless/cities/cityTextureCache.ts` | 活主城与村庄纹理全局去重缓存 + KTX2 GPU 压缩纹理透明升级（显存减 ~75% + 0 重复请求） |
| `src/engine/seamless/cities/crowdMemberPlan.ts` | 活主城行人「每人不一样」规划（D-355，纯数据、无 three，门禁可直接加载）： |
| `src/engine/seamless/cities/crowdRuntime.ts` | 活主城行人运行时（D-355）：按图集合并实例池 —— 每张图集只有 1 个 InstancedMesh（多组共用，DrawCall 比按组更少）， |
| `src/engine/seamless/cities/jerusalemCityLife.ts` | 耶路撒冷城中「过日子的人」（D-357，对标《帝国时代 2》城里有人在过日子，不只是走路） |
| `src/engine/seamless/cities/jerusalemCityLifeSpec.ts` | 耶路撒冷城中「过日子的人」生活场景唯一数据真源（D-357，纯数据零 three 依赖） |
| `src/engine/seamless/cities/jerusalemWorkSites.ts` | 耶路撒冷城内「干活的人」（D-349，对标《帝国时代 2》村民劳作） |
| `src/engine/seamless/cities/jerusalemWorkSitesSpec.ts` | 耶路撒冷城内「干活的人」工作点唯一数据真源（D-349，纯数据零 three 依赖） |
| `src/engine/seamless/cities/judeanCompoundKit.ts` | 犹大合院 / 市集 / 角楼 AoE2 式外观套件（城内与城郊共用，和 judeanDwellingKit 同一套色板与推盒子接口） |
| `src/engine/seamless/cities/judeanDwellingKit.ts` | 犹大平顶民居 AoE2 式外观套件（城内石屋与城郊村屋共用，唯一一份） |
| `src/engine/seamless/cities/judeanFoliage3d.ts` | 耶路撒冷与犹大山地（海拔 750–820m）AoE2 决定版立体叶片剪影植被构建器 |
| `src/engine/seamless/cities/judeanSuburbs3d.ts` | 大耶路撒冷 5km 城郊生活圈真 3D 地形贴合构建器（仅 4 个 DrawCall + 实时 30m DEM 高程吸附） |
| `src/engine/seamless/cities/livingCityGeo.ts` | 活主城小道具几何公用件（D-349 工作点与 D-355 城中生活场景共用，唯一一份） |
| `src/engine/seamless/cities/livingCityPrimitives.ts` | 活生灵公共原语（真实比例新城、村落、生活场景、干活的人共用） |
| `src/engine/seamless/cities/livingCityTypes.ts` | 活主城蓝图唯一强类型真源（AoE2 决定版五层精装 + 四道反审门禁公共契约） |
| `src/engine/seamless/cities/realJerusalem/anchoredBatch.ts` | 贴地合批：把很多个盒子 / 几何体合成一张网格（一个 DrawCall），每块记住自己的落地规则， |
| `src/engine/seamless/cities/realJerusalem/antoniaFortress.ts` | 安东尼亚堡（D-379，四步法第二批第二处）：尺寸与构件全部读视觉标准 |
| `src/engine/seamless/cities/realJerusalem/cityLayout.ts` | 真实比例耶路撒冷布局（纯函数，无 three，check:cities 门禁直接加载）： |
| `src/engine/seamless/cities/realJerusalem/cityLifeAnchors.ts` | 真实比例耶路撒冷的城中生活场景锚点（D-357 接 D-358，纯数据零 three 依赖，门禁直接加载） |
| `src/engine/seamless/cities/realJerusalem/cityOfDavid.ts` | 大卫城东坡两件石构（D-387，四步法）：阶梯石结构与大石结构，全部读视觉标准 |
| `src/engine/seamless/cities/realJerusalem/cityPeople.ts` | 真实比例城的人物（D-355 / D-358 路线，D-356 行为）：路线全从 plan 的街道派生（沿街往返，按街宽左右错开）， |
| `src/engine/seamless/cities/realJerusalem/cityPeoplePlan.ts` | 真实比例城的人群规格（纯数据零 three 依赖，check:cities 直接加载核对成员规划）： |
| `src/engine/seamless/cities/realJerusalem/farmBelt.ts` | 真实比例耶路撒冷城外农田带构建（D-350）：选址见 farmBeltPlan.ts，外观与劳作见 farmFields.ts； |
| `src/engine/seamless/cities/realJerusalem/farmBeltPlan.ts` | 真实比例耶路撒冷城外农田带选址（纯数据，无 three 依赖，门禁直接加载）（D-350 接入 D-358 新城）：按各时代真实城墙轮廓，在墙外 45–560 米一圈 |
| `src/engine/seamless/cities/realJerusalem/farmFields.ts` | 《帝国时代 2》式农田通用构建器（D-350）：贴地铺面田块 + 低矮土石埂 + 农夫沿垄劳作 + 牛拉犁 + 麦捆。 |
| `src/engine/seamless/cities/realJerusalem/geo.ts` | 真实比例耶路撒冷（D-355）局部坐标：1 单位 = 1 米，x 向东、z 向南（与 three 地图锚点一致），y 向上。 |
| `src/engine/seamless/cities/realJerusalem/herodCourts.ts` | 希律圣殿内院与圣所（D-368 / D-370）：尺寸、数量、材质全部读视觉标准 |
| `src/engine/seamless/cities/realJerusalem/herodPalace.ts` | 希律王宫与三塔（D-395，四步法第三批）：尺寸与分层全部读视觉标准 |
| `src/engine/seamless/cities/realJerusalem/houseField.ts` | 真实比例房屋铺城：外观套件（judeanDwellingKit / judeanCompoundKit，D-346/347）只烘少量变体母版， |
| `src/engine/seamless/cities/realJerusalem/houseVariants.ts` | 民居母版变体与「一个变体由哪些盒子组成」（D-380）：houseField 烘母版、check:visual-spec 核对形制标准 |
| `src/engine/seamless/cities/realJerusalem/monuments.ts` | 真实比例地标（D-355）：圣殿山平台（多边形挤出，四壁落到谷底）、圣殿、祭坛、王宫、堡垒、塔、柱廊、水池、泉。 |
| `src/engine/seamless/cities/realJerusalem/nearLife.ts` | 真实比例耶路撒冷近景「过日子的人」一次加载（一个异步小包）： |
| `src/engine/seamless/cities/realJerusalem/realJerusalemCity.ts` | 真实比例耶路撒冷（D-355）总装：1 单位 = 1 米，贴 DEM，按时代挂一套 plan（城墙 / 房屋 / 地标 / 人物）， |
| `src/engine/seamless/cities/realJerusalem/sanctuaryFillLight.ts` | 希律圣所正面补光（D-381，O-40 ②）：圣所正面朝东，全图日光从西北来，正面机位里门面背光发暗、金饰看不清。 |
| `src/engine/seamless/cities/realJerusalem/siloamPool.ts` | 西罗亚池（D-387，四步法）：形制与数量全部读视觉标准 `src/data/archaeology/visualSpecs/siloam_pool.json`。 |
| `src/engine/seamless/cities/realJerusalem/terrainGrid.ts` | 真实比例耶路撒冷的 DEM 高程网格：从地图 queryTerrainElevation 渐进采样（每帧一批）， |
| `src/engine/seamless/cities/realJerusalem/wallBuilder.ts` | 真实比例城墙：沿折线每 ≤9 米切一段挤出墙体（底边各自贴地、顶随段中心高度，形成顺山势的台阶墙）， |
| `src/engine/seamless/cities/realJerusalem/workSiteAnchors.ts` | 真实比例耶路撒冷「干活的人」选址（D-349 工作点接 D-358 新城，纯数据零 three 依赖，门禁直接加载） |
| `src/engine/seamless/cities/suburbanTypes.ts` | 城郊 / 村落结构化规格的共用类型（原 jerusalemSuburbsSpec.ts 的类型部分；耶路撒冷 22 倍沙盘数据已随 D-358 删除）。 |
| `src/engine/seamless/cityNearLabels.ts` | 城市近景文字规则（D-386，所有城市同一套） |
| `src/engine/seamless/classicSites.ts` | 九大核心 3D 实景锚点构建函数（迦百农、雅博渡口、圣殿、西奈、雅典、拔摩岛、各各他、迦密山、亚拉腊方舟） |
| `src/engine/seamless/crowdMotionLod.ts` | 城镇 / 活主城人物「方案 A」屏幕像素高度分级门控与独立累计时钟： |
| `src/engine/seamless/deepSpacePull.ts` | 往外拉到这一级就提前预热宇宙层（D-505）：壳层收到事件后先下 3D 引擎分包和宇宙贴图，交接时不再等网络 |
| `src/engine/seamless/demPackImpl.ts` | dempack:// 取瓦片实现（懒加载小包，D-503 从 demPackProtocol.ts 拆出）： |
| `src/engine/seamless/demPackProtocol.ts` | 单包 DEM 协议（dempack://）外壳 + 飞行冻结节流（对标 Apple / Google Maps）： |
| `src/engine/seamless/demPad.ts` | 地名图片的地形底座（D-559）：手绘地名图是立在屏幕上的贴片，原样放在山脊 / 陡坡上， |
| `src/engine/seamless/dioramaSiteBuilders.ts` | 3D 实景锚点汇总注册表（九大奇观 + 创世记及通用地标聚落导出） |
| `src/engine/seamless/edenVoid.ts` | 伊甸 / 洪水前纯展示页（D-339）：创 2–7 隐去全部底图图层，只留纯色地面与 3D 舞台。 |
| `src/engine/seamless/embedMarkerLayers.ts` | 嵌入标点图层：宿主经网址 / postMessage 交来的标点画在无缝地图上（MapLibre GeoJSON 源， |
| `src/engine/seamless/embedRouteLayers.ts` | 嵌入页按路线取景（D-548）：把指定那一章走的几段画成醒目的线（颜色与按章运镜的本章路线同一组令牌）， |
| `src/engine/seamless/exileGospelActsSites.ts` | 旷野、士师、王国至巴比伦波斯、福音书与使徒行传 40 处高频地标专属 3D 微缩聚落（D-336）。 |
| `src/engine/seamless/exodus/exodusMillionCrowdStage.ts` | 真实 3D 圣地大地图 · 帝国时代 2 式「百万会众过红海」全 GPU 活体战场（出 14 章） |
| `src/engine/seamless/genesisSites.ts` | 创世记 19 处地标专属聚落与 111 处常规地标 3D 微缩聚落构建器 |
| `src/engine/seamless/geoRouteMath.ts` | 航线曲线平滑、球面插值与 GeoJSON 几何构造纯函数 |
| `src/engine/seamless/kingdomSites.ts` | 撒母耳记起王国时期专属聚落与同期周边文明（D-333～D-335）。 |
| `src/engine/seamless/labelScale.ts` | 地名文字字号档位（标准 / 大 / 特大），存本机。地名用 MapLibre 矢量文字， |
| `src/engine/seamless/landmarkPictureGround.ts` | 地名图片「落地」处理（D-559）：小图是一张立在屏幕上的手绘贴片，原样贴在山脊上会像悬在半空。 |
| `src/engine/seamless/landmarkPictureLayer.ts` | 地名图片层（D-518）：近景在地名处立一张手绘图，取代三维村落 / 古迹模型。 |
| `src/engine/seamless/macroScaleLayers.ts` | 宏观尺度懒加载图层控制器：古帝国版图（zoom 1.2~7.0）+ 圣地全球光环 + 同期世界文明（地球视角） |
| `src/engine/seamless/mapLabelProbe.ts` | 文字核对探针（不截图验地图）：地址带 ?debug=1、localStorage see-debug=1 或本机开发时，挂 window.__seeLabels()， |
| `src/engine/seamless/mapLabelTheme.ts` | Apple Maps 1:1 地图文字与圆点三境外观适配器（羊皮纸浅色 / 羊皮纸暗黑 / 卫星实景） |
| `src/engine/seamless/modernCountryLowData.ts` | 低缩放（zoom < 5.5）现代国家名轻量 GeoJSON（零网络请求，替代首屏 5 MB OpenFreeMap 矢量瓦片） |
| `src/engine/seamless/modernReferenceLayers.ts` | 卫星与羊皮纸都显示（和古地名对照）：现代国界 / 一级行政区分隔 / 现代地名（中英随 appLocale 切换） |
| `src/engine/seamless/motionLoopController.ts` | 地图轻量动画循环控制器（低频云层推进 + 仅在有海岸线时激活的拍岸浪 + 静止自动休眠） |
| `src/engine/seamless/museumFocusState.ts` | 博物馆 3D 聚焦激活态（跨层共享，避免给引擎与桥接层增行数；JOSHUA 2026-12-15） |
| `src/engine/seamless/oceanWaveStyle.ts` | 有机自然古沙盘海岸与海浪微模块（零 Three.js / 零外部贴图 / 零硬编码色值） |
| `src/engine/seamless/postBootLayers.ts` | 首帧之后按需加载的 MapLibre 图层总入口（D-343）： |
| `src/engine/seamless/readingChapter.ts` | 当前读到的书卷章节（地图层按章节选真实耶路撒冷时代用，D-355）；界面层经 SeamlessAtlasEngine.setReadingChapter 写入 |
| `src/engine/seamless/routeCompareSprites.ts` | 路线对比模式方向箭头 Canvas 贴图注册器（零硬编码色值，读取 tokens.css） |
| `src/engine/seamless/routeEmphasisWatch.ts` | 本章路线醒目、其余细淡（D-399）：先刷新一次路线数据，此后换章或改「全部路线同样醒目」开关时再刷新。 |
| `src/engine/seamless/routeNoteSprite.ts` | 全卷章序路线上的「示意」小注贴图（如创 1–7「地点不可考」），与章号徽章同一套色。 |
| `src/engine/seamless/sceneTokens.ts` | 3D 现场取色（D-353）：永远读白天（light）令牌，独立小模块，只被 3D 现场构建器引用，不进地图主包。 |
| `src/engine/seamless/settlementEmblems.ts` | AoE2 灵感 + 博物馆清雅风 HiDPI 等距微缩城邑徽标生成器（零外部图档，零硬编码色值） |
| `src/engine/seamless/settlementLayers.ts` | 远景人烟与文明微缩城邑徽标层（D-338 + AoE2 6 类等距微缩徽标 + 时代联动）： |
| `src/engine/seamless/shotStageHandle.ts` | 按章运镜的「回现场」小把手（O-71）：地图主视图只需要这一点点，不能为它把整个运镜控制器打进主分包。 |
| `src/engine/seamless/siteDimming.ts` | 建筑全书铺开、按章点亮（D-333）：本章地点或当前时代的建筑正常亮度； |
| `src/engine/seamless/stageClearZone.ts` | 露天台口留白区：分幕写了露天台口（StageManifest.clearKm）时，台口周围这一圈 |
| `src/engine/seamless/thematicOverlayLayers.ts` | MapLibre 主地图专题图层按需创建与同步： |
| `src/engine/seamless/thematicOverlayTypes.ts` | 主地图专题图层与古帝国疆域叠加开关类型及精简选项清单 |
| `src/engine/seamless/threeCustomLayer.ts` | Three.js CustomLayer 投影矩阵同步、逐体真实地形贴地采样与锚点生命周期辅助 |
| `src/engine/seamless/threeStageBridge.ts` | Three.js 与 3D 舞台按需桥接层：从 SeamlessAtlasEngine 首屏剥离 ~149 KB gzip Three.js， |
| `src/engine/seamless/timelineBrowseLayers.ts` |  |
| `src/engine/seamless/tribeOverlayLayer.ts` | 十二支派分地图层（《约书亚记》13–19 章）：每个支派一色的地业面 + 边线 + 名称。 |
| `src/engine/seamless/trueScaleRender.ts` | D-355 真实比例现场的渲染：1 单位 = 1 米，原点放在现场自带 DEM 网格的零点高度（base）， |
| `src/engine/seamless/typesAndTargets.ts` | 无缝 3D 圣经世界引擎共享类型、预设定位目标与设计令牌读取工具 |
| `src/engine/seamless/vectorLayersBuilder.ts` | MapLibre 古道航线、地标名牌、高空云雾与全卷章序路线图层配置 |
| `src/engine/seamless/villages/aoeArchShapes.ts` | AoE2 决定版多文明 3D 建筑非盒形几何原语工厂（梯形收分塔台 / 双坡山墙顶 / 四坡歇山瓦顶 / 泥砖圆锥粮仓 / 圆柱） |
| `src/engine/seamless/villages/israelVillageBuilder.ts` | 全以色列圣地 3D 村庄实例构建器（4 大风貌材质 + 村底卫星羽化地垫 + 中近景 2 级 LOD + 安全 dispose） |
| `src/engine/seamless/villages/israelVillageGenerator.ts` | 古以色列三大考古原型程序化村镇生成器（忠实于铁器时代与新约时期考古发掘平面） |
| `src/engine/seamless/villages/israelVillageStreamer.ts` | 全以色列 3D 村庄视野流式调度器（同屏封顶 6 座 + LRU 12 座显存池 + 分帧构建 + DEM 缓存） |
| `src/engine/seamless/villages/villageLivingLife.ts` | 全圣地与列邦城邑「活人潮 + 过日子状态 + 城外农耕生产 + 盘旋飞鸟」统一运行时模块 |
| `src/engine/seamless/villages/villageMicroProps.ts` | 全圣地与列邦城邑生活烟火微道具合批模块（最多 3 个 DrawCall + 30m DEM 实时吸附） |
| `src/engine/seamless/villages/villagePopulationCatalog.ts` | 圣经全图村落与列邦城邑「多身份 × 文明分区」人群编制目录（Wave 1A 全量接入 9 套 5×4） |
| `src/engine/seamless/villages/worldArchitectureParts.ts` | 圣经列邦跨文明与城防 3D 建筑原语微模块（AoE2 DE 体积比例 + 圣经历史建筑形制） |
| `src/engine/seamless/villages/worldCivilizationPlans.ts` | 圣经列邦三大文明程序化城邑布局器： |
| `src/engine/seamless/voyageBeatRunner.ts` | 固定路线转场导演异步调度器（从 SeamlessAtlasView 首包按需剥离） |
| `src/engine/seamless/voyageCameraCurve.ts` | 圣经航路/古道等弧长样条与距离自适应抛物线变焦曲线（纯数学模块） |
| `src/engine/seamless/voyageDirector.ts` | 圣经全书「从 A 到 B」航路导演（VoyageDirector） |
| `src/engine/seamless/voyageSlot.ts` | VoyageDirector 极薄懒加载适配器：保持 SeamlessAtlasEngine 体积与行数极简 |
| `src/engine/seamless/voyageVehicleRuntime.ts` | 3D 航路载具与尾迹运行时（Three.js CustomLayer 子模块） |
| `src/engine/seamless/waterwaysGeoJson.ts` | 古水系、约旦河谷平滑几何与包围盒纯函数（零路线/地标重数据依赖，专供首屏底图样式加载） |
| `src/engine/seamless/worldSunRig.ts` | 3D 现场统一日光（D-348，对齐《帝国时代2》）：西北上方暖色强日光 + 低半球补光。 |
| `src/engine/spectacle/SpecialAuditProbe.ts` |  |
| `src/engine/spectacle/SpecialChapterEngine.ts` |  |
| `src/engine/spectacle/atmospherePrimitive.ts` | 用纯数学 RGBA DataTexture 生成柔边圆斑（零颜色字面量） |
| `src/engine/spectacle/castAndPropsPrimitive.ts` | 坡地落脚采样半宽；0 表示只按中心点贴地 |
| `src/engine/spectacle/directionalSpriteSheet.ts` | 0=正前(0°), 1=斜前(45°), 2=正侧(90°), 3=斜后(135°), 4=正后(180°) |
| `src/engine/spectacle/footprintGround.ts` | 立牌坡地落脚高度（运行时与审片共用的单一来源） |
| `src/engine/spectacle/millionCrowdRiver.ts` | 从 5x4 (1600x1280) 8向步态图集提取侧身列（第 2 列）合成 2 列变体 × 4 行步态帧 (1024x1024) |
| `src/engine/spectacle/moodPalette.ts` |  |
| `src/engine/spectacle/sacredAndTerrainPrimitive.ts` |  |
| `src/engine/spectacle/spectacleModelAddons.ts` | 纯 Three.js 顶点色几何体合批器：把多个不同材质色块的部件合并为单一 Mesh（1 个 DrawCall）， |
| `src/engine/spectacle/waterPrimitive.ts` |  |
| `src/engine/tabernacle/tabernacleParts.ts` | 从 TabernacleMuseumBuilder 原样搬出的纹理与圣器构建辅助函数 |
| `src/features/architecture-lab/ArchitectureLabModal.tsx` |  |
| `src/features/architecture-lab/LabAnatomyPanel.tsx` |  |
| `src/features/architecture-lab/LabCutawayDiagram.tsx` |  |
| `src/features/architecture-lab/LabScaleSilhouettes.tsx` |  |
| `src/features/architecture-lab/LabSidebarSelector.tsx` |  |
| `src/features/architecture-lab/LabSpecsComparison.tsx` |  |
| `src/features/architecture-lab/labShared.ts` |  |
| `src/features/cosmic-journey/CosmicJourneyLayer.tsx` | 宇宙之旅界面层（事项 216，按需下载）：经文、仪表读数、控制键、结尾两枚按钮，外加配乐的开关。 |
| `src/features/cosmic-journey/JourneyPhotoCard.tsx` | 宇宙之旅路线上的实拍小卡（事项 243 · T6，按需包）：飞到蛇夫座 ρ 云、银心、仙女座那一段时， |
| `src/features/cosmic-journey/JourneyPhotoSheet.tsx` | 路线实拍卡点开后的整页讲解（事项 243 · T6，按需包，点开才下载）：顶栏（回到飞行）加一块嵌进来的博物馆页， |
| `src/features/cosmic-journey/WarpStreaks.tsx` | 飞行星线（T9，按需下载，不进主场景包）：加速与巡航时从画面中心向外放射的细星线， |
| `src/features/cosmic-journey/journeyDirector.ts` | 宇宙之旅的导演（事项 216）：按镜头脚本每帧给引擎一个姿态（层级 + 方位）。 |
| `src/features/cosmic-journey/photoCardState.ts` | 路线实拍卡的一个开关（事项 243 · T6）：讲解卡打开时为 true，导演照「资料」的规矩停飞，收起后接着飞。 |
| `src/features/genesis1/Genesis1StandaloneView.tsx` | 《创世记》第 1 章 · 独立全屏三维互动圣殿视图（供 /creation、主界面「创世之前」与 ?sandbox=creation 共用） |
| `src/features/seamless/ApostlesAlbum.tsx` | 博物馆「十二使徒」专辑（动态懒加载，从博物馆首页的专题展入口打开）。 |
| `src/features/seamless/AskBibleReadTabView.tsx` | 底栏「读经」Tab：直接内嵌 AskBible 官方读经页（现行 https://xd.askbible.me/web/read/<USFM>/<ch>?embed=1， |
| `src/features/seamless/BibleMuseumView.tsx` | 圣经博物馆的单座展馆页（从首页 MuseumHome 的「考古」列表或地图进来，D-524） |
| `src/features/seamless/ChapterShotLayer.tsx` | 按章运镜（D-539）在读经页的接线：换章时让引擎飞到本章地点、画路线、慢慢拉远； |
| `src/features/seamless/ChapterStagePanel.tsx` | 「本章演出」浮层：把一章圣经在真实 3D 地图上的观看变成一条完整的戏路。 |
| `src/features/seamless/ChapterStagePanelHost.tsx` | 「本章演出」浮层：自包含的章节演出入口。 |
| `src/features/seamless/ChapterStageToggle.tsx` | 顶栏「本章演出」入口按钮。 |
| `src/features/seamless/CosmosExhibitCard.tsx` | 宇宙天文馆讲解卡（事项 243 · T5a）：一张天文照片的全部说明放在这一张卡里，太空段（T6）以后也用它。 |
| `src/features/seamless/CosmosHall.tsx` | 博物馆「宇宙天文馆」（事项 243 · T5a，动态懒加载，从博物馆首页的入口或搜索打开）。 |
| `src/features/seamless/CosmosSources.tsx` | 「图片与数据来源」页（事项 243 · T7，点开才下载的按需包）：本应用用到的每一张图、每一份数据的作者、授权、改动一页列全。 |
| `src/features/seamless/CosmosTileViewer.tsx` | 分块看图器（事项 243 · T5b）：像看地图一样双指放大、拖动、双击放大一档；只对带 tiles 的天文馆照片启用。 |
| `src/features/seamless/EarlyGenesisPicture.tsx` | 创 2–7 的整幅画面（D-520）：伊甸与洪水前的地方不可考，不落在真实地图上； |
| `src/features/seamless/EmbedLandmarkPeek.tsx` | 嵌入页按地点打开时的底部小条（D-542）：小窗口里先让读者看见地点在哪，资料卡点了才展开。 |
| `src/features/seamless/EmbedRoutePeek.tsx` | 嵌入页按路线打开时的底部小条（D-548）：小窗口里先让读者看见整条路线和本章走的那一段， |
| `src/features/seamless/HomeShowcaseOverlay.tsx` | 首页动态单场景展映浮层（懒加载独立分包）： |
| `src/features/seamless/JourneyBookMenu.tsx` | 地图（路线）页顶栏的书卷选择（JOSHUA 2026-12-10「书卷名要收起来，下拉」）： |
| `src/features/seamless/LinkedPagesHost.tsx` | 人物与文物互相点开的页面栈（D-523）：按 state/linkedPages 逐页叠在当前界面上面。 |
| `src/features/seamless/MapPlaceSearch.tsx` | 地图地名搜索入口：顶栏放大镜按钮 + 搜索面板（MapPlaceSearchPanel）。 |
| `src/features/seamless/MapPlaceSearchPanel.tsx` | 地名搜索下拉面板（随顶栏懒加载）：输入地名列出两组结果—— |
| `src/features/seamless/Museum3DModel.tsx` | 展品卡「3D 转着看」按钮 + 全屏查看层（O-64）。展馆页与单件详情页共用这一个组件。 |
| `src/features/seamless/MuseumEmbedRoot.tsx` | 寻到 App 里的整页博物馆（D-526）：与站内博物馆同一套页面，只是不启动地图引擎。 |
| `src/features/seamless/MuseumHome.tsx` | 圣经博物馆首页（D-524，样稿 A）：搜索 + 人物 / 考古 / 场景三排左右滑货架。 |
| `src/features/seamless/MuseumLists.tsx` | 博物馆三个完整列表（D-524）：人物、考古、场景，从首页货架右侧的「65 位」进来。 |
| `src/features/seamless/MuseumPhotoWall.tsx` | 博物馆照片瀑布流（D-385，取代 D-384 的左右翻页大图浏览）：全站只这一套。 |
| `src/features/seamless/MuseumPickSection.tsx` | 博物馆展品卡（D-384）与展品详情页（D-385）： |
| `src/features/seamless/MuseumSiteFocusBar.tsx` | 地图现场聚焦条（动态懒加载，仅在从博物馆「去地图看」直达某建筑细节时出现） |
| `src/features/seamless/MuseumTiles.tsx` | 博物馆的三种小卡（D-524）：人物圆头像、文物方图、场景横幅。首页货架、完整列表、搜索结果都只用这一套。 |
| `src/features/seamless/SeamlessAtlasView.tsx` | 无缝 3D 圣经世界视图（总控容器：引擎初始化 + 状态编排 + 按需懒加载二级面板） |
| `src/features/seamless/SeamlessJourneyDock.tsx` | 半屏全文场记条、旅程页底部进度卡片与四栏悬浮主导航 |
| `src/features/seamless/SeamlessLandmarkCard.tsx` | 旅程总览页底部多幕分镜卡片、地标考据资料卡与圣经时代筛选条 |
| `src/features/seamless/SeamlessOverlayPanels.tsx` | 按需动态 import() 懒加载的二级抽屉、人物卡片、探索页与目录弹窗聚合层 |
| `src/features/seamless/SeamlessRoot.tsx` | 无缝 3D 圣经世界超轻直达入口壳（绕开 101 KB gzip 传统沙盘 App.tsx） |
| `src/features/seamless/SeamlessScaleOverlay.tsx` | 无缝 3D 地图两侧拉杆（左：时代；右：远近，最底一档即「现场」）+ 同期世界文明对照资料卡 |
| `src/features/seamless/SeamlessSettingsSheet.tsx` | 无缝 3D 圣地地图右上角「设置」面板： |
| `src/features/seamless/SeamlessTopHeader.tsx` | 无缝 3D 圣经世界顶栏控制栏（听看页左上角书卷与章号胶囊、旅程页路线书卷条、声景开关与罗盘按钮）。 |
| `src/features/seamless/SpecialStagePortal.tsx` | 真实 3D 圣地大地图 ⇄ 特别章 3D 奇观舞台 懒加载桥接器（零首包膨胀） |
| `src/features/seamless/TempleImageTour.tsx` | 所罗门圣殿「效果图导览」（D-593 主入口；第二期 D-594 补细节与结构；D-596 补第 0 站全景；D-597 对标自建第一批扩站与时刻）： |
| `src/features/seamless/TempleStructure.tsx` | 所罗门圣殿「整体与结构」（第二期）：平面图、纵剖面图、南立面图。 |
| `src/features/seamless/TempleTourViewer.tsx` | 所罗门圣殿程序化重建导览（第一期）：零 GLB 下载，引擎微包按需加载。 |
| `src/features/seamless/TribesAllotmentTour.tsx` | 十二支派「分地」旅程卡（路线页底部，样子同路线卡与现场聚焦条）： |
| `src/features/seamless/TribesAtlasControls.tsx` | 十二支派分地：地图左侧的「十二支派」按钮 + 支派列表抽屉（动态懒加载，仅在打开「十二支派分地疆界」图层时出现）。 |
| `src/features/seamless/embedMarkers.ts` | 嵌入标点（宿主专题主图用）：宿主经网址参数或 postMessage 把一组标点交给地图画， |
| `src/features/seamless/embedRouteResolve.ts` | 嵌入页按路线取景（D-548）的解析：route 参数认两种已有的标识—— |
| `src/features/seamless/embedRouteView.ts` | 嵌入页按路线取景（D-548）：`/?embed=1&route=<路线 id 或行程 id>&book=<书卷>&ch=<章>` 解析出来的取景结果。 |
| `src/features/seamless/museumEmbedEntry.ts` | 博物馆内嵌入口的转接（D-526）：main.tsx 只引这个小文件，博物馆页面的依赖清单就不占首屏入口体积； |
| `src/features/seamless/museumFocusHandler.ts` | 「点博物馆展品 => 3D 实景聚焦」的动作。 |
| `src/features/seamless/museumFocusRequests.ts` | 博物馆「去地图看」请求的唯一构造处（D-382） |
| `src/features/seamless/seamlessHelpers.ts` | SeamlessAtlasView 辅助工具：URL 深链解析、按需懒加载 Hook、地标匹配与台前布景构建 |
| `src/features/seamless/shellSyncDecision.ts` | 外壳播放坞到地图的书章同步判定（纯函数，便于单测）。 |
| `src/features/seamless/stagePanelState.ts` | 「本章演出」浮层的开合状态。 |
| `src/features/seamless/tableau/ChapterTableau.tsx` | 章节场景大画面（过红海等）：地图飞到经文地点后，从地图上那一点推进成一幅分层大画面，随经节换景。 |
| `src/features/seamless/tableau/tableauLayout.ts` | 场景大画面的摆放算法（与 scripts/tableau/preview_tableau.py 同一套规则）。 |
| `src/features/seamless/templeTourData.ts` | 所罗门圣殿导览数据（第二期 + 全景站）：第 0 站全景总览 + 4 站 + 10 个器具/部位细节。 |
| `src/features/seamless/useAskBibleReadTab.ts` | 「读经」Tab 与地标卡「AskBible 读经」跳转状态管理 |
| `src/features/seamless/useAskBibleSync.ts` | AskBible 统一通行证自动免登、今日读经计划与阅读进度云同步 Hook |
| `src/features/seamless/useCastKeepOutU.ts` | 右侧远近拉杆给人物栏让位（D-538）。 |
| `src/features/seamless/useChapterSceneLoader.ts` | 按章异步加载精细场景（public/data/scenes/<book>/<ch>.json + 分卷资产目录）并挂载到主地图。 |
| `src/features/seamless/useEmbedLandmarkPeek.ts` | 嵌入页按地点（D-542）或按路线（D-548）打开时「先只出底部小条」的判定与小条组件的按需加载。 |
| `src/features/seamless/useEmbedMarkers.ts` | 嵌入标点接线（接口见 embedMarkers.ts 头注）：网址 markers 开图即画、selected 高亮并定位； |
| `src/features/seamless/useEraTimelineController.ts` | 左侧年代标尺两段式时空运镜控制器： |
| `src/features/seamless/useHomeShowcase.ts` | 首页「动态单场景展映（showcase）」运镜、今日计划匹配与自动巡游 Hook |
| `src/features/seamless/useJourneyCardClearance.ts` | 路线页底部进度卡片（「××全卷路线 · 1–N 章」）开着时，量出卡片上沿离地图底边多高， |
| `src/features/seamless/useMapBottomInset.ts` | 实测底部浮层（读经卡片 / 播放条）顶边到屏幕底的距离，推给地图做底部内边距， |
| `src/features/seamless/usePredictivePrefetch.ts` | 按圣经卷章幕确定性顺序，在空闲窗口低优先级预热下一章分幕、场景描述与下一幕坐标 DEM 瓦片。 |
| `src/features/seamless/useRouteComparison.ts` | 无缝地图多路线并轨对比状态（最多 4 条同屏对比 + 经典预设 + 整体取景）。 |
| `src/features/seamless/useSeamlessDirector.ts` | SeamlessAtlasView 舞台导演运镜与卡带/布景同步 Hooks |
| `src/features/seamless/useSeamlessEffects.ts` | SeamlessAtlasView 副作用 Hooks：引擎初始化、书卷经文加载、地图路线与声景联动 |
| `src/features/seamless/useSeamlessShareUrl.ts` | 地址栏实时同步与深链落地（landmark / route / person / era / book / ch / tab） |
| `src/features/seamless/useSeamlessShareUrlImpl.ts` | 地址栏实时同步与深链落地的实现体（异步 chunk，由 useSeamlessShareUrl 薄壳懒加载） |
| `src/features/seamless/useSeamlessViewportSync.ts` | 高空流云动画、视角快照防抖落盘与交互导航回调聚合 |
| `src/features/seamless/useShellPlayer.ts` | 外壳（AskBible）的统一播放坞发 askbible:shell-player： |
| `src/features/seamless/useSiteDeepLink.ts` | 网址 ?site=<展品或展馆 id> 落地（D-382）：首帧后懒加载博物馆请求构造， |
| `src/features/seamless/useSpecialStageBridge.ts` | 真实 3D 圣地大地图 ⇄ 特别章 3D 奇观舞台状态机与飞行衔接 Hook |
| `src/features/shell/ExploreSheetModal.tsx` |  |
| `src/features/shell/LazyAtlasOverlays.tsx` |  |
| `src/features/shell/LazyModalsHost.tsx` |  |
| `src/features/shell/SandtableBottomDrawer.tsx` |  |
| `src/features/shell/SandtableStageHud.tsx` |  |
| `src/features/shell/SettingsSheetModal.tsx` |  |
| `src/features/shell/StagePinsLayer.tsx` | 名牌中心点（外扩半个名牌）是否落在「资料」的经文块里 |
| `src/features/shell/cosmicShellInset.ts` | 太空段避开 AskBible 外壳的底栏与播放坞（事项 243 · T1）。 |
| `src/features/shell/deepSpaceEarthWarm.ts` | 天文馆按下「飞到这里」/「从地球出发」的瞬间（pointerdown）就开始取地球日面图与大中东图（高优先级）， |
| `src/features/shell/deepSpaceHandoff.ts` | 地图与太空交接的「沉入深空」过渡（D-506）。 |
| `src/features/shell/deepSpacePrewarm.ts` | 从现场拉到宇宙的预热（D-505）。 |
| `src/features/shell/shellConstants.ts` |  |
| `src/features/shell/shellNavigation.ts` |  |
| `src/features/shell/useChapterAudio.ts` |  |
| `src/features/shell/useGlobalShellListeners.ts` |  |
| `src/features/shell/useLazyModule.ts` | 按需动态加载组件与关联样式的通用 Hook，首次激活前零网络请求 |
| `src/features/shell/useWorldSceneMount.ts` | 按需动态加载并挂载 BibleWorldScene：首屏无缝模式绝不实例化双 WebGL |
| `src/features/shell/worldActions.ts` |  |
| `src/features/special/SpecialAuditOverlay.tsx` |  |
| `src/features/special/SpecialChapterView.tsx` |  |
| `src/hooks/useChapterPlayback.ts` | 整章听读播放（舞台剧模式的时钟）：一个 <audio>，按逐节时间轴报出「现在读到第几节」。 |
| `src/hooks/useDismissOnOutsideTap.ts` | 浮动信息卡「点击屏幕其他地方自动关闭」通用 Hook： |
| `src/hooks/usePersonCardProfile.ts` | 人物详情卡片数据聚合 Hook： |
| `src/i18n/en.ts` | SeeBible (3D Bible Atlas) — English Base Configuration (`en`) |
| `src/i18n/index.ts` | SeeBible (3D Bible Atlas) — Reactive i18n Store |
| `src/i18n/types.ts` | SeeBible (3D Bible Atlas) — Internationalization Types |
| `src/i18n/zh.ts` | 看到 · 圣经世界（SeeBible）— 简体中文语言配置 (`zh-CN`) |
| `src/main.tsx` |  |
| `src/packs/sandbox/CartridgeSandboxStage.tsx` |  |
| `src/packs/sandbox/SandboxHost.tsx` |  |
| `src/packs/sandbox/SceneSandboxStage.tsx` | 章节场景样板沙盒：`/?sandbox=scene:gen-18`（可加 `&tex=ktx2` 切显卡压缩格式）。 |
| `src/packs/sandbox/StructureSandboxStage.tsx` |  |
| `src/packs/sandbox/sandbox.css` |  |
| `src/packs/sandbox/sandboxRegistry.ts` |  |
| `src/packs/structures/herodTemple.ts` | 希律第二圣殿 3D 微包（主前 20 年扩建 · 约 2:20 / 可 13:1 / 太 27:51） |
| `src/packs/structures/noahArkBox.ts` | 挪亚平顶方舟 Tebah 3D 微包（创 6:14–16 1:1 精确比例 300 × 50 × 30 肘） |
| `src/packs/structures/noahArkBoxDecks.ts` | 挪亚平顶方舟 Tebah 内部三层甲板、分间格舱、灯火与人体比例辅助构建器 |
| `src/packs/structures/sacredProps.ts` | 圣所共享器物与人体比例尺辅助几何构建器（约柜、七枝金灯台、祭司比例参照） |
| `src/packs/structures/sharedMaterials.ts` | 圣经建筑 3D 共享程序化纹理与 PBR 材质库（零外部贴图请求、100% 令牌色板驱动） |
| `src/packs/structures/solomonTemple.ts` | 所罗门第一圣殿 3D 微包（1:1 圣经肘制 — 王上 6–7 章、代下 3–4 章） |
| `src/packs/structures/synagogueAndCivic.ts` | 迦百农第一世纪会堂 3D 微包（加利利黑玄武岩墙体 + 三面石阶长凳 + 两列石柱 + 妥拉柜） |
| `src/packs/types.ts` | 独立微包（Micro-Pack）与单模块沙盒（?sandbox=）统一契约 |
| `src/shared/bible-catalog/bible-catalog-colors.css` |  |
| `src/shared/bible-catalog/bible-catalog-data.ts` | 66 卷书目数据：名称、章数、分段、简介、文体、年代。由 01AskBible `npm run shared:sync` 生成（D-392），不要手改。 |
| `src/shared/bible-catalog/bible-catalog-labels.ts` | 共用目录的全部文案；各软件不自己写，改这里一处 |
| `src/shared/bible-catalog/bible-catalog.css` |  |
| `src/shared/bible-catalog/bible-catalog.ts` | 圣经目录选择（全系列共用组件，寻到 D-392）：旧约 / 新约 + 书卷 + 章号。 |
| `src/shared/email-login/email-login.ts` | 邮箱登录的等待与兄弟 App 借登录（全系列共用，正本在 01AskBible components/shared/）。 |
| `src/state/apostleMission.ts` | 博物馆「十二使徒」专辑在地图上显示哪一位使徒的传道区域。 |
| `src/state/chapterAdvance.ts` | 连播下一章前的停留（D-539）：读完先停几秒，画面提示「下一章：某地」，再起飞。 |
| `src/state/cosmicJourney.ts` | 宇宙之旅（事项 216）的一点点全局状态：只放开关与信号，逻辑和界面在按需下载的 |
| `src/state/linkedPages.ts` | 人物与文物互相点开的页面栈（D-523）：文物页点人物、人物卡点文物，都叠在当前页面上面， |
| `src/state/playbackSettings.ts` | 听读播放与经文显示偏好（全局唯一信号源 + 本机持久化） |
| `src/state/routeEmphasis.ts` | 地图路线显示方式（D-399）：默认只把本章路线画醒目，其余全书路线退成细淡底纹，不挡地名和地形。 |
| `src/state/scaleRailHandoff.ts` | 远近拉杆在地面段与太空段之间交接的闸（D-538）。 |
| `src/state/tribeFocus.ts` | 十二支派分地图层的选中状态：地图上点一块地、或在支派列表里点一行，都写这里； |
| `src/state/tribeTour.ts` | 十二支派「分地」旅程的进度：是否正在走、走到第几站。 |
| `src/state/tribeTourActions.ts` | 分地旅程的换站动作：写 tribeTour 的站号，并写 tribeFocus（带疆界 id）， |
| `src/state/worldSignals.ts` | 圣经世界全局响应式信号状态（@preact/signals） |
| `src/styles/app.css` | 圣经世界主界面布局与交互样式表 |
| `src/styles/architecture.css` |  |
| `src/styles/bible-catalog-theme.css` |  |
| `src/styles/characters.css` |  |
| `src/styles/cosmos-kind-tag.css` |  |
| `src/styles/genesis1-interactive.css` |  |
| `src/styles/history-layers.css` |  |
| `src/styles/ios-sheet-modes.css` |  |
| `src/styles/ios-sheet.css` |  |
| `src/styles/platform-gate.css` |  |
| `src/styles/seamless-atlas.css` |  |
| `src/styles/seamless/apostles-album.css` |  |
| `src/styles/seamless/chapter-stage-panel.css` |  |
| `src/styles/seamless/chapter-tableau.css` |  |
| `src/styles/seamless/cosmos-hall.css` |  |
| `src/styles/seamless/cosmos-sources.css` |  |
| `src/styles/seamless/cosmos-tile-viewer.css` |  |
| `src/styles/seamless/early-genesis-picture.css` |  |
| `src/styles/seamless/era-ruler.css` |  |
| `src/styles/seamless/explore-catalog.css` |  |
| `src/styles/seamless/home-showcase.css` |  |
| `src/styles/seamless/journey-book-menu.css` |  |
| `src/styles/seamless/landmark-peek.css` |  |
| `src/styles/seamless/layout-hud.css` |  |
| `src/styles/seamless/linked-rows.css` |  |
| `src/styles/seamless/museum-3d.css` |  |
| `src/styles/seamless/museum-catalog.css` | 《圣经博物馆资料库》样式表 |
| `src/styles/seamless/museum-detail.css` |  |
| `src/styles/seamless/museum-embed.css` |  |
| `src/styles/seamless/museum-home.css` |  |
| `src/styles/seamless/museum-photo-wall.css` |  |
| `src/styles/seamless/person-card.css` |  |
| `src/styles/seamless/place-search.css` |  |
| `src/styles/seamless/responsive-embed.css` |  |
| `src/styles/seamless/route-compare.css` |  |
| `src/styles/seamless/scale-ruler.css` |  |
| `src/styles/seamless/scripture-drawer.css` |  |
| `src/styles/seamless/special-bridge.css` |  |
| `src/styles/seamless/stage-cast.css` |  |
| `src/styles/seamless/stage-play.css` |  |
| `src/styles/seamless/temple-tour.css` |  |
| `src/styles/seamless/tribes-atlas.css` |  |
| `src/styles/shell/atlas-hud.css` |  |
| `src/styles/shell/atlas-timeline.css` |  |
| `src/styles/shell/books-drawer.css` |  |
| `src/styles/shell/bottom-sheet.css` |  |
| `src/styles/shell/cosmic-hud.css` |  |
| `src/styles/shell/cosmic-journey.css` |  |
| `src/styles/shell/cosmic-photo-card.css` |  |
| `src/styles/shell/cosmic-starfield.css` |  |
| `src/styles/shell/genesis-hud.css` |  |
| `src/styles/shell/shell-layout.css` |  |
| `src/styles/special-chapter.css` |  |
| `src/styles/special-tokens.css` |  |
| `src/styles/tokens.css` |  |
| `src/styles/tribe-tokens.css` |  |
| `src/utils/askbibleAuth.ts` | 统一通行证与权威读经计划同步客户端（对接 sync.askbible.me / askbible.me/api/sync） |
| `src/utils/askbibleBridge.ts` | 看到 · 圣经世界（SeeBible · 3D Bible Atlas）与 AskBible.me 双向联动桥接层 |
| `src/utils/assetUrl.ts` | 跨端静态与分包资产统一寻址器（Core Pack + 远端按需微包 DLC） |
| `src/utils/authReturn.ts` | 登录回跳：邮件确认页「返回 App」与「用寻到登录」都打开 seebible://open?route=/auth-return[#sso=票据]。 |
| `src/utils/bootCurtain.ts` | 首帧封面退出与嵌壳消息闭环： |
| `src/utils/bootHealth.ts` | 本次 URL 带显式深链（book/ch/verse/site/landmark/route/sandbox，或 /museum、/shechem 这类路径）时，用户意图明确，崩溃恢复路由不得覆盖（D-382、D-524） |
| `src/utils/chapterAudioEngine.ts` | 全应用唯一的整章音频（D-314）：只有一个 <audio> 元素。 |
| `src/utils/docLocaleText.ts` | 按界面语言取一边文字，但不引整个 i18n（i18n 一进某个按需包，打包器会把它从启动包里拆成独立文件，多一个启动请求）。 |
| `src/utils/keyboardViewport.ts` | iPhone / WebKit 软键盘（输入法）视口避让： |
| `src/utils/museumEmbed.ts` | 博物馆内嵌入口（D-526）的 ?open= 参数，打开时直接落到哪一页：people | cards | scenes | scene:<地标> | person:<书卷>:<人物> | card:<展馆>:<展品> |
| `src/utils/nativeBridge.ts` | 看到 · 圣经世界（SeeBible · 3D Bible Atlas）跨端统一原生桥接契约（Web ↔ Android ↔ iOS） |
| `src/utils/pendingEmailLogin.ts` | 等待邮件确认的登录：由页面级守望者轮询，不依赖登录抽屉是否还开着（D-525）。 |
| `src/utils/registerServiceWorker.ts` | 网页版离线缓存的注册；由 main.tsx 在页面加载完之后调用 |
| `src/utils/shortLinks.ts` | 极短路径（Short Link）直达解析与地址栏双向同步 |
| `src/utils/verseTimings.ts` | 和合本整章朗读的逐节时间轴（来自 AskBible，与 media.fhl.net/unvdavid 录音对齐的 cuv-v20 一套） |
