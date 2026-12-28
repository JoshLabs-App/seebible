# 地点横幅图的来源（137 张，`public/banners/landmarks/`）

2026-12-19 查清并回填（D-546）。AskBible 读经页地点卡片用的就是这批图。

## 结论

- 137 张全部是 AI 生成的示意图，同一批出的（Wave 2，2026-12-06 晚至 12-07 凌晨，提交 `5b86ba56`、`2b0a0ad9`）。没有一张是照片或手绘。
- 出图：`scripts/gen-wave2-art.mjs` 调本机 `gemini-api image`，模型 `gemini-nano-banana-2.1`，16:9。只发文字提示词，没有传参考图。
- 依据：提示词由 `scripts/build-wave2-queues.py` 拼出，内容是这处地点在 `bible-landmarks-encyclopedia.json` 里当时的英文名、地区，加「地理」「历史」两段各前 140 字。没有用遗址照片、考古报告或项目内参考图。条目文字后来改过措辞（D-540），所以依据是「出图当时的条目文字」，原文存档见下。
- 出图后由 `gemini-flash-latest` 逐张看图审核（`scripts/audit-wave-art.mjs`）：62 张一次通过；75 张角落有模型画出的仿签名笔迹，四边裁掉一圈（`scripts/fix-wave2-audited.py`）；其中「拉巴」裁完复审又查出城外有中世纪投石机，改写提示词重画一次；「福音书的耶路撒冷」第一版右下角有涂抹，按同一提示词重画一次。
- 第一批里有 4 张画面有问题（以马忤斯、推罗西顿、拿因三张画了耶稣正脸，波斯波利斯画成了后来的残柱），已在 2026-12-19 重画并换上（D-553，见下节）；本馆首页恢复摆放，`sceneExcluded` 清空。

统计：137 张记录完整；依据未记录 0 张；来源未记录 0 张。

## 2026-12-19 重画的 4 张（D-553）

JOSHUA 定：重画，不下架；只画当时的地方和建筑，新约三张不画耶稣；能找到实拍、平面图、复原图就用作依据，没有就照实写「按文字描述生成」。

出图：本机 ComfyUI + Qwen-Image 2.1（`banner.generator` 写 `qwen-image-2.1`），1344×768，压成 1280×720 WebP，与其余 133 张同规格。四张都不画人物。逐张提示词、种子、输入的参考图见 `docs/art-records/landmark-banners-redraw-20261219.json`。

| 地点 | 依据 | 如实说明 |
|---|---|---|
| 波斯波利斯 `ke_persepolis` | Charles Chipiez 的两幅复原图（宫殿外观彩图、高台鸟瞰图，公有领域）输入模型；画面描述另对照 1911 年《大英百科全书》遗址平面图 | 画的是完好、在使用的高台宫殿。布局是简化的：只画出万国之门和一座柱殿，台阶画成并排三道，不是原来的双向折返台阶。第一版柱殿像希腊神庙，重画过一次 |
| 拿因 `gp_nain` | 今天内因村的实拍照片（Almog，公有领域）输入模型，只取摩利山山形和村子位置；村口门和岩凿墓按条目的考古说明与路 7:12 写成文字 | 房屋样式没有发掘依据，按一世纪加利利村落的一般样子画 |
| 推罗与西顿 `gp_tyre_sidon` | 对照 1862 年英国海军推罗海图（Mansell，公有领域）里半岛、沙堤、南北两港的形状写文字描述；海图没有输入模型 | 只画了推罗，没有画西顿；房屋样式和高度没有参考图 |
| 以马忤斯 `gp_emmaus` | 按文字描述生成，没有参考 | 位置有争议，画面不对应任何一处候选遗址；找过候选地的老照片，没有取到可用的，所以没有用参考图 |

参考图都来自维基共享资源，出处写在各图的 `banner.references` 里；下载的副本在本机 `assets-source/sprint-raw/landmark-banner-refs/`（不进库）。第一版原图备份在本机 `assets-source/sprint-raw/_rework_backup/landmarks-16x9-20261219/`。

## 记录在哪

- 逐张提示词全文、落盘时间、首次审核结果：`docs/art-records/landmark-banners-wave2.json`（从本机原图目录抄出，原样保存，不手改）。
- 原图与原始记录只在本机：`assets-source/sprint-raw/`（`landmarks-16x9/`、`queue-art-wave2.json`、`manifest-wave2-art.jsonl`、`_qa/wave2-*.json`），不进库。
- 回填脚本：`python3 scripts/backfill-landmark-banner-sources.py <sprint-raw 目录>`，可重复跑。

## 数据字段（给 AskBible）

`public/data/packs/bible-landmarks-encyclopedia.json` 每处地点新增一个 `banner` 对象，原有字段名和结构都没动。线上地址 `https://kd.askbible.me/data/packs/bible-landmarks-encyclopedia.json`。

| 字段 | 取值 | 说明 |
|---|---|---|
| `url` | `/banners/landmarks/<id>.webp` | 图片路径，与原来按 id 拼的一样 |
| `captionZh` | 如「亚拉腊雪山 · 方舟复原示意图」 | 图注 |
| `generated` | `true` / `false` | 是否 AI 生成。来源未记录时没有这个字段 |
| `generator` | `gemini-nano-banana-2.1`（133 张）/ `qwen-image-2.1`（重画的 4 张） | 出图模型 |
| `generatedAt` | `2026-12-07` / `2026-12-19` | 出图日期 |
| `provenance` | `recorded` / `basis-unrecorded` / `source-unrecorded` | 记录完整 / 依据未记录 / 来源未记录。现在 137 张都是 `recorded` |
| `basis` | `entry-text` / `place-description` / `reference-images` / `reference-text` | 依据类型：本条目的地理与历史文字（132 张）/ 一段地名、时代、地形的文字描述（拉巴、以马忤斯 2 张）/ 参考图直接输入模型（波斯波利斯、拿因 2 张）/ 对照参考资料写文字描述、资料没有输入模型（推罗西顿 1 张） |
| `references` | 可选，数组 | 用到的参考资料，每项有 `captionZh`、`author`、`license`、`licenseUrl`、`sourceUrl`（与博物馆配图同名字段）和 `inputToModel`（`true` 表示这张图直接输入了模型，`false` 表示只用来写文字描述）。只有 3 张有 |
| `basisZh` | 一句中文 | 依据，可直接显示 |
| `creditZh` | `AI 生成示意图` | 图片下方的署名短语，可直接显示；另两种状态分别是「AI 生成示意图 · 依据未记录」「来源未记录」 |
| `retouchZh` | 可选 | 出图后动过什么（裁边去仿签名 73 张、重画 3 张） |
| `knownIssueZh` | 可选 | 画面已知问题。现在没有一张带这个字段（原先 4 张已重画） |

例子：

```json
"banner": {
  "url": "/banners/landmarks/gen_babel.webp",
  "captionZh": "巴别 · 示拿平原复原示意图",
  "generated": true,
  "generator": "gemini-nano-banana-2.1",
  "generatedAt": "2026-12-07",
  "provenance": "recorded",
  "basis": "entry-text",
  "basisZh": "按出图当时本条目的「地理」「历史」两段文字生成；没有用参考图、遗址照片或考古报告。",
  "creditZh": "AI 生成示意图",
  "retouchZh": "生成后四边裁掉一圈，去掉角落里模型画出的仿签名笔迹。"
}
```

以后换图或加图：同时改这处地点的 `banner`。照片写 `generated: false` 并沿用博物馆配图的 `author` / `license` / `licenseUrl` / `sourceUrl`；查不到依据写 `provenance: "basis-unrecorded"`，查不到来源写 `"source-unrecorded"`，不事后补编。

## 本项目界面

博物馆首页「圣经场景」点开的大图下方，署名由「本馆复原示意图」改为「AI 生成示意图，不是遗址照片」（有 3 张用了参考图，所以不再写「按文字绘制」）（`MuseumHome.tsx`，沿用 `museum-wall-credit`）。
