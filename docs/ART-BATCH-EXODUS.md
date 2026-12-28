# 出埃及记美术补图计划（13 张）与后续补图路线

**状态**：已完成（2026-12-04 出图 14 张、抠底质检并接入代码）
**背景**：经盘点，创世记 58 个人物中已有 50 个配齐专属立牌（仓库当前已有 70 位人物、142 条贴图路径），而 [exo.json](file:///Users/joshua/Desktop/APP/圣经项目/圣经世界/public/data/beats/exo.json) 的 17 个人物中仍有 13 位使用时代通用原型。本计划先补齐出埃及记全部 13 位专属人物，再按每批 10 张继续推进其余旧约高频主角。

---

## 一、出埃及记待补 13 张清单

### 第一批（6 张 · 核心主角）
| # | 原图（`~/素材备份待移/圣经世界/人物原图/exodus/`） | 成品（`public/sprites/persons/`） | 人物 | 时代阶段 | 经文依据 |
|---|---|---|---|---|---|
| 1 | `01-aaron.png` | `aaron/elder_stand.webp` | 亚伦（长老/摩西发言人） | `stage3b_exodus_bronze` | 出 4:14；7:1–10；17:12 |
| 2 | `02-aaron_high_priest.png` | `aaron/high_priest_stand.webp` | 亚伦（大祭司盛服） | `stage3b_exodus_bronze` | 出 28:2–39；40:12–13 |
| 3 | `03-miriam.png` | `miriam/prime_stand.webp` | 米利暗（女先知，手持铃鼓） | `stage3b_exodus_bronze` | 出 15:20–21 |
| 4 | `04-jethro.png` | `jethro/elder_stand.webp` | 叶忒罗（米甸祭司） | `stage3b_exodus_bronze` | 出 3:1；18:1–12 |
| 5 | `05-zipporah.png` | `zipporah/prime_stand.webp` | 西坡拉（摩西之妻） | `stage3b_exodus_bronze` | 出 2:21；4:25；18:2 |
| 6 | `06-pharaoh_daughter.png` | `pharaoh_daughter/prime_stand.webp` | 法老的女儿（埃及公主） | `stage3_joseph_egypt` | 出 2:5–10 |

### 第二批（8 张 · 其余出埃及记人物）
| # | 原图 | 成品（`public/sprites/persons/`） | 人物 | 时代阶段 | 经文依据 |
|---|---|---|---|---|---|
| 7 | `07-jochebed.png` | `jochebed/prime_stand.webp` | 约基别（摩西之母） | `stage3_joseph_egypt` | 出 2:2–9；6:20 |
| 8 | `08-shiphrah.png` | `shiphrah/elder_stand.webp` | 施弗拉（希伯来收生婆） | `stage3_joseph_egypt` | 出 1:15–21 |
| 9 | `09-puah.png` | `puah/elder_stand.webp` | 普阿（希伯来收生婆） | `stage3_joseph_egypt` | 出 1:15–21 |
| 10 | `10-hur.png` | `hur/elder_stand.webp` | 户珥（扶摩西手的长老） | `stage3b_exodus_bronze` | 出 17:10–12；24:14 |
| 11 | `11-nadab.png` | `nadab/prime_stand.webp` | 拿答（亚伦长子） | `stage3b_exodus_bronze` | 出 24:1, 9；28:1 |
| 12 | `12-abihu.png` | `abihu/prime_stand.webp` | 亚比户（亚伦次子） | `stage3b_exodus_bronze` | 出 24:1, 9；28:1 |
| 13 | `13-bezalel.png` | `bezalel/prime_stand.webp` | 比撒列（犹大支派巧匠） | `stage3b_exodus_bronze` | 出 31:2–5；35:30 |
| 14 | `14-oholiab.png` | `oholiab/prime_stand.webp` | 亚何利亚伯（但支派巧匠） | `stage3b_exodus_bronze` | 出 31:6；35:34 |

---

## 二、卡限时自动续跑规则

1. 每次开跑前先扫描 `~/素材备份待移/圣经世界/人物原图/exodus/` 与 `public/sprites/persons/`，已存在的编号直接跳过。
2. 一旦生图工具触发速率限制或配额上限，立即停止本轮并用 `schedule` 设置一次性定时任务（按冷却时间 +5 分钟，默认 45 分钟后）自动唤醒续跑。
3. 每批出齐后统一跑 `scripts/process-person-sprite.py`（白衣粘连改用 `swift scripts/vision-cutout.swift`）、清内部灰绿空洞、拼图质检，再接入 `src/data/personAssets.ts` 与 `src/data/beats/exoLooks.ts`，过 `npm run fast` 后合并 `origin/main` 并构建部署。
