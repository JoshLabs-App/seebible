/**
 * 十二使徒专辑（上）：彼得、安得烈、西庇太的儿子雅各、约翰、腓力、巴多罗买。
 * 顺序照《使徒行传》1:13 与福音书名单；史料分级见 ./types.ts。
 */

import { circleRing, type ApostleProfile } from './types';

/** 犹太、撒玛利亚与沿海平原（徒 8–10 彼得、约翰走过的地方）的大概范围 */
export const JUDEA_SAMARIA_RING: [number, number][] = [
  [32.62, 34.86],
  [32.55, 35.45],
  [32.0, 35.55],
  [31.45, 35.45],
  [31.35, 34.95],
  [31.72, 34.62],
  [32.08, 34.72],
];

/** 加利利海北岸（伯赛大、迦百农一带） */
const GALILEE_NORTH_SHORE = circleRing(32.88, 35.6, 18);

export const APOSTLES_PART1: ApostleProfile[] = [
  {
    id: 'peter',
    nameZh: '彼得',
    nameEn: 'Peter',
    alsoCalled: '西门彼得 · 矶法',
    tagline: '使徒之首，先在耶路撒冷带领教会，传统说他晚年在罗马殉道。',
    portraitUrl: '/sprites/persons/peter/elder_epistle_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '本是加利利的渔夫，由兄弟安得烈领到耶稣面前，耶稣给他起名矶法，就是彼得。', refs: ['约 1:40-42'] },
      { kind: 'nt', text: '五旬节在耶路撒冷讲道，后来到撒玛利亚、吕大、约帕，在该撒利亚给哥尼流一家施洗，把福音传给外邦人。', refs: ['徒 2', '徒 8:14', '徒 9:32-43', '徒 10'] },
      { kind: 'nt', text: '被希律亚基帕关进监里，天使救他出来后「往别处去了」。后来出席耶路撒冷会议，也到过叙利亚的安提阿。', refs: ['徒 12:17', '徒 15:7', '加 2:11'] },
      { kind: 'nt', text: '保罗提到他带着妻子出外传道。彼得前书写给本都、加拉太、加帕多家、亚细亚、庇推尼的信徒，信末从「巴比伦」问安，多数学者认为是指罗马。', refs: ['林前 9:5', '彼前 1:1', '彼前 5:13'] },
      { kind: 'nt', text: '耶稣预言他年老时要被别人束上带子，带到不愿意去的地方，「这话是指着彼得要怎样死，荣耀神」。', refs: ['约 21:18-19'] },
    ],
    traditions: [
      { kind: 'early', text: '约公元 96 年的《革利免一书》提到彼得受苦殉道；伊格那丢写信给罗马教会时也把彼得、保罗并提。', refs: ['革利免《致哥林多人前书》5', '伊格那丢《致罗马人书》4'] },
      { kind: 'early', text: '俄利根说他似乎在小亚细亚北部向分散的犹太人传道，最后到罗马，被倒钉十字架，这是他自己要求的。', refs: ['优西比乌《教会史》3.1（引俄利根）'] },
      { kind: 'early', text: '二世纪末罗马长老该犹说，梵蒂冈山上有彼得的「纪念碑」。今天圣彼得大殿下面发掘出二世纪的小神龛；里面的骨骸是不是彼得，至今有争论。', refs: ['优西比乌《教会史》2.25'] },
      { kind: 'late', text: '「主啊，你往哪里去」（Quo vadis）的故事出自二世纪末的《彼得行传》，属于故事传说。', refs: ['《彼得行传》'] },
    ],
    ending: { kind: 'early', text: '尼禄迫害时（约公元 64–68 年）在罗马被钉十字架。新约暗示他殉道，地点和方式来自早期传统。', refs: ['约 21:18-19', '优西比乌《教会史》2.25、3.1'] },
    disagreement: '「倒钉十字架」只见于俄利根以后的记载。彼得是否真的到过小亚细亚北部，连俄利根也只说「似乎」。',
    regions: [
      { id: 'peter-judea', nameZh: '犹太、撒玛利亚与沿海', modernZh: '今以色列与巴勒斯坦中部', kind: 'nt', ring: JUDEA_SAMARIA_RING },
      { id: 'peter-antioch', nameZh: '叙利亚的安提阿', modernZh: '今土耳其安塔基亚一带', kind: 'nt', ring: circleRing(36.2, 36.16, 55) },
      {
        id: 'peter-asia-minor',
        nameZh: '本都、加拉太、加帕多家',
        modernZh: '今土耳其中部与北部',
        kind: 'early',
        ring: [
          [41.15, 29.2],
          [41.95, 33.6],
          [41.35, 37.0],
          [40.95, 40.9],
          [38.6, 40.4],
          [37.9, 35.6],
          [38.1, 31.2],
          [38.9, 29.4],
          [40.25, 28.4],
        ],
      },
      { id: 'peter-rome', nameZh: '罗马', modernZh: '今意大利罗马', kind: 'early', ring: circleRing(41.9, 12.48, 45) },
    ],
    sites: [
      { id: 'peter-jerusalem', nameZh: '耶路撒冷', lat: 31.778, lon: 35.235, kind: 'nt', note: '五旬节讲道（徒 2）' },
      { id: 'peter-joppa', nameZh: '约帕', lat: 32.054, lon: 34.752, kind: 'nt', note: '在硝皮匠西门家看见异象（徒 10）' },
      { id: 'peter-antioch-site', nameZh: '安提阿', lat: 36.202, lon: 36.16, kind: 'nt', note: '保罗当面责备他（加 2:11）' },
      { id: 'peter-vatican', nameZh: '梵蒂冈山', lat: 41.9022, lon: 12.4539, kind: 'early', note: '传统中的殉道与埋葬处' },
    ],
    read: { bookId: 'john', chapter: 21, label: '约翰福音 21 章' },
  },
  {
    id: 'andrew',
    nameZh: '安得烈',
    nameEn: 'Andrew',
    tagline: '先跟从耶稣、又领哥哥彼得来的人；传统说他往黑海北岸传道，在希腊佩特雷殉道。',
    portraitUrl: '/sprites/persons/andrew/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '原是施洗约翰的门徒，伯赛大人。他先找着哥哥西门，说「我们遇见弥赛亚了」，领他到耶稣那里。', refs: ['约 1:35-44'] },
      { kind: 'nt', text: '五饼二鱼时，是他发现带着饼和鱼的孩子；有希腊人要见耶稣，腓力和他一起去告诉耶稣。', refs: ['约 6:8-9', '约 12:20-22'] },
      { kind: 'nt', text: '新约最后一次提到他，是在耶路撒冷楼房里和众使徒一同祷告。', refs: ['徒 1:13'] },
    ],
    traditions: [
      { kind: 'early', text: '俄利根说安得烈抽签分到「西古提」（Scythia），就是黑海北岸的游牧地区。', refs: ['优西比乌《教会史》3.1（引俄利根）'] },
      { kind: 'early', text: '《安得烈行传》说他在希腊亚该亚的佩特雷被钉十字架，在十字架上还向众人讲道两天。', refs: ['《安得烈行传》（2–3 世纪）'] },
      { kind: 'late', text: '「X 形十字架」是中世纪画像才固定下来的样子。他的遗骨相传在 357 年迁到君士坦丁堡；苏格兰、乌克兰（基辅）以他为传道者的说法都出现得更晚。', refs: ['《往年纪事》（12 世纪）', '中世纪圣徒传'] },
    ],
    ending: { kind: 'early', text: '传统说在佩特雷被钉十字架殉道，时间不详。新约没有记载。', refs: ['《安得烈行传》'] },
    disagreement: '「西古提」所指范围很广：罗马尼亚教会认为是多瑙河口的小西古提（今多布罗加），俄罗斯与乌克兰教会认为一路到了第聂伯河。',
    regions: [
      { id: 'andrew-galilee', nameZh: '伯赛大', modernZh: '加利利海北岸', kind: 'nt', ring: GALILEE_NORTH_SHORE },
      {
        id: 'andrew-scythia',
        nameZh: '西古提（黑海北岸）',
        modernZh: '今罗马尼亚东部到乌克兰南部、克里米亚',
        kind: 'early',
        ring: [
          [44.2, 27.8],
          [45.3, 28.0],
          [46.6, 29.6],
          [47.6, 33.0],
          [47.4, 38.6],
          [45.3, 39.6],
          [44.7, 37.2],
          [45.4, 35.6],
          [44.4, 33.6],
          [45.2, 30.6],
          [43.9, 28.7],
        ],
      },
      { id: 'andrew-achaia', nameZh: '亚该亚', modernZh: '今希腊伯罗奔尼撒北部', kind: 'early', ring: circleRing(38.1, 22.0, 65) },
    ],
    sites: [
      { id: 'andrew-bethsaida', nameZh: '伯赛大', lat: 32.91, lon: 35.631, kind: 'nt', note: '安得烈、彼得、腓力的家乡（约 1:44）' },
      { id: 'andrew-patras', nameZh: '佩特雷', lat: 38.246, lon: 21.735, kind: 'early', note: '传统中的殉道地' },
    ],
    read: { bookId: 'john', chapter: 1, label: '约翰福音 1 章' },
  },
  {
    id: 'james_zebedee',
    nameZh: '雅各',
    nameEn: 'James son of Zebedee',
    alsoCalled: '西庇太的儿子雅各 · 大雅各',
    tagline: '十二使徒中第一位殉道的，新约明确记载他在耶路撒冷被杀。',
    portraitUrl: '/sprites/persons/james_zebedee/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '约翰的哥哥，和父亲西庇太在加利利海打鱼，蒙召后撇下船和父亲跟从耶稣。耶稣称他们兄弟为「半尼其」，就是雷子。', refs: ['可 1:19-20', '可 3:17'] },
      { kind: 'nt', text: '和彼得、约翰一同见证睚鲁女儿复活、登山变像、客西马尼园的祷告。', refs: ['可 5:37', '可 9:2', '可 14:33'] },
      { kind: 'nt', text: '耶稣对他们兄弟说：「我所喝的杯，你们也要喝。」', refs: ['可 10:39'] },
      { kind: 'nt', text: '约公元 44 年，希律亚基帕一世「用刀杀了约翰的哥哥雅各」。', refs: ['徒 12:1-2'] },
    ],
    traditions: [
      { kind: 'early', text: '亚历山大的革利免记载：告他的人看见他的见证后也信了主，和他一同被斩首。', refs: ['优西比乌《教会史》2.9（引革利免）'] },
      { kind: 'late', text: '约七世纪起才有他曾到西班牙传道的说法；九世纪西班牙西北部「发现」他的坟墓，就是今天的圣地亚哥-德孔波斯特拉，成为著名的朝圣路终点。', refs: ['《使徒名录》（约 7 世纪）', '中世纪西班牙传统'] },
    ],
    ending: { kind: 'nt', text: '约公元 44 年在耶路撒冷被希律亚基帕一世用刀杀害。', refs: ['徒 12:2'] },
    disagreement: '他殉道很早（约 44 年），新约和早期教父都没有提到他去西班牙，所以多数学者认为西班牙传道是后来的传说。',
    regions: [
      { id: 'james-galilee', nameZh: '加利利海', modernZh: '今以色列北部', kind: 'nt', ring: GALILEE_NORTH_SHORE },
      { id: 'james-jerusalem', nameZh: '耶路撒冷', modernZh: '今耶路撒冷', kind: 'nt', ring: circleRing(31.778, 35.235, 25) },
      {
        id: 'james-iberia',
        nameZh: '西班牙（伊比利亚）',
        modernZh: '今西班牙、葡萄牙',
        kind: 'late',
        ring: [
          [43.6, -8.9],
          [43.5, -1.8],
          [42.4, 3.2],
          [40.6, 0.6],
          [38.7, 0.2],
          [36.7, -2.1],
          [36.1, -5.6],
          [37.1, -8.9],
          [38.7, -9.4],
          [42.0, -8.9],
        ],
      },
    ],
    sites: [
      { id: 'james-jerusalem-site', nameZh: '耶路撒冷', lat: 31.778, lon: 35.235, kind: 'nt', note: '被希律用刀杀害（徒 12:2）' },
      { id: 'james-compostela', nameZh: '圣地亚哥-德孔波斯特拉', lat: 42.8805, lon: -8.5457, kind: 'late', note: '九世纪起相传的坟墓' },
    ],
    read: { bookId: 'acts', chapter: 12, label: '使徒行传 12 章' },
  },
  {
    id: 'john',
    nameZh: '约翰',
    nameEn: 'John son of Zebedee',
    alsoCalled: '西庇太的儿子约翰',
    tagline: '耶路撒冷教会的柱石，传统说他晚年住在以弗所，是唯一安享晚年的使徒。',
    portraitUrl: '/sprites/persons/john/elder_patmos_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '雅各的弟弟，加利利渔夫。耶稣在十字架上把母亲马利亚交托给「所爱的门徒」，传统认为就是约翰。', refs: ['可 1:19-20', '约 19:26-27'] },
      { kind: 'nt', text: '和彼得一同在圣殿医好瘸腿的人、在公会前受审，又一同到撒玛利亚。', refs: ['徒 3:1-10', '徒 4:13', '徒 8:14-25'] },
      { kind: 'nt', text: '保罗称他和彼得、主的兄弟雅各为耶路撒冷教会的「柱石」。', refs: ['加 2:9'] },
      { kind: 'nt', text: '启示录的作者自称约翰，「为神的道，并为给耶稣作的见证，曾在那名叫拔摩的海岛上」。', refs: ['启 1:9'] },
    ],
    traditions: [
      { kind: 'early', text: '爱任纽说约翰在以弗所写成福音书，一直住到图拉真皇帝时（公元 98 年以后）。俄利根说他分到亚细亚，在以弗所去世。', refs: ['爱任纽《驳异端》3.1.1、3.3.4', '优西比乌《教会史》3.1'] },
      { kind: 'early', text: '德尔图良说他在罗马被丢进滚油里却毫发无伤，随后被流放到海岛。', refs: ['德尔图良《论异端的时效》36'] },
      { kind: 'late', text: '以弗所城外的圣约翰大殿，是六世纪查士丁尼皇帝在传统中的约翰墓上建造的。', refs: ['以弗所考古'] },
    ],
    ending: { kind: 'early', text: '传统说他在以弗所年老安息，大约是一世纪末。约翰福音也记有「那门徒不死」的传言，并说明耶稣并没有这样说。', refs: ['约 21:22-23', '爱任纽《驳异端》3.3.4'] },
    disagreement: '启示录的约翰、写福音书的「所爱的门徒」、使徒约翰是不是同一人，自古就有不同看法；二世纪的帕皮亚还提到一位「长老约翰」。',
    regions: [
      { id: 'john-judea', nameZh: '犹太与撒玛利亚', modernZh: '今以色列与巴勒斯坦中部', kind: 'nt', ring: JUDEA_SAMARIA_RING },
      {
        id: 'john-asia',
        nameZh: '亚细亚省',
        modernZh: '今土耳其西部',
        kind: 'early',
        ring: [
          [39.7, 26.2],
          [39.6, 28.6],
          [38.5, 29.8],
          [37.5, 28.9],
          [37.3, 27.3],
          [38.2, 26.3],
        ],
      },
    ],
    sites: [
      { id: 'john-patmos', nameZh: '拔摩岛', lat: 37.31, lon: 26.55, kind: 'nt', note: '启示录作者被放逐之地（启 1:9）' },
      { id: 'john-ephesus', nameZh: '以弗所', lat: 37.9395, lon: 27.3417, kind: 'early', note: '传统中晚年居住与埋葬之地' },
    ],
    read: { bookId: 'john', chapter: 19, label: '约翰福音 19 章' },
  },
  {
    id: 'philip',
    nameZh: '腓力',
    nameEn: 'Philip',
    tagline: '伯赛大人，常领人来见耶稣；传统说他在弗吕家的希拉波利斯殉道。',
    portraitUrl: '/sprites/persons/philip/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '伯赛大人，和安得烈、彼得同城。耶稣说「来跟从我」，他就去找拿但业，说「你来看」。', refs: ['约 1:43-46'] },
      { kind: 'nt', text: '五千人吃饱以前，耶稣问他「我们从哪里买饼」；有希腊人托他求见耶稣；他求耶稣「将父显给我们看」。', refs: ['约 6:5-7', '约 12:21-22', '约 14:8-9'] },
      { kind: 'nt', text: '注意：使徒行传 6、8、21 章那位在撒玛利亚传道、给埃提阿伯太监施洗的「传福音的腓力」，是七位执事之一，不是这位使徒。', refs: ['徒 6:5', '徒 8:5-40', '徒 21:8-9'] },
    ],
    traditions: [
      { kind: 'early', text: '二世纪末以弗所主教波利克拉特（Polycrates）写道：「十二使徒之一的腓力，安睡在希拉波利斯，还有他两个守童身到老的女儿。」', refs: ['优西比乌《教会史》3.31、5.24（引波利克拉特）'] },
      { kind: 'late', text: '四世纪的《腓力行传》说他在希拉波利斯被倒挂钉死。2011 年意大利考古队在希拉波利斯（今土耳其棉花堡）发掘出一座被认为是腓力墓的建筑，学界未有定论。', refs: ['《腓力行传》（4 世纪）', '希拉波利斯考古'] },
    ],
    ending: { kind: 'early', text: '早期传统说他葬在希拉波利斯；是殉道还是安然去世，说法不一。', refs: ['优西比乌《教会史》3.31'] },
    disagreement: '波利克拉特说的「有女儿的腓力」，很像使徒行传 21 章那位有四个女儿的传福音的腓力，两人可能很早就被混为一人。二世纪的赫拉克利昂还认为腓力没有殉道。',
    regions: [
      { id: 'philip-galilee', nameZh: '伯赛大', modernZh: '加利利海北岸', kind: 'nt', ring: GALILEE_NORTH_SHORE },
      {
        id: 'philip-phrygia',
        nameZh: '弗吕家',
        modernZh: '今土耳其西南部内陆',
        kind: 'early',
        ring: [
          [38.95, 29.1],
          [38.7, 31.4],
          [37.7, 31.1],
          [37.45, 29.1],
          [38.15, 28.5],
        ],
      },
    ],
    sites: [
      { id: 'philip-bethsaida', nameZh: '伯赛大', lat: 32.91, lon: 35.631, kind: 'nt', note: '腓力的家乡（约 1:44）' },
      { id: 'philip-hierapolis', nameZh: '希拉波利斯', lat: 37.925, lon: 29.126, kind: 'early', note: '传统中的埋葬地' },
    ],
    read: { bookId: 'john', chapter: 1, label: '约翰福音 1 章' },
  },
  {
    id: 'bartholomew',
    nameZh: '巴多罗买',
    nameEn: 'Bartholomew',
    alsoCalled: '常被认为就是拿但业',
    tagline: '新约只留下名字；早期说他到过「印度」，亚美尼亚教会尊他为开教使徒之一。',
    portraitUrl: '/sprites/persons/bartholomew/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '四份使徒名单都有他的名字，三卷对观福音都把他排在腓力后面，此外没有任何事迹。', refs: ['太 10:3', '可 3:18', '路 6:14', '徒 1:13'] },
      { kind: 'nt', text: '约翰福音不提巴多罗买，却有一位被腓力领来的拿但业，是加利利的迦拿人。所以很多人认为二人是同一位，但这只是推论。', refs: ['约 1:45-51', '约 21:2'] },
    ],
    traditions: [
      { kind: 'early', text: '二世纪末亚历山大的潘代努到「印度」，发现当地有人保存着巴多罗买留下的希伯来文马太福音。这里的「印度」可能指阿拉伯南部或埃塞俄比亚一带，不一定是今天的印度。', refs: ['优西比乌《教会史》5.10'] },
      { kind: 'late', text: '亚美尼亚教会传统说，他和达太把福音传到大亚美尼亚，在阿尔巴诺波利被剥皮殉道，所以画像里他常拿着刀。', refs: ['亚美尼亚教会传统', '《黄金传说》（13 世纪）'] },
      { kind: 'late', text: '遗骨相传先到利帕里岛，再到意大利贝内文托，后来一部分到了罗马台伯岛的圣巴多罗买堂。', refs: ['中世纪圣髑记载'] },
    ],
    ending: { kind: 'late', text: '后期传统说在亚美尼亚殉道（剥皮或斩首），地点阿尔巴诺波利在哪里已不确定。', refs: ['亚美尼亚教会传统'] },
    disagreement: '「印度」与「亚美尼亚」两说并存；殉道方式也有剥皮、斩首、钉十字架几种说法。',
    regions: [
      {
        id: 'bartholomew-armenia',
        nameZh: '大亚美尼亚',
        modernZh: '今亚美尼亚、土耳其东部、伊朗西北部',
        kind: 'late',
        ring: [
          [41.3, 42.6],
          [41.2, 46.4],
          [39.3, 47.0],
          [38.2, 44.2],
          [38.6, 41.6],
          [40.3, 41.4],
        ],
      },
    ],
    sites: [
      { id: 'bartholomew-cana', nameZh: '迦拿', lat: 32.746, lon: 35.338, kind: 'nt', note: '如果他就是拿但业，这是他的家乡（约 21:2）' },
    ],
    read: { bookId: 'john', chapter: 1, label: '约翰福音 1 章' },
  },
];
