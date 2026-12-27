/**
 * 《创世记》1–50 章全境古邦国、城邑、标志建筑与地貌特色考据总库
 *
 * 考据铁律（遵循 AGENTS.md 与 biblical-content-fidelity.md）：
 * 1. 所有历史建筑严格符合中青铜时代（主前约 2100–1600 年）实貌：
 *    - 挪亚方舟为创 6:14–16 平顶长方体涂松香木箱（Tebah），绝非弯首帆船；
 *    - 巴别与吾珥为泥砖烧制阶梯塔庙（Ziggurat）与泥砖院落城邦；
 *    - 埃及歌珊、安城（赫利奥波利斯）与孟菲斯呈现吉萨古王国/中王国金字塔群、方尖碑与尼罗河大粮仓；
 *    - 迦南城邑（示剑、撒冷、希伯仑、基拉耳）为石基斜坡土垣（Glacis）与泥砖城门楼；
 *    - 别是巴、哈兰、西珥山与多坍呈现中青铜低矮石圈水井、黑山羊绒列祖帐棚群与原石祭坛；
 * 2. 所有地点明确标示考古确定度分级（考古确凿 / 主流拟定 / 两说并陈），绝不把学界推测写成死结论；
 * 3. 与中东地图、世界地图 100% 共享真实 WGS-84 经纬度坐标。
 */

import type { ArchaeologicalCertainty } from '../cartridges/types';

export type GenesisRealmId =
  | 'mesopotamia'
  | 'ararat_north'
  | 'aram_syria'
  | 'canaan'
  | 'philistia_negev'
  | 'edom_jordan'
  | 'egypt';

export type GenesisBuildingType =
  | 'ark_tebah' // 亚拉腊山平顶涂沥青方舟木箱 (Tebah)
  | 'ziggurat_babel' // 示拿平原高耸烧砖石漆巴别塔与泥砖城垣
  | 'ziggurat_ur' // 迦勒底吾珥月神南纳阶梯大塔庙 + 古波斯湾码头城邦
  | 'assyrian_citadel' // 亚述尼尼微城垣与河畔泥砖堡垒
  | 'beehive_haran' // 巴旦亚兰哈兰泥砖圆顶房、商旅水井与牧羊营地
  | 'damascus_oasis' // 亚兰大马士革河畔绿洲泥砖城邦与果园
  | 'canaan_gate_city' // 迦南斜坡土垣城门楼与圣橡（示剑、希伯仑、撒冷）
  | 'bethel_pillar' // 伯特利圣石柱、原石祭坛与高地圣所
  | 'moriah_salem' // 撒冷山地古城与摩利亚原石献祭圣坛
  | 'sodom_salt_plain' // 死海盐岸、沥青坑（石漆坑）与荒原碱柱地貌
  | 'beersheba_wells' // 别是巴低矮石圈古井、垂丝柳林与列祖黑帐棚群
  | 'philistine_gerar' // 非利士基拉耳滨海泥砖王宫城邦与水井
  | 'edom_red_cliff' // 西珥红砂岩峡谷、以东牧人黑帐棚与山寨
  | 'desert_oasis_well' // 书珥/巴兰旷野拉海莱罗井、石圈绿洲与棕榈
  | 'egypt_pyramids' // 埃及孟菲斯与安城（赫利奥波利斯）金字塔群、方尖碑与巨型圆顶粮仓
  | 'egypt_goshen' // 尼罗河东三角洲歌珊肥沃牧场、河渠农田与泥砖城邑
  | 'jacob_ch33_hub'; // 雅博河东平原与示剑（创33章高精实景入口）

export interface GenesisRealmDef {
  id: GenesisRealmId;
  name: string;
  ancientTitle: string;
  eraNote: string;
  lat: number;
  lon: number;
  /** 疆域椭球边界（经度半宽、纬度半高，用于在三维全图上柔和勾勒古邦国地理疆界） */
  radiusLon: number;
  radiusLat: number;
  summary: string;
}

export interface GenesisLandmarkSpot {
  id: string;
  realmId: GenesisRealmId;
  name: string;
  ancientRealm: string;
  chapterTag: string;
  lat: number;
  lon: number;
  elevText: string;
  buildingType: GenesisBuildingType;
  buildingName: string;
  featureTag: string;
  certainty: ArchaeologicalCertainty;
  scriptureKey: string;
  architectureNote: string;
  geographyFeature: string;
  /** 在全境宏图视图的展示优先级（数值越大越优先防重叠保留） */
  priority: number;
  /** 是否进入 33 章高精实景 */
  isCh33Entry?: boolean;
}

/**
 * 《创世记》1–50 章七大古邦国与地理文明圈
 */
export const GENESIS_REALMS: GenesisRealmDef[] = [
  {
    id: 'mesopotamia',
    name: '示拿 · 迦勒底与亚述',
    ancientTitle: '两河文明古邦',
    eraNote: '创 2 · 10–11',
    lat: 33.45,
    lon: 44.65,
    radiusLon: 3.85,
    radiusLat: 3.35,
    summary: '伯拉河（幼发拉底）与希底结河（底格里斯）冲积平原，孕育吾珥、巴别、尼尼微等人类最早烧砖阶梯塔城邦。',
  },
  {
    id: 'ararat_north',
    name: '亚拉腊高山',
    ancientTitle: '洪水退后方舟停靠区',
    eraNote: '创 8:4',
    lat: 39.55,
    lon: 44.2,
    radiusLon: 2.35,
    radiusLat: 1.35,
    summary: '安纳托利亚东端海拔逾四千米火山雪岭群，大洪水后挪亚方舟停靠于亚拉腊山脉并筑坛立彩虹之约。',
  },
  {
    id: 'aram_syria',
    name: '巴旦亚兰 · 亚兰',
    ancientTitle: '美索不达米亚上游商道古国',
    eraNote: '创 11–12 · 24 · 29–31',
    lat: 35.65,
    lon: 38.45,
    radiusLon: 2.45,
    radiusLat: 2.15,
    summary: '位于新月沃土北弧，哈兰是商道交汇重镇，亚伯拉罕由此启程，雅各在此牧羊二十年成家立业。',
  },
  {
    id: 'canaan',
    name: '迦南应许之地',
    ancientTitle: '中央山地与约旦裂谷诸城邦',
    eraNote: '创 12–38 · 46',
    lat: 32.15,
    lon: 35.38,
    radiusLon: 1.05,
    radiusLat: 1.25,
    summary: '夹于地中海与约旦深谷之间的南北脊梁，分布撒冷、希伯仑、伯特利、示剑、多坍与加利利，列祖多居黑帐棚游牧于城邑之外。',
  },
  {
    id: 'philistia_negev',
    name: '非利士与南地',
    ancientTitle: '滨海王邦与半干旱水井牧区',
    eraNote: '创 20–21 · 26',
    lat: 31.18,
    lon: 34.48,
    radiusLon: 0.92,
    radiusLat: 0.72,
    summary: '以基拉耳与别是巴为中心，为通往埃及的沿海大道门户；水井极其珍贵，亚伯拉罕与以撒曾在此为井立约栽种垂丝柳。',
  },
  {
    id: 'edom_jordan',
    name: '西珥 · 以东与死海平原',
    ancientTitle: '红砂岩高地与盐海裂谷',
    eraNote: '创 13–14 · 19 · 32 · 36',
    lat: 30.65,
    lon: 35.58,
    radiusLon: 0.95,
    radiusLat: 1.15,
    summary: '东临约旦裂谷南端死海盐岸与沥青坑，南延至红褐色砂岩险峰西珥山，乃以扫后裔以东人聚居之地。',
  },
  {
    id: 'egypt',
    name: '古埃及王国',
    ancientTitle: '尼罗河三角洲与法老王都',
    eraNote: '创 12 · 37 · 39–50',
    lat: 30.25,
    lon: 31.42,
    radiusLon: 1.85,
    radiusLat: 1.45,
    summary: '依托尼罗河年年泛滥的富庶大帝国，金字塔、太阳城方尖碑与巨型国家粮仓林立；约瑟任宰相期间于歌珊地安置以色列全家。',
  },
];

/**
 * 《创世记》1–50 章 18 处核心古邦国名城、地标建筑与地理特色
 */
export const GENESIS_LANDMARK_SPOTS: GenesisLandmarkSpot[] = [
  {
    id: 'gen_ararat',
    realmId: 'ararat_north',
    name: '亚拉腊雪山 · 方舟',
    ancientRealm: '亚拉腊山脉',
    chapterTag: '创 8',
    lat: 39.7,
    lon: 44.3,
    elevText: '+4,160m',
    buildingType: 'ark_tebah',
    buildingName: '涂沥青平顶方舟木箱（Tebah）',
    featureTag: '高耸火山雪顶与彩虹盟约祭坛',
    certainty: 'debated',
    scriptureKey: '创 8:4 七月十七日，方舟停在亚拉腊山上。',
    architectureNote: '按创 6:14–16：歌斐木造长宽高 300×50×30 肘平顶长方体木箱，里外涂抹松香沥青，分上中下三层，不是弯首帆船。',
    geographyFeature: '海拔逾四千米双峰雪山群，经文「亚拉腊山」为复数，指古乌拉尔图高原群峰一带。',
    priority: 100,
  },
  {
    id: 'gen_ur',
    realmId: 'mesopotamia',
    name: '迦勒底的吾珥',
    ancientRealm: '苏美尔 / 迦勒底城邦',
    chapterTag: '创 11',
    lat: 30.96,
    lon: 46.1,
    elevText: '+18m',
    buildingType: 'ziggurat_ur',
    buildingName: '吾珥大阶梯塔庙与古海港城邦',
    featureTag: '古波斯湾北岸大运河与繁华砖城',
    certainty: 'certain',
    scriptureKey: '创 11:31 他拉带着他儿子亚伯兰……出了迦勒底的吾珥，要往迦南地去。',
    architectureNote: '以泥砖筑起宏伟三级阶梯塔庙（南纳月神庙）与密布内院住宅的苏美尔大都，中青铜时期古波斯湾海岸线直抵城邦近旁。',
    geographyFeature: '幼发拉底河下游冲积肥土，商船可由运河直通古波斯湾，乃亚伯拉罕家族蒙召前的发达大城。',
    priority: 98,
  },
  {
    id: 'gen_babel',
    realmId: 'mesopotamia',
    name: '巴别 · 示拿平原',
    ancientRealm: '示拿古国（古巴比伦）',
    chapterTag: '创 11',
    lat: 32.54,
    lon: 44.42,
    elevText: '+32m',
    buildingType: 'ziggurat_babel',
    buildingName: '烧砖石漆阶梯巴别塔与双城垣',
    featureTag: '幼发拉底河畔泥砖塔台与万族分散起点',
    certainty: 'certain',
    scriptureKey: '创 11:3–4 来吧！我们要作砖，把砖烧透了。他们就拿砖当石头，又拿石漆当灰泥。',
    architectureNote: '两河平原缺乏山石，故以窑烧黏土砖与天然沥青（石漆）砌筑层层收分的巨型塔台与宽厚城墙。',
    geographyFeature: '一望无际的示拿冲积大平原，幼发拉底河缓流穿城而过，沃土丰饶、灌渠纵横。',
    priority: 96,
  },
  {
    id: 'gen_nineveh',
    realmId: 'mesopotamia',
    name: '尼尼微 · 亚述古地',
    ancientRealm: '亚述古邦',
    chapterTag: '创 10',
    lat: 36.36,
    lon: 43.15,
    elevText: '+225m',
    buildingType: 'assyrian_citadel',
    buildingName: '底格里斯河畔泥砖城堡与厚垣',
    featureTag: '宁录所建北两河军事商贸重镇',
    certainty: 'certain',
    scriptureKey: '创 10:11 他从那地出来往亚述去，建造尼尼微、利河伯、迦拉……',
    architectureNote: '沿底格里斯河东岸建成的厚重泥砖堡垒与台基宫城，扼守安纳托利亚通往两河腹地的渡口。',
    geographyFeature: '底格里斯河中上游丘陵过渡带，冬春降雨较丰沛，麦田与牧坡交错。',
    priority: 86,
  },
  {
    id: 'gen_haran',
    realmId: 'aram_syria',
    name: '哈兰 · 巴旦亚兰',
    ancientRealm: '巴旦亚兰（亚兰）',
    chapterTag: '创 11·29',
    lat: 36.86,
    lon: 39.03,
    elevText: '+365m',
    buildingType: 'beehive_haran',
    buildingName: '蜂巢泥砖圆顶聚落与大石口井',
    featureTag: '古近东商路交叉枢纽与拉班牧羊水井',
    certainty: 'certain',
    scriptureKey: '创 29:2 见田间有一口井，有三群羊卧在井旁；因为人饮羊群都是用那井里的水。',
    architectureNote: '哈兰因少木材发展出独特的蜂巢状泥砖圆顶民居，城外田野设有以巨石盖口的低矮石圈蓄水井与黑山羊绒牧帐。',
    geographyFeature: '坐落巴利赫河上游肥沃平原，「哈兰」在阿卡德语意为「大道」，是从两河西进迦南的必经中转站。',
    priority: 97,
  },
  {
    id: 'gen_damascus',
    realmId: 'aram_syria',
    name: '大马士革',
    ancientRealm: '亚兰绿洲城邦',
    chapterTag: '创 14·15',
    lat: 33.51,
    lon: 36.29,
    elevText: '+690m',
    buildingType: 'damascus_oasis',
    buildingName: '巴拉达河绿洲泥砖城邦与果园',
    featureTag: '叙利亚大漠边缘的常青泉水大绿洲',
    certainty: 'certain',
    scriptureKey: '创 14:15–16 又追到大马士革左边的何把，将被掳掠的一切财物夺回来。',
    architectureNote: '环绕巴拉达河（亚罢拿河）支渠修建的泥砖夯土城郭，城周环布橄榄、无花果与石榴果园。',
    geographyFeature: '东临浩瀚叙利亚荒漠，西靠黑门山融雪滋润，是古近东最古老的商旅补给名城之一。',
    priority: 88,
  },
  {
    id: 'gen_galilee',
    realmId: 'canaan',
    name: '但与黑门雪岭',
    ancientRealm: '北迦南门户',
    chapterTag: '创 14',
    lat: 33.24,
    lon: 35.65,
    elevText: '+185m',
    buildingType: 'canaan_gate_city',
    buildingName: '拉亿（但）中青铜泥砖三拱城门',
    featureTag: '约旦河发源泉脉与加利利海北岸',
    certainty: 'certain',
    scriptureKey: '创 14:14 亚伯兰……率领他家里生养的精练壮丁三百一十八人，直追到但。',
    architectureNote: '有中青铜时代的泥砖拱形城门（俗称亚伯拉罕之门），是现存最古老的拱门之一，土坡城垣外绕清澈泉流。',
    geographyFeature: '紧邻海拔 2,814m 黑门山南麓，终年雪水渗出丰沛冷泉，汇成约旦河与清澈加利利海。',
    priority: 76,
  },
  {
    id: 'penuel_jabbok',
    realmId: 'canaan',
    name: '雅博与示剑',
    ancientRealm: '迦南中部与基列',
    chapterTag: '创 33 现场',
    lat: 32.15,
    lon: 35.51,
    elevText: '-265m',
    buildingType: 'jacob_ch33_hub',
    buildingName: '毗努伊勒渡口、疏割畜棚与示剑城',
    featureTag: '可一键落入 30m 实景沙盘与雅各千畜大队',
    certainty: 'certain',
    scriptureKey: '创 33:18 雅各从巴旦亚兰回来的时候，平平安安地到了迦南地的示剑城。',
    architectureNote: '约旦河东疏割为列祖所搭房屋与牲畜草棚，西渡入示剑则见以巴路与基利心双峰间的迦南坚城门楼与东郊原石坛。',
    geographyFeature: '雅博河冲出基列砂岩峡谷汇入开阔约旦河东大平原（The Ghor），再西跨浅滩登上撒玛利亚山地。',
    priority: 105,
    isCh33Entry: true,
  },
  {
    id: 'gen_dothan',
    realmId: 'canaan',
    name: '多坍平原',
    ancientRealm: '迦南北部商道',
    chapterTag: '创 37',
    lat: 32.41,
    lon: 35.24,
    elevText: '+245m',
    buildingType: 'beersheba_wells',
    buildingName: '多坍山丘古城、深旱井与牧羊帐棚',
    featureTag: '基列往埃及香料驼队必经谷道',
    certainty: 'certain',
    scriptureKey: '创 37:25 见有一伙米甸的以实玛利人从基列来，用骆驼驮着香料、乳香、没药，要带下埃及去。',
    architectureNote: '山间肥沃盆地边缘凿有多口梨形储水深坑（旱井），夏末干涸，创 37 章约瑟被哥哥们丢进的就是这类坑。',
    geographyFeature: '扼守耶斯列谷通往沿海大道（Via Maris）的天然走廊，青草丰美，故雅各诸子从示剑北牧至此。',
    priority: 74,
  },
  {
    id: 'gen_bethel',
    realmId: 'canaan',
    name: '伯特利 · 天梯',
    ancientRealm: '迦南中央脊梁',
    chapterTag: '创 12·28·35',
    lat: 31.93,
    lon: 35.22,
    elevText: '+880m',
    buildingType: 'bethel_pillar',
    buildingName: '浇油圣石柱（Matzevah）与原石祭坛',
    featureTag: '石灰岩台阶山脊与南北通衢高地',
    certainty: 'mainstream',
    scriptureKey: '创 28:18–19 雅各清早起来，把所枕的石头立作柱子，浇油在上面。他就给那地方起名叫伯特利。',
    architectureNote: '以天然白色石灰岩竖立纪念石柱并垒未凿原石坛，无人工庙宇雕像，呼应雅各在阶梯状山岩间所见天梯异象。',
    geographyFeature: '位于犹大与以法莲分水岭高脊，夜寒星明，石灰岩层天然呈阶梯状拾级而上。',
    priority: 78,
  },
  {
    id: 'gen_moriah',
    realmId: 'canaan',
    name: '撒冷 · 摩利亚山',
    ancientRealm: '撒冷古王邦（耶路撒冷）',
    chapterTag: '创 14·22',
    lat: 31.78,
    lon: 35.23,
    elevText: '+775m',
    buildingType: 'moriah_salem',
    buildingName: '麦基洗德撒冷山城与摩利亚石坛',
    featureTag: '基训泉山坡石城与耶和华以勒献祭之岭',
    certainty: 'certain',
    scriptureKey: '创 14:18 又有撒冷王麦基洗德带着饼和酒出来迎接；他是至高神的祭司。',
    architectureNote: '中青铜时期由粗石厚墙与巨型护泉塔楼筑于俄斐勒窄岭，北侧高岗摩利亚岭上筑有亚伯拉罕献以撒的粗石祭坛。',
    geographyFeature: '三面被汲沦谷与欣嫩子谷环绕的石灰岩山嘴，东麓基训泉喷涌不息。',
    priority: 92,
  },
  {
    id: 'gen_hebron',
    realmId: 'canaan',
    name: '希伯仑 · 幔利橡树',
    ancientRealm: '赫人聚居山地城邑',
    chapterTag: '创 13·18·23',
    lat: 31.53,
    lon: 35.1,
    elevText: '+930m',
    buildingType: 'canaan_gate_city',
    buildingName: '幔利古橡、黑帐棚、城门与麦比拉洞',
    featureTag: '犹大山地最高古邑、葡萄园与列祖墓地',
    certainty: 'certain',
    scriptureKey: '创 18:1 耶和华在幔利橡树那里向亚伯拉罕显现出来。那时正热，亚伯拉罕坐在帐棚门口。',
    architectureNote: '城门内为赫人长老议事交易的石砌门廊（亚伯拉罕在此用四百舍客勒银子买下麦比拉洞），城外苍劲圣橡荫下支搭列祖黑毛帐棚。',
    geographyFeature: '海拔近千米高凉山地，梯田遍植葡萄与橄榄，向东俯瞰旷野直落死海盆地。',
    priority: 82,
  },
  {
    id: 'gen_sodom',
    realmId: 'edom_jordan',
    name: '死海 · 所多玛平原',
    ancientRealm: '约旦全平原五城',
    chapterTag: '创 13·14·19',
    lat: 31.18,
    lon: 35.48,
    elevText: '-415m',
    buildingType: 'sodom_salt_plain',
    buildingName: '盐海结晶岸、天然石漆坑与盐岩山柱',
    featureTag: '地球陆地最低裂谷与硫磺沥青地质带',
    certainty: 'debated',
    scriptureKey: '创 14:10 西订谷有许多石漆坑。创 19:26 罗得的妻子在后边回头一看，就变成了一根盐柱。',
    architectureNote: '展示裂谷南岸洁白盐碱结晶滩、深色天然沥青石漆坑与风蚀陡峭盐岩山（所多玛五城位置学界存南岸与东北岸两说并陈）。',
    geographyFeature: '低于海平面四百余米的地球陆地最低裂谷，高温高盐、寸草难生，与往日如埃及沃土的经文形成剧烈反差。',
    priority: 84,
  },
  {
    id: 'gen_gerar',
    realmId: 'philistia_negev',
    name: '基拉耳 · 非利士王邦',
    ancientRealm: '非利士古邦（亚比米勒）',
    chapterTag: '创 20·26',
    lat: 31.38,
    lon: 34.62,
    elevText: '+110m',
    buildingType: 'philistine_gerar',
    buildingName: '非利士泥砖王城与旱谷百倍收成麦田',
    featureTag: '沿海大道要冲与争井立约之地',
    certainty: 'mainstream',
    scriptureKey: '创 26:12 以撒在那地耕种，那一年有百倍的收成。',
    architectureNote: '黄土丘陵上的泥砖夯土城郭与平顶王宫院落，城周谷地开垦条状大麦田并凿有多口石砌水井。',
    geographyFeature: '介于地中海滨海沙丘与南地黄土平原之间的肥沃河谷，冬季偶发大旱而丰年收成极厚。',
    priority: 72,
  },
  {
    id: 'gen_beersheba',
    realmId: 'philistia_negev',
    name: '别是巴 · 七井',
    ancientRealm: '南地盟约重镇',
    chapterTag: '创 21·26·46',
    lat: 31.24,
    lon: 34.84,
    elevText: '+275m',
    buildingType: 'beersheba_wells',
    buildingName: '低矮石圈盟约深井、垂丝柳与黑帐棚',
    featureTag: '迦南最南端绿洲与七只母羊羔立约处',
    certainty: 'certain',
    scriptureKey: '创 21:33 亚伯拉罕在别是巴栽上一棵垂丝柳树，又在那里求告耶和华永生神的名。',
    architectureNote: '以石块砌成低矮圆井圈（没有木屋顶和绞盘），旁植耐旱常绿垂丝柳，周围散落半游牧家族黑山羊绒帐棚。',
    geographyFeature: '迦南山地转入内盖夫大荒漠的临界绿洲，地下河床潜流丰富，成为下埃及前的最后补水站。',
    priority: 90,
  },
  {
    id: 'gen_seir',
    realmId: 'edom_jordan',
    name: '西珥山 · 以东',
    ancientRealm: '以东古国（以扫后裔）',
    chapterTag: '创 32·36',
    lat: 30.35,
    lon: 35.45,
    elevText: '+1,150m',
    buildingType: 'edom_red_cliff',
    buildingName: '红砂岩峻岭岩台与以东族黑毛帐棚群',
    featureTag: '赤红玫瑰砂岩峭壁与王道商旅关隘',
    certainty: 'certain',
    scriptureKey: '创 36:8 于是以扫住在西珥山里；以扫就是以东。',
    architectureNote: '依托天然赤红砂岩峭壁构筑的瞭望石堡与成群宽大黑山羊绒部落帐棚，「以东」希伯来文正意为「红」。',
    geographyFeature: '海拔逾千米的玫瑰红砂岩高原断崖，雄踞亚拉巴干谷东侧，控扼红海亚喀巴湾北上的「王道」。',
    priority: 89,
  },
  {
    id: 'gen_sinai_shur',
    realmId: 'egypt',
    name: '书珥与巴兰旷野',
    ancientRealm: '西奈旷野古道',
    chapterTag: '创 16·21',
    lat: 29.85,
    lon: 33.82,
    elevText: '+620m',
    buildingType: 'desert_oasis_well',
    buildingName: '拉海莱罗泉井绿洲与旷野棕榈',
    featureTag: '夏甲与以实玛利所居荒漠泉眼与古商路',
    certainty: 'mainstream',
    scriptureKey: '创 16:14 所以这井名叫庇耳拉海莱，正在加低斯和巴列中间。',
    architectureNote: '苍茫砾石戈壁中的一处低矮石砌天然泉井，环绕几株沙漠椰枣树与稀疏荆棘灌木，没有别的建筑。',
    geographyFeature: '横亘迦南与埃及之间的干燥石灰岩高原与干涸砾石河谷，南接红海苏伊士湾与亚喀巴湾。',
    priority: 87,
  },
  {
    id: 'gen_goshen',
    realmId: 'egypt',
    name: '埃及歌珊地',
    ancientRealm: '古埃及尼罗河东三角洲',
    chapterTag: '创 45–47',
    lat: 30.82,
    lon: 31.82,
    elevText: '+14m',
    buildingType: 'egypt_goshen',
    buildingName: '尼罗河东支流绿洲牧场与泥砖粮仓城',
    featureTag: '法老赐予雅各全家牧放千群牛羊的沃土',
    certainty: 'certain',
    scriptureKey: '创 47:6 埃及地都在你面前，只管叫你父亲和你弟兄住在国中最好的地，他们可以住在歌珊地。',
    architectureNote: '尼罗河古佩卢西姆东支流两岸错落着白灰粉刷泥砖民居、拱顶谷仓与碧绿灌溉草场，外缘扎着以色列牧羊家族帐棚。',
    geographyFeature: '三角洲最东端低平冲积草甸，既享尼罗河水源丰美，又紧贴通往迦南的陆路出口。',
    priority: 99,
  },
  {
    id: 'gen_memphis_on',
    realmId: 'egypt',
    name: '孟菲斯与安城（埃及王都）',
    ancientRealm: '古埃及法老王都',
    chapterTag: '创 12·41·50',
    lat: 30.02,
    lon: 31.22,
    elevText: '+28m',
    buildingType: 'egypt_pyramids',
    buildingName: '吉萨/孟菲斯金字塔群、安城方尖碑与七年大粮仓',
    featureTag: '创世记时期已屹立数百年之久的宏伟石造奇观',
    certainty: 'certain',
    scriptureKey: '创 41:45 法老……又将安城的祭司波提非拉的女儿亚西纳给他为妻。约瑟就出去巡行埃及地。',
    architectureNote: '亚伯拉罕与约瑟进入埃及时，古王国吉萨与萨卡拉金字塔早已矗立数百年；安城（赫利奥波利斯）耸立花岗岩方尖碑，孟菲斯王都周边建有成排泥砖穹顶大粮仓以备七年荒年。',
    geographyFeature: '扼守尼罗河三角洲顶点（开罗南郊），西靠利比亚沙丘高原，东临奔腾碧绿的尼罗河主干。',
    priority: 95,
  },
];

export * from './genesisWorldAtlasRoutes';
