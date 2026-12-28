# 博物馆新增两批件：独立复审报告

复审日期：2026-12-22。对象：古卷与抄本、古近东碑铭、钱币印章、罗马与早期教会、圣经遗址、拜占庭圣地 6 馆，共 84 件、111 张照片（线上 V1361）。
复审人不是收集者，没有采信 `photo-licenses.json`、盲审单和收集者的自查记录，授权、署名、来源一律重新到 Wikimedia Commons 取回核对。只读，没有改任何代码和数据。

## 一、结论

- 授权类别没有发现违规：111 张照片逐张重新取回 Commons 现行授权，类别与记录全部一致，没有 ND、没有记成可收但实为 NC 的件。
- 但署名有 3 处错、授权依据有 3 处站不住（共 6 件，最高优先，见第三节）。
- 抽样 33 件（39%），无硬伤的 25 件，通过率 75.8%；有硬伤的 8 件里 6 件涉及授权或署名。
- 全量核查另发现 3 件有硬伤：马达巴第 2 张图根本不是地图、亚历山大抄本页码说反、阿吞颂诗图带水印。
- 合计有授权、署名、图文不符或事实错误的 **11 件**（授权署名 6 件，其中 2 件同时有说明错误；另 5 件是图文或事实错误）。另有 15 件只有小问题（第五节）。
- 建议：先处理第三节 6 件，再撤下或改图 4 张（见第七节汇总），其余改说明文字即可，不需要下架整馆。

## 二、抽样范围与方法

抽样用固定随机种子 20261222，每馆约 35%：

| 馆 | 总件数 | 抽样 | 抽中的件 | 有硬伤 | 通过率 |
|---|---|---|---|---|---|
| 古卷与抄本 | 28 | 10 | aleppo_codex、codex_bezae、complutensian_polyglot、copper_scroll、genizah_torah_fragment、leningrad_codex、papyrus_1、papyrus_46、papyrus_72、rossano_gospels | 2（aleppo_codex、copper_scroll） | 80% |
| 古近东碑铭 | 18 | 7 | amenemope_ostracon、baal_thunderbolt_stele、famine_stela、gezer_calendar、nabonidus_chronicle、ugaritic_baal_tablet、zakkur_stele | 2（amenemope_ostracon、ugaritic_baal_tablet） | 71% |
| 钱币印章 | 13 | 5 | agrippa_prutah、pilate_prutah、trumpeting_place_inscription、tyrian_shekel、yehud_half_gerah | 1（yehud_half_gerah） | 80% |
| 罗马与早期教会 | 9 | 4 | adam_eve_catacomb、artemis_ephesus_naples、good_shepherd_priscilla、junius_bassus_sarcophagus | 3（adam_eve_catacomb、artemis_ephesus_naples、good_shepherd_priscilla） | 25% |
| 圣经遗址 | 12 | 5 | beit_shean_governor_house、bethsaida_et_tell、gezer_water_system、jacobs_well_sychar、megiddo_stables | 0 | 100% |
| 拜占庭圣地 | 4 | 2 | nativity_church_floor_mosaic、nebo_moses_memorial_mosaics | 0（只有小问题） | 100% |
| 合计 | 84 | 33 | | 8 | 75.8% |

“硬伤”指：授权或署名与事实不符、图不是所说文物、说明里有事实错误、图上有水印。只有小问题的算通过。

抽样件做了：打开 Commons 文件页取回授权模板、作者、来源、描述；与卡片的作者、授权、说明逐项对；核对圣经经文、年代、馆藏号、发现经过（对照 Commons 描述、维基百科、大都会博物馆接口、图上可读文字）；看图是否为该文物。

不抽样、全量做了：

1. 111 张照片逐张重新取回 Commons 授权、作者、尺寸，与 `photo-licenses.json` 和 `museumVisuals.json` 三处对比（后两者一致，111 张无差异）。
2. 102 条来源链接（99 个不同网址）全部打开，全部返回 200。
3. 111 张图全部肉眼看过总览图，75 张非抄本照片另看了底边条带找水印；331 张馆内图做了相似度比对，没有重复（只有彼拉多铜钱正反面彼此相近，属正常）。
4. 84 张卡的多语言字段（中文名、英文名、原文、转写、释义）逐项查空缺；读者可见文字里的制作用语。
5. 另把未抽中的 51 件的说明文字也快速读了一遍，上面“全量核查另发现”的 3 件和第五节小问题来自这里。

没做到的：没有逐个打开各机构原站（剑桥数字图书馆、梵蒂冈数字图书馆、切斯特·比替、博德默实验室、以色列博物馆、法国国家图书馆、柏林钱币馆等）核对其自己的使用条款，只核了 Commons 上记载的来源和授权；水印只能靠肉眼，OCR 抓不到小字，不能保证其他图完全没有。

## 三、最高优先：授权与署名问题（6 件）

没有发现把 NC/ND 记成可用授权的件，也没有授权类别张冠李戴。问题出在署名缺漏和授权依据：CC BY / CC BY-SA 要求署名摄影者，署名错了等于没满足授权条件。

| # | 件号 | 问题 | 建议 |
|---|---|---|---|
| 1 | `ugaritic_baal_tablet`（照片 1） | 授权 CC BY-SA 3.0。Commons 文件页写明版权人和摄影者是用户 Mbzt（2013），记录和页面显示的作者却是“佚名”（Commons“作者”栏的“佚名”指文物作者，被误当成了照片作者）。署名要求没有满足 | 改署名：作者填 Mbzt，授权不变 |
| 2 | `artemis_ephesus_naples`（照片 1） | 授权 CC BY 2.5。Commons 来源栏写明摄影者 Marie-Lan Nguyen（用户 Jastrow，2011），记录和页面显示的作者是“佚名”。CC BY 必须署名，属于署名缺失 | 改署名：Marie-Lan Nguyen；同时见第四节该件的说明错误 |
| 3 | `yehud_half_gerah`（照片 1） | 授权 CC BY-SA 2.5，来自 Commons 的 {{CNG}} 模板，版权方是 Classical Numismatic Group, Inc.（CNG）。记录的作者是“User:LouisAragon (uploader)”，那只是上传人，不是版权人。另外 `daric`、`antiochus_iv_tetradrachm`、`bar_kokhba_tetradrachm` 三件作者记成缩写“CNG”，也建议写全称 | 改署名：Classical Numismatic Group, Inc.；另三件同时改全称 |
| 4 | `aleppo_codex`（照片 1） | 记为公有领域，作者“Shlomo ben Buya'a”（10 世纪抄写人）。但 Commons 来源栏写着“Photograph by Ardon Bar Hama. (C) 2007 The Yad Yitzhak Ben Zvi Institute”，即照片持有方自称有版权。Commons 按“忠实翻拍平面古物不产生新版权”标 PD-scan，美国法下通常成立，但记录里完全没有提这一句，读者看不到风险 | 授权栏据实写“Commons 判为公有领域；来源方声明 © 2007 本-兹维研究所”。要不要继续用，请 JOSHUA 决定（见“待你决定”） |
| 5 | `copper_scroll`（照片 2，“铜卷的一段铜片”） | 记为公有领域。Commons 页面来源是一份 Scribd 文档，作者栏写“na”，模板 PD-Art，2012 年由用户批量上传。拍的是立体金属文物，不是平面作品，PD-Art 不适用；拍摄者、拍摄年代都不明，公有领域没有依据 | 撤下照片 2；照片 1（约旦博物馆，CC BY-SA 4.0，Osama Shukir Muhammed Amin）完整可用 |
| 6 | `adam_eve_catacomb`（照片 1） | 记为公有领域。来源是 2006 年一个网页（宾大 Humm 教授站点，已失效，只有存档），没有拍摄者、没有说明是照片还是图版；文件名带“Version with borders”，图上带着一圈暗红边框。PD-Art 的前提是忠实翻拍平面古画且翻拍者未主张权利，这里查不到 | 撤下或换图（Commons 同一条目另有“without borders”版本，但来源同样不明，不建议直接换）。若要保留，授权栏写“依 Commons 判定”并去掉边框 |

补充说明（不算错误，但建议写进授权栏）：以下 PD 照片来自机构在线阅读器的扫描（梵蒂冈数字图书馆、切斯特·比替图书馆、博德默实验室、剑桥数字图书馆、以色列博物馆死海古卷项目、柏林钱币馆等），Commons 依“平面古物翻拍”判为公有领域，在美国法下站得住；这些站点自身多有“仅限非商业使用”之类条款。本项目是长期非商业公益，风险低，但“公有领域”一栏是 Commons 的判定，不是机构的承诺，建议授权栏统一加“依 Commons 判定”。涉及：`papyrus_45`、`papyrus_46`、`papyrus_66`、`papyrus_72`、`papyrus_75`、`codex_bezae`、`temple_scroll`、`habakkuk_pesher`、`garima_gospels`、`herod_great_coin`。

## 四、图与说明的硬伤（另 5 件，不含上面已列的授权署名问题）

| # | 件号 | 问题 | 建议 |
|---|---|---|---|
| 7 | `madaba_map`（照片 2） | 配图 `Mosaic in Madaba.jpg`，Commons 描述是“马达巴考古公园里一块有公鸡图案的镶嵌画”，图上是带花环和鸟的装饰边条，**不是马达巴地图**；卡片图注却写“马达巴镶嵌地图的耶路撒冷一带” | 撤下照片 2（照片 1 是真地图，可单张保留）。说明另有一处小误：卡片写“1884 年建新教堂时发现”，据维基百科，1884 年只发现镶嵌残迹，整幅地图要到 1896 年清地面时才被认出，建议改“1884 年起发现残迹，1896 年才认出整幅地图” |
| 8 | `aleppo_codex`（说明，与第 4 项同卡） | 说明写“页面是申命记，其中有‘以色列啊，你要听……’（申 6:4）”。我把图放大逐行读了：这一页从申 32:51（米利巴水）起，接着是 33:1“这是神人摩西……所祝的福”，再到 33 章各支派祝福（如“西布伦啊，你出去可以欢喜”）。**这一页没有申 6:4**。图、文物都是真的，说明写错了页 | 改成“页面是申命记 32:51 至 33 章，摩西临终为各支派祝福的经文”；`keyVerse` 一并改；原说明里关于元音、重音的话可保留 |
| 9 | `codex_alexandrinus` | 图注和说明写“路加福音开头一页（路 1:1 起）”。Commons 描述是 Royal MS 1 D VIII 第 41 叶背面：路加福音**结尾**（落款、装饰尾饰）；大英图书馆目录路加福音在第 20 叶正面至 41 叶背面，与此一致 | 图注与 `link` 改为“路加福音结尾一页（第 41 叶背面）”，或换成路加开头页 |
| 10 | `amenemope_ostracon` | 件名、图注、说明都称“陶片”，但大都会博物馆（藏品号 26.3.165）记录是**石灰岩**加墨（卡片自己 `dims` 也写“石灰岩片”，前后矛盾）；大都会记年代 525–404 BCE（波斯时期），说明里没提，读者会以为是原作时代的抄本；“图中陶片是学生抄写的片段”没有出处 | “陶片”全改“石灰岩片”；补上大都会标的年代；删“学生抄写” |
| 11 | `aten_hymn_tomb_ay`（照片 1） | 图右下角烧着水印文字“TobeyTravels”，违反“不收叠字、水印图”的规则 | 换图或撤下（授权 CC BY-SA 2.0 本身没问题） |
| 12 | `good_shepherd_priscilla`（照片 1） | 图不是壁画照片。Commons 来源栏写明取自 1903 年 Wilpert《罗马地下墓穴壁画（图版卷）》的彩印图版（后人临摹印刷的彩图，不是壁画现状照片）；图注与说明都按“壁画”写，没有交代是临摹图版 | 图注或说明加“据 1903 年图版临摹”；或换成 Commons 上的实地照片 |
| 13 | `artemis_ephesus_naples`（说明，与第 2 项同卡） | 说明写“大理石雕像”，Commons 和那不勒斯馆记录是**雪花石膏和青铜**；头、手、脚（图上黑色部分）是后世瓦拉迪耶（Giuseppe Valadier）的修复，卡片没有交代；`discovery` 写“出土地不详”，Commons 写明属法尔内塞藏品（Farnese Collection） | `dims` 改“雪花石膏与青铜，头手脚为后世修复”；`discovery` 改“法尔内塞藏品” |

第 8、13 项与第三节第 4、2 项是同一张卡，所以问题条数 13 条、涉及 11 张不同的卡。

## 五、小问题（不下架，改一下就行）

| 件号 | 问题 | 建议 |
|---|---|---|
| `genizah_torah_fragment` | 读者可见文字里有“Commons 条目带问号”“Commons 条目的拟定”等制作用语（违反 D-536） | 改成“抄成年代约 13 世纪，说法并不确定” |
| `adam_eve_catacomb` | `debate` 里“这里以 Commons 条目的说明为准”，同类制作用语 | 同上，删掉 |
| `nebo_moses_memorial_mosaics` | 摘要写“侧堂的部分约成于 6 世纪末至 7 世纪初，画着猎人、牧羊与动物”。照片 1 的猎人牧羊画在执事堂兼洗礼堂地面（Commons 记 530 年前后），6 世纪末至 7 世纪初是侧堂墙面镶嵌（照片 2），两处被写成一处 | 拆开写 |
| `codex_vaticanus`、`codex_washingtonianus` | 图是影印本（华盛顿抄本 Commons 来源栏写明是 1912 年黑白影印本；梵蒂冈抄本为黑白影印页），图注没有说明；只有西奈抄本写了“影印本” | 图注补“影印本” |
| `codex_bezae` | 图是白底黑字的高反差页，不像羊皮纸彩照，疑为影印/二值化翻拍，Commons 来源栏只写“Codex Bazea Cantabrigiensis” | 查实来源，或图注补“翻拍” |
| `pilate_prutah` | 说明写“钱上用希腊文写着‘提庇留凯撒的’和年份”，图上钱币磨损严重，一个字也看不清（法国国家图书馆目录标注为“Incertain, Judée, Ponce Pilate”） | 说明改为“这一类钱币上写着……”，指明是同类型钱币的特征 |
| `tyrian_shekel` | 两张图都是展柜里的小钱，币面极小；图 1 带整块说明牌（英文、希伯来文） | 有条件换近拍；牌子字不属叠字，但不美观 |
| `behistun_inscription` 照片 2 | 图里有一只手指着字（来源页称是游客拍摄） | 可保留，建议换无手的版本 |
| `tabgha_loaves_fishes_mosaic` | 马特森底片的黑边、编号“21151”留在图里 | 裁掉黑边 |
| `gezer_water_system`、`dura_house_church_fresco` | 边缘有白斑、黑角 | 裁边 |
| `daric`、`antiochus_iv_tetradrachm`、`bar_kokhba_tetradrachm`、`yehud_half_gerah` | 原图仅 800 像素宽（CNG 缩略图），正反面并排后每面偏小 | 可接受，列此备查 |
| `jacobs_well_sychar` | `discovery` 写“今天的圣堂是 20 世纪陆续建成的”，我没有查实完工年份（维基百科只写 1927 年地震后重建），建议核实后改 | 核实 |

## 六、多语言字段缺项（84 卡全量）

1. 没有 `original`（原文、转写、释义）的卡 12 张：`papyrus_1`、`papyrus_45`、`papyrus_46`、`papyrus_66`、`papyrus_75`、`codex_bezae`、`codex_washingtonianus`、`syriac_sinaiticus`、`leningrad_codex`、`rossano_gospels`、`codex_amiatinus`、`judean_pillar_figurine`。门禁通过，说明该字段非必填，但同馆其他卡都有。
2. `original.script` 里写的是文字种类（“hieroglyphs”“hieratic”“cuneiform”）而不是原文：`famine_stela`、`amenemope_ostracon`、`aten_hymn_tomb_ay`、`mari_zimri_lim_tablet`、`hyksos_scarabs`；`famine_stela` 的 `transliteration` 写的是英文名“Famine Stela”，不是转写。
3. 英文名 `nameEn` 与中文名 `nameZh` 84 卡全部齐全；`summary`、`discovery`、`nowAt`、`link`、`debate`、`certainty`、`refUrls`、`photos` 全部非空。
4. 另有 38 张卡没有 `coords/spotZh/map`（多为馆藏在图书馆的抄本），不影响阅读，只是这些卡点不出“去地图看”。

## 七、处理清单汇总

- **撤下或换图（4 张）**：`madaba_map` 照片 2（图不是地图）、`copper_scroll` 照片 2（授权无依据）、`adam_eve_catacomb` 照片 1（授权无依据，带边框；该卡会因此没有图，需换图或整卡暂撤）、`aten_hymn_tomb_ay` 照片 1（水印，可换图）。
- **改署名 / 改授权栏（6 件）**：`ugaritic_baal_tablet`、`artemis_ephesus_naples`、`yehud_half_gerah`（连带 `daric`、`antiochus_iv_tetradrachm`、`bar_kokhba_tetradrachm` 改全称）、`aleppo_codex`；PD 栏统一加“依 Commons 判定”。
- **改说明（7 件）**：`aleppo_codex`、`codex_alexandrinus`、`amenemope_ostracon`、`artemis_ephesus_naples`、`good_shepherd_priscilla`、`madaba_map`、`nebo_moses_memorial_mosaics`；删制作用语 2 件（`genizah_torah_fragment`、`adam_eve_catacomb`）。
- 硬伤合计 **11 张卡**：第三节 6 件（`ugaritic_baal_tablet`、`artemis_ephesus_naples`、`yehud_half_gerah`、`aleppo_codex`、`copper_scroll`、`adam_eve_catacomb`）+ 第四节另 5 件（`madaba_map`、`codex_alexandrinus`、`amenemope_ostracon`、`aten_hymn_tomb_ay`、`good_shepherd_priscilla`）；按问题条数是 13 条。
- 只有小问题的 15 件：`genizah_torah_fragment`、`nebo_moses_memorial_mosaics`、`codex_vaticanus`、`codex_washingtonianus`、`codex_bezae`、`pilate_prutah`、`tyrian_shekel`、`behistun_inscription`、`tabgha_loaves_fishes_mosaic`、`gezer_water_system`、`dura_house_church_fresco`、`daric`、`antiochus_iv_tetradrachm`、`bar_kokhba_tetradrachm`、`jacobs_well_sychar`。

## 八、待你决定

1. `aleppo_codex` 的照片：来源方自称 © 2007，Commons 判公有领域。保留并如实标注，还是换图或撤下？
2. 机构阅读器来源的“公有领域”照片（第三节补充说明所列 10 件），是否统一在授权栏加“依 Commons 判定”？
3. `adam_eve_catacomb`：撤下照片后该卡没有图，是换图还是整卡暂撤？

## 九、这次复审没发现问题的部分（供参考）

- 授权类别：111 张照片的授权名称、授权链接与 Commons 现行一致；公有领域 49、CC BY-SA 45（含 2.0 fr 变体）、CC BY 11、CC0 6，没有 NC、没有 ND。
- 来源链接：102 条全部可打开。
- 抽样的经文关联：除上面列出的，`keyVerse` 与说明里引用的经文（和合本）经查对得上，措辞多用“相符”“一般认为”，没有发现夸大。
- 重复图：没有。
