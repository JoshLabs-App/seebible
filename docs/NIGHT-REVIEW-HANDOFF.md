# SeeBible 夜班核查结果 · 交接给其他 AI 处理（2026-12-06）

JOSHUA 2026-12-06：**只有 SeeBible（圣经世界）的问题**交给另一个 AI 核实、修改，不用本地模型。
TovCore 的 D（歌评）、F（艺人简介）**仍交本地模型，不在本文件范围，不要动**。
本文件写到不读对话也能接手。

## 输入在哪（都在本机，只读）

| 内容 | 路径 |
|---|---|
| 夜班总报告 12-05（只看 A/B1/B2/C，共 67 条高置信；F 属 TovCore 不管） | `~/Desktop/APP/TEMP/nightly/night-shift/night-shift-2026-12-05.md` |
| 逐条明细 | `~/Desktop/APP/TEMP/nightly/night-shift/<日期>/<任务>.jsonl`，每行一条，`issues[].confirmed=true` 为高置信 |
| 线上报错分诊（只看 kandao-web 那一行） | `~/Desktop/APP/TEMP/nightly/errors-2026-12-06.md` |

注意：`TEMP` 可能被整块删掉，接手后先把要处理的条目抄进对应项目。

## 要做的事（按优先级）

1. **A 圣经世界·逐章数据（32 条高置信）**：主要是林后各章「出场人物」错放提摩太，代下 10 章错放耶罗波安。逐条打开和合本经文核对，确认后再改圣经世界的章节数据。
2. **C 界面中英对照（19 条）**、**B2 人物简介（14 条）**、**B1 人物译名（2 条）**：都属于圣经世界，同样先核实再改。
3. **线上报错 1 类**：Worker `kandao-web`（配置 `wrangler.toml`）出现 `responseStreamDisconnected` 4 次，比前一天多 2 次。判断是客户端断网，还是本站流式响应超时需要修。

外链巡检里圣经世界 0 条失效，不用处理。

## 规则

- 模型的意见只是线索：每条都要对照经文原文或数据源亲自核实，核实后才改正式数据。确认不是问题的，在本文件末尾写一行「误报」。
- 改完按项目门禁验证、提交、部署上线（见 `AGENTS.md`）。
- 本地模型夜班（`~/bin/night-shift.mjs`）照常运行，TovCore 的 D、F 继续由它跑；它以后产出的 A/B1/B2/C 新报告，也归本文件处理。

## 处理记录

（接手的 AI 在这里写：日期｜条目｜结论｜提交号）

- 2026-12-06｜A 圣经世界·逐章对照经文（159 唯一条目 / 202 条高置信）｜核实和合本原文后修复 32 卷 58 处分幕（含林后/西/腓/门/帖前移除误加的提摩太或西拉、代下 10 移除耶罗波安、徒/出/书/士/拉/约/太/路/民/耶/伯/歌移除未出场人物与改写 16 处经文细节、修正王下 18/书 18/拉 10/太 1/徒 23/结 16/结 23/申 24/撒下 19 地点出处与多卷标签）；其余 100+ 条经核实为 **误报**（行程幕 `toPlaceId` 起点、按「发生地不是提及地」规则已标 `approx`/`quiet` 的全书背景锚点、神/天使不列 `cast` 的先知书、士 18:30 具名的约拿单、可 10 三度预言、得 2 拿俄米嘱跟使女、启 2「你」指代约翰、伯 17/34 代词指代三友、摩 3 实含 7 个反问等）｜见本批提交
- 2026-12-06｜B1 人物出场与译名（2 条高置信）｜核实和合本全书均作「提革拉毗尼色」，将 `persons-index.json`、`by-book/`、`by-chapter/`、`historicalAtlasLayers.ts`、`otMinorProphets.ts` 及重构后的 `kandao-chapter-index.json` 中 14 处「提革拉毗列色」全部统一为「提革拉毗尼色」｜见本批提交
- 2026-12-06｜B2 人物简介查证（8 位人物 / 33 条高置信）｜修复 3 位（基甸「晚年造以弗得」→「战后造以弗得」，歌篾「陷落为奴」→「偏向情人」，巴兰「大河毗夺」→「大河边的毗夺」）；其余 5 位（亚伯拉罕、伯沙撒「当夜被杀」见但 5:30、以赛亚见赛 1:1/6:1/7:14、大祭司约书亚、西底家）均核实为 **误报**｜见本批提交
- 2026-12-06｜C 界面中英对照（6 块 / 43 条高置信）｜修复 `zh.ts` 3 处（`multigalaxy` 星云→星系群、`creation` 创世前→创世、`patmos` 启示录→拔摩岛）与 `en.ts` 6 处漏译/词义偏差（`charactersTitle`、`books66Title`、`seamlessGlobeTitle`、`historyElevationTitle`、`dragModeTitle`、`soundscapeSub`）；`brand.familyFooter`、`brand.docTitle`、`brand.full`、`shareBodyTitle`、`readyToSwapMsg` 核实为合理双语本地化，属 **误报**｜见本批提交
- 2026-12-06｜线上报错 `kandao-web` `responseStreamDisconnected`（4 次）｜主因为 `wrangler.toml` `run_worker_first` 拦截了 `/dem/*`、`/data/*`、`/downloads/*` 等 MB 级静态资产经 Worker `ReadableStream` 透传，移动端弱网或切页取消请求即报流断开；已新增 `public/_headers` 托管静态资产 CORS/缓存/APK 下载头、`scripts/gen-pack-manifest.mjs` 排除 `_headers`/`_redirects`，并将 `run_worker_first` 收窄为仅 `["/index.html", "/museum-assets.html"]`｜见本批提交
