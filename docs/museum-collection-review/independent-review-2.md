# 博物馆第六至十二批新增件：独立复审报告（第二次）

复审日期：2026-12-22。对象：第六至十二批新增的 45 张卡（70 张照片），加上这几批里补了照片的 3 张老卡（贝撒抄本、纳什纸草、提尔舍客勒，共 10 张照片），合计 **48 张卡、80 张照片**（仓库 `8e5cc2e0`，线上 V1390、265 张）。
说明一点：任务里说的“约 70 张卡”，实际是 45 张新卡、70 张新照片。
复审人不是收集者，没有采信 `photo-licenses.json`、盲审单和收集者的自查记录。只读，没有改任何代码和数据。

## 一、结论

- **授权类别没有发现违规。** Met、克利夫兰、芝加哥三家的接口都逐件取回，全部标注公有领域或 CC0；沃尔特斯等 10 张来自 Commons 的照片逐张取回现行授权，与记录一致；剑桥的 7 张图，剑桥数字图书馆自己的清单写明“下载的图按 CC BY-NC 4.0”，与记录一致。「授权未明，非商用使用」只用在 2 张图（阿勒颇抄本、亚当与夏娃壁画），标注是诚实的，来源方 © 2007 和“来源不详”都写在作者栏里，没有把不清写成 CC 或公有领域。
- **馆藏号、年代、尺寸、材质**：48 张卡都核了一手来源（40 张对 Met、克利夫兰、芝加哥官方接口，3 部剑桥抄本对剑桥清单，5 张对 Commons 页面），馆藏号全部对得上，没有把复制品、临摹、排印当成原物的情况（贝撒抄本照片 5、纳什纸草照片 2 是影印或 1903 年图版，caption 已写明）。
- **主要问题出在经文引用和署名显示，不在授权。** 引号里写的“和合本经文”有 11 张卡与本机和合本不符（改字、整句改写、人名地名不是和合本写法）；2 张沃尔特斯的卡，署名栏直接显示了 Commons 的乱码字符串。这 11 张卡是本次的硬伤件（第三节，共 15 条）。
- **抽样 29 张（60%）**：每馆都超过 40%。随机抽的 25 张里，无硬伤 18 张，通过率 **72%**；加上我主动补看的 4 张高风险件共 29 张，无硬伤 21 张，通过率 **72.4%**。
- **全量 48 张**：有硬伤 **11 张**（占 23%），其中 8 张在抽样里被查出，另 3 张（提比略银币、奥古斯都银币、尼姆鲁德人面公牛）是全量引文比对时发现的。另有 **14 张**只有小问题（第四节）。
- 建议：不需要下架任何一张卡。硬伤件改说明文字即可；唯一建议撤下的是 `codex_bezae` 的照片 5（出处不明）。图本身没有发现水印、叠字、重复图。

## 二、抽样范围与方法

抽样用固定随机种子 20261223，每馆取 45%（向上取整），再补看几张风险较高的件：

| 馆 | 本次范围 | 随机抽中 | 补看 | 抽样合计（占比） | 有硬伤 | 通过率 |
|---|---|---|---|---|---|---|
| 拜占庭圣地与早期教会遗迹 | 3 | aic_jerusalem_pilgrim_jug、eulogia_bread_mold | 无 | 2（67%） | 0 | 100% |
| 古卷与抄本 | 10（8 新 + 贝撒、纳什） | codex_bezae、armenian_gospels_1434、nash_papyrus、qumran_scroll_jar、samaritan_pentateuch_add1846 | aleppo_codex、constantinople_gospel_book | 7（70%） | 1（codex_bezae） | 86% |
| 古近东碑铭与泥版 | 14 | apis_bull_ivory、cleveland_nimrud_phoenician_ivories、necho_ii_objects、walters_phoenician_bowl、woman_at_window_ivory、persian_guard_head、cleveland_shedsunefertem_stele | 无 | 7（50%） | 3（nimrud 象牙板、沃尔特斯碗、谢德孙内菲尔泰姆碑） | 57% |
| 罗马世界与早期教会 | 14 | met_cypriot_cross_lamps、magi_silver_flask、cleveland_paul_athlete_spoon、attarouthi_treasure、jonah_table_base、adam_eve_catacomb、aic_byzantine_glass_lamp | walters_coptic_david_medallion、cleveland_jonah_marbles | 9（64%） | 3（塞浦路斯灯、玻璃吊灯、科普特织物） | 67% |
| 钱币印章与出土小物 | 7（6 新 + 提尔舍客勒） | aic_claudius_aureus、aic_agrippa_parasol_coins、tyrian_shekel、nero_coins | 无 | 4（57%） | 1（亚基帕铜钱） | 75% |
| 合计 | 48 | 25 | 4 | 29（60%） | 8 | 72.4% |

“硬伤”指：授权或署名与事实不符或显示乱码、图不是所说文物、说明里有事实错误、引号里的经文不是和合本原文、水印。只有小问题的算通过。

**抽样件做的**：逐张看图（80 张全看了，不止抽样件）；与馆方记录逐项对（标题、馆藏号、年代、材质、尺寸、入藏经过、馆方说明）；经文关联逐条核；`original` 等多语言字段核。

**不抽样、全量做的**：
1. 40 张卡的馆藏号、标题、年代、材质、尺寸、入藏经过，对 Met（27 件）、克利夫兰 CMA（12 件）、芝加哥 AIC（10 件，含提尔舍客勒近拍）官方接口全量比对，馆藏号全部一致；三家接口的授权标志（isPublicDomain / share_license_status）全部为可用。
2. 10 张 Commons 照片逐张取回现行授权、作者、来源、说明。
3. 剑桥数字图书馆（CUDL）3 部抄本的清单（贝撒抄本 MS Nn.2.41、撒玛利亚五经 MS Add.1846、纳什纸草 MS Or.233）逐页对叶号、年代、入藏经过、授权声明。
4. 48 张卡的引号经文，用本机和合本（`cuv.mjs` 同一份数据）逐条比对；`keyVerse` 全部一致。
5. 80 张图的像素大小、重复（MD5，没有重复）、拼成总览图肉眼看水印与叠字（没有）。
6. 114 个不同的来源网址逐个请求：77 个返回 200；Met 官网 27 个返回 429（限流，不是坏链，我改用 Met 官方接口确认这 27 件都存在且馆藏号对得上）；剑桥数字图书馆网页 9 个对脚本返回 403（我改用它的 IIIF 清单确认叶号和授权）；芝加哥 1 个 302 跳转。
7. 线上抽验 4 张新图返回 200。线上现在是 V1393、268 张（第十三批已发），第十三批不在本次范围。

**没做到的**：没有用浏览器逐个打开 Met 和剑桥网页（脚本被限流或拦截，用官方接口和清单代替，数据同源）；Met 官网“Use this image”页没逐张看；不通古文字，对汉字以外文字只核了与馆方描述一致与否，没有逐字识读抄本页面（例如撒玛利亚五经页面的具体经节）。

## 三、硬伤（11 张卡，15 条）

### 3.1 署名显示乱码（2 件）

| # | 件号 | 问题 | 建议 |
|---|---|---|---|
| 1 | `walters_phoenician_bowl`（照片 1） | 作者栏显示“Anonymous (Category:Phoenicia)Unknown author”，是 Commons “作者”栏的页面模板文字被原样抓了下来，读者看到的是乱码。Commons 来源栏写明是沃尔特斯艺术博物馆 | 作者改为“沃尔特斯艺术博物馆（Walters Art Museum）”，授权保持“依 Commons 判定” |
| 2 | `walters_coptic_david_medallion`（照片 1） | 同上，显示“Anonymous (Coptic)Unknown author” | 同上 |

### 3.2 经文引文与和合本不符（11 张卡，其中沃尔特斯碗、科普特织物两张与 3.1 重叠）

项目规则是经文原文取自本机和合本，卡里加了引号的就应当是原文。下列为引号内与和合本不一致的地方（`keyVerse` 全部一致，问题只在说明里的引文）：

| # | 件号 | 问题 | 建议 |
|---|---|---|---|
| 3 | `codex_bezae` | 引徒 1:1 写“细说耶稣开头一切所行所教训的”，和合本是“**论到**耶稣开头一切所行所教训的” | 改“论到” |
| 4 | `met_cypriot_cross_lamps` | 引徒 13:4 写“往塞浦路斯去”，和合本是“往**居比路**去” | 引文改“居比路”（正文叙述可用“塞浦路斯”，建议括注一次“和合本作居比路”） |
| 5 | `aic_byzantine_glass_lamp` | 引出 27:20 写“用打成的清橄榄油点灯，使灯常常点着”，和合本是“把那为点灯捣成的清橄榄油拿来给你，使灯常常点着”。这是意译，却放在引号里 | 改回和合本原句，或去掉引号 |
| 6 | `aic_agrippa_parasol_coins` | 引徒 12:23 写“主的使者立刻罚他，因为他不归荣耀给神，他被虫所咬，气就绝了”，和合本顺序是“希律不归荣耀给神，所以主的使者立刻罚他，他被虫所咬，气就绝了”，被改了顺序、加了“因为” | 改回原句 |
| 7 | `cleveland_shedsunefertem_stele` | 引王上 14:25–26 写“将耶和华殿和王宫里的宝物都拿了去”，和合本是“夺了耶和华殿和王宫里的宝物，尽都带走，又夺去所罗门制造的金盾牌”，“攻打”也是和合本的“攻取” | 改回原句 |
| 8 | `lamassu_nimrud` | 引拿 3:3 写“极大的尼尼微城”，和合本是“这尼尼微是极大的城” | 改回原句 |
| 9 | `cleveland_nimrud_phoenician_ivories` | 引王上 22:39 写“……并他所造的象牙宫”，和合本是“他所修造的象牙宫” | 改“他所修造的象牙宫” |
| 10 | `walters_phoenician_bowl` | ① 引王上 7:13–14 写“他满有智慧……”，和合本这位铜匠名叫“**户兰**”，不是“希兰”（推罗王才叫希兰，王上 5:1）；卡里写“请来铜匠希兰”，把两个人混成一个名字，和合本读者会对不上。② 引王上 5:6 掉了“，在”字 | 铜匠改写“户兰（有的译本作希兰）”；引文核对原句 |
| 11 | `aic_tiberius_denarius` | 引太 22:21、路 3:1 写“凯撒”，和合本这两处和路 2:1 都写“**该撒**”；路 3:1 还被加了“（即提比略）” | 引文改“该撒”，括注另放引号外 |
| 12 | `aic_augustus_denarius` | 引路 2:1 写“凯撒亚古士督”，和合本是“该撒亚古士督” | 改“该撒” |
| 13 | `walters_coptic_david_medallion` | 引撒上 16:23 写“临到扫罗的时候”，和合本是“临到扫罗**身上**的时候” | 补“身上” |

只差一个字、一个标点的小处，不单列为硬伤，列在第四节：`aic_claudius_aureus`（徒 11:28 “这事在革老丢年间”，和合本是“到”）、`qumran_scroll_jar`（耶 32:14 “都放在瓦器里”，和合本是“要将这封缄的和敞着的两张契放在瓦器里”）、`babylon_lion_panel`（但 4:30 缺“要”）、`jonah_table_base`（太 12:40 多“的”）、`cleveland_paul_athlete_spoon`（林前 9:24 多“你们”）、`aleppo_codex`（申 33:18 “啊”和合本作“哪”）、`armenian_gospels_amida`（太 1:1 标点）、`cleveland_ampulla_crucifixion`（徒 1:9 少“就”）。

### 3.3 图的出处与授权依据（1 件）

| # | 件号 | 问题 | 建议 |
|---|---|---|---|
| 14 | `codex_bezae`（照片 5） | 图是白底黑字的高反差页，caption 已写“高反差翻拍页”，这一点比上次改好了。但 Commons 来源栏只写“Codex Bazea Cantabrigiensis”，上传人是个人用户，没有说明翻拍自哪部影印本，授权“公有领域”只是 Commons 的判定，没有依据。现在这张卡已经有 4 张剑桥数字图书馆的彩色实物页，这张图既来历不明又不增加信息 | 撤下照片 5；若保留，caption 加“来源不明，依 Commons 判定” |

### 3.4 其它

`codex_bezae` 的 `certainty` 写“考古确凿”：抄本的抄写地（法国南部、埃及、北非、巴勒斯坦、贝鲁特都有人提）与年代（4 世纪末或 5 世纪初）都是估计，卡片自己的 `debate` 也这么说，建议改“主流拟定”。（第 15 条）

## 四、小问题（不下架，改一下就行）

| 件号 | 问题 | 建议 |
|---|---|---|
| `nash_papyrus` | `original` 里的希伯来文“פפירוס נש”是现代给它起的标签（意思“纳什纸草”），不是纸草上的文字；项目已有“不凭记忆写古文字”的自检（R8），但这类“标签当原文”的写法没拦住 | 换成纸草上真有的字，如 שמע ישראל（听啊，以色列），或删掉 `original` |
| `adam_eve_catacomb`、`aleppo_codex` | `original` 同样是名称标签（拉丁文“Adam et Eva”不是壁画上的字；“כתר ארם צובא”是抄本的名字，不是页面经文） | 同上 |
| `aic_agrippa_parasol_coins` | `original` 写“ΑΓΡΙΠΑ ΒΑΣΙΛΕΩΣ”，钱上的写法是“ΒΑΣΙΛΕΩΣ ΑΓΡΙΠΑ”（王亚基帕的），词序反了 | 对调词序 |
| `aic_claudius_aureus`、`qumran_scroll_jar`、`babylon_lion_panel`、`jonah_table_base`、`cleveland_paul_athlete_spoon`、`aleppo_codex`、`armenian_gospels_amida`、`cleveland_ampulla_crucifixion` | 引文差一两个字或标点（见 3.2 末段） | 照和合本改 |
| `cleveland_nimrud_protective_spirit` 等 7 处 | 同一馆里，`lamassu_nimrud` 写“亚述纳西尔帕二世”，另一张卡与 7 处写“亚述那西拔二世”，同一个王两个译名 | 统一一个（建议“亚述纳西尔帕二世”，与项目其他处一致） |
| `samaritan_pentateuch_add1846` | `debate` 里写“照片里的页面……具体是哪一卷哪几节，需要识读撒玛利亚文才能确定”，但 caption 和剑桥清单已经写明是创世记卷末（53 叶正面）、出埃及记卷末（103 叶正面），自相矛盾，且像制作用语 | 删这句 |
| `tyrian_shekel` | 件名“提尔银舍客勒（伊斯菲亚窖藏）”，但照片 1 是芝加哥的一枚（1923.1160，前 31–前 30 年），不属那批窖藏，只有照片 2、3 属窖藏；照片 2 带一整块馆方说明牌（上次已列） | 件名去掉括注，或在照片 1 caption 写明“非窖藏，作对照”；说明牌可裁掉 |
| `constantinople_gospel_book` | 唯一一张图是合上的皮面书，看不到卡里说的“彩绘边饰、孔雀与泉水” | CMA 另有内页图可换（或加一张） |
| `lamassu_nimrud` | 图是 Met 展厅陈列照，背景有展柜和另一块浮雕，不是干净的单件照 | 可换 Met 同条目的另一张图，不换也可接受 |
| `armenian_gospels_1434`、`armenian_gospels_amida`、`paris_bible_c1250` | 1434 年与 17 世纪初的手抄本归在“中世纪晚期与早期印本”时期下，时期名里的“印本”不适用（只是年代落在 13–17 世纪） | 可接受；时期名改“中世纪晚期至 17 世纪”更准 |
| 钱币六张（`aic_felix_coins`、`aic_agrippa_parasol_coins`、`aic_tiberius_denarius`、`aic_augustus_denarius`、`aic_claudius_aureus`、`tyrian_shekel` 照片 1） | 灰底宽图，两面币各只占 250 像素左右，币上的字看不清；`nero_coins` 同理（Met 图 600 像素） | AIC 接口还有更大的图可换，或再收紧裁边 |
| `cleveland_nimrud_phoenician_ivories` 等 | 22 张图的长边不到 720 像素（Met web-large 约 600），大图放大会糊 | 可接受，列此备查 |
| `samaritan_pentateuch_add1846`、`codex_bezae` | 剑桥的页图带有黑边与标尺色卡（照片 1–2） | 可裁边，不裁也可接受 |
| `qumran_scroll_jar`、`atrahasis_tablet` 的 `nameEn` | 英文名末尾带“(Metropolitan Museum)” | 可去掉括注 |

## 五、多语言字段（48 张卡全量）

- `nameZh`、`nameEn`、`summary`、`discovery`、`nowAt`、`link`、`debate`、`certainty`、`refUrls`、`photos`、`keyVerse`、经文列表：48 张卡全部非空。
- **没有 `original`（原文、转写、释义）的卡 38 张**（占 79%，上次是 14%）：新批的博物馆件（Met、克利夫兰、芝加哥）基本没有写。其中确有可写的文字：6 张钱币（`nero_coins`、`aic_felix_coins` 等，钱上的拉丁文、希腊文铭文）、`armenian_gospels_*` 与 `samaritan_pentateuch_add1846`（各自文字的书名页或题记）、`peter_silver_plaque`、`cleveland_beth_misona_silver`（圣盘上的铭文）、`cleveland_nimrud_protective_spirit`（楔形铭文）、`esarhaddon_prism`、`atrahasis_tablet`（楔形文字泥版）。门禁通过，说明该字段非必填；建议至少给钱币补上铭文，那是读者最想看懂的。
- 另有 10 张卡有 `original`，其中 4 张是标签而不是原文（见第四节）。

## 六、处理清单汇总

- **先改（署名与引文实质性错误，11 张，改说明文字即可）**：`walters_phoenician_bowl`、`walters_coptic_david_medallion`（署名）；`codex_bezae`、`met_cypriot_cross_lamps`、`aic_byzantine_glass_lamp`、`aic_agrippa_parasol_coins`、`cleveland_shedsunefertem_stele`、`lamassu_nimrud`、`cleveland_nimrud_phoenician_ivories`、`aic_tiberius_denarius`、`aic_augustus_denarius`（引文）。
- **撤图或加注（1 张）**：`codex_bezae` 照片 5。
- **改说明或字段（小问题 14 张）**：`nash_papyrus`、`adam_eve_catacomb`、`aleppo_codex`、`aic_claudius_aureus`、`qumran_scroll_jar`、`babylon_lion_panel`、`jonah_table_base`、`cleveland_paul_athlete_spoon`、`armenian_gospels_amida`、`cleveland_ampulla_crucifixion`、`cleveland_nimrud_protective_spirit`、`samaritan_pentateuch_add1846`、`tyrian_shekel`、`constantinople_gospel_book`。
- **补做**：钱币铭文 `original`、钱币大图、统一“亚述纳西尔帕二世”译名。
- 以后收集流程建议加一道自检：说明里加了引号并带章节的经文，自动与 `cuv.mjs` 比对（我这次用的脚本逻辑很简单，约 40 行，可直接放进 `check_collect.py`）；Commons“作者”栏要去掉“Anonymous (Category:…)”这类模板文字。

## 七、待你决定

1. `codex_bezae` 照片 5（出处不明的高反差页）：撤下，还是保留并加“来源不明”？我建议撤下（已有 4 张剑桥彩色实物页）。
2. `aleppo_codex`、`adam_eve_catacomb` 两张“授权未明，非商用使用”的图，本次复审认为标注是诚实的、可以继续用；这是你上次放宽授权后的收法，要不要继续保留，仍由你定。
3. 剑桥数字图书馆的 7 张图是 CC BY-NC 4.0（不得商用）。本项目按“非商用公益”收，已在你放宽的范围内；将来若产品改为收费，这 7 张要撤。

## 八、这次复审没发现问题的部分（供参考）

- 授权：Met、克利夫兰、芝加哥三家接口 48 项全部可用；Commons 10 张授权、作者与记录一致（除 3.1 的显示乱码）；剑桥 7 张与其清单声明一致；没有 ND，没有把 NC 记成可用的 CC，没有把授权不清写成 CC 或公有领域。
- 馆藏号与年代、尺寸：全部与馆方一致，包括 `cleveland_paul_athlete_spoon` 的“长 12.2 厘米”（接口 `dimensions.overall.length`）。
- 与经文的关联措辞：大多用“相符”“一般认为”“只是背景对照”，没有发现夸大；谢德孙内菲尔泰姆碑、尼哥二世小器、以撒哈顿棱柱、波斯卫兵浮雕、阿庇斯公牛、窗边妇人象牙板等卡，明确写了“碑上没有提到示撒”“不能证明亚伦的牛犊就是仿造阿庇斯”这类限定，做得好。
- 剑桥三部抄本：叶号（贝撒 182 叶背、183 叶正、415 叶背、416 叶正；撒玛利亚 53 叶正、103 叶正）、年代、入藏经过与清单一致；贝撒抄本福音书次序、里昂与特伦托经过、1562 年取得、1581 年献给剑桥，撒玛利亚五经 227 叶、五位抄写人、“所罗巴伯抄本”别名，都对得上。
- 图：80 张没有水印、叠字、重复；阿勒颇抄本图的说明已按上次复审改为申 32:51 至 33 章，页面与说明一致；亚当与夏娃壁画已裁去边框。
- 上线：线上 V1390 时的新图抽验可打开；多语言：中英文名齐全。
