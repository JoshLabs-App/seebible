# 全本圣经人物肖像缺口总表与分批补齐计划（MISSING-PORTRAITS）

> 更新时间：2026-12-12  
> 适用范围：全本 66 卷舞台剧演员栏（`src/data/personAssets.ts` / `public/sprites/persons/`）与 1,189 章 3D 场景资产库（`src/data/assetLibrary/registry.json` → `public/assetlib/`）。  
> 供全书 6 组场景配置工作者统一查照 `person.*` 命名约定；**所有新增肖像已获拍板立即生成并分批合入 `main` 上线**。

---

## 一、盘点总览（基于 `origin/main` 摸底）

| 维度 | 数量 | 说明与处置策略 |
| --- | ---: | --- |
| 磁盘已有精绘立牌目录（`public/sprites/persons/`） | 588 | 全部为 `768×768 RGBA` 透明底博物馆写实绘本立像（`T0` 级人物 0 缺失） |
| 磁盘已有、尚未登记入场景 `registry.json` | 227 → **0** | 已全部接通 `registry.json`（+225 独立条目、+53 场景别名，资产库 723 → 951 项），并已在最新 `origin/main` 上对 **25 卷 141 章完成 350 处具名人物专属肖像回填**（含组 3 诗歌智慧书 5 卷 O-48 全部 15/15 位 187 处、路得/以斯拉/尼希米/以斯帖 116 处、新约书信 16 处、利未记/福音书/历史书 31 处），同时解耦 26 处无名路人穿帮 |
| 磁盘已有、但在 `registry.json` 被误绑至 `crowd/` 占位 | 12+ → **0** | 已解除 `person.samaritan_woman.adult`、`person.adulterous_woman.adult`、`person.royal_official.adult`、`person.man_born_blind.adult`、`person.andrew_apostle`、`person.peter_apostle`、`person.beloved_disciple`、`person.abel_woman`、`person.ahio`、`person.kish.adult` 等错误占位绑定并指向专属立牌 |
| **磁盘真正缺图、需新建专属肖像的具名人物** | **60** | 分为 **P0（20 位）/ P1（20 位）/ P2（21 位，含增补哈他革/哈波拿/辟探/提列/括土 6 位）** 三批；当前调用 `/Users/joshua/.local/bin/gemini-api image` 触发 AI Studio 月度消费上限（`rate_limit_error: Your project has exceeded its monthly spending cap`，`https://ai.studio/spend`），已上报协调者待解除限额后立即按批生成 |
| 明确按经文/神学红线不造像或沿用通用原型 | — | 父神/耶和华/圣灵/天使/基路伯/撒但（神学黑名单）；婴孩与无对应童像幼童（如俄备得、玛黑尔沙拉勒哈施巴斯）；无名群体/士兵/群众/会众；仅在家谱名单出现且无独立叙事的次要名字 |

---

## 二、统一 `person.*` 命名约定（供 6 组场景工作者直接引用）

1. **已存在精绘立牌但先前未在 `registry.json` 登记的高频人物**（将在第 1 批同步补齐登记与别名，可直接引用以下标准 ID）：
   - 使徒与新约核心：`person.paul.apostle`、`person.barnabas.prime`、`person.silas.prophet`、`person.titus.young`、`person.timothy.young`、`person.luke.prime`、`person.john_mark.prime`、`person.apollos.alexandrian`、`person.stephen.prime`、`person.james_brother.elder`（别名 `person.james_jerusalem.apostle`）、`person.philip_evangelist.adult`、`person.philip.apostle`、`person.samaritan_woman.adult`、`person.adulterous_woman.adult`、`person.man_born_blind.adult`、`person.bartimaeus.adult`、`person.cleopas.adult`、`person.emmaus_companion.adult`、`person.jairus.adult`、`person.simon_pharisee.adult`、`person.sinful_woman.adult`、`person.syrophoenician_woman.adult`、`person.canaanite_woman.adult`、`person.zebedee_wife.adult`、`person.joanna.adult`、`person.royal_official.adult`
   - 旧约先知与圣卷：`person.jeremiah.prophet`、`person.ezekiel.priest`、`person.daniel.elder`、`person.job.elder`、`person.eliphaz.elder`、`person.bildad.elder`、`person.zophar.elder`、`person.elihu.young`、`person.asaph.psalmist`、`person.zechariah.prime`、`person.hosea.prime`、`person.amos.prime`、`person.micah.prime`、`person.jonah.prophet`、`person.haggai.prophet`、`person.malachi.prime`、`person.baruch.scribe`、`person.shulammite.young`、`person.boaz.prime`
   - 归回、帝国与列王：`person.nehemiah.governor`、`person.ezra.scribe`、`person.esther.queen`、`person.mordecai.prime`、`person.haman.official`、`person.ahasuerus.king`、`person.cyrus.king`、`person.darius.king`、`person.artaxerxes.king`、`person.zerubbabel.governor`、`person.jeshua.priest`、`person.tiglath_pileser.king`、`person.shishak.king`、`person.eleazar.priest`、`person.ithamar.priest`、`person.shemaiah.prophet`、`person.hanani.prophet`、`person.jehu_prophet.prophet`、`person.jahaziel.prophet`、`person.oded.prophet`、`person.zechariah_son.prophet`、`person.azariah_prophet.prophet`、`person.kish.adult`、`person.ahio.adult`、`person.abel_woman.adult`、`person.pharaoh_daughter.royal`、`person.jaazaniah.official`、`person.irijah.soldier`

2. **新增 55 位专属人物命名规范**：
   - 源图路径：`public/sprites/persons/<personId>/<lifeStage>_stand.webp`（`768×768 RGBA` 透明 WebP）
   - 场景资产 ID：`person.<personId>.<role>`（均同步写入 `src/data/assetLibrary/registry.json` 并附场景常用别名）
   - 体积红线（D-392）：新增立牌元数据独立放入 `src/data/person-assets/missingPortraitsPack.ts` 并经 `vite.config.ts` 独立拆块，确保每个 JS chunk gzip 稳在 `< 30 KB` 红线以下。

---

## 三、磁盘真正缺像具名人物总表（55 位，按 P0 / P1 / P2 分批）

### P0 批次 · 核心高频叙事、同名异人消歧与场景直接缺像（20 位）

| # | personId | 中文名 | 场景 Asset ID | 经文依据 | 时代阶段 | 状态 |
| --: | --- | --- | --- | --- | --- | --- |
| 1 | `simeon_temple` | 圣殿老西面 | `person.simeon_temple.elder` | 路 2:25-35 | `stage4b_jerusalem_temple` | 待生成 |
| 2 | `jude_brother` | 主的兄弟犹大 | `person.jude_author.adult` | 犹 1:1; 太 13:55 | `stage5_greco_roman_acts` | 待生成 |
| 3 | `tamar_david` | 大卫之女他玛 | `person.tamar_david.youth` | 撒下 13:1-20 | `stage3c_iron_kingdom` | 待生成 |
| 4 | `abimelech_gideon` | 基甸之子亚比米勒 | `person.abimelech_gideon.prime` | 士 9:1-54 | `stage3b_exodus_bronze` | 待生成 |
| 5 | `jotham_gideon` | 基甸幼子约坦 | `person.jotham_gideon.prime` | 士 9:5-21 | `stage3b_exodus_bronze` | 待生成 |
| 6 | `uriah_prophet` | 先知乌利亚 | `person.uriah_shemaiah.prophet` | 耶 26:20-23 | `stage3d_exile_babylon` | 待生成 |
| 7 | `hananiah_azzur` | 假先知哈拿尼雅 | `person.hananiah_azzur.prophet` | 耶 28:1-17 | `stage3d_exile_babylon` | 待生成 |
| 8 | `azariah_hoshaiah` | 何沙雅之子亚撒利雅 | `person.azariah_hoshaiah.prime` | 耶 43:2 | `stage3d_exile_babylon` | 待生成 |
| 9 | `micaiah_gemariah` | 基玛利之子米该亚 | `person.micaiah_gemariah.prime` | 耶 36:11-13 | `stage3d_exile_babylon` | 待生成 |
| 10 | `shalmaneser` | 亚述王撒缦以色 | `person.shalmaneser.king` | 王下 17:3; 18:9 | `stage3c_iron_kingdom` | 待生成 |
| 11 | `sargon` | 亚述王撒珥根 | `person.sargon.king` | 赛 20:1 | `stage3c_iron_kingdom` | 待生成 |
| 12 | `augustus` | 该撒亚古士督 | `person.augustus.emperor` | 路 2:1 | `stage5_greco_roman_acts` | 待生成 |
| 13 | `quirinius` | 叙利亚巡抚居里扭 | `person.quirinius.governor` | 路 2:2 | `stage5_greco_roman_acts` | 待生成 |
| 14 | `maacah` | 犹大太后玛迦 | `person.maacah.queen` | 王上 15:13; 代下 15:16 | `stage3c_iron_kingdom` | 待生成 |
| 15 | `ahinoam` | 亚希暖 | `person.ahinoam.queen` | 撒上 14:50; 25:43 | `stage3c_iron_kingdom` | 待生成 |
| 16 | `hadoram` | 掌管服苦的哈多兰 | `person.hadoram.official` | 代下 10:18 | `stage3c_iron_kingdom` | 待生成 |
| 17 | `gershom` | 摩西长子革舜 | `person.gershom.youth` | 出 2:22; 18:3 | `stage3b_exodus_bronze` | 待生成 |
| 18 | `eliezer_moses` | 摩西次子以利以谢 | `person.eliezer_moses.youth` | 出 18:4 | `stage3b_exodus_bronze` | 待生成 |
| 19 | `diotrephes` | 丢特腓 | `person.diotrephes.elder` | 约叁 1:9-10 | `stage5_greco_roman_acts` | 待生成 |
| 20 | `elect_lady` | 蒙拣选的太太 | `person.elect_lady.adult` | 约贰 1:1 | `stage5_greco_roman_acts` | 待生成 |

### P1 批次 · 重要次高频叙事、先知与新约书信具名人物（20 位）

| # | personId | 中文名 | 场景 Asset ID | 经文依据 | 时代阶段 | 状态 |
| --: | --- | --- | --- | --- | --- | --- |
| 21 | `lois` | 提摩太外祖母罗以 | `person.lois.elder` | 提后 1:5 | `stage5_greco_roman_acts` | 待生成 |
| 22 | `eunice` | 提摩太母亲友尼基 | `person.eunice.adult` | 提后 1:5; 徒 16:1 | `stage5_greco_roman_acts` | 待生成 |
| 23 | `euodia` | 友阿爹 | `person.euodia.adult` | 腓 4:2 | `stage5_greco_roman_acts` | 待生成 |
| 24 | `syntyche` | 循都基 | `person.syntyche.adult` | 腓 4:2 | `stage5_greco_roman_acts` | 待生成 |
| 25 | `fortunatus` | 福徒拿都 | `person.fortunatus.corinth` | 林前 16:17 | `stage5_greco_roman_acts` | 待生成 |
| 26 | `achaicus` | 亚该古 | `person.achaicus.corinth` | 林前 16:17 | `stage5_greco_roman_acts` | 待生成 |
| 27 | `alexander_coppersmith` | 铜匠亚历山大 | `person.alexander.coppersmith` | 提后 4:14 | `stage5_greco_roman_acts` | 待生成 |
| 28 | `hymenaeus` | 许米乃 | `person.hymenaeus.adult` | 提前 1:20; 提后 2:17 | `stage5_greco_roman_acts` | 待生成 |
| 29 | `philetus` | 腓理徒 | `person.philetus.adult` | 提后 2:17 | `stage5_greco_roman_acts` | 待生成 |
| 30 | `apphia` | 亚腓亚 | `person.apphia.adult` | 门 1:2 | `stage5_greco_roman_acts` | 待生成 |
| 31 | `archippus` | 亚基布 | `person.archippus.adult` | 西 4:17; 门 1:2 | `stage5_greco_roman_acts` | 待生成 |
| 32 | `chloe` | 革来氏 | `person.chloe.adult` | 林前 1:11 | `stage5_greco_roman_acts` | 待生成 |
| 33 | `nympha` | 宁法 | `person.nympha.adult` | 西 4:15 | `stage5_greco_roman_acts` | 待生成 |
| 34 | `clopas` | 革罗罢 | `person.clopas.adult` | 约 19:25 | `stage4_galilee_first_century` | 待生成 |
| 35 | `tyrannus` | 推喇奴 | `person.tyrannus.adult` | 徒 19:9 | `stage5_greco_roman_acts` | 待生成 |
| 36 | `sceva` | 祭司长士基瓦 | `person.sceva.priest` | 徒 19:14 | `stage5_greco_roman_acts` | 待生成 |
| 37 | `isaiah_wife` | 以赛亚之妻（女先知） | `person.isaiah_wife.adult` | 赛 8:3 | `stage3c_iron_kingdom` | 待生成 |
| 38 | `ezekiel_wife` | 以西结之妻 | `person.ezekiel_wife` | 结 24:16-18 | `stage3d_exile_babylon` | 待生成 |
| 39 | `pelatiah` | 比拿雅之子毗拉提 | `person.pelatiah.leader` | 结 11:1, 13 | `stage3d_exile_babylon` | 待生成 |
| 40 | `cozbi` | 米甸女子哥斯比 | `person.cozbi.midianite` | 民 25:15 | `stage3b_exodus_bronze` | 待生成 |

### P2 批次 · 其余具名配角与旧约同名异人（15 位）

| # | personId | 中文名 | 场景 Asset ID | 经文依据 | 时代阶段 | 状态 |
| --: | --- | --- | --- | --- | --- | --- |
| 41 | `zimri_simeon` | 西缅首领心利 | `person.zimri_simeon.leader` | 民 25:14 | `stage3b_exodus_bronze` | 待生成 |
| 42 | `abiah` | 撒母耳次子亚比雅 | `person.abiah.adult` | 撒上 8:2 | `stage3c_iron_kingdom` | 待生成 |
| 43 | `zebadiah` | 犹大族长西巴第雅 | `person.zebadiah.official` | 代下 19:11 | `stage3c_iron_kingdom` | 待生成 |
| 44 | `hanani_nehemiah` | 尼希米弟兄哈拿尼 | `person.hanani_nehemiah.prime` | 尼 1:2; 7:2 | `stage3e_persian_return` | 待生成 |
| 45 | `shemaiah_delaiah` | 假先知示玛雅 | `person.shemaiah_delaiah.prime` | 尼 6:10 | `stage3e_persian_return` | 待生成 |
| 46 | `josiah_zephaniah` | 西番雅之子约西亚 | `person.josiah_zephaniah.prime` | 亚 6:10 | `stage3e_persian_return` | 待生成 |
| 47 | `benhadad_ii` | 亚兰王便哈达二世 | `person.benhadad_ii.king` | 王上 20:1; 王下 6:24 | `stage3c_iron_kingdom` | 待生成 |
| 48 | `theophilus` | 提阿非罗大人 | `person.theophilus.official` | 路 1:3; 徒 1:1 | `stage5_greco_roman_acts` | 待生成 |
| 49 | `chuza` | 希律家宰苦撒 | `person.chuza.official` | 路 8:3 | `stage4_galilee_first_century` | 待生成 |
| 50 | `lucius_cyrene` | 古利奈人路求 | `person.lucius_cyrene.adult` | 徒 13:1 | `stage5_greco_roman_acts` | 待生成 |
| 51 | `boaz_foreman` | 波阿斯监管收割的仆人 | `person.boaz_foreman.prime` | 得 2:5 | `stage3b_exodus_bronze` | 待生成 |
| 52 | `dan` | 雅各第五子但 | `person.dan.prime` | 创 30:6; 46:23 | `stage2_patriarch_wool` | 待生成 |
| 53 | `abinadab_saul` | 扫罗之子亚比拿达 | `person.abinadab_saul.prime` | 撒上 14:49; 31:2 | `stage3c_iron_kingdom` | 待生成 |
| 54 | `malchi_shua` | 扫罗之子麦基舒亚 | `person.malchi_shua.prime` | 撒上 14:49; 31:2 | `stage3c_iron_kingdom` | 待生成 |
| 55 | `achbor` | 约西亚大臣亚革波 | `person.achbor.official` | 王下 22:12 | `stage3c_iron_kingdom` | 待生成 |
| 57 | `hathach` | 太监哈他革 | `person.hathach.eunuch` | 斯 4:5-10 | `stage3e_persian_return` | 待生成 |
| 58 | `harbona` | 太监哈波拿 | `person.harbona.eunuch` | 斯 1:10; 7:9 | `stage3e_persian_return` | 待生成 |
| 59 | `bigthan` | 守门太监辟探 | `person.bigthan.eunuch` | 斯 2:21 | `stage3e_persian_return` | 待生成 |
| 60 | `teresh` | 守门太监提列 | `person.teresh.eunuch` | 斯 2:21 | `stage3e_persian_return` | 待生成 |
| 61 | `quartus` | 兄弟括土 | `person.quartus.adult` | 罗 16:23 | `stage5_greco_roman_acts` | 待生成 |

---

## 四、执行节奏与质量门禁

1. **样图验证（3 张）**：先以 `simeon_temple`、`tamar_david`、`shalmaneser` 走通 `gemini-api image` → `process-person-sprite.py --size 768` → 视觉复核（零光环/零阴影/抠底洁净/画风一致）→ 接入 `registry.json` + `personAssets` → `assets:build` → `npm run fast` + `npm run cf:build`。
2. **存量 227 位接通 + P0（20 位）→ P1（20 位）→ P2（15 位）分批上线**：
   - 每批控制在 4–6 张并发生成，压缩入库后立即清理原始大图保护磁盘空间；
   - 每批同步扫描 `origin/main` 已合入的 `public/data/scenes/`，把对应人物的通用占位替换为专属 `person.*` ID；
   - 每批合入 `main` 前执行 `git fetch && git rebase origin/main`、通过 `npm run fast` 与 `npm run cf:build` 后推送 `main` 并快进 `cloud-release` 触发线上发布。
