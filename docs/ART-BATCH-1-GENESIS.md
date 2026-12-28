# 创世记美术补图 · 第一批（12 张）出图交接单

**状态**：已完成（2026-12-04 出图、抠底自检、代码接入并上线）。
**读者**：任何接手出图的 AI 或人。只读这一份就能做完，不需要看对话。
**背景**：创世记舞台上已用尽现有美术（决定见 `docs/DECISIONS.md` D-11），缺的见 `docs/OPEN-ITEMS.md` O-26。这是其中最要紧的第一批。

---

## 1. 要出的 12 张

| # | 文件（成品路径，相对 `public/`） | 内容 | 边长 | 经文依据 |
|---|---|---|---|---|
| 1 | `/sprites/persons/pharaoh_egypt/prime_stand.webp` | 埃及法老（亚伯兰时代与约瑟时代两位共用） | 768 | 创 12:15；41:14、41:42 |
| 2 | `/sprites/persons/canaan_king/prime_stand.webp` | 迦南城邦君王（两位亚比米勒、所多玛王共用） | 768 | 创 14:2；20:2；26:1 |
| 3 | `/sprites/persons/melchizedek/prime_stand.webp` | 麦基洗德，手持饼和酒 | 768 | 创 14:18 |
| 4 | `/sprites/persons/rebekah/prime_stand.webp` | 利百加，肩上扛水瓶 | 768 | 创 24:15–16 |
| 5 | `/sprites/persons/rachel/prime_stand.webp` | 拉结，牧羊女，手持牧杖 | 768 | 创 29:9、29:17 |
| 6 | `/sprites/persons/leah/prime_stand.webp` | 利亚 | 768 | 创 29:16–17 |
| 7 | `/sprites/persons/hagar/prime_stand.webp` | 夏甲，埃及使女，背皮水袋 | 768 | 创 16:1；21:14 |
| 8 | `/sprites/persons/laban/elder_stand.webp` | 拉班，年长的亚兰牧主 | 768 | 创 24:29；29:5；31:38 |
| 9 | `/sprites/persons/lot/prime_stand.webp` | 罗得 | 768 | 创 13:5；19:1 |
| 10 | `/sprites/persons/reuben/prime_stand.webp` | 流便，雅各的长子 | 768 | 创 37:21–22；42:37 |
| 11 | `/sprites/persons/benjamin/prime_stand.webp` | 便雅悯，成年（创 43 以后） | 768 | 创 43:29；45:14 |
| 12 | `/sprites/genesis/pharaoh_palace.webp` | 法老的宫殿（建筑） | 512 | 创 12:15；41:14；45:16 |

共用说明：经文没有分别描写两位法老、两位亚比米勒的样貌，所以各用一张；人物卡上会注明「时代通用样式」。

---

## 2. 铁律（每张都要守，出自 `docs/CHARACTER_ART_SPEC.md`）

1. **只画经文写了的**。经文没写长相、衣色、手持物的，一律用该时代考古中性常服，空手或日常姿势。
2. **零阴影零底板**：人物悬浮在纯色背景上，不带投影、地面、沙垫、水面。阴影由 3D 引擎自己画。
3. **禁用**：光环、天使翅膀、中世纪皇冠与板甲、希腊长袍、罗马盔甲、现代服饰、文字水印、卡通与动漫画风。
4. **画风**：博物馆级写实绘本风，7 到 7.5 头身，柔和均匀自然光，微俯视前四分之三侧身全身像，双脚完整可见。
5. **背景色**：统一用灰绿 `#88A690`（抠图脚本按四角取背景色，白色衣物在白底上会粘连）。
6. 画风参照：`public/sprites/persons/sarah/elder_stand.webp`、`public/sprites/persons/abraham/prime_haran_call_stand.webp`、`public/sprites/genesis/royal_granary.webp`。能传参考图的工具请附上。

---

## 3. 提示词

**人物通用前缀（下面每条人物提示词都接在它后面）**

```text
Museum-grade painterly historical storybook realism standee asset, realistic 7-to-7.5-head human proportions, gentle front-three-quarter view slightly angled for a 3D isometric map camera, even shadowless soft diffused natural lighting, crisp clean silhouette edge, single isolated standing full-body figure floating cleanly without touching any floor, both feet clearly visible. Isolated on a clean uniform solid muted sage-green (#88A690) studio backdrop.
```

**通用反向提示词（每条都带）**

```text
cast shadow, drop shadow, contact shadow, ground, floor line, horizon, gradient background, pedestal, sand patch, terrain, water, white fringe edge, outline, halo, glowing aura, horns, angel wings, chibi, cartoon, anime, modern clothing, text, labels, watermark, greek toga, roman armor, spiked medieval crown, european plate armor, iron weapons
```

**1 埃及法老**

```text
Middle Kingdom Egyptian pharaoh in mature prime years, clean-shaven, wearing a striped nemes headcloth with a single uraeus at the brow, a pleated white linen shendyt kilt, a broad beaded gold-and-turquoise collar, plain leather sandals, a gold signet ring on one hand (Genesis 41:42), calm composed stance with hands relaxed, no weapon, no throne.
```

**2 迦南城邦君王**

```text
Middle Bronze Age Canaanite city-king in mature prime years, short trimmed dark beard, wearing a long fringed wrap-around wool robe in deep madder red and ochre with a contrasting border, a simple wide cloth headband (no crown), a bronze toggle pin at the shoulder, leather sandals, dignified upright stance with one hand at his sash, no weapon.
```

**3 麦基洗德**

```text
Middle Bronze Age Canaanite priest-king of Salem in elder years with a full grey beard, wearing a plain long undyed cream wool robe with a simple dark woven border and a plain cloth headband (no crown, no priestly breastplate), holding a round flat loaf of bread in one hand and a small clay wine jug in the other (Genesis 14:18), serene welcoming stance.
```

**4 利百加**

```text
Young adult Aramean woman of the Middle Bronze Age patriarchal period, wearing a long striped wool dress in undyed cream, ochre and soft madder red, with a plain head-covering shawl draped over her hair, carrying a clay water jar on her shoulder steadied by one hand (Genesis 24:15), leather sandals, gentle attentive expression.
```

**5 拉结**

```text
Young adult Aramean shepherdess of the Middle Bronze Age patriarchal period, wearing a knee-to-ankle striped wool dress in undyed cream and indigo with a simple head-covering shawl, holding a plain wooden shepherd's staff in one hand (Genesis 29:9), leather sandals, composed natural stance.
```

**6 利亚**

```text
Adult Aramean woman of the Middle Bronze Age patriarchal period, wearing a long wool dress in muted ochre and brown stripes with a head-covering shawl wrapped around hair and shoulders, both hands relaxed and lightly clasped in front, leather sandals, quiet composed expression, no objects in hand.
```

**7 夏甲**

```text
Young adult Egyptian maidservant living among Middle Bronze Age Semitic nomads, darker Egyptian complexion, wearing a plain undyed linen sheath dress with a simple striped wool shawl over one shoulder, hair tied back under a plain cloth band, carrying a goatskin water bag slung on her shoulder (Genesis 21:14), plain leather sandals, steady forward-looking stance.
```

**8 拉班**

```text
Elderly Aramean herd-owner of Paddan-aram in the Middle Bronze Age, full grey beard, wearing a long striped wool robe in ochre, brown and cream with a fringed hem and a cloth turban-wrap, a wide woven sash, holding a tall plain wooden herdsman's staff, leather sandals, shrewd measured expression.
```

**9 罗得**

```text
Adult Semitic herdsman of the Middle Bronze Age patriarchal period in mature prime years, short dark beard, wearing a knee-length striped wool tunic in cream and indigo with a plain outer mantle over one shoulder and a simple cloth headband, leather sandals, hands relaxed at his sides, no weapon.
```

**10 流便**

```text
Adult Hebrew shepherd of the Middle Bronze Age patriarchal period in early prime years, short dark beard, wearing a knee-length undyed wool tunic with a brown striped mantle tied at the waist and a plain cloth head-wrap, holding a plain wooden shepherd's staff, leather sandals, earnest concerned expression.
```

**11 便雅悯**

```text
Young adult Hebrew man of the Middle Bronze Age patriarchal period, light short beard, wearing a knee-length striped wool tunic in cream and ochre with a simple travelling mantle over the shoulder and a plain cloth headband, a small cloth travel sack held at his side (Genesis 44:12), leather sandals, open youthful expression.
```

**12 法老的宫殿（建筑，不接人物前缀）**

```text
Museum-grade painterly historical storybook realism isometric building sprite for a 3D map, three-quarter top-down view, even shadowless soft diffused lighting, crisp clean silhouette edge, single isolated building floating cleanly with no ground. A Middle Kingdom Egyptian royal palace compound: whitewashed mudbrick walls with battered sloping sides, a tall pylon-style gateway flanked by two flagpoles with plain pennants, a columned entrance portico with painted lotus-bud columns, a walled inner courtyard with date palms and a rectangular reflecting pool, flat roofs with cavetto cornices. No people, no hieroglyphic text. Isolated on a clean uniform solid muted sage-green (#88A690) studio backdrop.
```

建筑的反向提示词在通用那条后面再加：`people, crowd, pyramids, sphinx, ground plane, terrain, river`

---

## 4. 出图后的处理

**原图存放**（原素材不删，不进仓库）：`~/素材备份待移/圣经世界/人物原图/batch1/<编号>-<英文名>.png`

**抠图**（在仓库根目录执行，逐张）：

```bash
python3 scripts/process-person-sprite.py ~/素材备份待移/圣经世界/人物原图/batch1/01-pharaoh.png public/sprites/persons/pharaoh_egypt/prime_stand.webp --size 768
```

- 人物都用 `--size 768`；第 12 张宫殿用 `--size 512`，输出到 `public/sprites/genesis/pharaoh_palace.webp`。
- 背景和白色衣物粘连时改用 `swift scripts/vision-cutout.swift <输入> <输出.png>` 先做语义抠图，再过一遍上面的脚本。

**内部空洞**：脚本只清外围背景，被手臂、器物围住的灰绿块会留下（这一批的利百加瓶耳、拉结、法老就有，已于 2026-12-04 清掉）。查法和清法见 `docs/STAGE-PLAY-GUIDE.md` 第 4 节第 5 条。

**逐张自检**：四角透明；双脚完整且贴近底边；没有自带阴影和地面；没有第 2 节禁用的元素。同一张改到第 3 次仍不合格就停下，交给 JOSHUA 定。

---

## 5. 接入代码（出图的人做完图后，按这几步接入）

1. **登记美术**：在 `src/data/personAssets.ts` 的 `PERSON_SPRITE_REGISTRY` 里，仿照 `sarah` 那一条各加一条。`personId` 用上表路径里的目录名；`eraStage` 填 `stage2_patriarch_wool`（法老填 `stage3_joseph_egypt`）；`variantId` 填 `default`；`scripturalBasis` 抄上表的经文依据；经文没写衣着的在 `costumeNote` 写「经文未记衣着，取该时代考古中性常服」。
2. **登记造型**：在 `src/data/beats/genLooks.ts` 的 `GEN_CAST_LOOKS` 里加条目，然后把这些人从 `GEN_GENERIC_LOOKS` 里删掉：
   - `rebekah`、`rachel`、`leah`、`hagar`、`laban`、`lot`：整卷可用（`at(1)` 到 `at(50, END)`）。
   - `reuben`：`at(35)` 起；`benjamin`：`at(43)` 起（之前是婴孩和少年，不上台）。
   - `melchizedek`：创 14 章。
   - `pharaoh_abram`、`pharaoh_joseph` 两个 key 都指向 `personId: 'pharaoh_egypt'`。
   - `abimelech`、`abimelech_isaac`、`king_sodom` 三个 key 都指向 `personId: 'canaan_king'`。
3. **宫殿**：在 `src/engine/SeamlessAtlasEngine.ts` 的 `GENESIS_SITE_SETS.gen_memphis_on.buildings` 里，把顶替用的 `mudbrick_courtyard` 那一行换成 `[\`${G}/pharaoh_palace.webp\`, 20, 16, 0, -3]`。
4. **检查与上线**：`npm run fast`；本机 `npm run dev` 后打开 `http://localhost:5193/?seamless=1`（手机宽度），用目录选创 41、创 14、创 29 各看一眼；然后**先 `git fetch` 合并 `origin/main`，再 `npm run build`，再部署**（顺序不能反，原因见 `docs/HANDOFF.md`）。
5. **收尾**：把 `docs/OPEN-ITEMS.md` 的 O-26 改成只剩第二批；本文件顶部状态改为「已完成」。

---

## 6. 第二批（暂不做，等第一批效果确认）

约 30 张：他拉、彼土利、以弗仑、老仆人、哈抹、示剑、西缅、利未、玛拿西、以法莲、波提乏、酒政、膳长、辟拉、悉帕、底拿、他玛、基土拉、底波拉；波提乏的妻、亚西纳；婴孩与少年阶段的以撒、以实玛利、约瑟、便雅悯；物件有车辆、坑、石堆、葡萄园、山羊。

**第二批优先加一张（JOSHUA 2026-12-05 定，D-312）：夏娃「无花果树叶」阶段**
- **完整交接单（提示词、抠图、接入、上线步骤）在 `docs/ART-EVE-FIG-LEAVES.md`，照那一份做。**
- 文件：`public/sprites/persons/eve/prime_fig_leaves_stand.webp`，规格、画风、尺寸与 `public/sprites/persons/adam/prime_fig_leaves_stand.webp` 完全配套（同一场戏并排站）。
- 经文依据：创 3:7「拿无花果树的叶子为自己编做裙子」。遮蔽得体，站姿，透明底。
- 用处：创 3:8–19 现在台上只有亚当，因为不拿别的造型顶替。
- 接入：在 `src/engine/creation/EdenGardenMapStage.ts` 照 `adam_fig` 的写法加一个 `eve_fig`（权重键、`eden_fall_hide` 分幕的目标值、`addSpriteBillboard` 一行），然后看创 3:8 两人都在台上。
