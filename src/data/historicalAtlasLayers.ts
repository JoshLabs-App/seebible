/**
 * 历史纵深与圣地真实海拔剖面数据层
 *
 * 包含三大模块：
 * 1. IMPERIAL_EPOCHS：8 个连续历史时期（前 2100 至公元 95），重点衔接「两约之间 400 年」
 * 2. JERUSALEM_TIMELAPSE：耶路撒冷一城千年 7 个时光切片（撒冷小城至公元 70 年）
 * 3. ELEVATION_PROFILES：6 条圣经地理真实海拔剖面线（含海平面 0m 与约旦裂谷负海拔）
 */

import type { ArchaeologicalCertainty, SceneId } from '../cartridges/types';
import type { BibleEraId } from './bibleWorldTypes';
import { EXTRA_ELEVATION_PROFILES } from './elevationProfilesExtras';

export interface ImperialSubPhase {
  label: string;
  years: string;
  note: string;
}

export interface ImperialEpochSpec {
  id: string;
  eraId: BibleEraId;
  order: number;
  yearLabel: string;
  empireName: string;
  shortName: string;
  capitalName: string;
  capitalLatLon: [number, number];
  focusView: [number, number, number];
  bibleContext: string;
  worldContext: string;
  keyShift: string;
  certainty: ArchaeologicalCertainty;
  isIntertestamental?: boolean;
  featuredSceneId?: SceneId;
  subPhases?: ImperialSubPhase[];
  /** 真实大致控制圈经纬度多边形轮廓 [lat, lon][]，供 4K 地球图层消费 */
  territoryPoints: [number, number][];
}

export interface JerusalemTimelapseSlice {
  id: string;
  order: number;
  title: string;
  yearLabel: string;
  populationEstimate: string;
  walledAreaHa: number;
  walledAreaLabel: string;
  keyStructure: string;
  structureHeightM: number;
  scriptureRef: string;
  historicalFact: string;
  certainty: ArchaeologicalCertainty;
  focusLatLon: [number, number, number];
  sceneId?: SceneId;
}

export interface ElevationSamplePoint {
  id: string;
  distanceKm: number;
  elevationM: number;
  label: string;
  lat: number;
  lon: number;
  note: string;
}

export interface ElevationProfileSpec {
  id: string;
  title: string;
  subtitle: string;
  biblePrinciple: string;
  scriptureRef: string;
  minElevationM: number;
  maxElevationM: number;
  totalDistanceKm: number;
  points: ElevationSamplePoint[];
}

export const IMPERIAL_EPOCHS: ImperialEpochSpec[] = [
  {
    id: 'sumer_middle_egypt',
    eraId: 'genesis',
    order: 1,
    yearLabel: '约前 2100 至前 1700',
    empireName: '苏美尔吾珥第三王朝 · 古巴比伦与埃及中王国',
    shortName: '列祖与两河城邦',
    capitalName: '吾珥 / 巴比伦',
    capitalLatLon: [30.96, 46.1],
    focusView: [32.4, 39.8, 0.5],
    bibleContext: '亚伯拉罕出吾珥经哈兰入迦南，雅各迁居示剑与希伯仑，约瑟入埃及为相。',
    worldContext: '中国夏代二里头文化；汉谟拉比法典制定；埃及第十二王朝修筑法尤姆水利。',
    keyShift: '人类文明在两河与尼罗河两大冲积平原定型，迦南处于两大强权之间的新月沃土走廊。',
    certainty: 'certain',
    featuredSceneId: 'ch33',
    territoryPoints: [
      [30.0, 48.2],
      [33.4, 44.4],
      [36.8, 39.0],
      [35.8, 35.8],
      [31.5, 34.5],
      [29.8, 31.2],
      [25.7, 32.6],
      [27.2, 34.0],
      [30.2, 35.0],
      [32.1, 41.0],
      [29.8, 46.8],
    ],
  },
  {
    id: 'egypt_new_kingdom',
    eraId: 'exodus_conquest',
    order: 2,
    yearLabel: '约前 1550 至前 1200',
    empireName: '埃及新王国与赫梯帝国对峙期',
    shortName: '埃及新王国',
    capitalName: '兰塞 / 底比斯',
    capitalLatLon: [30.8, 31.83],
    focusView: [29.8, 34.1, 0.36],
    bibleContext: '以色列人在歌珊受苦役，摩西领百姓出埃及、过红海、西奈领律法，约书亚进迦南。',
    worldContext: '中国商朝盘庚迁殷与甲骨文；迈锡尼文明兴盛；埃及拉美西斯二世与赫梯签卡迭石和约。',
    keyShift: '埃及势力北扩至迦南与叙利亚，随后青铜时代晚期危机使迦南城邦削弱，以色列得以立国。',
    certainty: 'certain',
    featuredSceneId: 'exodus',
    territoryPoints: [
      [24.1, 32.9],
      [26.5, 31.8],
      [31.2, 29.9],
      [31.5, 34.4],
      [33.9, 35.5],
      [36.2, 36.6],
      [37.2, 33.0],
      [33.0, 36.2],
      [29.5, 35.0],
      [27.8, 34.3],
      [24.5, 33.8],
    ],
  },
  {
    id: 'monarchy_assyria',
    eraId: 'kingdom_exile',
    order: 3,
    yearLabel: '约前 1050 至前 612',
    empireName: '以色列联合王国至新亚述帝国',
    shortName: '王国与亚述帝国',
    capitalName: '耶路撒冷 / 尼尼微',
    capitalLatLon: [31.78, 35.23],
    focusView: [33.2, 38.6, 0.46],
    bibleContext: '大卫建都耶路撒冷、所罗门建第一圣殿；王国南北分裂，主前 722 年北国被亚述所灭。',
    worldContext: '中国西周至春秋初期；希腊荷马史诗与城邦兴起；亚述提革拉毗尼色三世建铁器常备军。',
    keyShift: '亚述首创跨区行省与人口迁徙制度，改变近东民族版图，先知书密集发出审判与盼望信息。',
    certainty: 'certain',
    featuredSceneId: 'kingdom',
    territoryPoints: [
      [30.0, 31.2],
      [31.8, 35.2],
      [35.5, 35.8],
      [37.8, 40.2],
      [36.4, 43.2],
      [33.3, 44.4],
      [30.5, 47.8],
      [31.0, 40.5],
      [29.6, 35.0],
    ],
  },
  {
    id: 'babylon_persia',
    eraId: 'kingdom_exile',
    order: 4,
    yearLabel: '前 612 至前 430',
    empireName: '新巴比伦帝国与波斯阿契美尼德王朝',
    shortName: '巴比伦与波斯',
    capitalName: '巴比伦 / 书珊',
    capitalLatLon: [32.54, 44.42],
    focusView: [32.6, 42.5, 0.56],
    bibleContext: '前 586 年圣殿被毁犹大被掳；前 538 年居鲁士下诏准归回，以斯拉、尼希米与玛拉基完成旧约。',
    worldContext: '中国春秋末至战国初（孔子、老子）；希腊希波战争与伯里克利雅典黄金时代。',
    keyShift: '波斯帝国允许各族归回重建宗教圣所，亚兰语成为帝国通用行政语，但犹大地仍为河西总督辖下小省。',
    certainty: 'certain',
    territoryPoints: [
      [25.7, 32.6],
      [31.2, 29.9],
      [38.4, 27.1],
      [41.0, 29.0],
      [39.9, 41.3],
      [36.2, 50.0],
      [29.9, 52.9],
      [27.2, 56.3],
      [30.5, 47.8],
      [31.8, 35.2],
    ],
  },
  {
    id: 'intertestamental_400',
    eraId: 'kingdom_exile',
    order: 5,
    yearLabel: '前 430 至前 4（两约之间 400 年）',
    empireName: '希腊化诸国、马加比独立与罗马介入',
    shortName: '两约之间 400 年',
    capitalName: '耶路撒冷 / 亚历山大港',
    capitalLatLon: [31.78, 35.23],
    focusView: [33.4, 32.8, 0.52],
    bibleContext: '虽无正典先知发声，却预备了新约全部舞台：希腊语七十士译本、会堂制度、法利赛与撒都该派形成。',
    worldContext: '中国战国中后期至秦汉一统、丝绸之路开辟；亚历山大东征、罗马击败迦太基并东扩地中海。',
    keyShift: '从波斯亚兰语文化圈转入希腊化城市文明，再进入罗马和平与公路网，精准对接前 4 年基督降生。',
    certainty: 'certain',
    isIntertestamental: true,
    subPhases: [
      {
        label: '1. 波斯末期',
        years: '前 430 至前 332',
        note: '玛拉基与尼希米之后犹大由大祭司兼理内政，撒玛利亚人在基利心山另立圣殿。',
      },
      {
        label: '2. 马其顿亚历山大',
        years: '前 332 至前 323',
        note: '亚历山大大帝横扫波斯、进驻耶路撒冷并建亚历山大港，通用希腊语（Koine）迅速普及。',
      },
      {
        label: '3. 托勒密与塞琉古',
        years: '前 323 至前 167',
        note: '埃及托勒密王朝促成旧约七十士希腊文译本；后塞琉古安条克四世亵渎圣殿引发反抗。',
      },
      {
        label: '4. 马加比独立王朝',
        years: '前 167 至前 63',
        note: '哈斯蒙尼家族起义洁净圣殿（修殿节起源，约 10:22），犹大获得约百年短暂自主。',
      },
      {
        label: '5. 罗马庞培与大希律',
        years: '前 63 至前 4',
        note: '庞培攻入耶路撒冷划归罗马体系；以土买人大希律受封犹太王并扩建第二圣殿，直抵新约开篇。',
      },
    ],
    territoryPoints: [
      [31.2, 29.9],
      [37.9, 23.7],
      [40.6, 22.9],
      [41.0, 29.0],
      [36.2, 36.2],
      [33.3, 44.4],
      [32.5, 48.0],
      [30.0, 35.5],
      [27.5, 31.2],
    ],
  },
  {
    id: 'roman_augustus_gospels',
    eraId: 'gospels',
    order: 6,
    yearLabel: '前 4 至公元 33',
    empireName: '罗马帝国（奥古斯都至提比留 · 希律分封）',
    shortName: '罗马盛世与四福音',
    capitalName: '耶路撒冷 / 伯利恒',
    capitalLatLon: [31.78, 35.23],
    focusView: [32.4, 35.4, 0.28],
    bibleContext: '亚古士督下旨报名上册，主耶稣降生伯利恒、长于拿撒勒、在加利利与耶路撒冷传道受难复活。',
    worldContext: '中国西汉末至东汉初（王莽新朝、汉光武帝）；罗马帝国元首制稳固，地中海海盗清剿。',
    keyShift: '罗马总督彼拉多与希律分封王共管巴勒斯坦，十字架刑罚与罗马驻军构成了福音书的真实政治背景。',
    certainty: 'certain',
    featuredSceneId: 'galilee',
    territoryPoints: [
      [41.9, 12.5],
      [43.3, 16.4],
      [37.9, 23.7],
      [38.4, 27.1],
      [36.2, 36.2],
      [31.8, 35.2],
      [31.2, 29.9],
      [36.8, 10.2],
    ],
  },
  {
    id: 'roman_apostolic',
    eraId: 'acts_paul',
    order: 7,
    yearLabel: '公元 33 至 68',
    empireName: '罗马帝国（克劳狄至尼禄 · 地中海大道与航线）',
    shortName: '使徒行传与罗马大道',
    capitalName: '安提阿 / 罗马',
    capitalLatLon: [36.2, 36.16],
    focusView: [37.4, 24.8, 0.54],
    bibleContext: '福音从耶路撒冷出安提阿，保罗三次宣教走遍小亚细亚与希腊，最终循海路押解至罗马。',
    worldContext: '中国东汉明帝时期（永平求法同期）；罗马大道贯通亚欧非，庞贝城与尼禄大火时期。',
    keyShift: '罗马铺砌石板大道（如伊格那丢大道）与埃及运粮海船航线，让福音在三十年内传遍帝国核心城邦。',
    certainty: 'certain',
    featuredSceneId: 'athens',
    territoryPoints: [
      [41.9, 12.5],
      [45.4, 12.3],
      [40.6, 22.9],
      [41.0, 29.0],
      [38.4, 27.1],
      [36.2, 36.2],
      [31.8, 35.2],
      [31.2, 29.9],
      [36.8, 10.2],
    ],
  },
  {
    id: 'roman_flavian_revelation',
    eraId: 'revelation',
    order: 8,
    yearLabel: '公元 68 至 95',
    empireName: '罗马弗拉维王朝（豆米仙时期）',
    shortName: '圣殿被毁与拔摩启示',
    capitalName: '以弗所 / 拔摩海岛',
    capitalLatLon: [37.31, 26.55],
    focusView: [38.1, 27.6, 0.28],
    bibleContext: '公元 70 年耶路撒冷圣殿被毁；老使徒约翰流放拔摩海岛，致信亚细亚七教会，完成启示录。',
    worldContext: '中国东汉和帝与班超经营西域；罗马建成大斗兽场与提多凯旋门，皇帝崇拜在亚细亚盛行。',
    keyShift: '教会的地理重心从耶路撒冷全面转向安提阿、以弗所与罗马等地中海都市，迎接大逼迫下的忍耐盼望。',
    certainty: 'certain',
    featuredSceneId: 'patmos',
    territoryPoints: [
      [41.9, 12.5],
      [41.0, 29.0],
      [39.1, 27.2],
      [38.4, 27.1],
      [37.9, 27.3],
      [37.3, 26.5],
      [37.9, 23.7],
      [35.3, 25.1],
      [36.2, 36.2],
    ],
  },
];

export const JERUSALEM_TIMELAPSE: JerusalemTimelapseSlice[] = [
  {
    id: 'jlm_salem',
    order: 1,
    title: '撒冷小城',
    yearLabel: '约前 1900',
    populationEstimate: '约 1,000 至 1,500 人',
    walledAreaHa: 5,
    walledAreaLabel: '约 4.5 公顷（基训泉旁东南山脊）',
    keyStructure: '耶布斯夯土与巨石防御墙、基训泉地下水道',
    structureHeightM: 8,
    scriptureRef: '创 14:18',
    historicalFact: '亚伯拉罕时代称为「撒冷」，麦基洗德为撒冷王兼至高神祭司，城邑紧依基训泉东坡而建。',
    certainty: 'certain',
    focusLatLon: [31.774, 35.236, 0.08],
  },
  {
    id: 'jlm_david',
    order: 2,
    title: '大卫城锡安堡',
    yearLabel: '约前 1000',
    populationEstimate: '约 2,500 至 3,500 人',
    walledAreaHa: 6,
    walledAreaLabel: '约 6 公顷（大卫城窄长山脊）',
    keyStructure: '锡安保障、阶梯石构筑（米罗）与约柜帐幕',
    structureHeightM: 12,
    scriptureRef: '撒下 5:7-9',
    historicalFact: '大卫攻取耶布斯保障锡安，迁约柜入城定都，城北高处仍是阿珥楠的禾场。',
    certainty: 'certain',
    focusLatLon: [31.773, 35.236, 0.08],
  },
  {
    id: 'jlm_solomon',
    order: 3,
    title: '所罗门第一圣殿',
    yearLabel: '约前 960',
    populationEstimate: '约 12,000 至 16,000 人',
    walledAreaHa: 16,
    walledAreaLabel: '约 16 公顷（向北扩展至摩利亚圣殿山）',
    keyStructure: '所罗门圣殿（约 30 肘高）与黎巴嫩林宫',
    structureHeightM: 18,
    scriptureRef: '王上 6:2; 8:1',
    historicalFact: '圣殿山与大卫城合为一体，黎巴嫩香柏木与精金装饰圣殿，成为全国敬拜与朝圣中心。',
    certainty: 'certain',
    focusLatLon: [31.778, 35.235, 0.08],
    sceneId: 'kingdom',
  },
  {
    id: 'jlm_babylon_ruin',
    order: 4,
    title: '巴比伦焚毁废墟',
    yearLabel: '前 586',
    populationEstimate: '不足 500 人（荒凉残城）',
    walledAreaHa: 2,
    walledAreaLabel: '城墙尽毁（仅余焦土与零星残垣）',
    keyStructure: '圣殿焚毁遗址、焦黑石块与倾圮城门',
    structureHeightM: 3,
    scriptureRef: '王下 25:8-10; 哀 1:1',
    historicalFact: '巴比伦围困十八个月后攻破城墙，焚毁圣殿与王宫，国民主力被掳至巴比伦。',
    certainty: 'certain',
    focusLatLon: [31.776, 35.235, 0.08],
  },
  {
    id: 'jlm_nehemiah',
    order: 5,
    title: '尼希米城墙与第二圣殿',
    yearLabel: '前 445',
    populationEstimate: '约 4,500 至 6,000 人',
    walledAreaHa: 14,
    walledAreaLabel: '约 14 公顷（沿山脊退缩重建窄墙）',
    keyStructure: '52 日修成之城墙与所罗巴伯第二圣殿',
    structureHeightM: 15,
    scriptureRef: '尼 2:17; 6:15',
    historicalFact: '归回犹太人以远逊于希西家时期的窄城墙守护家园，在波斯护卫下延续敬拜并迎向两约之间。',
    certainty: 'certain',
    focusLatLon: [31.775, 35.236, 0.08],
  },
  {
    id: 'jlm_herod',
    order: 6,
    title: '大希律扩建圣殿',
    yearLabel: '约公元 30',
    populationEstimate: '常住约 60,000 至 80,000 人',
    walledAreaHa: 95,
    walledAreaLabel: '约 95 公顷（圣殿山平台扩至 14.4 公顷）',
    keyStructure: '希律巨石挡土墙、金白大理石圣殿主殿与安东尼亚堡',
    structureHeightM: 48,
    scriptureRef: '约 2:20; 太 24:1-2',
    historicalFact: '大希律历时四十六年扩建圣殿山平台与白石金殿，主耶稣曾在此洁净圣殿并预言没有一块石头留在石头上。',
    certainty: 'certain',
    focusLatLon: [31.778, 35.235, 0.08],
  },
  {
    id: 'jlm_titus_70',
    order: 7,
    title: '罗马提多围城（公元 70 年）',
    yearLabel: '公元 70',
    populationEstimate: '围城后城破荒凉',
    walledAreaHa: 4,
    walledAreaLabel: '圣殿夷为平地（仅留西墙基石与三座高塔）',
    keyStructure: '罗马围城土垒与留存作纪念的西墙挡土巨石',
    structureHeightM: 11,
    scriptureRef: '路 19:43-44; 21:6',
    historicalFact: '罗马军团筑起 7.2 公里围城墙攻陷圣城，圣殿付之一炬，精准应验主耶稣在橄榄山上的预言。',
    certainty: 'certain',
    focusLatLon: [31.777, 35.234, 0.08],
  },
];

export const ELEVATION_PROFILES: ElevationProfileSpec[] = [
  {
    id: 'jerusalem_jericho',
    title: '上耶路撒冷 · 下耶利哥',
    subtitle: '地中海 0m 至死海 -430m 的剧烈落差',
    biblePrinciple: '从耶路撒冷（+750m）到耶利哥（-258m）仅约 27 公里山路，垂直急降逾 1,000 米，沿途是荒凉陡峭的犹大旷野石灰岩峡谷（瓦迪凯尔特），因此路加福音 10:30 精准写「下耶利哥去」，沿路极易遭强盗伏击。',
    scriptureRef: '路 10:30; 诗 121:1（上行之诗）',
    minElevationM: -450,
    maxElevationM: 900,
    totalDistanceKm: 82,
    points: [
      {
        id: 'jaffa',
        distanceKm: 0,
        elevationM: 0,
        label: '地中海（约帕港）',
        lat: 32.054,
        lon: 34.75,
        note: '海平面 0m 起点，约拿与彼得曾在此港停留。',
      },
      {
        id: 'shephelah',
        distanceKm: 28,
        elevationM: 280,
        label: '示非拉丘陵（伯和仑坡）',
        lat: 31.878,
        lon: 35.125,
        note: '古来通往耶路撒冷的天然上山隘口通道。',
      },
      {
        id: 'temple_mount',
        distanceKm: 52,
        elevationM: 750,
        label: '耶路撒冷圣殿山',
        lat: 31.778,
        lon: 35.235,
        note: '海拔 +750m，众支派朝圣皆称「上耶路撒冷」。',
      },
      {
        id: 'mount_olives',
        distanceKm: 55,
        elevationM: 818,
        label: '橄榄山巅',
        lat: 31.778,
        lon: 35.246,
        note: '犹大山地东缘制高点（+818m），过此即骤然转入荒漠陡坡。',
      },
      {
        id: 'maale_adummim',
        distanceKm: 66,
        elevationM: 245,
        label: '亚度绵坡（好撒玛利亚人旅店带）',
        lat: 31.816,
        lon: 35.331,
        note: '红色岩层陡坡，古代罗马军道与旷野伏击高发段。',
      },
      {
        id: 'jericho',
        distanceKm: 75,
        elevationM: -258,
        label: '耶利哥绿洲',
        lat: 31.871,
        lon: 35.444,
        note: '地球最低古城之一（-258m），棕树茂密、气候炎热。',
      },
      {
        id: 'dead_sea',
        distanceKm: 82,
        elevationM: -430,
        label: '死海北岸',
        lat: 31.755,
        lon: 35.495,
        note: '约旦裂谷最低水面（-430m），高盐度无鱼类生存。',
      },
    ],
  },
  {
    id: 'galilee_funnel',
    title: '加利利海群山漏斗',
    subtitle: '黑门山 +2814m 与 -212m 湖盆的风暴地形',
    biblePrinciple: '加利利海面位于海平面以下 212 米，北面高耸着终年积雪的黑门山（+2,814m），东面紧贴戈兰高地（+600m），西面则是东西走向的亚比利峡谷。当干冷空气从雪山或西侧峡谷漏斗俯冲进温暖湖盆时，数分钟内便掀起四福音记载的猛烈暴风。',
    scriptureRef: '太 8:24; 可 4:37',
    minElevationM: -300,
    maxElevationM: 2900,
    totalDistanceKm: 96,
    points: [
      {
        id: 'hermon',
        distanceKm: 0,
        elevationM: 2814,
        label: '黑门山雪峰',
        lat: 33.416,
        lon: 35.857,
        note: '海拔 +2,814m，融雪为约旦河核心水源与冷空气源。',
      },
      {
        id: 'golan_plateau',
        distanceKm: 32,
        elevationM: 600,
        label: '戈兰玄武岩台地',
        lat: 32.98,
        lon: 35.72,
        note: '高耸火山岩台地，向南陡降至加利利盆地。',
      },
      {
        id: 'capernaum',
        distanceKm: 56,
        elevationM: -209,
        label: '迦百农北岸',
        lat: 32.88,
        lon: 35.575,
        note: '黑色玄武岩渔村，主耶稣加利利传道中心。',
      },
      {
        id: 'galilee_surface',
        distanceKm: 64,
        elevationM: -212,
        label: '加利利海湖面',
        lat: 32.82,
        lon: 35.58,
        note: '海平面以下 -212m，地球最低淡水湖。',
      },
      {
        id: 'arbel_cliff',
        distanceKm: 74,
        elevationM: 181,
        label: '亚比利风口崖壁',
        lat: 32.824,
        lon: 35.498,
        note: '西风穿过窄谷加速冲入湖面的天然风道漏斗。',
      },
      {
        id: 'nazareth_ridge',
        distanceKm: 96,
        elevationM: 350,
        label: '拿撒勒山地',
        lat: 32.702,
        lon: 35.298,
        note: '下加利利山脊（+350m），俯瞰耶斯列平原。',
      },
    ],
  },
  {
    id: 'shechem_echo',
    title: '示剑双峰回音谷',
    subtitle: '基利心山 +881m 与以巴路山 +940m 天然声场',
    biblePrinciple: '基利心山（+881m）与以巴路山（+940m）南北夹峙着仅 300 至 500 米宽的示剑窄谷（+510m）。两山石灰岩山坡形成天然的双向露天剧场，声学实测表明在谷中宣读祝福与咒诅之律法，两岸半数民众无需扩音器即可清晰听见。',
    scriptureRef: '申 27:11-13; 书 8:33-35',
    minElevationM: 400,
    maxElevationM: 1000,
    totalDistanceKm: 5.4,
    points: [
      {
        id: 'gerizim_peak',
        distanceKm: 0,
        elevationM: 881,
        label: '基利心山（祝福山）',
        lat: 32.199,
        lon: 35.272,
        note: '南侧祝福山巅（+881m），西缅、利未、犹大等六支派站立山坡。',
      },
      {
        id: 'gerizim_slope',
        distanceKm: 1.4,
        elevationM: 640,
        label: '基利心北麓阶地',
        lat: 32.208,
        lon: 35.275,
        note: '面向谷底的天然阶梯状石灰岩看台。',
      },
      {
        id: 'shechem_valley',
        distanceKm: 2.7,
        elevationM: 510,
        label: '示剑谷底（雅各井旁）',
        lat: 32.213,
        lon: 35.282,
        note: '海拔 +510m，约柜与利未人宣读律法的声学焦点。',
      },
      {
        id: 'ebal_slope',
        distanceKm: 4.0,
        elevationM: 675,
        label: '以巴路南麓陡坡',
        lat: 32.222,
        lon: 35.276,
        note: '聚声反射效果极佳的北侧陡坡，流便、迦得等六支派立足处。',
      },
      {
        id: 'ebal_peak',
        distanceKm: 5.4,
        elevationM: 940,
        label: '以巴路山（咒诅山）',
        lat: 32.233,
        lon: 35.273,
        note: '北侧最高峰（+940m），考古发现铁器时代早期石坛遗址。',
      },
    ],
  },
  ...EXTRA_ELEVATION_PROFILES,
];
