# 约翰福音第一批 · 出图交接单（10 张）

**状态**：已完成（2026-12-06 10/10 张全部出图、抠底入库并上线：#1–#7 此前已上线，#8 炭火、#9 凿岩坟墓与滚石、#10 洗脚陶盆与手巾已补齐并登记入 `public/assetlib/`）。原为待出图（2026-12-05 建，JOSHUA「出这批图」；缺图来源 `docs/perf/assets-missing.txt`，资产架构见 DECISIONS D-329）。
**读者**：任何接手出图的 AI 或人（交给 Antigravity）。只读这一份 + `docs/CHARACTER_ART_SPEC.md` 就能做完。
**为什么**：约翰福音 21 章场景已上线，但成年耶稣现在没有图（只有马槽婴孩、12 岁圣殿像），20 章都缺他；其余 9 张是约翰福音里出现两次以上、或一章的核心物件。

---

## 1. 清单

| # | 成品文件（768×768 透明底 WebP） | 经文依据 | 要点 |
|---|---|---|---|
| 1 | `public/sprites/persons/jesus/prime_galilee_stand.webp` | 约 1:14；约 2–21 | 三十余岁犹太男子，一世纪加利利原色羊毛长衣 + 矩形外衣（约 19:23「里衣…上下一片织成」），凉鞋，空手，平和端正。**无光环、无光芒、无圣心、无伤痕**（伤痕只属复活后变体，另出） |
| 2 | `public/sprites/persons/nicodemus/elder_stand.webp` | 约 3:1；7:50；19:39 | 年长法利赛人、犹太人的官：白细麻长袍、宽繸子，可带经文匣（太 23:5 时代习俗），空手 |
| 3 | `public/sprites/persons/martha/prime_stand.webp` | 约 11:20；12:2 | 伯大尼成年妇人，朴素羊毛长袍与头巾，袖子挽起（12:2「马大伺候」），空手 |
| 4 | `public/sprites/persons/mary_bethany/prime_stand.webp` | 约 11:32；12:3 | 伯大尼成年妇人，与马大同家相似但可辨；双手捧一个小雪花石膏瓶（12:3 真哪哒香膏） |
| 5 | `public/sprites/persons/lazarus/prime_stand.webp` | 约 11:1；12:2 | 伯大尼成年男子，普通羊毛长衣（12:2 同席的样子），空手。**不画裹尸布**（复活出坟的样子另出） |
| 6 | `public/sprites/persons/invalid_bethesda/prime_mat.webp` | 约 5:5–9 | 病了三十八年的男子，瘦弱，坐在草编褥子上（俯斜视角，同 infant 规格的平放画法） |
| 7 | `public/sprites/props/stone_water_jar.webp` | 约 2:6 | 犹太洁净用石缸一口（每口两三桶，约 80–120 升），浅色石灰岩手凿，直筒带口沿（考古：耶路撒冷石器作坊出土形制） |
| 8 | `public/sprites/props/charcoal_fire.webp` | 约 18:18；21:9 | 地上一小堆炭火，有微红炭块与少许烟，无锅无架 |
| 9 | `public/sprites/scenes/rock_tomb_round_stone.webp` | 约 11:38；19:41；20:1 | 石灰岩崖壁上凿出的坟墓口 + 旁边一块圆形滚石（一世纪耶路撒冷周边常见形制），**画成独立物件**，不带人 |
| 10 | `public/sprites/props/basin_towel.webp` | 约 13:4–5 | 一个陶盆（带水）+ 一条搭在盆沿的亚麻手巾 |

## 2. 铁律（摘自 `docs/CHARACTER_ART_SPEC.md`）

1. 只画经文写了的；经文没写相貌与衣色，用一世纪考古中性常服与空手。
2. 零阴影零底板：悬浮在纯色背景上，不带投影、地面、草地。阴影由 3D 引擎画。
3. 禁用：光环、光芒、翅膀、中世纪 / 文艺复兴服饰、文字水印、卡通与动漫画风。
4. 画风：博物馆级写实绘本风，7–7.5 头身，柔和均匀自然光，微俯视前四分之三侧身全身像，双脚完整可见并贴近底边。物件同样微俯视。
5. 背景色：穿白细麻的（#2 尼哥底母）用浅灰绿 `#D2DED2`，其余用 `#FFFFFF`。
6. 同一批画风、光向一致；耶稣那张请附上 `jesus/child_temple_twelve_stand.webp` 作长相参考（同一人长大，肤色、发色一致）。

## 3. 提示词骨架

正向（把「主体」换成第 1 节每行要点）：

```text
Museum-grade painterly historical storybook realism standee asset, realistic 7-to-7.5-head human proportions, gentle front-three-quarter view slightly angled for a 3D isometric map camera, even shadowless soft diffused natural lighting, crisp clean silhouette edge, single isolated subject floating cleanly without touching any floor, feet clearly visible. Isolated on a clean uniform solid #FFFFFF studio backdrop. First-century Judea (Gospel of John). Subject: <主体>
```

反向：

```text
cast shadow, drop shadow, ground, floor line, horizon, gradient background, pedestal, grass, scenery, halo, glowing aura, light rays, angel wings, medieval clothing, renaissance robes, crown, makeup, chibi, cartoon, anime, modern clothing, text, labels, watermark
```

## 4. 出图后

- 原图存 `~/素材备份待移/圣经世界/人物原图/john-batch1/<编号>.png`（不进仓库）。
- 抠图：`python3 scripts/process-person-sprite.py <原图> <成品路径> --size 768`；粘连时先 `swift scripts/vision-cutout.swift <输入> <输出.png>`。
- 登记：`node scripts/assets-register-from-scenes.mjs --books gen,john && npm run assets:build`（规则已写好，图放到第 1 节路径就会自动对上；单张超标会报错）。
- 自检：四角透明、无自带阴影、双脚完整、无第 2 节禁用项。同一张改到第 3 次仍不合格就停，交 JOSHUA 定。
