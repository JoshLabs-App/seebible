/**
 * 所罗门圣殿导览数据（第二期 + 全景站）：第 0 站全景总览 + 4 站 + 10 个器具/部位细节。
 * 分级口径（用户 2026-12-31 定）：每个细节必须分清是「经文写明」、
 * 「多数学者如此重建」还是「经文有异文」，不许混排成事实口吻。
 * 经文原文用和合本；效果图均为复原效果图，细部与经文冲突处在 note 里注明艺术复原成分，
 * 图不作考据证据，尺寸与形制以经文与图注为准。
 * D-597（对标自建第一批）：导览扩到 9 站（全景 + 8），每站加「祭司的一天」时辰线
 * （timeLabel/dayLine）；第 1、3 站加时刻变体图（清晨/白昼/黄昏，用图呈现时刻，不上实时光照）。
 */

export type Grade = '经文写明' | '多数学者如此重建' | '经文有异文';

export interface TempleDetail {
  id: string;
  name: string;
  image: string;
  imageAlt: string;
  grade: Grade;
  ref: string;
  /** 经文原文（和合本节选） */
  scripture: string;
  /** 学者说明：重建依据、推定成分、艺术复原注 */
  note: string;
}

export const TEMPLE_DETAILS: Record<string, TempleDetail> = {
  'bronze-altar': {
    id: 'bronze-altar',
    name: '铜祭坛',
    image: '/temple-tour/details/detail-bronze-altar.webp',
    imageAlt: '复原效果图：内院中的大铜祭坛，坛上有火，背景是殿廊与两根铜柱',
    grade: '经文写明',
    ref: '历代志下 4:1',
    scripture: '「他又造一个铜坛，长二十肘，宽二十肘，高十肘。」（历代志下 4:1）',
    note: '坛的尺寸只有历代志下记下（长宽各二十肘、约 9.1 米，高十肘、约 4.6 米）。图中四角的角、上坛的台阶与坛下高台，经文没有记所罗门铜坛有这些样式，是按会幕铜坛（出埃及记 27:1–2）的形制补画的艺术复原，不要当作经文记载。',
  },
  'bronze-sea': {
    id: 'bronze-sea',
    name: '铜海',
    image: '/temple-tour/details/detail-bronze-sea.webp',
    imageAlt: '复原效果图：铸成的铜海，立在十二只铜牛背上，海口外张如杯边',
    grade: '经文有异文',
    ref: '列王纪上 7:23–26；历代志下 4:2–5',
    scripture:
      '「他又铸一个铜海，样式是圆的，高五肘，径十肘，围三十肘。……海立在十二只铜牛背上，三只向北，三只向西，三只向南，三只向东；海在牛上，牛尾都向内。」（列王纪上 7:23、25）',
    note: '海的口径十肘（约 4.6 米）、厚一掌、边如杯边向外张如百合花、立在十二只铜牛背上，都是经文写明的。唯独容量两处经文不同：列王纪上 7:26 记「可容二千罢特」，历代志下 4:5 记「可容三千罢特」，本站并列标出，不替读者取舍。海放在殿的东南边（列王纪上 7:39），是给祭司洗濯用的（历代志下 4:6）。',
  },
  'laver-stands': {
    id: 'laver-stands',
    name: '铜盆座',
    image: '/temple-tour/details/detail-laver-stands.webp',
    imageAlt: '复原效果图：带铜轮的铜盆座，座身刻着狮子、牛和基路伯，座上安着铜盆',
    grade: '经文写明',
    ref: '列王纪上 7:27–39',
    scripture:
      '「他用铜制造十个盆座，每个长四肘，宽四肘，高三肘。……座的造法是这样：四面都有心子，在心子之间有狮子、牛和基路伯。」（列王纪上 7:27–29）',
    note: '盆座共十个，五个放在殿前右边、五个放在左边（7:39）；每座约长宽各四肘（约 1.8 米）、高三肘，座下有铜轮，轮辐、轮辋的样式经文都细记了（7:32–33）。座上各放一个铜盆盛水洗濯。图中雕刻纹样的繁简疏密是艺术复原，经文只记题材（狮子、牛、基路伯、棕树、花圈），不记具体图案。',
  },
  pillars: {
    id: 'pillars',
    name: '雅斤与波阿斯 · 铜柱',
    image: '/temple-tour/details/detail-pillars.webp',
    imageAlt: '复原效果图：殿廊前铜柱的柱头，碗形柱头上有网纹、链条与垂挂的铜石榴',
    grade: '经文有异文',
    ref: '列王纪上 7:15–22；列王纪下 25:17',
    scripture:
      '「他将两根柱子立在殿廊前头：右边立一根，起名叫雅斤；左边立一根，起名叫波阿斯。」（列王纪上 7:21）柱身高十八肘（7:15）。',
    note: '两根柱子的名字、位置、柱身高十八肘（约 8.2 米），以及柱头上的网纹、链条和两行石榴，都是经文写明的。唯独柱头的高两处不同：列王纪上 7:16 记五肘，列王纪下 25:17 记三肘，本站并列标出。石榴的数目也有出入（列王纪上 7:20 记二百个环绕，7:42 记四百个），图中垂挂的石榴样式是艺术复原。',
  },
  doors: {
    id: 'doors',
    name: '圣所的门',
    image: '/temple-tour/details/detail-doors.webp',
    imageAlt: '复原效果图：橄榄木双门，门上雕刻基路伯、棕树与初开的花，通体贴金',
    grade: '经文写明',
    ref: '列王纪上 6:31–35',
    scripture:
      '「他用橄榄木制造内殿的门扇……在橄榄木做的两门扇上刻着基路伯、棕树和初开的花，都贴上金子。」（列王纪上 6:31–32）',
    note: '门的材料（内殿门橄榄木、圣所门松木）、雕刻题材（基路伯、棕树、初开的花）和通体贴金，都是经文写明的。基路伯的具体形象经文从未描述，图中带翼的狮身人面形象，是按古代近东常见的基路伯造型画的艺术复原，不能当作经文证据。',
  },
  menorah: {
    id: 'menorah',
    name: '金灯台',
    image: '/temple-tour/details/detail-menorah.webp',
    imageAlt: '复原效果图：圣所内的金灯台，七枝灯盏点着火，背景是雕花包金的香柏木墙',
    grade: '多数学者如此重建',
    ref: '列王纪上 7:49；历代志下 4:7；出埃及记 25:31–40',
    scripture:
      '「内殿前精金的灯台：右边五个，左边五个。」（列王纪上 7:49）历代志下 4:7 记所罗门「照所定的样式造十个金灯台，放在殿里，五左五右」。',
    note: '灯台的数目（十个、南北各五）和材质（精金）是经文写明的。但圣殿段落没有细记每个灯台的枝干形制；图中的七枝样式，是按会幕灯台的记载（出埃及记 25:31–40：六枝从两边伸出、共七盏灯，杯、球、花都记明）重建的，多数学者如此处理，本站按重建标注，不冒充圣殿经文的原话。',
  },
  showbread: {
    id: 'showbread',
    name: '陈设饼与金桌',
    image: '/temple-tour/details/detail-showbread.webp',
    imageAlt: '复原效果图：金桌上摆着两摞陈设饼，旁边是金盘与乳香',
    grade: '多数学者如此重建',
    ref: '列王纪上 7:48；利未记 24:5–9；出埃及记 25:23–30',
    scripture:
      '「你要取细面，烤成十二个饼……要把饼摆列两行（或作：两摞），每行六个，在耶和华面前精金的桌子上。」（利未记 24:5–6）',
    note: '十二个饼、摆成两摞、每摞六个、每个安息日更换，是经文写明的（利未记 24:5–9）；所罗门殿里有摆陈设饼的金桌，也是经文写明的（列王纪上 7:48）。但圣殿金桌的尺寸经文没有记，图中桌的长二肘、宽一肘、高一肘半，是按会幕金桌的尺寸（出埃及记 25:23）重建的。图中的饼摞得不够齐整，是艺术复原的画面，以经文的两摞各六为准。',
  },
  'incense-altar': {
    id: 'incense-altar',
    name: '金香坛',
    image: '/temple-tour/details/detail-incense-altar.webp',
    imageAlt: '复原效果图：幔子前的金香坛，四角出角，坛上炭火生烟',
    grade: '多数学者如此重建',
    ref: '列王纪上 6:20–22；7:48；出埃及记 30:1–10',
    scripture:
      '「你要用皂荚木做一座烧香的坛。……长一肘，宽一肘……四角出角……要包上精金，四围镶上金牙边。」（出埃及记 30:1–3）',
    note: '圣殿里有金坛、立在幔子前、内殿全间贴金，是经文写明的（列王纪上 6:20–22；7:48）。但圣殿香坛的尺寸经文没有单独记，图中一肘见方、高二肘、四角出角的形制，是按会幕香坛的尺寸（出埃及记 30:1–3）重建的，多数学者如此处理。图中坛角弯卷的样式是艺术复原。',
  },
  veil: {
    id: 'veil',
    name: '幔子',
    image: '/temple-tour/details/detail-veil.webp',
    imageAlt: '复原效果图：蓝紫朱红细麻幔子，上面用金线绣着基路伯',
    grade: '经文写明',
    ref: '历代志下 3:14；列王纪上 6:21、31',
    scripture: '「他用蓝色、紫色、朱红色线和细麻织幔子，在其上绣着基路伯。」（历代志下 3:14）',
    note: '幔子的材料、颜色与绣基路伯，是历代志下写明的。列王纪上另记内殿入口有橄榄木门和横过的金链（6:21、31），两处记载本站并存呈现，不合并成一种说法。基路伯绣像的具体模样经文未描述，图中的天使形刺绣是艺术复原，与第一期导览的口径一致。',
  },
  'ark-cherubim': {
    id: 'ark-cherubim',
    name: '约柜与大基路伯',
    image: '/temple-tour/details/detail-ark-cherubim.webp',
    imageAlt: '复原效果图：至圣所内两个大基路伯翅膀张开，遮掩着下面的约柜',
    grade: '经文写明',
    ref: '列王纪上 6:23–28；8:6–9',
    scripture:
      '「基路伯的翅膀遮掩着约柜和抬柜的杠。」（列王纪上 8:7）又记「柜里惟有两块石版，就是以色列人出埃及以后，耶和华与他们立约的时候，摩西在何烈山所放的」（8:9）。',
    note: '大基路伯是橄榄木做的，各高十肘（约 4.6 米），每只翅膀长五肘，两只的翅膀从墙到墙张开、中间相接，通体贴金（列王纪上 6:23–28），都是经文写明的。约柜本身是摩西时代所造（出埃及记 25:10–22），所罗门时抬进至圣所（列王纪上 8:1–6）。基路伯的面容形制经文未记，图中形象是艺术复原。',
  },
};

/** 全景图上的名称热点：x/y 为图内百分比坐标（左上为 0,0），点按跳到对应站或器具细看页。 */
export type TourHotspotTarget = { type: 'detail'; id: string } | { type: 'stop'; stop: number };

export interface TourHotspot {
  id: string;
  /** 完整名称（无障碍标签与细看页用）。 */
  label: string;
  /** 图上短名片显示的短名，避免长名成排压住器具。 */
  shortLabel: string;
  /** 圆点锚点（图内百分比，落在器具本体上）。 */
  x: number;
  y: number;
  /** 短名片相对圆点的偏移方向，名片落在器具旁边的空地/边缘，不压器具主体。 */
  labelSide: 'top' | 'bottom' | 'left' | 'right';
  /** 「标示：主要」档显示的四个主要热点；其余只在「标示：全部」时出现。 */
  main?: boolean;
  target: TourHotspotTarget;
}

export interface StopVariant {
  label: string;
  image: string;
  imageAlt: string;
}

export interface ImageStop {
  name: string;
  caption: string;
  grade: Grade;
  ref: string;
  image: string;
  imageAlt: string;
  detailIds: string[];
  /** 「祭司的一天」时辰签（如 清晨），与 dayLine 成对出现。 */
  timeLabel?: string;
  /** 这一站在祭司一日供职里的位置，一句叙事。 */
  dayLine?: string;
  /** 同一站的时刻变体图（清晨/白昼/黄昏），第一项为默认。 */
  variants?: StopVariant[];
  /** 站号显示覆盖（如第 0 站全景）；不填时按在 TOUR_STOPS 中的序号显示（全景占 0 号，后续站顺延为 1–4）。 */
  numberLabel?: string;
  hotspots?: TourHotspot[];
}

export const TOUR_STOPS: ImageStop[] = [
  {
    name: '全景总览',
    numberLabel: '第 0 站',
    caption:
      '从东南高空斜看全院：主殿在西、殿门朝东，铜祭坛在内院中部偏东，铜海在殿的东南边，十个盆座分列南北，内院墙与院门围着石铺的院子，院外是耶路撒冷的山地与橄榄树。器具的位置按经文，院墙范围与地貌是重建示意。点图上的名称标签，可以跳到对应的一站或器具细看。',
    grade: '多数学者如此重建',
    ref: '列王纪上 6:2–3；7:15–49；历代志下 4:1–6',
    image: '/temple-tour/solomon-panorama.webp',
    imageAlt:
      '复原效果图：从东南高空斜俯视所罗门圣殿全院，主殿与殿廊铜柱、带烟的铜祭坛、铜海、十个盆座、内院墙与院门及院外山地树木都在画面中',
    detailIds: [],
    hotspots: [
      { id: 'hs-holy', label: '圣所', shortLabel: '圣所', x: 22, y: 27, labelSide: 'bottom', main: true, target: { type: 'stop', stop: 3 } },
      { id: 'hs-pillars', label: '雅斤与波阿斯', shortLabel: '铜柱', x: 38, y: 15, labelSide: 'right', main: true, target: { type: 'detail', id: 'pillars' } },
      { id: 'hs-sea', label: '铜海', shortLabel: '铜海', x: 27, y: 45, labelSide: 'top', main: true, target: { type: 'detail', id: 'bronze-sea' } },
      { id: 'hs-altar', label: '铜祭坛', shortLabel: '铜祭坛', x: 53, y: 42, labelSide: 'right', main: true, target: { type: 'detail', id: 'bronze-altar' } },
      { id: 'hs-lavers', label: '十个盆座', shortLabel: '盆座', x: 68, y: 28, labelSide: 'bottom', target: { type: 'detail', id: 'laver-stands' } },
      { id: 'hs-court', label: '内院与院门', shortLabel: '院门', x: 83, y: 70, labelSide: 'left', target: { type: 'stop', stop: 1 } },
    ],
  },
  {
    name: '院门 · 祭坛方向',
    caption: '内院正中是大铜祭坛，长二十肘、宽二十肘、高十肘；右前方是铸成的铜海，立在十二只铜牛背上，海口径十肘。',
    grade: '经文写明',
    ref: '历代志下 4:1–2',
    image: '/temple-tour/solomon-stop1-courtyard.webp',
    imageAlt: '复原效果图：圣殿内院，铜祭坛与立在铜牛背上的铜海，背景是殿廊与两根铜柱',
    detailIds: ['bronze-altar', 'bronze-sea', 'laver-stands'],
    timeLabel: '清晨',
    dayLine: '祭司的一天从清晨开始：先除去坛上的灰，再献上清晨当献的羔羊。',
    variants: [
      {
        label: '清晨',
        image: '/temple-tour/solomon-stop1-dawn.webp',
        imageAlt: '复原效果图：清晨的圣殿内院，铜祭坛上小火与轻烟，一位祭司提着灰铲走开，晨光斜照殿廊铜柱',
      },
      {
        label: '白昼',
        image: '/temple-tour/solomon-stop1-courtyard.webp',
        imageAlt: '复原效果图：圣殿内院，铜祭坛与立在铜牛背上的铜海，背景是殿廊与两根铜柱',
      },
      {
        label: '黄昏',
        image: '/temple-tour/solomon-stop1-dusk.webp',
        imageAlt: '复原效果图：黄昏的圣殿内院，铜祭坛火焰在暮色里发亮，院中灯火初上',
      },
    ],
  },
  {
    name: '圣所入口',
    caption: '殿廊前立着两根铜柱，右边的名叫雅斤，左边的名叫波阿斯，柱高十八肘。主殿本身长六十肘、宽二十肘、高三十肘。',
    grade: '经文写明',
    ref: '列王纪上 6:2；7:15–21',
    image: '/temple-tour/solomon-stop2-porch.webp',
    imageAlt: '复原效果图：圣殿殿廊入口，两根带石榴柱头的铜柱与包金的殿门',
    detailIds: ['pillars', 'doors'],
    timeLabel: '上午',
    dayLine: '供职的祭司进殿，先经过殿廊前的两根铜柱。',
  },
  {
    name: '圣所内',
    caption: '圣所长四十肘。两旁各有五个金灯台，北侧摆着陈设饼桌，桌上常摆陈设饼十二个；正前方幔子旁边是金香坛。',
    grade: '经文写明',
    ref: '列王纪上 6:17；7:48–49；利未记 24:5–8',
    image: '/temple-tour/solomon-stop3-holy.webp',
    imageAlt: '复原效果图：圣所内部，香柏木雕刻包金墙面、两旁金灯台、陈设饼桌与幔子前的金香坛',
    detailIds: ['menorah', 'showbread', 'incense-altar'],
    timeLabel: '上午',
    dayLine: '进到圣所，整理金灯台、添油剪花；安息日更换陈设饼。',
    variants: [
      {
        label: '白昼',
        image: '/temple-tour/solomon-stop3-holy.webp',
        imageAlt: '复原效果图：圣所内部，香柏木雕刻包金墙面、两旁金灯台、陈设饼桌与幔子前的金香坛',
      },
      {
        label: '黄昏 · 点灯',
        image: '/temple-tour/solomon-stop3-evening.webp',
        imageAlt: '复原效果图：黄昏的圣所，金灯台全部点着，灯光照着包金的雕花墙、陈设饼桌与幔子前的金香坛，一位祭司在旁整理灯盏',
      },
    ],
  },
  {
    name: '幔前',
    caption: '幔子用蓝色、紫色、朱红色线和细麻织成，上面绣着基路伯。幔子后面是至圣所，长宽高都是二十肘，约柜安放在两个大基路伯的翅膀底下。',
    grade: '经文写明',
    ref: '历代志下 3:14；列王纪上 6:20；8:6–7',
    image: '/temple-tour/solomon-stop4-veil.webp',
    imageAlt: '复原效果图：绣着基路伯的蓝紫朱红幔子与幔子前的金香坛',
    detailIds: ['veil', 'incense-altar', 'ark-cherubim'],
    timeLabel: '清晨与黄昏',
    dayLine: '早晚两次，祭司在幔子前的金香坛上烧香。',
  },
  {
    name: '洗濯 · 铜海与盆座',
    caption:
      '铜海是给祭司洗濯的；十个铜盆座分列殿前两边，盆里的水用来洗燔祭牲。律法吩咐：祭司进殿、近坛供职，先要洗手洗脚。',
    grade: '经文写明',
    ref: '历代志下 4:6；出埃及记 30:17–21',
    image: '/temple-tour/solomon-stop5-sea.webp',
    imageAlt: '复原效果图：铜海立在十二只铜牛背上，旁边是带铜轮的铜盆座，一位祭司正在盆边洗手',
    detailIds: ['bronze-sea', 'laver-stands'],
    timeLabel: '清晨',
    dayLine: '祭司供职，先要洗手洗脚，然后才可以进殿、近坛。',
  },
  {
    name: '至圣所 · 约柜',
    caption:
      '幔子后面是至圣所，约柜安放在两个大基路伯的翅膀底下，柜里惟有摩西放的两块石版。这一站是隔着幔子望进去的复原图——照律法，平日连祭司也不能进去。',
    grade: '经文写明',
    ref: '列王纪上 8:6–9；利未记 16',
    image: '/temple-tour/details/detail-ark-cherubim.webp',
    imageAlt: '复原效果图：至圣所内两个大基路伯翅膀张开，遮掩着下面的约柜',
    detailIds: ['ark-cherubim', 'veil'],
    timeLabel: '一年一次',
    dayLine: '平日没有人进至圣所；只有大祭司在赎罪日一年一次独自进去，带着血为自己和百姓赎罪。',
  },
  {
    name: '旁屋 · 旋梯与府库',
    caption:
      '主殿三面围着三层旁屋，下层宽五肘，中层六肘，上层七肘，一层比一层宽；从旁边的门进去，有旋梯可以上到中层和上层。所罗门把大卫分别为圣的金银器皿，都收进耶和华殿的府库。',
    grade: '经文写明',
    ref: '列王纪上 6:5–8；7:51',
    image: '/temple-tour/solomon-stop7-side.webp',
    imageAlt: '复原效果图：主殿外侧三层旁屋，一层比一层宽，旁边有旋梯与上行的门',
    detailIds: [],
    timeLabel: '白昼',
    dayLine: '旁屋是守殿的人歇息、存放器具的地方，府库收藏献给耶和华的金银器皿。',
  },
  {
    name: '黄昏 · 晚祭与祝福',
    caption:
      '黄昏献上另一只羔羊和素祭、奠祭，一天两次的常献祭就完成了。祭司在殿前举手为百姓祝福，用的是耶和华吩咐的话：「愿耶和华赐福给你，保护你。愿耶和华使他的脸光照你，赐恩给你。愿耶和华向你仰脸，赐你平安。」',
    grade: '经文写明',
    ref: '出埃及记 29:38–41；民数记 6:22–27',
    image: '/temple-tour/solomon-stop8-blessing.webp',
    imageAlt: '复原效果图：黄昏时祭司们在殿前台阶上举手祝福，院中的百姓低头领受，铜祭坛的火在旁燃烧',
    detailIds: ['bronze-altar'],
    timeLabel: '黄昏',
    dayLine: '一天的供职在祝福里结束：祭司举手，百姓低头。',
  },
];
