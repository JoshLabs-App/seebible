/**
 * 十二使徒专辑（下）：多马、马太、亚勒腓的儿子雅各、达太、奋锐党的西门、加略人犹大，
 * 以及补上犹大职分的马提亚（徒 1:26）。史料分级见 ./types.ts。
 */

import { JUDEA_SAMARIA_RING } from './apostlesPart1';
import { circleRing, type ApostleProfile } from './types';

/** 帕提亚 / 波斯（今伊朗高原）的大概范围：多马、西门、达太的传统都提到这一带 */
const PERSIA_RING: [number, number][] = [
  [37.6, 44.8],
  [38.3, 49.0],
  [37.4, 55.0],
  [36.3, 61.0],
  [32.0, 61.3],
  [29.6, 57.0],
  [27.6, 52.6],
  [30.1, 48.6],
  [33.2, 45.8],
];

/** 大亚美尼亚（亚美尼亚教会尊巴多罗买、达太为开教使徒） */
const ARMENIA_RING: [number, number][] = [
  [41.3, 42.6],
  [41.2, 46.4],
  [39.3, 47.0],
  [38.2, 44.2],
  [38.6, 41.6],
  [40.3, 41.4],
];

export const APOSTLES_PART2: ApostleProfile[] = [
  {
    id: 'thomas',
    nameZh: '多马',
    nameEn: 'Thomas',
    alsoCalled: '低土马（双生子）',
    tagline: '那个要摸了钉痕才信的门徒；传统说他往东走得最远，经帕提亚到了印度。',
    portraitUrl: '/sprites/persons/thomas/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '耶稣要回犹太地去拉撒路那里时，他对门徒说：「我们也去和他同死吧。」', refs: ['约 11:16'] },
      { kind: 'nt', text: '复活的主第一次显现时他不在场，说非摸到钉痕不信；八天后耶稣再显现，他说：「我的主，我的神！」', refs: ['约 20:24-29'] },
      { kind: 'nt', text: '新约最后提到他，是在提比哩亚海边打鱼、在耶路撒冷楼房里祷告。', refs: ['约 21:2', '徒 1:13'] },
    ],
    traditions: [
      { kind: 'early', text: '俄利根说多马抽签分到帕提亚（今伊朗高原一带）。', refs: ['优西比乌《教会史》3.1（引俄利根）'] },
      { kind: 'early', text: '三世纪在以得撒写成的《多马行传》说，他被卖给印度王贡多法勒斯的商人，在印度传道，最后被另一位国王的士兵用矛刺死。出土钱币证实，一世纪确有一位名叫贡多法勒斯的印度-帕提亚国王，统治今巴基斯坦北部一带。', refs: ['《多马行传》（3 世纪，叙利亚文）'] },
      { kind: 'early', text: '四世纪叙利亚的以法莲在诗中说多马的遗骨被运回以得撒；四世纪末的女朝圣者埃格里亚也到过以得撒的多马墓。', refs: ['以法莲的叙利亚文诗歌', '《埃格里亚游记》'] },
      { kind: 'late', text: '印度喀拉拉的「多马基督徒」世代相传：他公元 52 年在克兰加诺尔（古港穆济里斯）上岸，建立七间半教会，72 年在今金奈的麦拉坡附近殉道，墓上就是今天的圣多马大殿。这份传统很古老，但成文记载较晚。', refs: ['喀拉拉多马基督徒传统'] },
    ],
    ending: { kind: 'early', text: '《多马行传》说他在印度被矛刺死；印度传统把地点定在金奈的圣多马山。', refs: ['《多马行传》', '喀拉拉多马基督徒传统'] },
    disagreement: '「帕提亚」与「印度」两说早就并存；印度是指西北的贡多法勒斯王国，还是南印度的喀拉拉与金奈，各有主张。二世纪的赫拉克利昂甚至认为多马没有殉道。',
    regions: [
      { id: 'thomas-parthia', nameZh: '帕提亚', modernZh: '今伊朗高原', kind: 'early', ring: PERSIA_RING },
      {
        id: 'thomas-gandhara',
        nameZh: '贡多法勒斯的王国',
        modernZh: '今巴基斯坦北部、阿富汗东部',
        kind: 'early',
        ring: [
          [35.2, 69.3],
          [35.6, 73.6],
          [32.4, 75.2],
          [29.6, 71.6],
          [30.4, 68.2],
          [32.8, 68.4],
        ],
      },
      {
        id: 'thomas-malabar',
        nameZh: '马拉巴尔海岸',
        modernZh: '今印度喀拉拉邦',
        kind: 'late',
        ring: [
          [12.6, 74.85],
          [12.2, 75.9],
          [10.2, 77.2],
          [8.2, 77.6],
          [8.15, 76.95],
          [10.4, 75.95],
        ],
      },
      { id: 'thomas-coromandel', nameZh: '麦拉坡', modernZh: '今印度金奈', kind: 'late', ring: circleRing(13.03, 80.2, 40) },
    ],
    sites: [
      { id: 'thomas-edessa', nameZh: '以得撒', lat: 37.159, lon: 38.791, kind: 'early', note: '《多马行传》写成处，四世纪的多马墓所在' },
      { id: 'thomas-taxila', nameZh: '塔克西拉', lat: 33.746, lon: 72.787, kind: 'early', note: '贡多法勒斯王国的大城' },
      { id: 'thomas-muziris', nameZh: '克兰加诺尔', lat: 10.226, lon: 76.198, kind: 'late', note: '传统中公元 52 年上岸处' },
      { id: 'thomas-mylapore', nameZh: '麦拉坡', lat: 13.0336, lon: 80.2778, kind: 'late', note: '传统中的殉道与埋葬处' },
    ],
    read: { bookId: 'john', chapter: 20, label: '约翰福音 20 章' },
  },
  {
    id: 'matthew',
    nameZh: '马太',
    nameEn: 'Matthew',
    alsoCalled: '利未',
    tagline: '迦百农的税吏，传统认为是马太福音的作者；后来的去向各地说法不一。',
    portraitUrl: '/sprites/persons/matthew/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '在迦百农的税关上坐着，耶稣说「你跟从我来」，他就起来跟从了耶稣，又在家里为耶稣大摆筵席，请了许多税吏。', refs: ['太 9:9-10', '路 5:27-29'] },
      { kind: 'nt', text: '马可、路加称他为「亚勒腓的儿子利未」，马太福音的使徒名单写作「税吏马太」。', refs: ['可 2:14', '太 10:3'] },
    ],
    traditions: [
      { kind: 'early', text: '二世纪初的帕皮亚说，马太用希伯来话编集了主的言论。优西比乌说他先向希伯来人传道，要往别处去时写下福音书留给他们。', refs: ['优西比乌《教会史》3.39（引帕皮亚）、3.24'] },
      { kind: 'early', text: '四、五世纪的鲁菲努与苏格拉底的《教会史》说马太分到「埃塞俄比亚」。', refs: ['鲁菲努《教会史》', '苏格拉底《教会史》1.19'] },
      { kind: 'late', text: '后来又有帕提亚、波斯、马其顿等说法；《黄金传说》说他在埃塞俄比亚的祭坛前被杀。', refs: ['《黄金传说》（13 世纪）'] },
    ],
    ending: { kind: 'late', text: '殉道的说法较晚；二世纪的赫拉克利昂（亚历山大的革利免引述）说马太并没有殉道。', refs: ['革利免《杂记》4.9（引赫拉克利昂）'] },
    disagreement: '古人说的「埃塞俄比亚」有时指非洲之角，有时指里海或黑海边的地区；这里按非洲的埃塞俄比亚高原画。',
    regions: [
      { id: 'matthew-galilee', nameZh: '迦百农', modernZh: '加利利海北岸', kind: 'nt', ring: circleRing(32.88, 35.6, 18) },
      { id: 'matthew-judea', nameZh: '犹太地的希伯来人', modernZh: '今以色列与巴勒斯坦中部', kind: 'early', ring: JUDEA_SAMARIA_RING },
      {
        id: 'matthew-ethiopia',
        nameZh: '埃塞俄比亚',
        modernZh: '今埃塞俄比亚北部、厄立特里亚',
        kind: 'early',
        ring: [
          [15.8, 37.0],
          [15.4, 39.6],
          [12.6, 40.4],
          [9.2, 39.6],
          [9.6, 36.6],
          [12.8, 36.1],
        ],
      },
    ],
    sites: [{ id: 'matthew-capernaum', nameZh: '迦百农', lat: 32.8803, lon: 35.5753, kind: 'nt', note: '马太的税关（太 9:9）' }],
    read: { bookId: 'matt', chapter: 9, label: '马太福音 9 章' },
  },
  {
    id: 'james_alphaeus',
    nameZh: '亚勒腓的儿子雅各',
    nameEn: 'James son of Alphaeus',
    alsoCalled: '有人认为就是「小雅各」',
    tagline: '新约只有名字，后来的去向几乎没有可靠记载。',
    portraitUrl: '/sprites/persons/james_alphaeus/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '四份使徒名单都有他，每次都排在第九位，此外没有任何事迹。', refs: ['太 10:3', '可 3:18', '路 6:15', '徒 1:13'] },
      { kind: 'nt', text: '十字架下有「小雅各」的母亲马利亚。小雅各是不是这位使徒，无法确定。', refs: ['可 15:40'] },
    ],
    traditions: [
      { kind: 'early', text: '耶柔米把他和「主的兄弟雅各」（耶路撒冷教会领袖）看成同一人，西方教会因此常把两人的事迹混在一起。今天多数学者认为是两个人。', refs: ['耶柔米《驳黑尔维迪乌斯》'] },
      { kind: 'late', text: '希腊教会的传说说他在埃及传道，在下埃及的奥斯特拉辛被钉十字架；也有叙利亚、波斯的说法。', refs: ['希腊教会圣徒传'] },
    ],
    ending: { kind: 'late', text: '没有可靠记载。各说法从埃及殉道到耶路撒冷被石头打死（这是把他和主的兄弟雅各混为一人）都有。', refs: ['希腊教会圣徒传'] },
    disagreement: '他是十二人里资料最少的一位；地图上的埃及只是后期希腊传说的大概范围。',
    regions: [
      {
        id: 'james-alphaeus-egypt',
        nameZh: '下埃及',
        modernZh: '今埃及尼罗河三角洲与西奈北岸',
        kind: 'late',
        ring: [
          [31.55, 29.9],
          [31.6, 32.3],
          [31.2, 33.9],
          [30.6, 33.6],
          [29.9, 31.3],
          [30.5, 29.9],
        ],
      },
    ],
    sites: [{ id: 'james-alphaeus-ostracine', nameZh: '奥斯特拉辛', lat: 31.13, lon: 33.43, kind: 'late', note: '传说中的殉道地（位置为大致推定）' }],
    read: { bookId: 'acts', chapter: 1, label: '使徒行传 1 章' },
  },
  {
    id: 'thaddaeus',
    nameZh: '达太',
    nameEn: 'Thaddaeus / Judas son of James',
    alsoCalled: '雅各的儿子犹大',
    tagline: '名单里的「达太」，路加称他「雅各的儿子犹大」；传统把他和以得撒、亚美尼亚连在一起。',
    portraitUrl: '/sprites/persons/thaddaeus/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '马太、马可的名单写「达太」，路加写「雅各的儿子犹大」，一般认为是同一个人。', refs: ['太 10:3', '可 3:18', '路 6:16', '徒 1:13'] },
      { kind: 'nt', text: '最后的晚餐上，「不是加略人的犹大」问耶稣：「为什么要向我们显现，不向世人显现呢？」', refs: ['约 14:22'] },
      { kind: 'nt', text: '犹大书作者自称「雅各的弟兄犹大」，一般认为是主的兄弟，不是这位使徒。', refs: ['犹 1'] },
    ],
    traditions: [
      { kind: 'early', text: '优西比乌抄录以得撒档案：耶稣升天后，多马差派达太去以得撒医好亚布加王。不过优西比乌说这位达太是「七十人之一」，后来才和使徒达太混为一人；叙利亚教会称他为亚代。', refs: ['优西比乌《教会史》1.13'] },
      { kind: 'late', text: '亚美尼亚教会尊他为最早把福音传到亚美尼亚的使徒，在那里殉道；今伊朗西北的圣达太修道院被认为是他的墓地。', refs: ['亚美尼亚教会传统'] },
      { kind: 'late', text: '西方传统说他和奋锐党的西门一同到波斯传道、一同殉道，所以两人同一天纪念（10 月 28 日）。', refs: ['《黄金传说》（13 世纪）'] },
    ],
    ending: { kind: 'late', text: '后期传统说他殉道，地点有亚美尼亚、波斯、以得撒等不同说法。', refs: ['亚美尼亚教会传统', '《黄金传说》'] },
    disagreement: '使徒达太、七十人之一的达太（亚代）、写犹大书的犹大常被混在一起，史料很难分开。',
    regions: [
      { id: 'thaddaeus-osroene', nameZh: '以得撒', modernZh: '今土耳其尚勒乌尔法一带', kind: 'early', ring: circleRing(37.16, 38.79, 90) },
      { id: 'thaddaeus-armenia', nameZh: '大亚美尼亚', modernZh: '今亚美尼亚、土耳其东部、伊朗西北部', kind: 'late', ring: ARMENIA_RING },
      { id: 'thaddaeus-persia', nameZh: '波斯', modernZh: '今伊朗', kind: 'late', ring: PERSIA_RING },
    ],
    sites: [
      { id: 'thaddaeus-edessa', nameZh: '以得撒', lat: 37.159, lon: 38.791, kind: 'early', note: '亚布加王的都城' },
      { id: 'thaddaeus-monastery', nameZh: '圣达太修道院', lat: 39.087, lon: 44.543, kind: 'late', note: '亚美尼亚传统中的墓地' },
    ],
    read: { bookId: 'john', chapter: 14, label: '约翰福音 14 章' },
  },
  {
    id: 'simon_zealot',
    nameZh: '奋锐党的西门',
    nameEn: 'Simon the Zealot',
    tagline: '名字前的「奋锐党」可能指他曾是热心的民族主义者；后来的去向说法最分散。',
    portraitUrl: '/sprites/persons/simon_zealot/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '四份使徒名单都有他。「奋锐党」原文是热心的意思，有人认为他加入过反抗罗马的派别，也可能只是说他为律法热心。', refs: ['太 10:4', '可 3:18', '路 6:15', '徒 1:13'] },
    ],
    traditions: [
      { kind: 'late', text: '西方传统说他和达太同往波斯，一同殉道，画像里常拿着锯子，因为传说他被锯成两半。', refs: ['《黄金传说》（13 世纪）'] },
      { kind: 'late', text: '东方教会的说法：他在埃及和北非传道；格鲁吉亚和阿布哈兹的传统说他到了高加索，在黑海边殉道，新阿索斯有「迦南人西门洞」。', refs: ['拜占庭圣徒传', '格鲁吉亚教会传统'] },
      { kind: 'late', text: '甚至有说他到过不列颠，这出自很晚、很不可靠的名录。', refs: ['伪多罗特名录'] },
    ],
    ending: { kind: 'late', text: '被锯死、钉十字架、在以得撒安然去世，几种说法都有，没有一种有早期史料支持。', refs: ['《黄金传说》', '拜占庭圣徒传'] },
    disagreement: '十二人里去向说法最分散的一位：波斯、埃及与北非、高加索、不列颠都有人主张。',
    regions: [
      { id: 'simon-persia', nameZh: '波斯', modernZh: '今伊朗', kind: 'late', ring: PERSIA_RING },
      { id: 'simon-caucasus', nameZh: '黑海东岸', modernZh: '今格鲁吉亚西部、阿布哈兹', kind: 'late', ring: circleRing(42.9, 41.2, 110) },
    ],
    sites: [{ id: 'simon-new-athos', nameZh: '新阿索斯', lat: 43.087, lon: 40.815, kind: 'late', note: '传统中的「迦南人西门洞」' }],
    read: { bookId: 'luke', chapter: 6, label: '路加福音 6 章' },
  },
  {
    id: 'judas_iscariot',
    nameZh: '加略人犹大',
    nameEn: 'Judas Iscariot',
    tagline: '出卖耶稣的人，没有传道的去向；他的位分后来由马提亚补上。',
    portraitUrl: '/sprites/persons/judas_iscariot/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '管钱囊的门徒，为三十块钱把耶稣交给祭司长。', refs: ['约 12:6', '太 26:14-16'] },
      { kind: 'nt', text: '马太福音说他后悔，把钱丢在殿里，出去吊死；祭司长用这钱买了窑户的一块田，叫「血田」。', refs: ['太 27:3-10'] },
      { kind: 'nt', text: '使徒行传说他用不义的工价买了一块田，以后身子仆倒，肚腹崩裂，那块田叫「亚革大马」，就是血田。', refs: ['徒 1:18-19'] },
    ],
    traditions: [
      { kind: 'early', text: '早期教会只把他当作背叛的警戒，没有关于他传道的传统。今天耶路撒冷欣嫩子谷南坡的「亚革大马」是拜占庭时期以来指认的血田。', refs: ['耶路撒冷传统地点'] },
    ],
    ending: { kind: 'nt', text: '新约有两段记载：马太说他吊死，使徒行传说他仆倒崩裂。有人认为两者可以合在一起理解，也有人认为是两种不同的传述。', refs: ['太 27:5', '徒 1:18'] },
    regions: [],
    sites: [{ id: 'judas-akeldama', nameZh: '亚革大马（血田）', lat: 31.7678, lon: 35.2317, kind: 'nt', note: '血田的传统位置（徒 1:19）' }],
    read: { bookId: 'acts', chapter: 1, label: '使徒行传 1 章' },
  },
  {
    id: 'matthias',
    nameZh: '马提亚',
    nameEn: 'Matthias',
    alsoCalled: '补上犹大职分的使徒',
    tagline: '耶稣升天后抽签选出，和十一个使徒同列；传统说他往黑海东岸传道。',
    portraitUrl: '/sprites/persons/matthias/prime_stand.webp',
    ntRecord: [
      { kind: 'nt', text: '彼得提出要从「约翰施洗起，直到主被接上升」一直与他们同在的人里选一位，作耶稣复活的见证。众人提了约瑟（巴撒巴）和马提亚，摇出马提亚来，他就和十一个使徒同列。', refs: ['徒 1:21-26'] },
      { kind: 'nt', text: '此后新约没有再提他的名字。', refs: ['徒 1:26'] },
    ],
    traditions: [
      { kind: 'early', text: '优西比乌说，据说马提亚原是耶稣差出去的七十人之一。', refs: ['优西比乌《教会史》1.12'] },
      { kind: 'late', text: '拜占庭的传统说他先在犹太传道，后来到「埃塞俄比亚」，多半是指黑海东岸的科尔基斯；格鲁吉亚传统说他葬在今巴统附近的贡约古堡（古称阿普萨罗斯）。', refs: ['尼基弗鲁斯《教会史》（14 世纪）', '格鲁吉亚教会传统'] },
      { kind: 'late', text: '拉丁传统则说他在耶路撒冷被石头打死后斩首，遗骨由君士坦丁的母亲海伦娜带到德国特里尔，今天的圣马提亚修道院。', refs: ['特里尔传统'] },
    ],
    ending: { kind: 'late', text: '殉道地有科尔基斯与耶路撒冷两说，都是后期传统。', refs: ['格鲁吉亚教会传统', '特里尔传统'] },
    disagreement: '他补的是犹大的位分，所以本专辑把他列为第十二位传道的使徒；保罗也自称使徒，但不在「十二个」之列。',
    regions: [
      { id: 'matthias-judea', nameZh: '犹太', modernZh: '今以色列与巴勒斯坦中部', kind: 'nt', ring: JUDEA_SAMARIA_RING },
      {
        id: 'matthias-colchis',
        nameZh: '科尔基斯',
        modernZh: '今格鲁吉亚西部',
        kind: 'late',
        ring: [
          [42.85, 41.2],
          [42.6, 42.9],
          [41.8, 43.1],
          [41.45, 42.3],
          [41.5, 41.55],
          [42.2, 41.55],
        ],
      },
    ],
    sites: [
      { id: 'matthias-jerusalem', nameZh: '耶路撒冷', lat: 31.778, lon: 35.235, kind: 'nt', note: '抽签选出（徒 1:26）' },
      { id: 'matthias-gonio', nameZh: '贡约古堡', lat: 41.573, lon: 41.574, kind: 'late', note: '格鲁吉亚传统中的墓地' },
      { id: 'matthias-trier', nameZh: '特里尔', lat: 49.743, lon: 6.64, kind: 'late', note: '拉丁传统中的遗骨所在' },
    ],
    read: { bookId: 'acts', chapter: 1, label: '使徒行传 1 章' },
  },
];
