# 地图地名专图：做法与剩余名单（D-522）

地图近景每个地名立一张手绘小图。原来 32 处城邑共用两张通用屋舍图，另有 45 处没有图（现在还有 17 处共用，见下表）；本文件记录逐地专图的做法和还没画的地点。

## 做法

1. 一张 3:2 大图画 6 个地点（3 列 2 行，纯色底 `#D2DED2`）。ChatGPT 网页版免费额度每天 3 张大图，约 24 小时恢复；2026-12-16 实测 Gemini 出图到了本月消费上限，Antigravity、WorkBuddy 额度也用完。
2. 原图存 `assets-source/sprint-raw/map-places/mapsheet-NN.png`（不进库）。
3. 切图：`python3 scripts/cut-map-sheet.py <大图> <左上> <中上> <右上> <左下> <中下> <右下>`，得到 304×304 透明底小图，存进 `public/sprites/map/`。旧约地点用 `ot_` 开头，新约用 `nt_`。
4. 在 `src/data/landmarkPictures.ts` 登记，逐张看时代和地貌，再过门禁上线。

**画面要求**：只画当时的建筑和地貌，不画人物、文字、旗帜、神像、圆顶、中世纪城垛和现代物件；旷野、河谷、山岭只画自然地貌。不用第二、三批（`sprites/wave2|wave3/buildings`）的山岭图：底没抠净，还带人和帐篷。

## 通用提示词

```text
MAPSHEET-NN. Create one landscape 3:2 image: a sprite sheet with 6 separate museum-grade hand-painted miniatures in a strict grid of 3 columns by 2 rows, equal cells, all at the same size and same gentle top-three-quarter isometric view. Every miniature sits on its own small irregular base of natural ground, fully inside its cell, with wide empty background between neighbours; nothing touches or overlaps. Background everywhere is one perfectly flat solid pale green #D2DED2, no lines, no cell borders. Style: historical painterly realism, warm sunlit stone, fine brushwork, soft even light, crisp clean silhouettes. Period-accurate ancient construction only: no people, no text, no letters, no numbers, no flags, no domes, no medieval battlements, no crosses, no modern objects, no cast shadow on the background.
```

后面按 Top left / Top centre / Top right / Bottom left / Bottom centre / Bottom right 接 6 个地点的描述。

## 共用同一张图的清单（2026-12-19 盘点，D-532）

`src/data/landmarkPictures.ts` 里的 `LANDMARK_PICTURES_SHARED` 是正本，单测 `tests/landmark-pictures.test.mjs` 不许出现没登记的共用。

| 图 | 共用的地点 | 原因 | 状态 |
|---|---|---|---|
| 通用城门角楼 | 原 10 处：基拉耳、夏琐、艾城、希实本、以得来、拉巴、伯示麦、亚弗、迦萨、亚实基伦 | 没有专图，同类代替 | 已改：10 处都换了专图，这张图不再上地图 |
| 通用石屋 | 原 7 处：基列耶琳、亚拿突、密抹、基伊拉、隐多珥、基列雅比、拿因 | 没有专图，同类代替 | 已改：7 处都换了专图，这张图不再上地图 |
| 西奈会幕 | 西奈山、加低斯巴尼亚、巴兰旷野 | 旷野没有图，借用会幕 | 已改：加低斯画岩泉绿洲，巴兰画旷野石台；西奈山留用会幕 |
| 米甸帐幕 | 米甸旷野、尼波山 | 尼波山没有图，借用帐幕，对不上 | 已改：尼波山画山顶；米甸留用帐幕 |
| 硝皮匠的家 | 约帕古港（旧约）、约帕（新约） | 同一座城；旧约条目借用新约的图 | 已改：旧约约帕画铁器时代的港口；新约留用硝皮匠的家 |
| 推罗港 | 推罗（旧约）、推罗与西顿（新约） | 同一座城同一个港，同一时间只显示一个 | 保留 |
| 亚兰王宫 | 大马士革（创世记）、大马士革（使徒行传） | 同一座城，新约条目借用旧约的图 | 已改：使徒行传用「城墙上的筐子」（徒 9:25） |
| 圣殿美门 | 耶路撒冷（福音书）、耶路撒冷（使徒行传） | 同一座城 | 已改：使徒行传用「楼房」（徒 1:13） |
| 以东红岩谷 | 西珥山、何珥山 | 相邻两处同类代替，同屏并排 | 已改：西珥山用「以东红岩山寨」 |
| 金字塔 | 孟菲斯与安城、埃及避难地 | 同类代替 | 已改：避难地用「埃及泥砖院落」 |

**出图通道（2026-12-19 定案）**：用本机 ComfyUI + 千问出图模型 Qwen-Image 2.1（权重在外接盘 VideoStudio 的 `00AIMODEL/ComfyUI-models/`，`~/ai-models` 是指向它的链接；与 O-61 的推荐一致），不花钱。JOSHUA 2026-12-19：「不用千问」只指本机千问对话模型，出图可以用；本项目图片非商用。

- 做法：一处一张 1024×1024（不拼 6 格），提示词用下面各处的英文描述，前面加统一画风句；提示词里不要写「no people」之类的字样（写了反而画出小人），改放进反向提示词，CFG 3、25 步。每张约 8–13 分钟。
- 脚本在本机 `~/.cache/seebible-mapart/`（不进库）：`gen.py <地点 id>…` 出图，`ship.py <地点 id>…` 存原图、切 304×304 小图、改登记表并删共用清单里的对应项；运行环境 `venv`（重建：`uv venv` 后 `uv pip install -r <ComfyUI>/requirements.txt`）。ComfyUI 在外接盘 `00AI视频temp/01AI电影/ComfyUI`，启动时加 `--disable-all-custom-nodes --port 8189`，输出目录指到 `~/.cache/seebible-mapart/out`。
- 原图存主仓库 `assets-source/sprint-raw/map-places/single-<地点 id>.png`（不进库）。
- 旷野、山岭、河谷只画自然地貌：出图时加 `NATURE=1`（画风句换成纯地貌，反向提示词加建筑类），否则会多画一座房子。
- 出图服务别常驻：后台命令最长 2 小时会被停，写成「启动、画完、退出」的一条命令。
- 其它通道当天都不通：`gemini-api` 月消费上限用完，Antigravity 额度约 20:00 恢复，Orca 内置浏览器里 ChatGPT 没登录。

## 已完成

- 2026-12-16（第 1–3 张，18 处）：基比亚、玛哈念、拉玛、提哥亚、米吉多、迦特、耶斯列、该撒利亚腓立比、拉吉、洗革拉、米斯巴、毗努伊勒 · 雅博渡口、示剑、但、亚实突、伯赛大、耶利哥（新约）、格拉森。
- 2026-12-19（本机千问出图模型，一处一张，21 处）：迦萨、拉巴、基列耶琳、基拉耳、夏琐、艾城、伯示麦、拿因、亚拿突、希实本、以得来、亚弗、基列雅比、隐多珥、基伊拉、亚实基伦、密抹、尼波山、加低斯巴尼亚、巴兰旷野、约帕古港（旧约）。至此地图上除推罗外没有两个地点共用一张图。
- 2026-12-22（本机 Qwen-Image-2.1-Turbo，4-bit / mflux 8 步，每处 3 张挑 1，最后 11 处）：`ot_ziph` 西弗（s11）、`ot_red_sea` 红海（s22）、`ot_gilboa` 基利波山（s22）、`nt_antioch_pisidia` 彼西底安提阿（s22）、`nt_lystra` 路司得（s11）、`nt_miletus` 米利都（s11）、`ot_zarephath` 撒勒法（s11）、`nt_fair_havens` 佳澳（s33）、`ot_ezion_geber` 以旬迦别（s11）、`ot_succoth` 疏割（s22）、`ot_elim` 以琳（s22）。提示词按本文件通用句 + 各处英文描述；旷野/山岭/水岸类走纯地貌版，不加建筑。抠底后 304×304 透明底，主题贴底。原图与脚本在本机 `.tmp-local-image-trial/r4/`（不进库）。**至此原「还没画」的 11 处全部有图，O-62 关闭；未上线，原因见 docs/HANDOFF.md。**

### 以后再说

没有专章、经文只提到一两次的地点：特罗亚、马耳他、利比拉、犹太旷野、亚嫩河、书珥、特庇、别加、琐安、庇哩亚、以哥念、每拉、帕弗、部丢利、利基翁、帖撒罗尼迦、加利利、亚马他，以及启示录七教会中的六处、尼亚波利、撒拉米、叙拉古、大数、歌散、示巴、提玛。这些仍然不放图。
