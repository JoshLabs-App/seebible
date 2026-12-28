# 圣经世界（SeeBible）电影级音频升维生产蓝图（45 项 HD 母带 · Lyria / ElevenLabs / Suno 提示词与后期管线）

> **编制基线**：对标 `docs/SOUND-ASSETS-PLAN.md` 与 `docs/SOUND-ASSETS-FULL-BIBLE-160.md`，服务全本 66 卷、1,189 章、2,291 幕经文声景剧本（`public/data/sound-script/*.json`）。  
> **升维目标**：  
> 1. 将当前约 `26–28 秒` 的短循环配乐升级为 **60–90 秒长呼吸电影级交响 / 室内乐母带**（目标目录：`/audio-bank/bgm-hd/<id>.m4a`），消除长听循环感与和声疲劳；  
> 2. 将当前约 `2–4 秒` 的短促神迹 / 十灾 / 战争采样升级为 **8–15 秒三维分层立体声大场面 SFX**（目标目录：`/audio-bank/{plagues,miracles,battle,foley,creatures}/<id>.m4a`），打造 `Sub-bass + Mid + Tail` 完整声学纵深；  
> 3. 全套严格执行圣经神学与听觉红线：**纯器乐无人声、零现代电音与架子鼓、古近东/地中海考据乐器融合现代新古典室内乐、中高频 `600Hz–3kHz` 主动留白让位给 AskBible 真人朗读**。

---

## 0. 全局声学红线与平台适配说明

| 维度 | BGM 配乐母带（20 首） | 史诗 SFX 母带（25 条） |
| :--- | :--- | :--- |
| **生成时长** | 原始生成 `72–96s`，小节对齐精剪至 **`60–90s`** | 原始生成 `10–16s`，精剪至 **`8–15s`**（留足自然尾音） |
| **目标响度** | **`-18.0 LUFS`**（`TP ≤ -1.5 dBTP`，为朗读 Ducking 留足动态余量） | **`-14.0 LUFS`**（`TP ≤ -1.0 dBTP`，保证灾难/神迹瞬态冲击力） |
| **循环/尾音** | 首尾 `3.0s–4.5s` `acrossfade` 等长交叉淡化，**零接缝循环** | 非循环单发（`One-Shot`）：起音保留自然预呼吸，结尾保留 `1.5s–3.5s` 自然残响淡出 |
| **采样与编码** | `44.1 kHz` / 立体声 / AAC **`64–80 kbps`** `.m4a`（`faststart`） | `44.1 kHz` / 立体声 / AAC **`80–96 kbps`** `.m4a`（`faststart`） |
| **平台建议** | 首选 **Google Lyria / ElevenLabs Music**（长段落器乐连贯性最佳）；次选 **Suno Instrumental Mode** | 首选 **ElevenLabs Sound Effects v2**（支持最长 22s 复杂多阶段 Foley 分层）；次选 **Lyria SFX / 叠加混音** |

> **目录与 ID 对齐注记**：  
> - Part I 中 `BGM-01 ~ BGM-17`、`BGM-19` 对应 `src/audio/soundCatalog.ts` 中既有 BGM ID；`BGM-18 (risen_dawn)`、`BGM-19 (pentecost_flame)` 与 `BGM-20 (patmos_throne)` 系对 `SOUND-ASSETS-FULL-BIBLE-160.md` 中 `B-32 risen_apocalypse` 的高清拆分子轨（分别对应复活破晓、五旬节与启示录宝座），`roman_voyage` 仍保留独立槽位覆盖保罗海陆宣教。  
> - Part II 中 `SFX-25 (seventh_seal_hush)` 为新增前置提示音轨，专用于切入 `rev:8:1`（`silence: true`）前的天庭屏息瞬态，随后无缝坠入绝对真空寂静。

---

## Part I · 20 首 60–90 秒电影级叙事配乐母带（Upgrade BGM-01 ~ BGM-20）

### BGM-01 · `eden` — 创世九日 · 太初深渊与伊甸晨光
- **目标文件**：`/audio-bank/bgm-hd/eden.m4a`
- **覆盖卷章**：创 1–2（九幕受造日）；诗 8, 19, 104, 148
- **BPM / 调式**：`60 BPM` · `4/4` 拍 · `C Lydian / C Major`（空灵大调泛音）
- **考据古乐器与现代新古典配器**：古近东十弦琴（*Kinnor*）轻拨自然泛音 + 极克制芦笛（*Ugab*）远景气息，融合现代新古典毛毡钢琴（*Felt Piano*）柔音共鸣、室内弦乐 *sul tasto* 长音呼吸与低音大提琴深海持续音。
- **无缝循环剪切参数**：生成 `84s`（21 小节 @60 BPM）；保留 `00:04.00` 至 `01:20.00`（`76.0s` = 19 小节），首尾 **`4.0s` 三角交叉淡化（`c1=tri:c2=tri`）**，输出 **`72.0s`**（18 小节完整呼吸循环）。
- **生成 Prompt**：
```text
60 BPM, 4/4 time, C Lydian, 80-second slow-breathing cinematic neoclassical chamber score depicting Genesis Creation dawn and Eden stillness. Starts from deep oceanic double bass drone and warm muted felt piano harmonics, gradually blooming into intimate solo cello, airy wooden Ugab shepherd flute whispers, and delicate Kinnor ten-string lyre arpeggios, supported by lush sul tasto chamber strings with wide cavernous natural reverb. Spacious midrange leaving room for narration. Strictly instrumental, no vocals, no choir, no humming, no spoken words, no modern electronic synthesizers, no drum kit, no 808s, no pop percussion. Seamless organic phrasing suitable for looping.
```

### BGM-02 · `noah_rainbow` — 洪水虹约 · 渊面洪涛与新天微光
- **目标文件**：`/audio-bank/bgm-hd/noah_rainbow.m4a`
- **覆盖卷章**：创 6–10（造方舟、四十昼夜大雨、洪水退去、彩虹立约）
- **BPM / 调式**：`64 BPM` · `3/4` 拍（摇曳涌浪律动）· `D Dorian` 转 `D Major`
- **考据古乐器与现代新古典配器**：古十二弦瑟（*Nevel*）深沉低音拨奏模拟木舟承托，配合新古典低音提琴与大提琴绵长涌浪、室内中提琴哀悯线条，后段转为清亮原声竖琴与长音玻璃泛音象征虹约初现。
- **无缝循环剪切参数**：生成 `90s`；以 `3/4` 拍每小节 `2.8125s` 计算，截取 `00:02.81`–`01:21.56`（28 小节），首尾 **`4.22s`（1.5 小节）交叉淡化**，输出 **`74.53s`**。
- **生成 Prompt**：
```text
64 BPM, 3/4 waltz-like slow tidal pulse, D Dorian shifting gently toward D Major, 85-second cinematic orchestral chamber score for Noah's Ark and the Rainbow Covenant. Deep rolling cellos and double basses emulate vast floodwaters beneath a resonant ancient Nevel bass lyre, evolving into delicate acoustic harp water-drop harmonics, warm viola sustains, and luminous high string overtones like sunlight breaking through storm clouds. Intimate museum-grade acoustic warmth, clear midrange. Strictly instrumental, no vocals, no choir, no singing, no electronic synths, no drum kit, no modern cinematic braams.
```

### BGM-03 · `covenant` — 列祖圣约 · 星夜应许与古道行旅
- **目标文件**：`/audio-bank/bgm-hd/covenant.m4a`
- **覆盖卷章**：创 12–21, 24–36（亚伯拉罕、以撒、雅各行旅）；诗 120–134 上行诗
- **BPM / 调式**：`66 BPM` · `4/4` 拍 · `G Mixolydian / E Aeolian`
- **考据古乐器与现代新古典配器**：古十弦琴（*Kinnor*）主奏星夜行进动机 + 羊皮框鼓（*Tof*）极轻手指闷拍（模拟驼队缓步）+ 古乌德（*Oud*）单音拨弦，搭配现代室内大提琴独奏与柔和毛毡钢琴和声衬底。
- **无缝循环剪切参数**：生成 `88s`；每小节 `3.636s`，截取 `00:03.64`–`01:20.00`（21 小节），首尾 **`3.64s`（1 小节）交叉淡化**，输出 **`72.73s`**（20 小节）。
- **生成 Prompt**：
```text
66 BPM, 4/4 time, G Mixolydian, 85-second expansive desert-night chamber soundtrack for the biblical Patriarchs under starry skies. Features an expressive solo cello paired with authentic ancient Kinnor lyre, sparse warm Oud plucks, and a very soft hand-played goatskin Tof frame drum heartbeat, cushioned by damped felt piano chords and wide string quartet pads. Reverent, nomadic, ancient Near Eastern heritage meets modern neoclassical film scoring. Strictly instrumental, no vocals, no chanting, no electronic synths, no modern drums.
```

### BGM-04 · `moriah_altar` — 摩利亚坛 · 敬畏试炼与沉默攀登
- **目标文件**：`/audio-bank/bgm-hd/moriah_altar.m4a`
- **覆盖卷章**：创 22（亚伯拉罕献以撒、耶和华以勒）
- **BPM / 调式**：`54 BPM` · `4/4` 拍 · `A Phrygian / A Minor`
- **考据古乐器与现代新古典配器**：远山极弱公羊角号（*Shofar*）尾音意象（仅作点缀非旋律主奏）+ 十二弦瑟（*Nevel*）零星空弦低音，搭配新古典高音小提琴人工泛音悬置感、独奏大提琴沉重步态与大片留白空间。
- **无缝循环剪切参数**：生成 `80s`；每小节 `4.444s`，截取 `00:04.44`–`01:15.55`（16 小节），首尾 **`4.44s`（1 小节）交叉淡化**，输出 **`66.67s`**（15 小节）。
- **生成 Prompt**：
```text
54 BPM, 4/4 time, A Minor with subtle Phrygian tension, 75-second austere and deeply reverent neoclassical chamber piece depicting the climb up Mount Moriah. Suspended high violin harmonics hover over sparse low Nevel lyre plucks, a solemn hesitant solo cello line, and vast silent pauses filled only by dry canyon air resonance and a distant, muffled Shofar breathy swell near the climax before resolving into quiet awe. Strictly instrumental, no vocals, no choir, no synths, no percussion kit, no melodrama.
```

### BGM-05 · `plagues_judgment` — 十灾暗流 · 尼罗河阴翳与审判逼近
- **目标文件**：`/audio-bank/bgm-hd/plagues_judgment.m4a`
- **覆盖卷章**：出 1, 5, 7–12（埃及苦工、法老心硬、十灾全程紧张暗流）
- **BPM / 调式**：`76 BPM` · `4/4` 拍（带 5/8 内在张力推进）· `C Minor / Hijaz`
- **考据古乐器与现代新古典配器**：古近东双簧芦笛（*Halil*）暗沉低音区吹奏 + 羊皮框鼓（*Tof*）沉闷低频脉冲 + 低音瑟（*Nevel*）闷音拨奏，叠加现代交响低音提琴 *col legno*（木背敲弦）与大提琴紧绷断奏脉动。
- **无缝循环剪切参数**：生成 `82s`；每小节 `3.158s`，截取 `00:03.16`–`01:15.79`（23 小节），首尾 **`3.16s`（1 小节）交叉淡化**，输出 **`69.47s`**（22 小节）。
- **生成 Prompt**：
```text
76 BPM, 4/4 time, C Minor with ancient Egyptian Hijaz modal coloring, 78-second tense cinematic underscore for the Ten Plagues of Egypt. Built on an ominous low double bass pulse, tight rhythmic cello spiccato and col legno bow taps, dry muffled goatskin frame drum heartbeats, and brooding low double-reed Halil flute phrases. Dark, inexorable mounting gravity without noisy climax clutter, leaving midrange open for scripture narration. Strictly instrumental, no vocals, no choir, no electronic bass, no synthetic risers, no modern drum kit.
```

### BGM-06 · `red_sea_jubilee` — 红海凯歌 · 劈海开路与米利暗手鼓舞
- **目标文件**：`/audio-bank/bgm-hd/red_sea_jubilee.m4a`
- **覆盖卷章**：出 14–15（过红海、摩西与米利暗之歌）；书 6；士 5 底波拉之歌
- **BPM / 调式**：`96 BPM` · `4/4`（带 `3+3+2` 古中东欢庆切分）· `D Mixolydian`
- **考据古乐器与现代新古典配器**：米利暗手鼓（*Tof* 羊皮框鼓与铜响片）领奏明快节律 + 双十弦琴（*Kinnor*）齐奏 + 利未小铜钹（*Metziltayim*）清亮击节 + 明亮古双簧管/木笛呼应，融合现代宽阔弦乐团全奏与圆号凯旋托底。
- **无缝循环剪切参数**：生成 `80s`；每小节 `2.500s`，截取 `00:02.50`–`01:12.50`（28 小节），首尾 **`2.50s`（1 小节）交叉淡化**，输出 **`67.50s`**（27 小节）。
- **生成 Prompt**：
```text
96 BPM, 4/4 time with ancient 3+3+2 rhythmic drive, D Mixolydian, 78-second triumphant biblical epic orchestral piece celebrating the crossing of the Red Sea and Miriam's song of deliverance. Anchored by vibrant goatskin Tof frame drums, bright bronze hand cymbals, joyful unison Kinnor lyres, and soaring woodwind melodies, elevated by sweeping neoclassical strings and noble orchestral horns. Majestic, celebratory, earthy and historic. Strictly instrumental, no vocals, no choir, no shouts, no electronic drums, no synths.
```

### BGM-07 · `sinai` — 西奈雷火 · 云柱密云与圣山立约
- **目标文件**：`/audio-bank/bgm-hd/sinai.m4a`
- **覆盖卷章**：出 3–4, 19–24, 32–34（西奈颁布十诫）；申 32；诗 29, 97, 99
- **BPM / 调式**：`58 BPM` · `4/4` 拍 · `E Minor / Phrygian Dominant`
- **考据古乐器与现代新古典配器**：远山公羊角号（*Shofar*）长鸣共鸣 + 古铜铙大钹极远距滚奏，融合现代交响深渊低音铜管（长号/圆号弱音绵延）、峡谷空间混响弦乐五度长音与低音鼓自然皮面轰鸣。
- **无缝循环剪切参数**：生成 `86s`；每小节 `4.138s`，截取 `00:04.14`–`01:22.76`（19 小节），首尾 **`4.14s`（1 小节）交叉淡化**，输出 **`74.48s`**（18 小节）。
- **生成 Prompt**：
```text
58 BPM, 4/4 time, E Minor, 84-second monumental sacred orchestral score for Mount Sinai thunder, fire, and covenant law. Vast mountain-canyon acoustic space featuring low orchestral brass pedal tones, trembling contrabass sustains, resonant natural leather bass drum swells, and an authentic distant Shofar ram's horn motif echoing across stone cliffs, crowned by solemn high string fifths. Overwhelming divine majesty and reverence. Strictly instrumental, no vocals, no choir, no synthetic sub drops, no modern percussion.
```

### BGM-08 · `tabernacle_liturgy` — 会幕至圣所 · 金灯台与洁净礼赞
- **目标文件**：`/audio-bank/bgm-hd/tabernacle_liturgy.m4a`
- **覆盖卷章**：出 25–31, 35–40；利 1–27；民 1–9（会幕营造、献祭条例、祭司礼仪）
- **BPM / 调式**：`62 BPM` · `4/4` 拍 · `F Lydian`
- **考据古乐器与现代新古典配器**：圣所双银号（*Hatzotzerot*）极温柔远景纯五度长音 + 十二弦瑟（*Nevel*）金质泛音 + 大祭司袍底细微金铃质感高频微光，与现代温暖室内弦乐重奏（Muted Strings）及柔和大管音色交织。
- **无缝循环剪切参数**：生成 `82s`；每小节 `3.871s`，截取 `00:03.87`–`01:17.42`（19 小节），首尾 **`3.87s`（1 小节）交叉淡化**，输出 **`69.68s`**（18 小节）。
- **生成 Prompt**：
```text
62 BPM, 4/4 time, F Lydian, 80-second meditative liturgical chamber score inside the wilderness Tabernacle. Warm muted string ensemble and soft bassoon sustain create an atmosphere of golden lampstand light and rising incense, adorned with delicate Nevel harp plucks, subtle shimmering high metallic bell-like harmonics, and gentle distant pure-fifth silver trumpet tones. Pure, ordered, contemplative holiness. Strictly instrumental, no vocals, no organ, no choir, no synths, no drums.
```

### BGM-09 · `shepherd_shadow` — 大卫牧野十弦琴 · 旷野逃亡与王室幽暗
- **目标文件**：`/audio-bank/bgm-hd/shepherd_shadow.m4a`
- **覆盖卷章**：撒上 8–31（牧羊受膏、逃避扫罗、亚杜兰洞）；撒下 1–5, 11–24
- **BPM / 调式**：`68 BPM` · `6/8` 拍 · `E Dorian`
- **考据古乐器与现代新古典配器**：独奏十弦琴（*Kinnor*）主叙事拨奏（兼具安慰扫罗的清澈与逃亡夜的苍凉）+ 犹八牧人木质芦笛（*Ugab*）轻叹，融合现代孤寂独奏中提琴与冷调大提琴低音持续。
- **无缝循环剪切参数**：生成 `84s`；`6/8` 拍每 2 拍一小节 `1.765s`（双小节 `3.529s`），截取 `00:03.53`–`01:17.65`（21 个双小节），首尾 **`3.53s` 交叉淡化**，输出 **`70.59s`**。
- **生成 Prompt**：
```text
68 BPM, 6/8 time, E Dorian, 82-second intimate biblical chamber score tracing David's shepherd years and wilderness exile. Centered on an expressive solo wooden Kinnor ten-string harp playing delicate modal motifs, woven together with a melancholic solo viola, breathy wooden Ugab shepherd flute fragments, and deep cello drone shadows suggesting cave shelter and quiet perseverance. Strictly instrumental, no vocals, no guitars, no synths, no drum kit.
```

### BGM-10 · `temple_psalms` — 圣殿大献礼 · 锡安辉煌与君王诗篇
- **目标文件**：`/audio-bank/bgm-hd/temple_psalms.m4a`
- **覆盖卷章**：撒下 6–10；王上 1–11（所罗门建殿献殿）；代上下；君王与锡安诗篇
- **BPM / 调式**：`72 BPM` · `4/4` 拍 · `D Major`
- **考据古乐器与现代新古典配器**：十二弦瑟（*Nevel*）与十弦琴（*Kinnor*）大编制交织 + 祭司银号庄严纯五度和声 + 利未铜钹清越延音，结合现代全编室内交响弦乐、圆号暖声部与清澈毛毡钢琴支柱和声。
- **无缝循环剪切参数**：生成 `86s`；每小节 `3.333s`，截取 `00:03.33`–`01:20.00`（23 小节），首尾 **`3.33s`（1 小节）交叉淡化**，输出 **`73.33s`**（22 小节）。
- **生成 Prompt**：
```text
72 BPM, 4/4 time, D Major, 85-second noble neoclassical orchestral score for the Dedication of Solomon's Temple. Opens with warm felt piano and resonant Kinnor and Nevel harps in rich dialogue, expanding gracefully into radiant full chamber strings, golden orchestral French horns, ceremonial pure-fifth silver trumpet accents, and shimmering bronze cymbal overtones in limestone sanctuary acoustics. Dignified, luminous, awe-inspiring. Strictly instrumental, no vocals, no choir, no modern drums, no electronic pads.
```

### BGM-11 · `job_whirlwind` — 约伯炉灰 · 苦难沉思与星空旋风解答
- **目标文件**：`/audio-bank/bgm-hd/job_whirlwind.m4a`
- **覆盖卷章**：约伯记 1–42（苦难炉灰、朋友辩论、神从旋风中回答）
- **BPM / 调式**：`56 BPM` · `4/4` 拍 · `B Minor` 渐转为 `B Dorian` 星空开阔感
- **考据古乐器与现代新古典配器**：苍凉古芦笛与独奏大提琴低回叩问起篇，中后段引入大跨度新古典交响弦乐群、低音圆号远景漩涡气流律动与竖琴星群泛音，呈现人从尘土仰望造物主穹苍的宏阔转折。
- **无缝循环剪切参数**：生成 `92s`；每小节 `4.286s`，截取 `00:04.29`–`01:25.71`（19 小节），首尾 **`4.29s`（1 小节）交叉淡化**，输出 **`77.14s`**（18 小节）。
- **生成 Prompt**：
```text
56 BPM, 4/4 time, B Minor opening into cosmic B Dorian wonder, 90-second slow-building neoclassical score for the Book of Job. Begins in ash-heap desolation with stark solo cello and solitary wind-blown reed flute whispers, gradually rising into vast swirling orchestral strings, deep warm horn swells, and crystalline harp constellations evoking Orion and the Pleiades in the whirlwind. Deeply philosophical, humble, transcendent. Strictly instrumental, no vocals, no choir, no synths, no modern drums.
```

### BGM-12 · `exile_lament` — 被掳哀歌 · 巴比伦河畔柳枝挂琴
- **目标文件**：`/audio-bank/bgm-hd/exile_lament.m4a`
- **覆盖卷章**：王下 17–25；代下 36；耶利米哀歌 1–5；诗 137；但以理书/以西结书前期
- **BPM / 调式**：`58 BPM` · `4/4` 拍 · `D Minor / Dorian`
- **考据古乐器与现代新古典配器**：D 小调木质中音芦笛（*Ugab*）如泣如诉的慢板主旋律 + 极稀疏的失落十弦琴（仅偶发两三声悬置拨弦，呼应“把琴挂在柳树上”）+ 现代独奏大提琴与中提琴二重奏、稀疏毛毡钢琴弱音尾响。
- **无缝循环剪切参数**：生成 `84s`；每小节 `4.138s`，截取 `00:04.14`–`01:22.76`（19 小节），首尾 **`4.14s`（1 小节）交叉淡化**，输出 **`74.48s`**（18 小节）。
- **生成 Prompt**：
```text
58 BPM, 4/4 time, D Minor, 82-second poignant biblical lament by the rivers of Babylon. Led by a breathy sorrowful D-minor wooden flute and an intimate cello and viola duet, punctuated by sparse, hesitant felt piano notes and occasional distant Kinnor lyre plucks left unfinished like harps hung upon willow trees. Deep tragic beauty, restrained grief without melodrama, clean voiceover space. Strictly instrumental, no vocals, no singing, no electronic textures, no percussion.
```

### BGM-13 · `isaiah_comfort` — 以赛亚安慰 · 旷野修直道路与复兴曙光
- **目标文件**：`/audio-bank/bgm-hd/isaiah_comfort.m4a`
- **覆盖卷章**：赛 40–66（赛 53 除外）；耶 31–33；结 37, 47；亚 8–14
- **BPM / 调式**：`70 BPM` · `4/4` 拍 · `C Minor` 破暗渐入 `E♭ Major` 温暖荣光
- **考据古乐器与现代新古典配器**：以毛毡钢琴温厚流动和弦为脉络，叠加双大提琴宽广暖音上行线条、十弦琴晨曦琶音与柔和木管双簧管/单簧管（或古老双簧芦笛的温润高音区）带出“安慰我的百姓”的希望弧线。
- **无缝循环剪切参数**：生成 `82s`；每小节 `3.429s`，截取 `00:03.43`–`01:18.86`（22 小节），首尾 **`3.43s`（1 小节）交叉淡化**，输出 **`72.00s`**（21 小节）。
- **生成 Prompt**：
```text
70 BPM, 4/4 time, shifting gracefully from C Minor shadow into luminous E-flat Major warmth, 82-second uplifting neoclassical orchestral piece for Isaiah's Comfort and Restoration prophecies. Warm flowing felt piano arpeggios cradle soaring twin cellos, hopeful wooden reed melodies, delicate Kinnor harp shimmer, and expanding chamber strings rising like dawn over desert valleys made straight. Deeply comforting, cinematic, timeless. Strictly instrumental, no vocals, no choir, no synths, no drum kit.
```

### BGM-14 · `nativity_wonder` — 伯利恒圣夜 · 客店马槽与牧野天光
- **目标文件**：`/audio-bank/bgm-hd/nativity_wonder.m4a`
- **覆盖卷章**：太 1–2；路 1–2（道成肉身、伯利恒之夜、牧羊人听见天军报信）
- **BPM / 调式**：`60 BPM` · `6/8` 拍（摇篮曲般柔和律动）· `G Major`
- **考据古乐器与现代新古典配器**：伯利恒牧羊人极柔芦笛（*Ugab*）独奏 + 一世纪地中海里拉琴（*Lyre*）与竖琴晶莹泛音模拟寒夜星光，由极轻的现代室内弦乐柔音（Con Sordino）托底，绝不用世俗圣诞铃铛（Sleigh Bells）以免商业化失真。
- **无缝循环剪切参数**：生成 `84s`；`6/8` 拍双小节 `4.000s`，截取 `00:04.00`–`01:20.00`（19 个双小节），首尾 **`4.00s` 交叉淡化**，输出 **`72.00s`**。
- **生成 Prompt**：
```text
60 BPM, 6/8 gentle lullaby pulse, G Major, 84-second sacred winter-night chamber soundtrack for the Nativity in Bethlehem. Features a tender solitary Judean shepherd wooden flute, crystalline acoustic harp harmonics like desert starlight, soft muted chamber strings, and delicate felt piano warmth. Pure, humble, awe-filled stillness of a stone manger cave—explicitly avoiding commercial Christmas sleigh bells or clichés. Strictly instrumental, no vocals, no choir, no synths, no percussion.
```

### BGM-15 · `galilee_grace` — 加利利晨风 · 湖畔登山宝训与医治恩言
- **目标文件**：`/audio-bank/bgm-hd/galilee_grace.m4a`
- **覆盖卷章**：四福音书日常传道、登山宝训、湖畔比喻、五饼二鱼与神迹医治
- **BPM / 调式**：`74 BPM` · `4/4` 拍 · `F Major`
- **考据古乐器与现代新古典配器**：一世纪加利利轻盈里拉琴拨奏 + 暖阳木质牧笛（*Ugab*），结合现代明朗小提琴独奏、温暖大提琴拨弦伴奏（*pizzicato*）与清透毛毡钢琴微风感，呈现青翠丘陵与湖面晨雾的平安气息。
- **无缝循环剪切参数**：生成 `80s`；每小节 `3.243s`，截取 `00:03.24`–`01:14.59`（22 小节），首尾 **`3.24s`（1 小节）交叉淡化**，输出 **`68.11s`**（21 小节）。
- **生成 Prompt**：
```text
74 BPM, 4/4 time, F Major, 78-second sunlit, graceful neoclassical chamber score set by the Sea of Galilee. Gentle morning felt piano ripples, tender acoustic solo violin and wooden shepherd flute melodies, soft cello pizzicato, and airy Galilean lyre plucks evoke green hillsides, morning lake breeze, and compassionate healing. Warm, approachable, timeless clarity with open narration midrange. Strictly instrumental, no vocals, no acoustic pop guitar strumming, no synths, no drums.
```

### BGM-16 · `upper_room_farewell` — 楼房告别 · 葡萄树比喻与大祭司祷告
- **目标文件**：`/audio-bank/bgm-hd/upper_room_farewell.m4a`
- **覆盖卷章**：约 13–17；太 26 / 可 14 / 路 22（洗脚、设立圣餐、分离前的安慰与祷告）
- **BPM / 调式**：`56 BPM` · `4/4` 拍 · `A Minor` 偶闪现 `C Major` 温情
- **考据古乐器与现代新古典配器**：极克制的低音竖琴/乌德单音温厚余韵，与现代室内四重奏（重用内省低音区大提琴与中提琴近麦质感）及极简毛毡钢琴单音对话，塑造烛光石室中深沉而满有爱意的临别嘱托感。
- **无缝循环剪切参数**：生成 `84s`；每小节 `4.286s`，截取 `00:04.29`–`01:21.43`（18 小节），首尾 **`4.29s`（1 小节）交叉淡化**，输出 **`72.86s`**（17 小节）。
- **生成 Prompt**：
```text
56 BPM, 4/4 time, A Minor with tender C Major glimpses, 82-second deeply intimate, candlelit chamber score for the Last Supper and Farewell Discourse in the Upper Room. Close-mic solo cello and warm viola dialogue over sparse low acoustic harp notes and delicate damped felt piano tones, capturing solemn love, foot-washing humility, and quiet sorrow before midnight. Strictly instrumental, no vocals, no choir, no synths, no percussion.
```

### BGM-17 · `passion_vigil` — 十架静默 · 客西马尼夜祷与受难守望
- **目标文件**：`/audio-bank/bgm-hd/passion_vigil.m4a`
- **覆盖卷章**：四福音受难周（太 26–27 / 可 14–15 / 路 22–23 / 约 18–19）；诗 22, 69；赛 53
- **BPM / 调式**：`50 BPM` · `4/4` 拍 · `G Minor`
- **考据古乐器与现代新古典配器**：全曲不使用任何打击乐与高频闪烁声部；以现代低音大提琴极缓弓弦呼吸、孤立独奏中提琴微颤长音与石头墓室自然长混响为核心，点缀极轻的古低音瑟（*Nevel*）单一闷音，营造天地幽暗三小时的绝对庄严。
- **无缝循环剪切参数**：生成 `90s`；每小节 `4.800s`，截取 `00:04.80`–`01:26.40`（17 小节），首尾 **`4.80s`（1 小节）交叉淡化**，输出 **`76.80s`**（16 小节）。
- **生成 Prompt**：
```text
50 BPM, 4/4 time, G Minor, 88-second starkly restrained and sacred neoclassical elegy for Gethsemane and the Cross. Built on ultra-slow bowed double bass swells, mournful sustained solo viola and cello harmonies, rare hollow low Nevel lyre plucks, and long natural stone-chamber reverb tails with deep intentional silences. Profound solemnity and reverent stillness without theatrical violence. Strictly instrumental, no vocals, no choir, no drums, no cymbals, no synths.
```

### BGM-18 · `risen_dawn` — 复活破晓 · 七日第一日黎明与空坟墓荣光
- **目标文件**：`/audio-bank/bgm-hd/risen_dawn.m4a`（*从 `B-32` 拆分高清子轨 1*）
- **覆盖卷章**：太 28；可 16；路 24（以马忤斯路上）；约 20–21（马利亚认出主、加利利海边）
- **BPM / 调式**：`66 BPM` · `4/4` 拍 · `E♭ Minor` 破晓跃入 `E♭ Major`
- **考据古乐器与现代新古典配器**：黎明初起时以极轻古十弦琴泛音与独奏大提琴低吟破冰，30 秒后现代弦乐四重奏与铜管圆号（弱音暖奏）逐层打开、竖琴倾泻清澈晨露琶音，从敬畏惊疑自然升华为不喧嚣却不可阻挡的复活荣光。
- **无缝循环剪切参数**：生成 `86s`；每小节 `3.636s`，截取 `00:03.64`–`01:20.00`（21 小节），首尾 **`3.64s`（1 小节）交叉淡化**，输出 **`72.73s`**（20 小节）。
- **生成 Prompt**：
```text
66 BPM, 4/4 time, emerging from misty E-flat Minor stillness into radiant E-flat Major dawn, 85-second cinematic neoclassical score for the Resurrection Morning at the empty tomb. Begins with hushed solo cello and morning dew acoustic harp harmonics, steadily blossoming into luminous ascending chamber strings, warm orchestral horns, and joyful Kinnor lyre overtones—wonderful, peaceful, victorious without loud fanfare clichés. Strictly instrumental, no vocals, no choir, no synths, no drum kit.
```

### BGM-19 · `pentecost_flame` — 五旬节降临 · 疾风烈焰与初代教会奋兴
- **目标文件**：`/audio-bank/bgm-hd/pentecost_flame.m4a`（*从 `B-32` 拆分高清子轨 2*）
- **覆盖卷章**：徒 1–12（五旬节圣灵降临、圣殿门口神迹、初期耶路撒冷教会与腓利传道）
- **BPM / 调式**：`88 BPM` · `4/4` 拍 · `A Mixolydian`
- **考据古乐器与现代新古典配器**：一世纪犹太会堂十弦琴（*Kinnor*）+ 古铜钹轻快震音 + 羊皮框鼓（*Tof*）稳健行进脉冲，融合现代交响快速灵动的弦乐波浪（*spiccato*）与昂扬木管和声，表现灵风吹动、福音如火传开的蓬勃生机。
- **无缝循环剪切参数**：生成 `82s`；每小节 `2.727s`，截取 `00:02.73`–`01:16.36`（27 小节），首尾 **`2.73s`（1 小节）交叉淡化**，输出 **`70.91s`**（26 小节）。
- **生成 Prompt**：
```text
88 BPM, 4/4 time, A Mixolydian, 80-second vibrant neoclassical chamber orchestral score for Pentecost and the birth of the early church. Energetic flowing string ostinatos and warm soaring cellos intertwine with bright ancient Kinnor harp motifs, subtle bronze cymbal shimmer, and steady hand-struck goatskin frame drum momentum, evoking rushing wind, living flame, and joyful mission. Strictly instrumental, no vocals, no choir, no electronic beats, no modern drums.
```

### BGM-20 · `roman_voyage` — 保罗远航 · 地中海帆影与监狱书信
- **目标文件**：`/audio-bank/bgm-hd/roman_voyage.m4a`
- **覆盖卷章**：徒 13–28（三次宣教旅程、海难赴罗马）；罗马书至犹大书众书信
- **BPM / 调式**：`78 BPM` · `4/4` 拍 · `C Dorian / E♭ Major`
- **考据古乐器与现代新古典配器**：一世纪罗马/爱琴海古里拉琴（*Greco-Roman Lyre*）与乌德琴轻快拨奏 + 羊皮框鼓稳健海浪节奏 + 古木笛远航旋律，结合现代流畅毛毡钢琴分解和弦、大提琴海平线长音与广阔弦乐铺陈。
- **无缝循环剪切参数**：生成 `84s`；每小节 `3.077s`，截取 `00:03.08`–`01:16.92`（24 小节），首尾 **`3.08s`（1 小节）交叉淡化**，输出 **`70.77s`**（23 小节）。
- **生成 Prompt**：
```text
78 BPM, 4/4 time, C Dorian opening toward hopeful E-flat Major horizon, 82-second sweeping cinematic chamber score for Paul's Mediterranean missionary voyages and prison epistles. Propulsive felt piano patterns and Mediterranean Greco-Roman lyre plucks move atop broad horizon cello melodies, subtle woodwind calls, and gentle frame-drum wave motion, balancing seafaring resilience with epistle contemplation. Strictly instrumental, no vocals, no choir, no synths, no modern drum kit.
```

> **【拔摩宝座新天新地增补位 `BGM-20B` · 建议写入独立槽位 `patmos_throne`】**  
> 为不挤占 `roman_voyage`（使徒行传与书信 21 卷主航线）的 20 席编制，同时完整交付提示词需求中的**「拔摩宝座新天新地」**，下面额外附赠第 21 条工程备用母带 **`patmos_throne`**（与 `risen_dawn` / `pentecost_flame` 共同构成 `B-32 risen_apocalypse` 的完整三部曲，可并入 `soundCatalog.ts` 新增键或与 `BGM-01 ~ BGM-20` 一并投产）：

#### 增补母带 · `patmos_throne` — 拔摩宝座与新天新地
- **目标文件**：`/audio-bank/bgm-hd/patmos_throne.m4a`
- **覆盖卷章**：启 1, 4–5（玻璃海与宝座）、启 15、启 21–22（新耶路撒冷圣城降临）
- **BPM / 调式**：`60 BPM` · `4/4` 拍 · `D♭ Lydian`（极度辉煌晶莹的升四度圣洁感）
- **考据古乐器与现代新古典配器**：众多古竖琴（*Kinnor/Nevel*）交叠共鸣 + 圣洁银号（*Hatzotzerot*）天界长音和弦，叠加现代交响全编制超高音区弦乐玻璃泛音（*Harmonics*）、深沉低音管风琴式木管/低音弦共鸣（非教堂电子管风琴，纯声学低音弦与巴松大号融音）及水晶磬铃泛音。
- **无缝循环剪切参数**：生成 `90s`；每小节 `4.000s`，截取 `00:04.00`–`01:24.00`（20 小节），首尾 **`4.00s`（1 小节）交叉淡化**，输出 **`76.00s`**（19 小节）。
- **生成 Prompt**：
```text
60 BPM, 4/4 time, D-flat Lydian, 88-second transcendent cinematic orchestral score for the Throne Room of Revelation, the Sea of Glass, and the New Jerusalem. Shimmering layered ancient harps and high glass-like string harmonics float above monumental warm low brass and contrabass resonances, punctuated by distant radiant silver trumpets in pure fifths. Eternal cosmic peace, dazzling light, crystal clarity. Strictly instrumental, no vocals, no choir, no electronic synths, no drum kit.
```

---

## Part II · 25 条 8–15 秒史诗级神迹 / 十灾 / 战争立体声 SFX（Upgrade SFX-01 ~ SFX-25）

> **设计准则**：所有 SFX 严禁夹带背景配乐（`no music, no score, no melody`）与可辨识语言人声（`no speech, no intelligible words`）；全部采用 **Sub-bass（20–80Hz 地壳/水压物理重感） + Mid（200Hz–4kHz 材质撞击/生物/风火核心叙事纹理） + Tail（4kHz–16kHz 空间空气与长尾残响）** 三层立体声设计，经 FFmpeg 响度标定至 **`-14.0 LUFS`**。

### SFX-01 · `fountains_great_deep` — 大渊泉源裂开与天窗倾泻
- **目标路径**：`/audio-bank/miracles/fountains_great_deep.m4a`
- **精确经文**：创 7:11–12（“大渊的泉源都裂开了，天上的窗户也敞开了”）
- **目标时长**：`12s`
- **声学分层设计**：
  - `Sub-bass`：地壳板块深层断裂沉闷轰鸣（28–60Hz 压迫性持续震颤）。
  - `Mid`：地下亿万吨高压水柱冲破岩层的狂暴喷涌 + 万千雨幕铺天盖地砸落泥石与木板。
  - `Tail`：高空暴雨白噪弥散与无边洪涛的宽广立体声空间混响尾音。
- **生成 Prompt**：
```text
13-second epic realistic foley soundscape, no music. Deep tectonic subterranean bedrock cracking and rumbling sub-bass as massive underground fountains burst upward through fractured earth, immediately joined by colossal rushing water geysers and torrential skyward downpour slamming across stone and timber in wide stereo field, ending in heavy continuous deluge reverb tail. Cinematic realism, no vocals, no instruments.
```

### SFX-02 · `brimstone_fire_rain` — 所多玛硫磺与火从天降
- **目标路径**：`/audio-bank/miracles/brimstone_fire_rain.m4a`
- **精确经文**：创 19:24–25（“耶和华将硫磺与火从天上……降与所多玛和蛾摩拉”）
- **目标时长**：`11s`
- **声学分层设计**：
  - `Sub-bass`：大气撕裂低频呼啸俯冲与多次地面焦岩引爆闷响。
  - `Mid`：灼热硫磺石块密集坠落破空尖啸 + 干泥砖城垣被烈焰吞噬爆裂的噼啪烈响。
  - `Tail`：滚烫热浪上升气旋声与焦烟弥漫的干燥沙漠回声尾韵。
- **生成 Prompt**：
```text
12-second catastrophic realistic sound effect, no music. High-altitude whistling projectiles screaming down through dry desert sky, erupting into multiple roaring volcanic brimstone fireballs, crackling molten rock impacts, and shattering mudbrick walls, settling into intense superheated furnace wind and sizzling ash tails. Wide stereo depth, no human voices, no musical tones.
```

### SFX-03 · `plague_01_blood_nile` — 第一灾：尼罗河水变血粘稠暗涌
- **目标路径**：`/audio-bank/plagues/plague_01_blood_nile.m4a`
- **精确经文**：出 7:17–25（“河里的水都变作血了。河里的鱼死了，河也腥臭了”）
- **目标时长**：`12s`
- **声学分层设计**：
  - `Sub-bass`：木杖击打水面的一记沉重低频共振脉冲，随之河床水体密度骤增变沉。
  - `Mid`：清澈流水质感转化为浓稠沉重液体（高黏度暗涌翻滚）+ 短促混乱的群鱼水面拍打挣扎声，随即逐一停息。
  - `Tail`：河岸芦苇风中死寂回荡的缓慢沉闷水波残响。
- **生成 Prompt**：
```text
12-second eerie realistic nature foley, no music. A wooden staff strikes river water with a deep resonant ripple, transforming the clear flowing Nile current into heavy, thick, viscous sloshing fluid, accompanied by frantic fish splashing on the surface that gradually fades into ominous stagnant silence along dry riverbanks. Detailed stereo texture, no vocals, no musical drones.
```

### SFX-04 · `plague_07_hail_fire` — 第七灾：埃及冰雹与火相杂轰击
- **目标路径**：`/audio-bank/plagues/plague_07_hail_fire.m4a`
- **精确经文**：出 9:22–26（“于是耶和华打雷下雹，有火闪到地上……雹与火搀杂”）
- **目标时长**：`14s`
- **声学分层设计**：
  - `Sub-bass`：云层撕裂级干脆惊雷重击与大地连环震动。
  - `Mid`：拳头大小硬冰雹密集砸击古埃及石阶、田地与折断亚麻树枝的爆裂碎响，穿插火焰贴地奔走呼啸的灼热爆鸣。
  - `Tail`：旷野冰雷交加的宏大云海回荡，尾段渐远留出歌珊地安静边缘感。
- **生成 Prompt**：
```text
14-second overwhelming natural disaster sound effect, no music. Massive cracking thunderclaps shake the sky as dense, heavy ice hailstones violently pelt limestone ground, snap dry trees, and shatter on impact, intertwined with the fierce whooshing roar and hiss of lightning-fire running swiftly along the earth. Expansive stereo storm ambience, no human screams, no music.
```

### SFX-05 · `plague_08_locust_wind` — 第八灾：东风刮来遮天蝗虫振翅潮
- **目标路径**：`/audio-bank/plagues/plague_08_locust_wind.m4a`
- **精确经文**：出 10:12–19（“耶和华使东风刮在埃及地上……蝗虫上来，落在埃及的四境”）
- **目标时长**：`13s`
- **声学分层设计**：
  - `Sub-bass`：灼热强东风由远及近掀起的低沉风压浪潮（40–90Hz 空气涌动）。
  - `Mid`：数百万蝗虫铺天盖地掠过头顶的厚重翅膜高频沙沙共振潮 + 铺满田间时密集细碎的枝叶啃噬脆响。
  - `Tail`：蝗群过境后如黑色云墙远去的持续干风振翅尾音。
- **生成 Prompt**：
```text
13-second swarming insect and wind foley, no music. A fierce dry east wind sweeps across open plains, carrying an approaching colossal cloud of millions of locusts—dense, papery, fluttering wing buzz filling the entire stereo panorama from left to right—followed by thousands of insects landing and crisp, dry chewing across leaves and crops. Hyper-detailed organic realism, no vocals, no synths.
```

### SFX-06 · `plague_09_darkness_void` — 第九灾：三天可摸得着的浓黑窒息感
- **目标路径**：`/audio-bank/plagues/plague_09_darkness_void.m4a`
- **精确经文**：出 10:21–29（“埃及遍地就乌黑了三天……这黑暗似乎摸得着”）
- **目标时长**：`11s`
- **声学分层设计**：
  - `Sub-bass`：极低频（25–45Hz）缓慢下潜、如厚重石门闭合般的空气吸空气压感。
  - `Mid`：一切白天鸟雀风沙声瞬间被浓重黑雾吞噬吸音（模拟极高吸声系数下的密闭室听感），偶有微弱火折擦划试图点火却被湿重黑夜压灭的短促熄灭声。
  - `Tail`：深沉如地底石室般的零反射死寂黑夜余韵。
- **生成 Prompt**：
```text
11-second atmospheric sensory sound design, no music. Sudden oppressive drop in air pressure and deep sub-bass vacuum absorption as palpable, thick darkness descends like a heavy curtain, swallowing all outdoor desert sound into an eerie muffled void, punctuated by a tiny faint flint spark failing to catch light in dead, motionless air. Pure acoustic tension, no vocals, no sci-fi synths.
```

### SFX-07 · `plague_10_passover_wail` — 第十灾：逾越之夜门楣血迹与半夜远景哀号
- **目标路径**：`/audio-bank/plagues/plague_10_passover_wail.m4a`
- **精确经文**：出 11:4–7；12:21–33（“约到半夜……埃及遍地有大哀号”）
- **目标时长**：`14s`
- **声学分层设计**：
  - `Sub-bass`：深夜死寂冷风拂过泥砖窄巷的低频空洞共鸣。
  - `Mid`：前 4 秒仅听见牛膝草轻刷门楣木框与室内守夜炭火细微噼啪；第 5 秒起从极远景埃及城邑四面八方涌起去词化（Wordless）、非台词的集体悲怆低吟与哭号浪潮（严禁清晰字词或近景尖叫）。
  - `Tail`：哭声隔着厚重石墙在夜空中久久回荡不散的苍凉长尾音。
- **生成 Prompt**：
```text
14-second solemn historical night soundscape, no music. Opens quietly with a damp hyssop brush sweeping gently across dry wooden doorframes and faint indoor hearth embers in dead midnight air; after four seconds, a vast, distant, wordless wave of ancient mourning and weeping rises softly from faraway mudbrick Egyptian streets across the night breeze—no intelligible words, no close-up screams, deeply tragic distant crowd lament fading into cold night echo.
```

### SFX-08 · `sea_parting_walls` — 红海分开：通宵大东风与东西水墙轰立
- **目标路径**：`/audio-bank/miracles/sea_parting_walls.m4a`
- **精确经文**：出 14:21–28（“耶和华便用大东风，使海水一夜退去，水便分开……水在他们的左右作了墙垣”）
- **目标时长**：`15s`
- **声学分层设计**：
  - `Sub-bass`：亿万吨海床水体被撕裂推向两侧的惊天超低频水压轰鸣（30–70Hz 立体声向左右极翼推开）。
  - `Mid`：强悍东风啸声劈开浪峰，海水如两堵晶莹厚重的直立水墙在左右声道轰隆凝立、内部暗流翻腾，中央通道迅速显出湿润海沙与碎贝壳干涸嘶鸣。
  - `Tail`：左右两翼水墙稳定悬峙的低沉水柱共鸣与中央海风穿行长廊尾音。
- **生成 Prompt**：
```text
15-second awe-inspiring epic miracle sound effect, no music. A roaring east wind tears straight down across the sea, violently splitting millions of tons of ocean water outward to the far left and far right stereo channels. Massive churning walls of water rise and hold upright on both flanks with deep sub-bass hydraulic rumble, while wet seabed sand and shells hiss dry down the center corridor. Monumental stereo separation, no vocals, no instruments.
```

### SFX-09 · `chariot_mire_break` — 战车陷泥脱轮：红海/基顺河战车溃败
- **目标路径**：`/audio-bank/battle/chariot_mire_break.m4a`
- **精确经文**：出 14:24–25（“又使他们的车轮脱落，难以行走”）；士 4:15
- **目标时长**：`10s`
- **声学分层设计**：
  - `Sub-bass`：战马惊嘶与沉重木制战车在深泥浆中骤然减速顿挫的低频闷撞。
  - `Mid`：包铜轮辐在厚泥中打滑绞泥声 + 橡木车轴承受极限扭力后“咔嚓”断裂飞脱、车身倾覆砸入泥水与甲胄散落闷响。
  - `Tail`：远景马匹涉水嘶鸣与车轮在泥泞中空转打滑的残余水声。
- **生成 Prompt**：
```text
10-second historical battle foley, no music. Galloping horses pulling wooden bronze-rimmed war chariots suddenly bog down in thick wet mud, followed by straining timber creaks, violent oak axle snapping, bronze wheel detachment clattering, and heavy chariot frame crashing sideways into shallow churning water. Crisp visceral realism, no human shouts, no musical score.
```

### SFX-10 · `rock_struck_gush` — 杖击磐石裂开与活水涌成江河
- **目标路径**：`/audio-bank/miracles/rock_struck_gush.m4a`
- **精确经文**：出 17:6；民 20:11（“用杖击打磐石两下，就有许多水流出来”）
- **目标时长**：`11s`
- **声学分层设计**：
  - `Sub-bass`：干脆的木杖敲击花岗岩山壁后，岩层深处骤然响起的沉厚劈裂震动。
  - `Mid`：花岗岩干裂缝隙扩开脆响 → 压抑千年的清冽地下激流轰然喷涌、冲刷干燥石灰岩沟壑汇成奔腾溪瀑。
  - `Tail`：清凉活水在干涸旷野石谷间奔流激荡的明亮立体声水雾混响。
- **生成 Prompt**：
```text
11-second vivid biblical miracle foley, no music. A dry wooden shepherd's staff strikes solid desert granite twice, triggering a deep internal rock fissure crack followed instantaneously by a powerful pressurized gush of crystal-clear cold water bursting out of the stone face and cascading down dry desert boulders into a rushing canyon stream. Pure organic stone and water detail, no voices, no music.
```

### SFX-11 · `earth_split_korah` — 大地裂口吞没可拉一党
- **目标路径**：`/audio-bank/miracles/earth_split_korah.m4a`
- **精确经文**：民 16:31–34（“他们脚下的地就开了口，把他们和他们的家眷……都吞下去”）
- **目标时长**：`12s`
- **声学分层设计**：
  - `Sub-bass`：极度震撼的地壳断裂深井低频（22–50Hz 持续下坠滑落感）。
  - `Mid`：干硬沙漠岩土骤然撕裂崩塌、帐棚木桩扯断与大量砂砾巨石滚入无底深渊的连续坠落撞击声（不加入惨叫以守住克制红线）。
  - `Tail`：地缝重新合拢时的低沉大地钝响与上方旷野瞬间归于静默的尘埃落定感。
- **生成 Prompt**：
```text
12-second geological catastrophe foley, no music. Sudden violent desert ground rupture with terrifying sub-bass earth-splitting rumble, dry limestone strata tearing apart, tent stakes snapping, and cascading sand and boulders plunging deep into an abyss, culminating in a heavy muffled subterranean thud as the earth closes back over in dusty stillness. No screams, no voices, no music.
```

### SFX-12 · `jericho_wall_collapse` — 耶利哥七日绕城吹角与石墙低频塌陷
- **目标路径**：`/audio-bank/battle/jericho_wall_collapse.m4a`
- **精确经文**：书 6:20（“百姓呼喊，祭司也吹角……城墙就塌陷”）
- **目标时长**：`14s`
- **声学分层设计**：
  - `Sub-bass`：厚重古城石基产生低频共振抖动，随后整段巨型夯土砖石城墙轰然原地塌陷的震撼重低音冲击波。
  - `Mid`：第 1–4 秒由远山多支公羊角号（*Shofar*）齐鸣叠加远景众民无词低沉齐吼拉满张力；第 5 秒城墙中段石块挤压碎裂、木梁折断与干泥砖崩解倾泻。
  - `Tail`：长达 4 秒的巨型烟尘翻滚弥漫与碎石滚落残余回声。
- **生成 Prompt**：
```text
14-second epic siege miracle soundscape, no music. Opens with resonant ancient ram's horn Shofar blasts joined by a massive distant wordless crowd shout; immediately an immense stone and mudbrick city fortress wall shudders, fractures with cracking mortar and snapping cedar beams, and collapses straight downward in a colossal sub-bass avalanche of falling boulders and billowing dust clouds. Cinematic wide stereo, no intelligible speech, no musical score.
```

### SFX-13 · `gideon_jars_torches` — 基甸三百勇士吹角碎瓶亮火把
- **目标路径**：`/audio-bank/battle/gideon_jars_torches.m4a`
- **精确经文**：士 7:19–21（“三百人就吹角，打破手中的瓶，左手拿着火把”）
- **目标时长**：`10s`
- **声学分层设计**：
  - `Sub-bass`：深夜山谷四周山坡同时响起的低频震慑回声与空谷气压爆破。
  - `Mid`：四面八方陡然齐鸣的急促羊角警号（*Teruah*）与三百只厚陶土水瓶几乎同步摔碎的清脆密集陶片炸裂声，紧接火把猛烈甩开迎风呼啸燃起的大焰浪。
  - `Tail`：耶斯列山谷夜间岩石四壁层层反射的陶碎与角号交织残响。
- **生成 Prompt**：
```text
10-second dramatic night ambush foley, no music. From surrounding dark hillsides in wide stereo, urgent ram's horn Shofar blasts erupt simultaneously with the shattering crash of hundreds of terracotta clay jars breaking on rocks, immediately followed by the fierce whoosh of hundreds of oil torches flaring brightly in the night wind. Crisp valley echo tails, no spoken battle cries, no music.
```

### SFX-14 · `sling_whirl_stone` — 大卫机弦甩石破空击额与巨人倒地
- **目标路径**：`/audio-bank/battle/sling_whirl_stone.m4a`
- **精确经文**：撒上 17:48–50（“大卫用手从囊中掏出一块石子来，用机弦甩去，打中非利士人的额”）
- **目标时长**：`9s`
- **声学分层设计**：
  - `Sub-bass`：沉重全副铜甲巨人如巨木般面朝前扑倒砸入以拉谷泥石地的实心低频重撞。
  - `Mid`：羊毛编织机弦高速旋转 4 圈的呼啸离心风声 → 放绳瞬间的鞭响破空高速弹道音 → 光滑溪石沉实击碎额骨的一记干脆闷响 → 停顿半秒后铜盔铠甲与巨枪砸地铿锵乱响。
  - `Tail`：山谷两翼阵前屏息静默中的铠甲余震尾音。
- **生成 Prompt**：
```text
9-second surgical realistic combat foley, no music. A woven shepherd's sling whips rapidly in tightening circular whooshes, snaps taut as a smooth river stone launches screaming through the air, strikes with a blunt decisive impact thud, followed after a breathless beat by the heavy crash of a massive bronze-armored warrior collapsing face-first onto rocky ground with clattering spear and scale armor. No voices, no music.
```

### SFX-15 · `fire_from_heaven` — 迦密山天火降下烧尽燔祭与十二桶沟水
- **目标路径**：`/audio-bank/miracles/fire_from_heaven.m4a`
- **精确经文**：王上 18:36–39（“于是耶和华降下火来，烧尽燔祭、木柴、石头、尘土，又烧干沟里的水”）
- **目标时长**：`12s`
- **声学分层设计**：
  - `Sub-bass`：天火从高空垂直轰落迦密山巅石坛的巨大真空冲击波（30–80Hz 下砸轰鸣）。
  - `Mid`：烈焰瞬间吞没浸透十二桶水的木柴与石灰岩，爆发出极高能量的烈火咆哮与石沟积水被瞬间高温汽化发出的猛烈蒸汽嘶鸣爆响（*Steam flash*）。
  - `Tail`：火焰归敛后焦石在山风中发出炽热噼啪冷却声与山巅海风回响。
- **生成 Prompt**：
```text
12-second monumental supernatural fire foley, no music. A blinding column of celestial fire plunges vertically from open sky onto a soaked stone altar on Mount Carmel, igniting an explosive plasma-like roar of consuming flame and a violent hiss of trench water flash-boiling instantly into thick steam while limestone cracks under extreme heat, settling into cooling embers and high mountain wind. No vocals, no music.
```

### SFX-16 · `horeb_still_small_voice` — 何烈山四段递进：烈风 → 地震 → 烈火 → 微小安静声音
- **目标路径**：`/audio-bank/miracles/horeb_still_small_voice.m4a`
- **精确经文**：王上 19:11–13（“大风……风后地震……地震后有火……火后有微小的声音”）
- **目标时长**：`15s`（**四段精确时间轴设计**）
- **声学分层设计**：
  - `0.0s–3.5s`（烈风崩山碎石）：西奈花岗岩峰峦呼啸猛风，撕裂风化岩石滚落声；
  - `3.5s–7.0s`（地震）：深层地底剧烈摇撼闷震与洞口石壁颤动碎砂落灰；
  - `7.0s–10.5s`（烈火）：炙热火墙呼啸掠过洞外石崖随即迅速熄去；
  - `10.5s–15.0s`（微小安静声音）：**一切轰鸣骤然归零后的极度澄澈真空感**，仅剩洞口外一缕极其温柔纯净的微风拂过耳畔与极其微妙的空灵自然空气泛音（绝无人工说话声）。
- **生成 Prompt**：
```text
15-second four-stage progressive biblical sound design at Mount Horeb cave, no music, no speech. Stage 1 (0-3.5s): ferocious mountain wind tearing down granite cliffs and loosening rocks. Stage 2 (3.5-7s): deep subterranean earthquake shaking stone cavern walls. Stage 3 (7-10.5s): fierce roaring wildfire sweeping past the cave mouth then abruptly subsiding. Stage 4 (10.5-15s): profound sudden quietude leaving only an ultra-gentle, pure whisper of still morning breeze and delicate airy stillness. No vocals, no instruments.
```

### SFX-17 · `whirlwind_chariot_fire` — 以利亚火马火车与旋风升天
- **目标路径**：`/audio-bank/miracles/whirlwind_chariot_fire.m4a`
- **精确经文**：王下 2:11–12（“忽然有火车火马将二人隔开，以利亚就乘旋风升天去了”）
- **目标时长**：`12s`
- **声学分层设计**：
  - `Sub-bass`：约旦河东荒原平地突然卷起柱状高速气旋的低频旋转涡流轰鸣。
  - `Mid`：烈焰组成的奔马蹄声与火轮风驰掠过地面（真实火浪呼啸 + 虚实相间的远景战车疾驰金属质感），将二人隔开后直冲云霄。
  - `Tail`：旋风螺旋拔高至高空后音量呈多普勒衰减消失，地面唯余约旦河轻风与一件外衣落地的轻微织物拍地声。
- **生成 Prompt**：
```text
12-second cinematic miraculous ascent soundscape, no music. A sudden towering whirlwind vortex forms across desert scrub, filled with surging roaring flames and the thundering pulse of fiery horses and blazing chariot wheels sweeping past in a sweeping stereo arc, spiraling rapidly upward into high altitude until vanishing into calm sky, leaving only quiet riverbank wind and a wool mantle falling softly onto dry dust. No voices, no music.
```

### SFX-18 · `isaiah_altar_live_coal` — 赛 6 圣殿门槛震动、烟云充满与火剪取炭
- **目标路径**：`/audio-bank/miracles/isaiah_altar_live_coal.m4a`
- **精确经文**：赛 6:1–7（“因呼喊者的声音，门槛的根基震动，殿充满了烟云……手里拿着红炭，是用火剪从坛上取下来的”）
- **目标时长**：`11s`
- **声学分层设计**：
  - `Sub-bass`：耶路撒冷圣殿巨大石门槛与地基在天上敬拜声威下发出的低沉共鸣颤动（28–60Hz 庄严低震）。
  - `Mid`：至圣所厚重香云汹涌充盈石殿的温暖气流声 + 铜火剪轻脆夹取炽热香坛红炭的细微清响与一瞬间轻微的洁净灼热嘶鸣。
  - `Tail`：高大石头殿宇内长达 4 秒的宏阔神圣残响尾音。
- **生成 Prompt**：
```text
11-second sacred architectural miracle foley inside Solomon's stone temple, no music. Heavy carved limestone doorposts and thresholds tremble with deep resonant sub-bass vibration as billowing clouds of thick fragrant altar smoke surge through vast stone halls, followed by the delicate metallic clink of bronze altar tongs lifting a glowing live ember with a brief, purifying sizzle fading into grand temple reverb. No voices, no choir, no music.
```

### SFX-19 · `ezekiel_dry_bones_rattle` — 结 37 平原枯骨格格相撞、生筋长肉与大军站立
- **目标路径**：`/audio-bank/miracles/ezekiel_dry_bones_rattle.m4a`
- **精确经文**：结 37:7–10（“忽然有响声，有地震，骨与骨互相联络……气息就进入骸骨，骸骨便活了，并且站起来，成为极大的军队”）
- **目标时长**：`15s`
- **声学分层设计**：
  - `Sub-bass`：平原龟裂沙土传来的沉稳震动，收尾化为千万人同时站立踏地的沉实大地重感。
  - `Mid`：数以万计干燥枯骨在沙地上滚动碰撞发出的清脆“格格”木石质感敲击声（从近景几具延伸到遍布整个宽广立体声平原）→ 软组织附着牵拉的有机微声 → 四方强劲气流（*Ruach* 灵风）涌入平原。
  - `Tail`：四方圣风盘旋过寂静旷野，千万重整肃身躯在尘埃微落中站立的庄严空间屏息感。
- **生成 Prompt**：
```text
15-second dramatic multi-layered foley progression across a vast desert valley, no music. Begins with subtle dry earth shaking as thousands of sun-bleached dry bones rattle, clatter, and snap precisely together across wide stereo sand, growing into organic fibrous rustling and a mighty four-winds gust rushing into the valley, culminating in the heavy, unified muffled thud of an immense silent army rising to its feet. No voices, no groans, no music.
```

### SFX-20 · `pig_herd_rush` — 格拉森约两千头猪群闯下山崖投海
- **目标路径**：`/audio-bank/creatures/pig_herd_rush.m4a`
- **精确经文**：可 5:11–13；太 8:30–32（“那群猪闯下山崖，投在海里，淹死了。猪的数目约有二千”）
- **目标时长**：`11s`
- **声学分层设计**：
  - `Sub-bass`：两千头猪群狂奔踏动碎石山坡引起的持续滚石低频轰响。
  - `Mid`：山坡群猪嘶鸣躁动与碎石灰岩哗啦滑落 → 自陡峭悬崖成片落水掀起的连绵密集巨型水花砸击（加利利湖水深重坠击，非泳池浅水声）。
  - `Tail`：湖面剧烈翻腾浪涌在数秒内渐渐平息，回归加利利东岸山崖下的空旷湖波声。
- **生成 Prompt**：
```text
11-second realistic wildlife stampede foley by a rocky lakeside cliff, no music. A massive herd of swine rushes frantically down loose limestone scree with panicked grunts, tumbling hooves, and sliding gravel, erupting into continuous overlapping heavy splashes as hundreds plunge off the steep bluff into deep Lake Galilee waters below, gradually subsiding into gentle waves lapping the rocky shore. Authentic field recording realism, no music.
```

### SFX-21 · `tomb_stone_roll_open` — 拉撒路墓/主复活墓前巨石滚开
- **目标路径**：`/audio-bank/foley/tomb_stone_roll_open.m4a`
- **精确经文**：约 11:38–44（“他们就把石头挪开”）；太 28:2（“把石头滚开，坐在上面”）
- **目标时长**：`10s`
- **声学分层设计**：
  - `Sub-bass`：数吨重圆盘形石灰岩石门克服静摩擦瞬间的沉重石槽低频碾压震动（35–80Hz）。
  - `Mid`：粗糙石磨石缘沿着倾斜石槽一寸寸滚动摩擦、碾碎碎石的厚重岩石刮擦声，石门到达槽底“咚”一声落定，同时洞内数日封闭的冰凉空气向外泄出产生轻微石窟空腔共振变化。
  - `Tail`：石门敞开后洞窟内部深邃空旷的滴水空间混响自然展开。
- **生成 Prompt**：
```text
10-second heavy stone architectural foley, no music. A massive multi-ton circular limestone tomb door breaks static friction with a deep subterranean crunch, grinding slowly and heavily along a carved rock track while crushing small pebbles, finally settling into its end groove with a solid thud as cold cavernous tomb air exhales outward into quiet morning air. Tactile limestone realism, no vocals, no music.
```

### SFX-22 · `temple_veil_torn_quake` — 圣殿重幔从上到下裂为两半与地大震动
- **目标路径**：`/audio-bank/foley/temple_veil_torn_quake.m4a`
- **精确经文**：太 27:51；可 15:38；路 23:45（“忽然，殿里的幔子从上到下裂为两半，地也震动，磐石也崩裂”）
- **目标时长**：`13s`
- **声学分层设计**：
  - `Sub-bass`：高大石殿地板与地基传来的突发垂直地震闷震，伴随犹太地岩石层撕裂崩断重音。
  - `Mid`：核心标志声效——一幅近二十米高、厚达手掌宽度（蓝色紫色朱红色细麻织成）的重型圣殿幔子，从顶部横梁骤然发出极沉重、绷紧织物纤维高速向下撕裂的“嘶啦——轰”撕扯巨响，紧接两半厚帘落地拍打石地。
  - `Tail`：高大石柱圣殿内岩石碎落回声与庄严沉寂的漫长石室残响。
- **生成 Prompt**：
```text
13-second dramatic monumental foley inside a vast stone sanctuary, no music. High above in cavernous space, an immensely thick, heavy woven linen temple curtain rips violently downward from ceiling to floor with taut tearing fibers and rushing air, immediately joined by a deep ground-shaking earthquake, cracking bedrock strata, and falling limestone fragments echoing solemnly down monumental stone colonnades. No voices, no music.
```

### SFX-23 · `pentecost_rushing_wind` — 五旬节大风吹过充满所坐的屋子
- **目标路径**：`/audio-bank/foley/pentecost_rushing_wind.m4a`
- **精确经文**：徒 2:1–4（“忽然，从天上有响声下来，好像一阵大风吹过，充满了他们所坐的屋子”）
- **目标时长**：`11s`
- **声学分层设计**：
  - `Sub-bass`：高空天际垂直灌入耶路撒冷楼房院落的极宽广气流压迫低频（35–90Hz 立体声环绕包裹感）。
  - `Mid`：并非屋外狂风刮窗，而是猛烈且神圣洁净的“垂直风柱”直接充盈石屋四壁、木椽微颤、桌布衣角急拂；中后段极细微融入数道纯粹柔和的火焰燃起呼啸声（火舌如焰分落各人头上，零炙烤爆裂感）。
  - `Tail`：风势柔和盘旋定格于屋内的饱满温暖空气共鸣，为接下来讲说方言留出通透底噪场。
- **生成 Prompt**：
```text
11-second miraculous atmospheric sound design, no music. Starting from quiet indoor Jerusalem stone-room stillness, a sudden mighty rushing wind descends straight from the sky overhead, swirling powerfully to fill every corner of the chamber—rustling wooden rafters and linen robes in rich immersive stereo—followed by soft warm whooshes of pure hovering tongues of flame without harsh burning crackle. No voices, no choir, no music.
```

### SFX-24 · `anchors_millstone_plunge` — 徒 27 海难断舵抛四锚与启 18 大磨石投海
- **目标路径**：`/audio-bank/foley/anchors_millstone_plunge.m4a`
- **精确经文**：徒 27:27–44（黑夜听见水深浅、从船尾抛下四个锚、砍断锚缆松开舵绳搁浅碎板）；启 18:21
- **目标时长**：`13s`
- **声学分层设计**：
  - `Sub-bass`：地中海狂涛拍击罗马大运粮船底板的沉闷水墙撞击与巨型铁锚/磨石沉入深海的深水轰响。
  - `Mid`：剧烈绷紧的粗糙麻绳滑过木绞盘吱嘎声 → 连续四声重铁锚沉重砸落海水扑通巨响 → 大船船头死死卡进浅滩沙洲、船尾被巨浪拍击橡木龙骨“咔嚓”碎裂进水。
  - `Tail`：木板碎裂漂浮于浪涌间的激荡水花与夜海风暴余音。
- **生成 Prompt**：
```text
13-second dramatic maritime shipwreck foley, no music. Amid howling night gale and crashing Mediterranean swells against a massive wooden grain ship, taut hemp anchor ropes groan across timber capstans before four heavy iron anchors plunge successively into churning dark sea, followed by the shuddering crunch of a ship's bow grounding hard on a sandbar and oak stern planks splintering under pounding surf. Pure maritime realism, no shouts, no music.
```

### SFX-25 · `seventh_seal_hush` — 启 8:1 第七印揭开：半小时绝对真空寂静前的天庭屏息
- **目标路径**：`/audio-bank/miracles/seventh_seal_hush.m4a`（*新增前置过渡轨，紧接 `silence: true`*）
- **精确经文**：启 8:1（“羔羊揭开第七印的时候，天上寂静约有二刻”）
- **目标时长**：`10s`（末端 2.5 秒自动平滑衰减至 `-inf dB` 绝对数字零电平，衔接引擎 `silence: true`）
- **声学分层设计**：
  - `Sub-bass`：如同宇宙万象与玻璃海天庭一切声响同时被一枚极其庞大柔和的引力开关“轻按暂停”时的缓降超低频回抽感（Reverse air swell → Zero）。
  - `Mid`：仅保留 2 秒微弱的羊皮书卷第七道火漆印泥崩裂微响，随后极远景如潮汐般的所有天界空气声快速抽离、收拢成一个针尖般的纯净透明高频泛音尾迹。
  - `Tail`：最后 `3.0s` 彻底消融为毫无底噪、连空气流动都停止的宇宙级真空绝对寂静。
- **生成 Prompt**：
```text
10-second ultra-minimalist cosmic transition sound design, no music, no speech. Opens with a tiny delicate crack of a wax seal breaking on parchment, followed by a vast, breathless inhalation of cosmic air as all distant ambient resonance in an immense heavenly hall smoothly draws inward and dissolves into pure, pin-drop, absolute zero-noise silence by the 7-second mark, leaving the final 3 seconds completely silent. Profound reverent awe, no synths, no vocals.
```

---

## Part III · 后期 FFmpeg 批处理标准命令与验收流水线

本机已确认安装 `/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg`（支持高精度两遍 `loudnorm`、标准 `aac` 与 `faststart` 封装）。生成自 Lyria / ElevenLabs / Suno 的原始 `.wav` 或 `.mp3` 放入临时工作目录后，按以下三套标准化命令直接落盘生产。

### 1. 规格总表与体积预算

| 资产类型 | 目标采样 / 声道 | 目标响度（Two-Pass） | 峰值上限 | 目标比特率 | 单文件预计体积 | 输出目录 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Part I · 20 首 HD BGM** | `44100 Hz` / Stereo | **`-18.0 LUFS`** (`LRA 8`) | `-1.5 dBTP` | **`72–80 kbps` AAC**（低带宽兜底 `56 kbps`） | `~550–720 KB`（70s） | `public/audio-bank/bgm-hd/` |
| **Part II · 25 条史诗 SFX** | `44100 Hz` / Stereo | **`-14.0 LUFS`** (`LRA 11`) | `-1.0 dBTP` | **`80–96 kbps` AAC** | `~105–170 KB`（12s） | `public/audio-bank/{plagues,miracles,battle,foley,creatures}/` |

> **为什么 BGM 用 `-18 LUFS` 而 SFX 用 `-14 LUFS`？**  
> 在 `src/audio/worldSoundscapeEngine.ts` 中，AskBible 真人经文朗读通常位于 `-16 ~ -14 LUFS`；BGM 压低至 `-18 LUFS` 配合代码侧 Ducking，可避免反复抽吸感且不抢人声；而独立触发的 8–15s 史诗神迹（`One-Shot Cue`）定在 `-14 LUFS` 则能保留红海裂开、雷火、地震瞬态的电影级动态对比。

---

### 2. BGM 批处理脚本：小节精准裁剪 + 首尾交叉淡化无缝循环 + 两遍 `-18 LUFS` 标准化

以下脚本 `scripts/master-bgm-hd.sh` 读取原始 AI 生成音频，按每首的 `START_SEC`、`BODY_SEC`（含交叉淡化前的有效主体长度）与 `XFADE_SEC` 执行：**提取小节片段 → `acrossfade` 等长三角交叉淡化闭环 → 两次扫描 `loudnorm=-18` → 导出 `44.1kHz 72kbps AAC .m4a`（含 `-movflags +faststart`）**。

> **交叉淡化数学原理**：若你想保留 `L` 秒完整小节循环（例如 18 小节 = `72.0s`），且首尾交叉淡化时长为 `F` 秒（例如 1 小节 = `4.0s`），则需从母带截取总长 `L + F` 秒（`76.0s`）：将末尾 `F` 秒平滑淡入并重叠混合到开头 `F` 秒之上，最终精确得到 `L` 秒（`72.0s`）**首尾相位与和声 100% 连贯、且总时长恰好为整小节数**的无缝循环母带！

```bash
#!/usr/bin/env bash
set -euo pipefail

FFMPEG="${FFMPEG:-/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg}"
FFPROBE="${FFPROBE:-/opt/homebrew/opt/ffmpeg-full/bin/ffprobe}"

# 用法: master_bgm <input_raw> <out_id> <start_sec> <target_loop_sec> <xfade_sec> [bitrate]
master_bgm() {
  local in_file="$1"
  local id="$2"
  local ss="$3"
  local loop_dur="$4"
  local xfade="$5"
  local bitrate="${6:-72k}"

  local out_dir="public/audio-bank/bgm-hd"
  local tmp_dir="/tmp/seebible_audio_master"
  mkdir -p "$out_dir" "$tmp_dir"

  local slice_dur
  slice_dur=$(awk "BEGIN { printf \"%.4f\", $loop_dur + $xfade }")
  local tail_start="$loop_dur"

  local looped_wav="$tmp_dir/${id}_looped.wav"
  local out_m4a="$out_dir/${id}.m4a"

  # Step 1: 截取 [ss, ss + loop_dur + xfade]，使尾部 tail 淡出、头部 b_head 淡入完成三角交叉淡化
  "$FFMPEG" -y -hide_banner -loglevel error \
    -ss "$ss" -t "$slice_dur" -i "$in_file" \
    -filter_complex "\
      [0:a]aresample=44100,aformat=channel_layouts=stereo,asplit=2[head_raw][body_raw]; \
      [head_raw]atrim=start=${tail_start}:duration=${xfade},asetpts=PTS-STARTPTS[tail]; \
      [body_raw]atrim=start=0:duration=${loop_dur},asetpts=PTS-STARTPTS[body]; \
      [body]asplit=2[b_start][b_rest]; \
      [b_start]atrim=start=0:duration=${xfade},asetpts=PTS-STARTPTS[b_head]; \
      [b_rest]atrim=start=${xfade},asetpts=PTS-STARTPTS[b_tail]; \
      [tail][b_head]acrossfade=d=${xfade}:c1=tri:c2=tri[seamless_head]; \
      [seamless_head][b_tail]concat=n=2:v=0:a=1[out]" \
    -map "[out]" -c:a pcm_f32le "$looped_wav"

  # Step 2: Two-Pass 测量真实响度参数 (-18 LUFS / -1.5 dBTP)
  local stats_json
  stats_json=$("$FFMPEG" -hide_banner -i "$looped_wav" \
    -af "loudnorm=I=-18:TP=-1.5:LRA=8:print_format=json" \
    -f null - 2>&1 | awk '/\{/,/\}/')

  local mi mtp mlra mthresh offset
  mi=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['input_i'])")
  mtp=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['input_tp'])")
  mlra=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['input_lra'])")
  mthresh=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['input_thresh'])")
  offset=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['target_offset'])")

  # Step 3: 线性响度应用 + 44.1kHz 立体声 AAC 编码 + faststart
  "$FFMPEG" -y -hide_banner -loglevel error \
    -i "$looped_wav" \
    -af "loudnorm=I=-18:TP=-1.5:LRA=8:measured_I=${mi}:measured_TP=${mtp}:measured_LRA=${mlra}:measured_thresh=${mthresh}:offset=${offset}:linear=true" \
    -ar 44100 -ac 2 -c:a aac -b:a "$bitrate" -movflags +faststart \
    "$out_m4a"

  rm -f "$looped_wav"
  echo "OK BGM: $out_m4a"
}

# 示例调用（对应 BGM-01 eden: ss=4.0s, loop=72.0s, xfade=4.0s, 72kbps）
# master_bgm "raw/eden_lyria.wav" "eden" 4.0 72.0 4.0 72k
```

> **相位闭环验证**：`acrossfade` 中 `[tail]`（末尾 `xfade` 秒）平滑淡出、`[b_head]`（开头 `xfade` 秒）平滑淡入，合成长为 `xfade` 秒的 `[seamless_head]` 再接 `[b_tail]`，最终精确输出 `loop_dur` 秒；当播放器从 `[b_tail]` 末尾回跳到 `t=0` 时，正好无缝接续原始录音同一相位与和声。

---

### 3. 史诗 SFX 批处理脚本：极速高通去 DC + 首尾微淡化 + 两遍 `-14 LUFS` 标准化

以下脚本 `scripts/master-sfx-hd.sh` 处理 `SFX-01 ~ SFX-25`（保留 `20Hz` 超低频震撼同时切除 `18Hz` 以下无效次声波直流偏移，避免手机扬声器破音；起音 `15ms` 极短防爆音淡入；结尾依据需求保留 `1.2s–2.5s` 自然淡出；输出 `80–96kbps AAC .m4a`）。

```bash
#!/usr/bin/env bash
set -euo pipefail

FFMPEG="${FFMPEG:-/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg}"

# 用法: master_sfx <input_raw> <target_rel_path> <ss> <duration> [fade_out_sec] [bitrate]
master_sfx() {
  local in_file="$1"
  local rel_path="$2"     # 如 miracles/sea_parting_walls.m4a
  local ss="$3"
  local dur="$4"
  local fade_out="${5:-1.5}"
  local bitrate="${6:-96k}"

  local out_m4a="public/audio-bank/${rel_path}"
  local tmp_wav="/tmp/seebible_sfx_prep.wav"
  mkdir -p "$(dirname "$out_m4a")"

  local fade_start
  fade_start=$(awk "BEGIN { printf \"%.3f\", $dur - $fade_out }")

  # Step 1: 高通 20Hz 去 DC 偏移 + 防爆音 15ms 淡入 + 尾音自然淡出
  "$FFMPEG" -y -hide_banner -loglevel error \
    -ss "$ss" -t "$dur" -i "$in_file" \
    -af "aresample=44100,aformat=channel_layouts=stereo,highpass=f=20,afade=t=in:st=0:d=0.015,afade=t=out:st=${fade_start}:d=${fade_out}:curve=log" \
    -c:a pcm_f32le "$tmp_wav"

  # Step 2: Two-Pass 测量真实响度 (-14 LUFS / -1.0 dBTP)
  local stats_json
  stats_json=$("$FFMPEG" -hide_banner -i "$tmp_wav" \
    -af "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json" \
    -f null - 2>&1 | awk '/\{/,/\}/')

  local mi mtp mlra mthresh offset
  mi=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['input_i'])")
  mtp=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['input_tp'])")
  mlra=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['input_lra'])")
  mthresh=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['input_thresh'])")
  offset=$(printf '%s\n' "$stats_json" | python3 -c "import sys,json;print(json.load(sys.stdin)['target_offset'])")

  # Step 3: 响度定标 + 44.1kHz 立体声 80-96kbps AAC 封装
  "$FFMPEG" -y -hide_banner -loglevel error \
    -i "$tmp_wav" \
    -af "loudnorm=I=-14:TP=-1.0:LRA=11:measured_I=${mi}:measured_TP=${mtp}:measured_LRA=${mlra}:measured_thresh=${mthresh}:offset=${offset}:linear=true" \
    -ar 44100 -ac 2 -c:a aac -b:a "$bitrate" -movflags +faststart \
    "$out_m4a"

  rm -f "$tmp_wav"
  echo "OK SFX: $out_m4a"
}

# 特例：SFX-25 seventh_seal_hush（7.0s-10.0s 为绝对数字零电平，跳过 loudnorm 避免抬升底噪）
master_sfx_silence_tail() {
  local in_file="$1"
  local out_m4a="public/audio-bank/miracles/seventh_seal_hush.m4a"
  mkdir -p "$(dirname "$out_m4a")"
  "$FFMPEG" -y -hide_banner -loglevel error \
    -t 10.0 -i "$in_file" \
    -af "aresample=44100,aformat=channel_layouts=stereo,highpass=f=20,volume=0.85,afade=t=in:st=0:d=0.02,afade=t=out:st=4.5:d=2.5:curve=log,volume='if(gte(t,7.0),0,1)':eval=frame" \
    -ar 44100 -ac 2 -c:a aac -b:a 80k -movflags +faststart \
    "$out_m4a"
  echo "OK SILENCE PRELUDE: $out_m4a"
}

# 示例调用（对应 SFX-08 红海分开：15s, 2.0s 尾音淡出, 96kbps）
# master_sfx "raw/sea_parting.wav" "miracles/sea_parting_walls.m4a" 0.0 15.0 2.0 96k
```

> **macOS 硬件编码补充建议**：若在 Apple Silicon Mac 本机跑大批量转码且希望音质更佳，可将 `-c:a aac` 替换为 Apple AudioToolbox 硬件编码器 **`-c:a aac_at -aac_at_mode cbr`**（`56k`–`96k` 段位在高频空气泛音保留上通常优于软件 `aac` 编码器）。

---

### 4. 一键质检验收命令（格式、时长、真实响度、仓库门禁）

全部转码入库后，运行以下命令核查全部 45 个成品的采样率、声道、实际时长、文件体积、真实 LUFS 与项目声景剧本完整性：

```bash
# 1) 逐文件核查 44.1kHz / 2ch / 时长 / 比特率 / 体积
for f in public/audio-bank/bgm-hd/*.m4a \
         public/audio-bank/plagues/plague_{01,07,08,09,10}*.m4a \
         public/audio-bank/miracles/{fountains_great_deep,brimstone_fire_rain,sea_parting_walls,rock_struck_gush,earth_split_korah,fire_from_heaven,horeb_still_small_voice,whirlwind_chariot_fire,isaiah_altar_live_coal,ezekiel_dry_bones_rattle,seventh_seal_hush}.m4a \
         public/audio-bank/battle/{jericho_wall_collapse,gideon_jars_torches,sling_whirl_stone,chariot_mire_break}.m4a \
         public/audio-bank/foley/{tomb_stone_roll_open,temple_veil_torn_quake,pentecost_rushing_wind,anchors_millstone_plunge}.m4a \
         public/audio-bank/creatures/pig_herd_rush.m4a; do
  [ -f "$f" ] || { echo "MISSING: $f"; continue; }
  printf "%-58s " "$f"
  /opt/homebrew/opt/ffmpeg-full/bin/ffprobe -v error \
    -show_entries stream=sample_rate,channels -show_entries format=duration,bit_rate,size \
    -of csv=p=0 "$f" | tr '\n' ' '
  echo
done

# 2) 跑圣经世界声音剧本契约校验（确认 catalog 路径与 1,189 章索引零断链）
npm run check:sound
```

---

## 附录 · 45 项升维资产总览速查表

| 序列 | 资产 ID | 中文名称 | 类型 | 目标时长 / 响度 | 目标路径 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `BGM-01` | `eden` | 创世九日 · 太初与伊甸晨光 | BGM HD | `72.0s` / `-18 LUFS` | `/audio-bank/bgm-hd/eden.m4a` |
| `BGM-02` | `noah_rainbow` | 洪水虹约 · 方舟洪涛与新天微光 | BGM HD | `74.5s` / `-18 LUFS` | `/audio-bank/bgm-hd/noah_rainbow.m4a` |
| `BGM-03` | `covenant` | 列祖圣约 · 星夜应许与古道行旅 | BGM HD | `72.7s` / `-18 LUFS` | `/audio-bank/bgm-hd/covenant.m4a` |
| `BGM-04` | `moriah_altar` | 摩利亚坛 · 敬畏试炼与沉默攀登 | BGM HD | `66.7s` / `-18 LUFS` | `/audio-bank/bgm-hd/moriah_altar.m4a` |
| `BGM-05` | `plagues_judgment` | 十灾暗流 · 尼罗河阴翳与审判逼近 | BGM HD | `69.5s` / `-18 LUFS` | `/audio-bank/bgm-hd/plagues_judgment.m4a` |
| `BGM-06` | `red_sea_jubilee` | 红海凯歌 · 劈海开路与米利暗手鼓舞 | BGM HD | `67.5s` / `-18 LUFS` | `/audio-bank/bgm-hd/red_sea_jubilee.m4a` |
| `BGM-07` | `sinai` | 西奈雷火 · 云柱密云与圣山立约 | BGM HD | `74.5s` / `-18 LUFS` | `/audio-bank/bgm-hd/sinai.m4a` |
| `BGM-08` | `tabernacle_liturgy` | 会幕至圣所 · 金灯台与洁净礼赞 | BGM HD | `69.7s` / `-18 LUFS` | `/audio-bank/bgm-hd/tabernacle_liturgy.m4a` |
| `BGM-09` | `shepherd_shadow` | 大卫牧野十弦琴 · 旷野逃亡与王室幽暗 | BGM HD | `70.6s` / `-18 LUFS` | `/audio-bank/bgm-hd/shepherd_shadow.m4a` |
| `BGM-10` | `temple_psalms` | 圣殿大献礼 · 锡安辉煌与君王诗篇 | BGM HD | `73.3s` / `-18 LUFS` | `/audio-bank/bgm-hd/temple_psalms.m4a` |
| `BGM-11` | `job_whirlwind` | 约伯炉灰 · 苦难沉思与星空旋风解答 | BGM HD | `77.1s` / `-18 LUFS` | `/audio-bank/bgm-hd/job_whirlwind.m4a` |
| `BGM-12` | `exile_lament` | 被掳哀歌 · 巴比伦河畔柳枝挂琴 | BGM HD | `74.5s` / `-18 LUFS` | `/audio-bank/bgm-hd/exile_lament.m4a` |
| `BGM-13` | `isaiah_comfort` | 以赛亚安慰 · 旷野修直道路与复兴曙光 | BGM HD | `72.0s` / `-18 LUFS` | `/audio-bank/bgm-hd/isaiah_comfort.m4a` |
| `BGM-14` | `nativity_wonder` | 伯利恒圣夜 · 客店马槽与牧野天光 | BGM HD | `72.0s` / `-18 LUFS` | `/audio-bank/bgm-hd/nativity_wonder.m4a` |
| `BGM-15` | `galilee_grace` | 加利利晨风 · 湖畔登山宝训与医治恩言 | BGM HD | `68.1s` / `-18 LUFS` | `/audio-bank/bgm-hd/galilee_grace.m4a` |
| `BGM-16` | `upper_room_farewell` | 楼房告别 · 葡萄树比喻与大祭司祷告 | BGM HD | `72.9s` / `-18 LUFS` | `/audio-bank/bgm-hd/upper_room_farewell.m4a` |
| `BGM-17` | `passion_vigil` | 十架静默 · 客西马尼夜祷与受难守望 | BGM HD | `76.8s` / `-18 LUFS` | `/audio-bank/bgm-hd/passion_vigil.m4a` |
| `BGM-18` | `risen_dawn` | 复活破晓 · 七日第一日黎明与空坟墓荣光 | BGM HD | `72.7s` / `-18 LUFS` | `/audio-bank/bgm-hd/risen_dawn.m4a` |
| `BGM-19` | `pentecost_flame` | 五旬节降临 · 疾风烈焰与初代教会奋兴 | BGM HD | `70.9s` / `-18 LUFS` | `/audio-bank/bgm-hd/pentecost_flame.m4a` |
| `BGM-20` | `roman_voyage` | 保罗远航 · 地中海帆影与监狱书信 | BGM HD | `70.8s` / `-18 LUFS` | `/audio-bank/bgm-hd/roman_voyage.m4a` |
| `BGM-20B` | `patmos_throne` | 拔摩宝座与新天新地（`B-32` 增补子轨 3） | BGM HD | `76.0s` / `-18 LUFS` | `/audio-bank/bgm-hd/patmos_throne.m4a` |
| `SFX-01` | `fountains_great_deep` | 大渊泉源裂开与天窗倾泻（创 7:11） | 史诗 SFX | `12.0s` / `-14 LUFS` | `/audio-bank/miracles/fountains_great_deep.m4a` |
| `SFX-02` | `brimstone_fire_rain` | 所多玛硫磺与火从天降（创 19:24） | 史诗 SFX | `11.0s` / `-14 LUFS` | `/audio-bank/miracles/brimstone_fire_rain.m4a` |
| `SFX-03` | `plague_01_blood_nile` | 第一灾：尼罗河水变血粘稠暗涌（出 7:17） | 十灾 SFX | `12.0s` / `-14 LUFS` | `/audio-bank/plagues/plague_01_blood_nile.m4a` |
| `SFX-04` | `plague_07_hail_fire` | 第七灾：埃及冰雹与火相杂轰击（出 9:22） | 十灾 SFX | `14.0s` / `-14 LUFS` | `/audio-bank/plagues/plague_07_hail_fire.m4a` |
| `SFX-05` | `plague_08_locust_wind` | 第八灾：东风遮天蝗虫振翅潮（出 10:12） | 十灾 SFX | `13.0s` / `-14 LUFS` | `/audio-bank/plagues/plague_08_locust_wind.m4a` |
| `SFX-06` | `plague_09_darkness_void` | 第九灾：三天可摸浓黑窒息感（出 10:21） | 十灾 SFX | `11.0s` / `-14 LUFS` | `/audio-bank/plagues/plague_09_darkness_void.m4a` |
| `SFX-07` | `plague_10_passover_wail` | 第十灾：逾越之夜门楣与远景哀号（出 12:30） | 十灾 SFX | `14.0s` / `-14 LUFS` | `/audio-bank/plagues/plague_10_passover_wail.m4a` |
| `SFX-08` | `sea_parting_walls` | 红海分开：通宵东风与水墙轰立（出 14:21） | 史诗 SFX | `15.0s` / `-14 LUFS` | `/audio-bank/miracles/sea_parting_walls.m4a` |
| `SFX-09` | `chariot_mire_break` | 战车陷泥脱轮断裂（出 14:25 / 士 4:15） | 战争 SFX | `10.0s` / `-14 LUFS` | `/audio-bank/battle/chariot_mire_break.m4a` |
| `SFX-10` | `rock_struck_gush` | 杖击磐石裂开与活水涌成江河（出 17:6） | 史诗 SFX | `11.0s` / `-14 LUFS` | `/audio-bank/miracles/rock_struck_gush.m4a` |
| `SFX-11` | `earth_split_korah` | 大地裂口吞没可拉一党（民 16:31） | 史诗 SFX | `12.0s` / `-14 LUFS` | `/audio-bank/miracles/earth_split_korah.m4a` |
| `SFX-12` | `jericho_wall_collapse` | 耶利哥吹角与石墙低频塌陷（书 6:20） | 战争 SFX | `14.0s` / `-14 LUFS` | `/audio-bank/battle/jericho_wall_collapse.m4a` |
| `SFX-13` | `gideon_jars_torches` | 基甸三百勇士吹角碎瓶亮火把（士 7:19） | 战争 SFX | `10.0s` / `-14 LUFS` | `/audio-bank/battle/gideon_jars_torches.m4a` |
| `SFX-14` | `sling_whirl_stone` | 大卫机弦甩石破空击额（撒上 17:49） | 战争 SFX | `9.0s` / `-14 LUFS` | `/audio-bank/battle/sling_whirl_stone.m4a` |
| `SFX-15` | `fire_from_heaven` | 迦密山天火吞干沟水（王上 18:38） | 史诗 SFX | `12.0s` / `-14 LUFS` | `/audio-bank/miracles/fire_from_heaven.m4a` |
| `SFX-16` | `horeb_still_small_voice` | 何烈山烈风→地震→烈火→微小声音（王上 19:11） | 史诗 SFX | `15.0s` / `-14 LUFS` | `/audio-bank/miracles/horeb_still_small_voice.m4a` |
| `SFX-17` | `whirlwind_chariot_fire` | 以利亚火马火车与旋风升天（王下 2:11） | 史诗 SFX | `12.0s` / `-14 LUFS` | `/audio-bank/miracles/whirlwind_chariot_fire.m4a` |
| `SFX-18` | `isaiah_altar_live_coal` | 赛 6 圣殿门槛震动与火剪取炭（赛 6:4–7） | 史诗 SFX | `11.0s` / `-14 LUFS` | `/audio-bank/miracles/isaiah_altar_live_coal.m4a` |
| `SFX-19` | `ezekiel_dry_bones_rattle` | 结 37 枯骨格格相撞生筋成军（结 37:7–10） | 史诗 SFX | `15.0s` / `-14 LUFS` | `/audio-bank/miracles/ezekiel_dry_bones_rattle.m4a` |
| `SFX-20` | `pig_herd_rush` | 格拉森约两千头猪群落水（可 5:13） | 生物 SFX | `11.0s` / `-14 LUFS` | `/audio-bank/creatures/pig_herd_rush.m4a` |
| `SFX-21` | `tomb_stone_roll_open` | 拉撒路墓/主墓前巨石滚开（约 11:38 / 太 28:2） | 史诗 SFX | `10.0s` / `-14 LUFS` | `/audio-bank/foley/tomb_stone_roll_open.m4a` |
| `SFX-22` | `temple_veil_torn_quake` | 圣殿重幔裂开与地大震动（太 27:51） | 史诗 SFX | `13.0s` / `-14 LUFS` | `/audio-bank/foley/temple_veil_torn_quake.m4a` |
| `SFX-23` | `pentecost_rushing_wind` | 五旬节大风吹过充满全室（徒 2:2） | 史诗 SFX | `11.0s` / `-14 LUFS` | `/audio-bank/foley/pentecost_rushing_wind.m4a` |
| `SFX-24` | `anchors_millstone_plunge` | 徒 27 海难断舵抛四锚与大磨石投海（徒 27:29） | 史诗 SFX | `13.0s` / `-14 LUFS` | `/audio-bank/foley/anchors_millstone_plunge.m4a` |
| `SFX-25` | `seventh_seal_hush` | 启 8:1 半小时真空寂静前的天庭屏息（启 8:1） | 史诗 SFX | `10.0s` / 末端归零 | `/audio-bank/miracles/seventh_seal_hush.m4a` |
