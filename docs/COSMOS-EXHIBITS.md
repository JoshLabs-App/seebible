# 宇宙天文馆图集：记录、素材与门禁（事项 243 · T4）

第一批 12 张真实天文照片。界面由 T5、T6 做；本文只讲数据怎么存、怎么加一张、门禁查什么。方案见 `docs/ASTRONOMY-MUSEUM-PLAN.md` 第三节与附录 B。

## 放哪里
- **记录（文字）**：`public/data/packs/cosmos/exhibits.json`，随版本发，进热更包的扩展包（DLC），不进首屏。顶层 `schemaVersion`、`items`（真实贴图总开关 `realTextures` 原先放这里，T3 起挪到 `textures.json`，这里不再放，门禁会拦）。
- **图片**：共用 R2 公开桶 `joshlabs-releases`，公开域名 `https://dl.askbible.me`，路径 `seebible/cosmos/img/{id}/`。文件名带内容哈希（`Cache-Control: public, max-age=31536000, immutable`），改图就换名字、不覆盖。
  - `thumb.{h8}.webp`：约 320 宽缩略图；`screen.{h8}.webp`：长边约 2048、质量 78 的屏幕图；
  - `tiles-{s8}/info.json`：宽、高、块大小 512、层数、每层行列数；块在 `tiles-{s8}/{层}/{列}_{行}.webp`，层 0 最小（一块装得下），最高层是全尺寸（长边封顶 8192，原图更小就不放大）。
  - `h8` 是该文件内容 sha256 前 8 位，`s8` 是原图 sha256 前 8 位。
- **每个文件的字节数与哈希**：`docs/art-records/cosmos-p1-t4-files.json`（含原图的来源链接、字节数、sha256）。`exhibits.json` 每条的 `files` 里是缩略图、屏幕图、分块合计的字节数。
- 原图（不进 git）：主仓 `assets-source/cosmic-journey/museum-p1/T4/orig/`。

## 记录字段（每条 `items[]`）
`id`（我们的键：有官方编号就用官方编号，罗曼三张用 `roman-…`）、`officialId`、`sourceGroup`、`pageUrl`（官方发布页）、`releaseUrl`、`sourceFileUrl`（取图地址）、`officialTitle`、`title{zh,en}`、`object{zh,en}`、`category`（星云/星系/深空）、`type`（实拍/合成/构想）、`processing{zh,en}`（假色等说明）、`releaseDate`、`latest`（发布日期在 2025-12-25 以后为 true）、`credit`（官方署名原文，一字不改）、`license{name,url}`、`thirdParty`、`ra`/`dec`（度）、`raText`/`decText`、`galLon`/`galLat`、`fovArcmin`、`orientation`、`distanceLy`、`distanceSource`、`distanceNote`、`constellation{en,zh}`、`original`、`unverified`（页面没写、用通行值补的项，T5 可据此不显示或加「约」）、`images{thumb,screen,tiles}`、`edits{zh,en}`（已缩放、转格式、切块，没有调色加锐裁剪）、`facts{zh[3],en[3]}`、`verses`（先留 null）、`status`（published / hold）、`holdReason`、`checkedOn`。

署名含机构以外个人名的记录要有 `reviewNote`，由统筹核对后才能 published（仙女座 PHAT 的 R. Gendler 已于 2026-12-25 核对放行）。

`status: hold` 的不显示、不上线；它的图可能还没上传（`images.uploaded: false`）。

## 门禁 `npm run check:cosmos`
`scripts/check-cosmos-exhibits.mjs`，已加进 `package.json` 的 `gates`（跑 `npm run fast` 时执行）。每条 published 必须：署名原文非空；授权在白名单（CC BY 4.0 或 NASA）；发布页域名在白名单（nasa.gov、esawebb.org、esahubble.org、esa.int、eso.org、chandra.harvard.edu、webbtelescope.org、hubblesite.org）；类型三值之内；第三方旗标 false；三个图片地址以 `https://dl.askbible.me/seebible/cosmos/` 开头；中英标题与各三条讲解齐全；`checkedOn` 存在；`latest` 与发布日期一致。hold 必须写 `holdReason`，且不得混进已发布列表。`--online` 逐个 HEAD 已发布条目的图片地址要 200；`--file <路径>` 检查别的文件（做坏样例用）。

## 加一张新图（流程）
1. 回官方发布页核：标题、发布日期、署名原文、授权、坐标、距离；含非机构个人或第三方数据的标 `thirdParty: true`、`status: hold`，不上线。
2. 下官方公开的出版用大图（约 4000 像素；罗曼用 NASA 页的 `content/dam/…` 原图，`dynamicimage` 链接给的是缩小版，别用）。
3. 一次一张：`python3 -I scripts/process-cosmos-images.py <原图> <id> <输出目录>`（先过 `~/bin/mem-gate --heavy`；只缩放、转格式、切块）。
4. `node scripts/publish-cosmos-r2.mjs --dir <输出目录> --only <id>`（`--dry-run` 先看计划；上传前查桶总用量，超 6GB 停下；上传后逐个 HEAD）。
5. 在 `exhibits.json` 加一条，`npm run check:cosmos -- --online`。

## 太空段贴图与全天星图（事项 243 · T23a）
给 T2（月球、太阳、行星贴图）与 T3（真实全天星图）用的素材，清单在 `public/data/packs/cosmos/textures.json`，不进首屏，进太空后按需取。

### 总开关与加载（T3，D-584）
- `textures.json` 顶层 `realTextures: true` 是真实贴图总开关：出问题改成 `false` 发一版，太空段整体退回程序画法；网址加 `?cosmosreal=0` 可单独关，便于对比。
- 读清单、总开关、省流量（`navigator.connection.saveData` 只用 1K）、按设备选档（手机最多 2K，桌面且网络不差 4K，显卡放不下的档不用）都在 `src/engine/cosmic/cosmosTexturesPack.ts`（飞行包），T2 直接用它，不要在别处再各取一遍 `textures.json`。
- 全天星图天球 `src/engine/cosmic/realSkySphere.ts`：坐标换算、层级、减淡量、失败退回见 `docs/COSMIC-JOURNEY.md` 第十节。

### 清单怎么读
- `items[]` 11 条：`moon`（NASA SVS CGI Moon Kit #4720，label「实拍拼图」）、`sun`、`mercury`、`venus`（取大气云层版，不是地表）、`mars`、`jupiter`、`saturn`、`saturn-ring`（径向条带，带透明，不是等距圆柱）、`uranus`、`neptune`（均为 Solar System Scope，CC BY 4.0，label「合成纹理」）、`nasa-starmap`（NASA SVS Deep Star Maps 2020 #4851，category `sky`，label「合成纹理」，note 里写明不是照片）。地球不在内（已有）。
- 每条字段：`id`、`title{zh,en}`、`category`（texture / sky）、`label`、`credit`（署名）、`license{name,url,quote（页面原句）,viewedOn}`、`pageUrl`、`pageNotes`（页面自己写的说明原句）、`checkedOn`、`source`（原图文件名、地址、字节、sha256、尺寸）、`edits{zh,en}`（我们做的改动，含星图的色调映射公式）、`projection`、`coordinates{zh,en}`（星图含 `verification` 核对结果）、`note{zh,en}`、`files{1k,2k,4k}`（每档：`url`、`width`、`height`、`bytes`、`sha256`、`q`）。
- 署名：NASA SVS 页面没有规定统一署名句，`credit` 是页面 Credits 区原文拼成的一行；Solar System Scope 页面只给授权句、没规定署名格式，`credit` 写站点名加授权句，`creditNote` 里说明。
- 星图坐标：赤经赤纬（ICRF/J2000），图中心 = 赤经 0h，赤经向左增加，上边 +90°；像素公式见 `coordinates`。19 颗亮星核对偏差中位 0.6 像素。星图是线性半精度 EXR，我们按 sRGB 传递函数编成 8 位（公式在 `edits`），没有增强。
- 没有免费 4K 的项：页面免费档只有 2K（「High resolution」）和 8K（「Ultra resolution」），中间没有 4K；唯一例外是金星大气（2K、4K）。太阳、水星、火星、木星、土星、土星环、天王星、海王星只有 1K、2K。月球和星图有 1K、2K、4K。

### 放哪里
R2 `joshlabs-releases`，公开域名 `https://dl.askbible.me`：`seebible/cosmos/tex/{name}-{1k|2k|4k}.{h8}.webp`、`seebible/cosmos/sky/nasa-starmap-{1k|2k|4k}.{h8}.webp`，`h8` 是文件 sha256 前 8 位，`Cache-Control: public, max-age=31536000, immutable`。逐个字节数与哈希：`docs/art-records/cosmos-t23a-files.json`。原图（不进 git）：主仓 `assets-source/cosmic-journey/museum-p1/T23a/orig/`，转换输出在 `out/`。

### 体积
| 名字 | 1K 字节 | 2K 字节 | 4K 字节 |
|---|---:|---:|---:|
| moon | 87,816 | 355,776 | 1,339,860 |
| sun | 131,168 | 368,406 | — |
| mercury | 142,638 | 625,630 | — |
| venus | 21,332 | 62,368 | 246,040 |
| mars | 104,948 | 353,206 | — |
| jupiter | 71,932 | 209,714 | — |
| saturn | 17,792 | 59,112 | — |
| saturn-ring | 4,944 | 8,488 | — |
| uranus | 3,882 | 11,406 | — |
| neptune | 8,420 | 27,180 | — |
| nasa-starmap | 121,950 | 558,168 | 2,552,346 |
| **合计** | 716,822 | 2,639,454 | 4,138,246 |

手机一趟（9 个天体 1K + 土星环 1K + 星图 2K + 一颗最大的 2K（水星））：1,778,670 字节，约 1.70 MB。全部 25 个文件合计 7,494,522 字节，约 7.15 MB。

### 怎么重做或加一张
一次一张，先过 `~/bin/mem-gate --heavy`：`python3 -I scripts/process-cosmos-textures.py <rgb8|tif16|exr> <名字> <原图> <输出目录> --tiers 1k,2k[,4k] [--q 90] [--lossless]`（需要 Pillow、numpy、tifffile、OpenEXR，装在主仓 `assets-source/cosmic-journey/museum-p1/T23a/venv`，不进 git）。上传：`node scripts/publish-cosmos-r2.mjs --dir <输出目录> --prefix seebible/cosmos`（输出目录下的 `tex/`、`sky/` 当作子目录，脚本本身没改）。再在 `textures.json` 加条目并跑门禁。

### 门禁（check:cosmos 已扩）
同一个命令 `npm run check:cosmos` 也查 `textures.json`：署名非空；授权在白名单（CC BY 4.0 / NASA）且有页面原句与链接；来源页域名在白名单（nasa.gov、solarsystemscope.com）；类别 texture / sky；label 只能是「合成纹理」「实拍拼图」；中英标题、说明、改动说明、投影、坐标说明、checkedOn、来源原图记录齐全；files 至少 1k、2k（sky 必须 1k、2k、4k）；每档地址在 `https://dl.askbible.me/seebible/cosmos/` 下、路径与类别一致（tex/ 或 sky/）、文件名哈希等于该档 sha256 前 8 位、宽高字节为正整数、q 为数字或 `lossless`。`--online` 逐个 HEAD，要 200 且 `content-length` 等于记录字节数；`--tex-file <路径>` 检查别的清单（做坏样例用，不提交）。

## 界面（事项 243 · T5a，D-586）
- 博物馆首页入口：`src/data/cosmos/cosmosHallEntry.ts`（入口图是 weic2205a 的缩略图地址，换图改这一处）。馆页 `src/features/seamless/CosmosHall.tsx`，讲解卡 `CosmosExhibitCard.tsx`（太空段 T6 也用它；`onFlyHere` 给了才出「飞到这里」），记录读取与搜索、距离写法在 `src/data/cosmos/cosmosExhibits.ts`，样式 `src/styles/seamless/cosmos-hall.css`。
- 加一张新图：照上面流程加到 `exhibits.json` 即可，馆里自动出现（分区按 `category`：星云进「星云与恒星诞生」，星系、深空进「星系与深空」；`latest` 为 true 进「最新」排）。
- 署名区用 `PhotoCredit` 的官方署名写法：署名原文一字不改（英文）、发布方、授权名（链接）、原发布页（链接）、改动说明。
- 别踩：按需包里不要引整个 i18n（见 DECISIONS D-586）。

## 分块放大看图器（事项 243 · T5b，D-587）
- 入口：讲解卡点图 → 博物馆大图浮层 `MuseumPhotoViewer`；照片对象带 `tiles: { infoUrl, labels }`（`exhibitWallPhoto` 在记录有 `images.tiles` 时填）就换成看图器 `src/features/seamless/CosmosTileViewer.tsx`（动态引入的按需包，样式 `cosmos-tile-viewer.css`），不带就是原来的一张图。路线实拍卡以后要用，同样给照片对象填 `tiles` 即可。
- 读 `tiles-xxxx/info.json` 的宽、高、块大小、`tilePath`、`levelSizes`；屏幕图宽以内的层不取块；块在飞上限手机 6、桌面 8；省流量开着要点「载入高清细节」才取。
- 测试时舞台元素上有 `data-tiles`（已取块数）与 `data-tile-bytes`（已取块字节）。


## 路线上的实拍卡与「飞到这里」（事项 243 · T6，D-588）
- 记录字段 `journey: { level, from, to }`（可选，只有路线上三张有：weic2316a、roman-galactic-center、heic1502a）：from 到 to 是太空里实拍小卡浮出的层级段，level 是天文馆「飞到这里」的落点。`check:cosmos` 校验三个数在 1 到 6 之间、from < to、from ≤ level ≤ to。层级怎么核的见 D-588。加第四张：在记录里加 `journey`、核对它在飞行路线上的层级即可，卡与按钮自动出现。
- 小卡 `src/features/cosmic-journey/JourneyPhotoCard.tsx`，样式 `src/styles/shell/cosmic-photo-card.css`；讲解页 `JourneyPhotoSheet.tsx`（嵌博物馆页，原因见 D-588「别踩」）。「飞到这里」在 `CosmosHall.tsx`。

## 「图片与数据来源」页（事项 243 · T7，D-589）
- **页面**：`src/features/seamless/CosmosSources.tsx`（点开才下载的按需包，样式 `cosmos-sources.css`），版式同博物馆整页；每组标题旁用共用小标签 `CosmosKindTag` 标类型，每行的署名区用博物馆共用的 `PhotoCredit`（官方署名原文、发布方、授权名可点、原发布页可点、我们的改动），核不实的行显示「待核：…」。末尾是不背书声明（中英，`NOT_ENDORSED`）。
- **数据**：静态部分 `public/data/packs/cosmos/sources.json`（地球白天面 EOX、海深与地形 Terrarium、夜面 NASA 黑色弹珠、在线地图 Esri、近邻恒星 HYG、本应用自画的图、星云/银心/本星系群坐标出处）；**天文馆图集与太空贴图两组由 `exhibits.json`、`textures.json` 生成**（`src/data/cosmos/cosmosSources.ts` 的 `buildSourceGroups`），以后加一条 published 记录页面自动多一行，不用改页面。贴图按 `pageUrl` 的站点分组（nasa.gov 归「月球与全天星图」，solarsystemscope.com 归「太阳与行星贴图」，其余进「其他太空贴图」）。
- **入口三处**（都是点开才下载）：太空「资料」面板底部的「图片与数据来源」（`CosmicTelemetryHud` 的 `onOpenSources`，由 `LazyAtlasOverlays` 动态引入 `JourneyPhotoSheet.openSourcesSheet`）；天文馆页脚（`CosmosHall` 的 `onOpenSources`，`MuseumHome` 里是 `cosmos-sources` 层）；设置面板最后一组「图片与数据来源」。太空与设置里是整页浮层加嵌进来的博物馆页（`/museum?embed=1&bare=1&hall=cosmos-sources`，同 T6 做法，原因见 D-588「别踩」），所以不改任何包的划分。
- **HYG 星表文件**：`public/data/packs/cosmos/near-stars-hyg41.csv`（271 行，文件头写明来源、改动与 CC BY-SA 4.0），由 `scripts/gen-near-stars-csv.mjs` 从内置星表导出；改了 `nearStarCatalog.ts` 要重跑，`tests/cosmos-sources.test.mjs` 会核对一致。线上地址是站点根下的 `/data/packs/cosmos/near-stars-hyg41.csv`，来源页上直接显示完整网址。
- **门禁**：`check:cosmos` 扩了来源页：必有的组与行、每行署名与（有授权时的）授权名链接、pending 中英成对、HYG 行的 CSV 存在且 271 行、ρ 云距离行写出处并同时写 460 与 390 光年；再用页面同一个生成函数跑一遍，exhibits.json 与 textures.json 每条 published 都要出现且署名、授权名与记录一字不差（`--sources-file` 可检查别的静态文件做坏样例）。单测 `tests/cosmos-sources.test.mjs`。
- **署名现状**：地图（MapLibre）自带的右下角署名栏 `attributionControl` 现在是关着的（`SeamlessAtlasEngine.ts`），这次按任务书不改地图控件，署名统一写在来源页（Esri、Terrarium 两条）；地图样式里的署名字符串 `30m Terrarium DEM · Esri World Imagery`（`basemapStyleBuilder.ts`）也没有显示。若要在地图上也显示，需 JOSHUA 决定。
- **别踩**：来源页的数据文件只能由来源页读，不要挪进博物馆预载；`sources.json` 里写 `credit` 一律是官方页原文（HYG、Black Marble 没有规定署名句的，`creditNote` 里已说明是按页面作者名写的一行或待核）。

### 核实记录（T7，2026-12-25）
- **蛇夫座 ρ 云距离**：维基百科信息框的 460 光年（140 pc）引的是 Bontemps 等 2001（A&A 372, 173，arXiv:astro-ph/0103373）。读原文 PDF：「we therefore adopt a distance of d = 140 ± 10 pc」，依据依巴谷对上天蝎 OB 星协的 145 ± 2 pc（de Zeeuw 等 1999）——是采用值，不是对云的直接测量。后来的直接测量与它相符：Ortiz-León 等 2017（VLBA，arXiv:1611.06466）L1688 137.3 ± 1.2 pc、L1689 147.3 ± 3.4 pc；Ortiz-León 等 2018（Gaia DR2，arXiv:1812.02360）144.2 ± 1.3 到 138.4 ± 2.6 pc；Mamajek 2008（arXiv:0709.0505）139 ± 6 pc。ESA/Webb 页（weic2316a 与新闻稿 weic2316）写约 390 光年（约 120 pc），没写出处，数值上与 Loinard 等 2008（VLBA，arXiv:0801.2192）120.0 +4.5/−4.2 pc 同量级，比后来的测量近。结论：统一用 460 光年，飞行路径不改；两个数都写在来源页、`nebulaCatalog.ts` 注释与 weic2316a 的 `distanceSource`/`distanceNote`。
- **记录里 unverified 的项**：银心（roman-galactic-center）：赤经赤纬核实（人马座 A* 射电位置 17h45m40.0409s −29°00′28.118″，Reid 与 Brunthaler 2004，经维基百科人马座 A* 条目信息框），星座人马座核实，距离改用 GRAVITY 合作组 2019（A&A 625, L10，arXiv:1904.05721）R0 = 8178 ± 13 ± 22 pc ≈ 26 700 光年（原来写通行值 26 000，待核），都从 unverified 去掉；注意这是天体位置，不是画面中心。天炉座 A（roman-fornax-a）：NGC 1316 位置核实（NED：50.67375°，−37.20794°），星座天炉座核实，更新了赤经赤纬，同样是天体位置。**没核实、保持 unverified 的**：三张罗曼的视场与朝向（NASA 发布页没写）；艾贝尔 3128 的赤经赤纬与星座（NED 查询这次没返回表，近似值保持「近似」）。
- **没核到、页面上写「待核」的**：NASA 黑色弹珠逐字署名句；Esri 公开站使用是否另需密钥或付费；本星系群四个星系只记了通行约数、没有逐个原始文献。

