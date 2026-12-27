/**
 * 星球与宇宙尺度配套经文典藏库（和合本 CUV 原文 + 严谨天文实测参数）
 *
 * 考据与神学原则：
 * 1. 所有经文均严格引用和合本（CUV）原文，不杜撰、不改写。
 * 2. 科学参数采用 NASA / IAU 实测数据，不将现代行星命名硬套作古代释经，而是以圣经关于受造秩序、光体节令、星宿规律与创造主荣耀的经文相互印证。
 */

export type SolarPlanetId =
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export type CosmicBodyId =
  | 'sun'
  | 'moon'
  | SolarPlanetId
  | 'galaxy'
  | 'deep'
  | 'infinity';

export interface CosmicScriptureVerse {
  ref: string;
  text: string;
  theme: string;
}

export interface CosmicBodyProfile {
  id: CosmicBodyId;
  name: string;
  shortName: string;
  subtitle: string;
  category: 'star' | 'planet' | 'satellite' | 'cosmos';
  stats: { label: string; value: string }[];
  wonderNote: string;
  /** 英文讲解（只有加了「贴图不是照片」一句的几颗行星写了；别处的讲解目前只有中文） */
  wonderNoteEn?: string;
  scriptures: CosmicScriptureVerse[];
}

export const SOLAR_BODY_ORDER: readonly CosmicBodyId[] = [
  'sun',
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
] as const;

/** 「资料」里选了星体，镜头飞到能看见它的拉杆层级（太阳、水星、金星用太阳系全景）。
 * 数值与飞行包的 FLIGHT_PASS_LEVEL 对齐（tests/cosmic-journey.test.mjs 校验），这里不引飞行包。 */
export const SOLAR_BODY_LEVEL: Partial<Record<CosmicBodyId, number>> = {
  sun: 2.45,
  mercury: 2.45,
  venus: 2.45,
  earth: 1.5, // 与「沿轨道飞近地球」同一档
  mars: 1.98,
  jupiter: 2.12,
  saturn: 2.22,
  uranus: 2.31,
  neptune: 2.38,
};

export const EARTH_BODY_ORDER: readonly CosmicBodyId[] = ['earth', 'moon'] as const;

export const COSMIC_BODIES: Record<CosmicBodyId, CosmicBodyProfile> = {
  earth: {
    id: 'earth',
    name: '地球 · 生命方舟',
    shortName: '地球',
    subtitle: '太阳系第三颗行星 · 唯一已知承载生命与圣地历史的蓝色世界',
    category: 'planet',
    stats: [
      { label: '赤道直径', value: '12,742 km' },
      { label: '日地距离', value: '1.496 亿 km (1 AU)' },
      { label: '公转周期', value: '365.256 天' },
      { label: '轴倾角', value: '23.44° (四季成因)' },
    ],
    wonderNote:
      '恰处太阳宜居带中央：液态海洋、含氧大气、地磁场护盾与 23.44° 倾角环环相扣，托起全地生灵与救赎历史。',
    scriptures: [
      {
        ref: '创 1:1–2',
        theme: '起初受造',
        text: '起初，神创造天地。地是空虚混沌，渊面黑暗；神的灵运行在水面上。',
      },
      {
        ref: '伯 26:7',
        theme: '悬于虚空',
        text: '神将北极铺在空中，将大地悬在虚空。',
      },
      {
        ref: '赛 45:18',
        theme: '为人居住而造',
        text: '创造诸天的耶和华，制造成全大地的神，他创造坚定大地，并非使地荒凉，是要给人居住。',
      },
      {
        ref: '赛 40:22',
        theme: '地球大圈之上',
        text: '神坐在地球大圈之上；地上的居民好像蝗虫。他铺张穹苍如幔子，展开诸天如可住的帐棚。',
      },
      {
        ref: '诗 104:5, 24',
        theme: '大地的根基与丰富',
        text: '将地立在根基上，使地永不动摇……耶和华啊，你所造的何其多！都是你用智慧造成的；遍地满了你的丰富。',
      },
    ],
  },

  moon: {
    id: 'moon',
    name: '月球 · 管夜之光',
    shortName: '月球',
    subtitle: '地球天然卫星 · 潮汐与古历法节期的忠实见证',
    category: 'satellite',
    stats: [
      { label: '平均直径', value: '3,474 km' },
      { label: '地月距离', value: '384,400 km' },
      { label: '朔望月', value: '29.53 天' },
      { label: '潮汐锁定', value: '一面永朝地球' },
    ],
    wonderNote:
      '月球稳住了地球 23.44° 自转倾角，使四季恒常，也驱动海洋潮汐循环，并成为圣经节期与月朔的时间刻度。',
    scriptures: [
      {
        ref: '创 1:16',
        theme: '小光管夜',
        text: '于是神造了两个大光，大的管昼，小的管夜，又造众星。',
      },
      {
        ref: '诗 104:19',
        theme: '定节令的月亮',
        text: '你安置月亮为定节令；日头自知沉落。',
      },
      {
        ref: '诗 89:37',
        theme: '天上确实的见证',
        text: '又如月亮永远坚立，如天上确实的见证。',
      },
      {
        ref: '诗 136:9',
        theme: '慈爱永远长存',
        text: '他造月亮星宿管黑夜，因他的慈爱永远长存。',
      },
    ],
  },

  sun: {
    id: 'sun',
    name: '太阳 · 管昼大光',
    shortName: '太阳',
    subtitle: 'G2V 主序黄矮星 · 占全太阳系 99.86% 质量的引力与光热核心',
    category: 'star',
    stats: [
      { label: '直径', value: '139.2 万 km (109 地球)' },
      { label: '表面温度', value: '5,778 K' },
      { label: '核心聚变', value: '6 亿吨氢 / 秒' },
      { label: '光抵地球', value: '8 分 19 秒' },
    ],
    wonderNote:
      '单颗太阳体积可容纳 130 万颗地球；每秒将 426 万吨质量直接转化为光芒，稳稳维系全太阳系八大行星轨道。',
    scriptures: [
      {
        ref: '创 1:14–15',
        theme: '定节令日子年岁',
        text: '神说：天上要有光体，可以分昼夜，作记号，定节令、日子、年岁，并要发光在天空，普照在地上。事就这样成了。',
      },
      {
        ref: '诗 19:4–6',
        theme: '如勇士欢然奔路',
        text: '神在其间为太阳安设帐幕；太阳如同新郎出洞房，又如勇士欢然奔路。它从天这边出来，绕到天那边，没有一物被隐藏不得它的热气。',
      },
      {
        ref: '耶 31:35',
        theme: '白日发光的定例',
        text: '那使太阳白日发光，使星月有定例，黑夜发亮，又搅动大海，使海中波浪砰訇的，万军之耶和华是他的名。',
      },
      {
        ref: '诗 84:11',
        theme: '日头与盾牌',
        text: '因为耶和华神是日头，是盾牌，要赐下恩惠和荣耀。',
      },
      {
        ref: '诗 136:7–8',
        theme: '大光管白昼',
        text: '称谢那造成大光的，因他的慈爱永远长存；他造日头管白昼，因他的慈爱永远长存。',
      },
    ],
  },

  mercury: {
    id: 'mercury',
    name: '水星 · 近日首星',
    shortName: '水星',
    subtitle: '距太阳最近的岩石行星 · 88 天疾驰绕日一周',
    category: 'planet',
    stats: [
      { label: '赤道直径', value: '4,879 km' },
      { label: '平均日距', value: '5,790 万 km (0.39 AU)' },
      { label: '公转周期', value: '87.97 地球日' },
      { label: '昼夜温差', value: '-180°C 至 +430°C' },
    ],
    wonderNote:
      '紧贴太阳灼热日冕奔行，以每秒 47.4 公里成为太阳系公转最快的行星，表面布满亿万年撞击坑与巨型断崖。',
    scriptures: [
      {
        ref: '诗 148:3, 5–6',
        theme: '永定命与法则',
        text: '日头月亮，你们要赞美他！放光的星宿，你们都要赞美他！……他一吩咐便都造成。他将这些立定，直到永永远远；他定了命，不能废去。',
      },
      {
        ref: '伯 38:33',
        theme: '天的定例',
        text: '你知道天的定例吗？能使地归在天的权下吗？',
      },
      {
        ref: '诗 19:1–2',
        theme: '昼夜传出知识',
        text: '诸天述说神的荣耀；穹苍传扬他的手段。这日到那日发出言语；这夜到那夜传出知识。',
      },
    ],
  },

  venus: {
    id: 'venus',
    name: '金星 · 启明晨星',
    shortName: '金星',
    subtitle: '地球近邻与夜空最亮行星 · 浓密金白云海反射璀璨晨光',
    category: 'planet',
    stats: [
      { label: '赤道直径', value: '12,104 km' },
      { label: '平均日距', value: '1.082 亿 km (0.72 AU)' },
      { label: '公转周期', value: '224.7 地球日' },
      { label: '自转方向', value: '自东向西逆向慢转' },
    ],
    wonderNote:
      '大小与地球几乎孪生，却包裹在浓厚二氧化碳温室云层中，破晓前现于东方称启明星，黄昏后耀于西方称长庚星。贴图是加工拼合的，不是照片。',
    wonderNoteEn:
      "Almost Earth's twin in size, yet wrapped in thick carbon-dioxide cloud; seen in the east before dawn it is the morning star, and in the west after dusk the evening star. The texture is a processed composite, not a photograph.",
    scriptures: [
      {
        ref: '伯 38:7',
        theme: '晨星一同歌唱',
        text: '那时，晨星一同歌唱；神的众子也都欢呼。',
      },
      {
        ref: '彼后 1:19',
        theme: '晨星出现',
        text: '我们并有先知更确的预言，如同灯照在暗处。你们在这预言上留意，直等到天发亮，晨星在你们心里出现的时候，才是好的。',
      },
      {
        ref: '启 22:16',
        theme: '明亮的晨星',
        text: '我是大卫的根，又是他的后裔。我是明亮的晨星。',
      },
      {
        ref: '诗 136:9',
        theme: '星宿同证慈爱',
        text: '他造月亮星宿管黑夜，因他的慈爱永远长存。',
      },
    ],
  },

  mars: {
    id: 'mars',
    name: '火星 · 赤沙行星',
    shortName: '火星',
    subtitle: '太阳系第四颗岩石行星 · 氧化铁赭红峡谷与两极干冰帽',
    category: 'planet',
    stats: [
      { label: '赤道直径', value: '6,779 km' },
      { label: '平均日距', value: '2.279 亿 km (1.52 AU)' },
      { label: '公转周期', value: '687 地球日' },
      { label: '太阳系最高峰', value: '奥林帕斯山 21.9 km' },
    ],
    wonderNote:
      '与地球同具约 24.6 小时昼夜与四季倾角，却因大气稀薄与磁场消退化为荒漠，反衬地球丰沛水泽与生命之珍贵。',
    scriptures: [
      {
        ref: '赛 40:26',
        theme: '一一称其名',
        text: '你们向上举目，看谁创造这万象，按数目领出，他一一称其名；因他的权能，又因他的大能大力，连一个都不缺。',
      },
      {
        ref: '诗 147:4',
        theme: '数点星宿的数目',
        text: '他数点星宿的数目，一一称它的名。',
      },
      {
        ref: '尼 9:6',
        theme: '天军敬拜创造主',
        text: '你，惟独你是耶和华！你造了天和天上的天，并天上的万象，地和地上的万物，海和海中所有的；这一切都是你所保存的。天军也都敬拜你。',
      },
    ],
  },

  jupiter: {
    id: 'jupiter',
    name: '木星 · 巨型气态行星',
    shortName: '木星',
    subtitle: '太阳系体积与质量之王 · 狂暴氨云条带与三百年大红斑风暴',
    category: 'planet',
    stats: [
      { label: '赤道直径', value: '139,820 km (11 地球)' },
      { label: '平均日距', value: '7.785 亿 km (5.20 AU)' },
      { label: '公转周期', value: '11.86 地球年' },
      { label: '自转速度', value: '9 小时 55 分 (最快)' },
    ],
    wonderNote:
      '质量超越其余七大行星总和的 2.5 倍，庞大引力场如巨盾般偏转无数彗星与小行星，守护内太阳系的长久安宁。贴图是加工拼合的，不是照片。',
    wonderNoteEn:
      "More than twice the mass of all the other planets together, its gravity bends the paths of countless comets and asteroids and shields the inner solar system. The texture is a processed composite, not a photograph.",
    scriptures: [
      {
        ref: '伯 26:14',
        theme: '大能的微声',
        text: '看哪，这不过是神工作的些微；我们所听于他的是何等细微的声音！他大能的雷声谁能明透呢？',
      },
      {
        ref: '诗 8:3–4',
        theme: '指头所造的天',
        text: '我观看你指头所造的天，并你所陈设的月亮星宿，便说：人算什么，你竟顾念他？世人算什么，你竟眷顾他？',
      },
      {
        ref: '西 1:16–17',
        theme: '万有靠他而立',
        text: '因为万有都是靠他造的，无论是天上的，地上的；能看见的，不能看见的……他在万有之先；万有也靠他而立。',
      },
      {
        ref: '耶 10:12',
        theme: '智慧建立世界',
        text: '耶和华用能力创造大地，用智慧建立世界，用聪明铺张穹苍。',
      },
    ],
  },

  saturn: {
    id: 'saturn',
    name: '土星 · 冰环奇观',
    shortName: '土星',
    subtitle: '香槟金气态巨行星 · 横跨 28 万公里的水冰同心环与卡西尼环缝',
    category: 'planet',
    stats: [
      { label: '赤道直径', value: '116,460 km (9.1 地球)' },
      { label: '平均日距', value: '14.34 亿 km (9.58 AU)' },
      { label: '公转周期', value: '29.45 地球年' },
      { label: '光环跨度', value: '约 282,000 km' },
    ],
    wonderNote:
      '由数以亿计晶莹冰粒与碎岩在洛希极限内编织而成的绝美光环，薄如纸页却壮阔逾二十倍地球直径。贴图是加工拼合的，不是照片。',
    wonderNoteEn:
      "Its rings are woven from countless ice grains and rock fragments inside the Roche limit, thin as paper yet more than twenty Earth diameters wide. The texture is a processed composite, not a photograph.",
    scriptures: [
      {
        ref: '诗 19:1',
        theme: '穹苍传扬手段',
        text: '诸天述说神的荣耀；穹苍传扬他的手段。',
      },
      {
        ref: '诗 111:2',
        theme: '凡喜爱的必考察',
        text: '耶和华的作为本为大；凡喜爱的都必考察。',
      },
      {
        ref: '伯 38:31–32',
        theme: '星宿的结与带',
        text: '你能系住昴星的结吗？能解开参星的带吗？你能按时领出十二宫吗？能引导北斗和随它的众星吗？',
      },
      {
        ref: '启 4:11',
        theme: '配得荣耀尊贵权柄',
        text: '我们的主，我们的神，你是配得荣耀、尊贵、权柄的；因为你创造了万物，并且万物是因你的旨意被创造而有的。',
      },
    ],
  },

  uranus: {
    id: 'uranus',
    name: '天王星 · 倾轴冰巨星',
    shortName: '天王星',
    subtitle: '第七颗行星 · 倾倒 97.8° 侧卧公转的冰青甲烷世界',
    category: 'planet',
    stats: [
      { label: '赤道直径', value: '50,724 km' },
      { label: '平均日距', value: '28.71 亿 km (19.2 AU)' },
      { label: '公转周期', value: '84.02 地球年' },
      { label: '自转倾角', value: '97.77° (侧卧滚行)' },
    ],
    wonderNote:
      '大气中甲烷吸收红光而透出澄澈冰青色，几乎横卧于轨道平面上翻滚绕日，令每一极迎来长达 42 年的漫长极昼与极夜。贴图是加工拼合的，不是照片。',
    wonderNoteEn:
      "Methane in its air absorbs red light and leaves a clear ice-cyan colour; it rolls around the Sun almost on its side, so each pole gets 42 years of daylight and 42 of night. The texture is a processed composite, not a photograph.",
    scriptures: [
      {
        ref: '诗 33:6, 9',
        theme: '命立就立',
        text: '诸天借耶和华的命而造；万象借他口中的气而成。……因为他说有，就有，命立，就立。',
      },
      {
        ref: '来 1:3',
        theme: '常用权能的命令托住万有',
        text: '他是神荣耀所发的光辉，是神本体的真像，常用他权能的命令托住万有。',
      },
      {
        ref: '伯 38:33',
        theme: '诸天法度',
        text: '你知道天的定例吗？能使地归在天的权下吗？',
      },
    ],
  },

  neptune: {
    id: 'neptune',
    name: '海王星 · 远疆深蓝',
    shortName: '海王星',
    subtitle: '太阳系最外层大行星 · 狂风逾 2,100 km/h 的深邃钴蓝冰巨星',
    category: 'planet',
    stats: [
      { label: '赤道直径', value: '49,244 km' },
      { label: '平均日距', value: '44.95 亿 km (30.05 AU)' },
      { label: '公转周期', value: '164.8 地球年' },
      { label: '光抵此处', value: '4 小时 10 分' },
    ],
    wonderNote:
      '人类历史上第一颗先凭万有引力数学推算预测、随后用望远镜在指定天区精准寻获的行星，见证宇宙法则的严密和谐。贴图是加工拼合的，不是照片。',
    wonderNoteEn:
      "The first planet found by mathematics before the telescope: predicted from gravity, then located in the sky where the figures pointed. The texture is a processed composite, not a photograph.",
    scriptures: [
      {
        ref: '诗 139:7–10',
        theme: '极处仍在主手引导',
        text: '我往哪里去躲避你的灵？我往哪里逃、躲避你的面？我若升到天上，你在那里……我若展开清晨的翅膀，飞到海极居住，就是在那里，你的手必引导我。',
      },
      {
        ref: '伯 9:8–10',
        theme: '行大事不可测度',
        text: '他独自铺张苍天，步行在海浪之上。他造北斗、参星、昴星，并南方的密宫；他行大事，不可测度，行奇事，不可胜数。',
      },
      {
        ref: '赛 40:26',
        theme: '连一个都不缺',
        text: '你们向上举目，看谁创造这万象，按数目领出，他一一称其名；因他的权能，又因他的大能大力，连一个都不缺。',
      },
    ],
  },

  galaxy: {
    id: 'galaxy',
    name: '银河系 · 棒旋星海',
    shortName: '银河系',
    subtitle: '横跨 10.57 万光年的四旋臂家园星系 · 约 3,000 亿颗恒星同旋',
    category: 'cosmos',
    stats: [
      { label: '星盘直径', value: '约 105,700 光年' },
      { label: '恒星总量', value: '约 2,000–4,000 亿颗' },
      { label: '太阳位置', value: '猎户座旋臂 · 距银心 2.6 万光年' },
      { label: '绕银心一周', value: '约 2.3 亿年 (220 km/s)' },
    ],
    wonderNote:
      '亚伯拉罕在迦南夜空仰望到的璀璨天河，正是我们身处猎户座旋臂侧望银盘的壮阔光带。',
    scriptures: [
      {
        ref: '创 15:5',
        theme: '仰望数算众星',
        text: '于是领他走到外边，说：你向天观看，数算众星，能数得过来吗？又对他说：你的后裔将要如此。',
      },
      {
        ref: '诗 147:4–5',
        theme: '数点众星与无限智慧',
        text: '他数点星宿的数目，一一称它的名。我们的主为大，最有能力；他的智慧无法测度。',
      },
      {
        ref: '伯 9:9',
        theme: '造北斗参星昴星',
        text: '他造北斗、参星、昴星，并南方的密宫。',
      },
      {
        ref: '耶 33:22',
        theme: '天上万象不能数算',
        text: '天上的万象不能数算，海边的尘沙也不能斗量。',
      },
    ],
  },

  deep: {
    id: 'deep',
    name: '万千星云 · 可观测超深场',
    shortName: '万千星云',
    subtitle: '横跨 930 亿光年的星系长河 · 逾 2 万亿座星系在深空中静静闪耀',
    category: 'cosmos',
    stats: [
      { label: '可观测直径', value: '约 930 亿光年' },
      { label: '星系总量', value: '约 2 万亿座' },
      { label: '恒星总量', value: '逾 10^23 颗' },
      { label: '宇宙背景', value: 'CMB 2.725 K' },
    ],
    wonderNote:
      '在这里，拥有三千亿颗恒星的银河系也化作一粒平凡光点，汇入浩瀚无涯的星系引力丝络。',
    scriptures: [
      {
        ref: '诗 8:3–4',
        theme: '人算什么，你竟顾念',
        text: '我观看你指头所造的天，并你所陈设的月亮星宿，便说：人算什么，你竟顾念他？世人算什么，你竟眷顾他？',
      },
      {
        ref: '赛 55:9',
        theme: '天怎样高过地',
        text: '天怎样高过地，照样，我的道路高过你们的道路；我的意念高过你们的意念。',
      },
      {
        ref: '罗 1:20',
        theme: '借所造之物晓得永能',
        text: '自从造天地以来，神的永能和神性是明明可知的，虽是眼不能见，但借着所造之物就可以晓得，叫人无可推诿。',
      },
      {
        ref: '诗 103:11',
        theme: '天离地何等的高',
        text: '天离地何等的高，他的慈爱向敬畏他的人也是何等的大！',
      },
    ],
  },

  infinity: {
    id: 'infinity',
    name: '无 限 · 超越时空视界',
    shortName: '无限',
    subtitle: '光速与时间之外的永恒寂静',
    category: 'cosmos',
    stats: [
      { label: '空间尺度', value: '超越 930 亿光年视界' },
      { label: '时间维度', value: '从亘古到永远' },
    ],
    wonderNote:
      '一切有形星海尽皆退入微茫，唯有超越时空与万有的创造主长存。',
    scriptures: [
      {
        ref: '诗 90:2',
        theme: '从亘古到永远',
        text: '诸山未曾生出，地与世界你未曾造成，从亘古到永远，你是神。',
      },
      {
        ref: '王上 8:27',
        theme: '天和天上的天尚且不足居住',
        text: '神果真住在地上吗？看哪，天和天上的天尚且不足你居住的，何况我所建的这殿呢？',
      },
      {
        ref: '伯 11:7–9',
        theme: '高于天深于阴间',
        text: '你考察就能测透神吗？你岂能尽情测透全能者吗？他的智慧高于天，你还能作什么？深于阴间，你还能知道什么？其量比地长，比海宽。',
      },
      {
        ref: '罗 11:33',
        theme: '深哉，神丰富的智慧',
        text: '深哉，神丰富的智慧和知识！他的判断何其难测！他的踪迹何其难寻！',
      },
    ],
  },
};

export function getDefaultCosmicBodyForLevel(level: number): CosmicBodyId {
  if (level < 2.43) return 'earth';
  if (level < 2.92) return 'sun';
  if (level < 3.95) return 'galaxy';
  if (level < 6.45) return 'deep';
  return 'infinity';
}
