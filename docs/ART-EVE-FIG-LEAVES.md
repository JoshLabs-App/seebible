# 夏娃「无花果树叶」画像 · 出图交接单（1 张）

**状态**：已完成（2026-12-06 出图、抠底并接入 `EdenGardenMapStage.ts` 与 `edenToIsaacSprites.ts` 上线，决定见 `docs/DECISIONS.md` D-312）。
**读者**：任何接手出图的 AI 或人（当前交给 Antigravity）。只读这一份就能做完，不需要看对话。
**为什么要这张**：创 3:8–19（二人躲避神、神审问）舞台上现在只有亚当，因为夏娃没有这一阶段的画像，项目规矩是不拿别的造型顶替。补上这一张，两人就都在台上。

---

## 1. 要出的图

| 项 | 内容 |
| --- | --- |
| 成品文件 | `public/sprites/persons/eve/prime_fig_leaves_stand.webp`（768×768，透明底） |
| 经文依据 | 创 3:7「他们二人的眼睛就明亮了，才知道自己是赤身露体，便拿无花果树的叶子为自己编做裙子。」 |
| 配套的图 | `public/sprites/persons/adam/prime_fig_leaves_stand.webp`（同一场戏并排站，画风、比例、叶子画法要一致） |
| 人物一致性 | 脸、发型、发色、肤色、体型照 `public/sprites/persons/eve/prime_unfallen_stand.webp` 和 `eve/prime_skins_stand.webp`，要一眼认得出是同一个人 |

能传参考图的工具，请把上面三张都附上。

## 2. 铁律（出自 `docs/CHARACTER_ART_SPEC.md`）

1. **只画经文写了的**：身上只有无花果树叶编的遮蔽物，没有首饰、布料、鞋、手持物。经文没写她拿着果子，这一段不要画果子，也不要画蛇。
2. **得体**：无花果叶从胸部遮到大腿中部，遮蔽完整；长发可自然垂在肩前。画面要能给全年龄用户看。
3. **零阴影零底板**：人物悬浮在纯色背景上，不带投影、地面、草地、树。阴影由 3D 引擎自己画。
4. **禁用**：光环、天使翅膀、现代服饰与妆容、文字水印、卡通与动漫画风。
5. **画风**：博物馆级写实绘本风，7 到 7.5 头身，柔和均匀自然光，微俯视前四分之三侧身全身像，双脚完整可见（赤脚）。
6. **神情**：创 3:8–10 是羞愧、惧怕、躲藏，神情收敛低垂，不要微笑，也不要夸张哭喊。
7. **背景色**：统一灰绿 `#88A690`（抠图脚本按四角取背景色）。注意叶子也是绿色，叶子用偏深的橄榄绿，和背景拉开，免得抠图时被当成背景吃掉。

## 3. 提示词

**正向**

```text
Museum-grade painterly historical storybook realism standee asset, realistic 7-to-7.5-head human proportions, gentle front-three-quarter view slightly angled for a 3D isometric map camera, even shadowless soft diffused natural lighting, crisp clean silhouette edge, single isolated standing full-body figure floating cleanly without touching any floor, both feet clearly visible. Isolated on a clean uniform solid muted sage-green (#88A690) studio backdrop.

Eve in the garden right after the fall (Genesis 3:7), the same woman as in the reference images: same face, same long dark hair, same skin tone and build. She wears only a modest covering sewn from large broad fig leaves in deep olive green, stitched together with plant fibre, covering fully from the chest down to mid-thigh; long hair falling naturally over the shoulders. Barefoot, no jewellery, no cloth, empty hands, nothing held. Subdued ashamed and fearful expression, eyes lowered, shoulders slightly drawn in, one arm held close across the body. Matches the companion Adam fig-leaves standee in painting style, leaf shape and colour.
```

**反向**

```text
cast shadow, drop shadow, contact shadow, ground, floor line, horizon, gradient background, pedestal, grass, tree, garden scenery, water, white fringe edge, outline, halo, glowing aura, angel wings, snake, serpent, fruit, apple, nudity, exposed chest, sensual pose, smiling, makeup, jewellery, fabric clothing, sandals, chibi, cartoon, anime, modern clothing, text, labels, watermark
```

## 4. 出图后的处理

**原图存放**（原素材不删，不进仓库）：`~/素材备份待移/圣经世界/人物原图/batch2/eve-fig-leaves.png`

**抠图**（在仓库根目录执行）：

```bash
python3 scripts/process-person-sprite.py ~/素材备份待移/圣经世界/人物原图/batch2/eve-fig-leaves.png public/sprites/persons/eve/prime_fig_leaves_stand.webp --size 768
```

- 叶子被当成背景吃掉、或边缘粘连时：先 `swift scripts/vision-cutout.swift <输入> <输出.png>` 做语义抠图，再过一遍上面的脚本。
- 手臂和身体围住的灰绿块脚本清不掉，查法和清法见 `docs/STAGE-PLAY-GUIDE.md` 第 4 节第 5 条。

**自检**：四角透明；双脚完整且贴近底边；没有自带阴影和地面；叶子完整没有缺口；和亚当那张并排看，身高比例、叶子颜色协调；没有第 2 节禁用的东西。同一张改到第 3 次仍不合格就停下，交给 JOSHUA 定。

## 5. 接入代码

只改一个文件：`src/engine/creation/EdenGardenMapStage.ts`，照 `adam_fig` 的写法加一个 `eve_fig`，共四处。

1. 权重键的类型联合里，`| 'adam_fig'` 下面加一行 `| 'eve_fig'`。
2. 权重键数组里，`'adam_fig',` 下面加一行 `'eve_fig',`。
3. 初始权重对象里，`adam_fig: 0,` 下面加一行 `eve_fig: 0,`。
4. `case 'eden_fall_hide':` 里，`t.adam_fig = 1;` 下面加一行 `t.eve_fig = 1;`，并把上面那句「夏娃没有这一阶段的画像……暂不出现」的注释改成「3:8–19 二人已用无花果树叶编作裙子（3:7）」。
5. 文件靠后「创 3 的换装」那几行 `addSpriteBillboard` 后面加一行（站位与夏娃其他造型相同）：

```ts
addSpriteBillboard('/sprites/persons/eve/prime_fig_leaves_stand.webp', 6.9, 8.8, 1.45, 1.15, 'eve_fig', 406);
```

最后一个数字是这张牌的序号，每张不能重复，现有用到 405，新的一行用 406。

## 6. 检查、提交与上线

1. `npm run fast` 全过。
2. 本机 `npm run dev`，手机宽度打开 `http://localhost:5193/?seamless=1`，底部播放栏选创世记 3，播到第 8 节以后：亚当、夏娃都在台上，都穿无花果叶；到第 21 节换成皮衣；第 1–7 节仍是未堕落的样子。
3. 改完通过验证后直接上线（见 `D-332`）：先 `git fetch` 变基/合并 `origin/main`，提交推送 `main` 并跑 `npm run deploy`（会自动构建并现打安卓包；若在独立临时 worktree 不打 APK，请先把主目录的 `public/downloads/seebible-android.apk` 拷进 worktree `public/downloads/` 再构建部署）。部署后核对线上 `pack-manifest.json` 的 `bundleId` 与本地 `dist/` 一致。
4. 收尾：本文件顶部状态改为「已完成」；`docs/OPEN-ITEMS.md` 的「O-27 余项」移到「已关闭」并写日期；`docs/HANDOFF.md` 更新当前状态。
