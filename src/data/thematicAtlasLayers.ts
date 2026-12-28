/**
 * 圣经专题地图图层数据库（十二支派分地疆界 · 六座逃城 · 三大古商道）
 *
 * 坐标约定：全部使用真实 WGS84 经纬度 [lat, lon]（纬度在前，经度在后），
 * 严格遵循《约书亚记》13–21 章分地与逃城记载及古代近东历史地理考据。
 */

// 十二支派分地：清单与疆界已移到 twelveTribes.ts（共享边线、带西缅挖空与但北迁），这里保留原导出名。
export type { TribeTerritorySpec } from './twelveTribes';
export { TWELVE_TRIBES_TERRITORIES } from './twelveTribes';

export interface CityOfRefugeSpec {
  id: string;
  name: string;
  side: 'west' | 'east';
  lat: number;
  lon: number;
  bookRef: string;
  summary: string;
}

export interface AncientTradeRoadSpec {
  id: string;
  name: string;
  subtitle: string;
  wayPoints: [number, number][];
  summary: string;
}

export interface BibleMiracleSiteSpec {
  id: string;
  name: string;
  testament: 'ot' | 'nt';
  eraLabel: string;
  bookRef: string;
  lat: number;
  lon: number;
  summary: string;
}

export const CITIES_OF_REFUGE: CityOfRefugeSpec[] = [
  {
    id: 'refuge_kedesh',
    name: '基低斯',
    side: 'west',
    lat: 33.11,
    lon: 35.53,
    bookRef: '书 20:7',
    summary: '拿弗他利山地之加利利的基低斯，守望约旦河上游谷地与北疆通道。',
  },
  {
    id: 'refuge_shechem',
    name: '示剑',
    side: 'west',
    lat: 32.21,
    lon: 35.28,
    bookRef: '书 20:7',
    summary: '以法莲山地中枢示剑，坐落于基利心山与以巴路山之间的中央山口。',
  },
  {
    id: 'refuge_hebron',
    name: '希伯仑',
    side: 'west',
    lat: 31.52,
    lon: 35.11,
    bookRef: '书 20:7',
    summary: '犹大山地南端希伯仑（基列亚巴），扼守南地与山地高脊交会处。',
  },
  {
    id: 'refuge_bezer',
    name: '比悉',
    side: 'east',
    lat: 31.67,
    lon: 35.89,
    bookRef: '书 20:8',
    summary: '流便支派在约旦河东旷野高地上的比悉，守望摩押平原与王道南段。',
  },
  {
    id: 'refuge_ramoth_gilead',
    name: '河东拉末',
    side: 'east',
    lat: 32.56,
    lon: 35.98,
    bookRef: '书 20:8',
    summary: '迦得支派的基列拉末，坐落外约旦高原北段与国际王道交会要冲。',
  },
  {
    id: 'refuge_golan',
    name: '巴珊哥兰',
    side: 'east',
    lat: 32.78,
    lon: 35.78,
    bookRef: '书 20:8',
    summary: '玛拿西东半支派的巴珊哥兰，俯瞰加利利海东岸与东北玄武岩高原。',
  },
];

export const ANCIENT_TRADE_ROADS: AncientTradeRoadSpec[] = [
  {
    id: 'road_via_maris',
    name: '沿海大道',
    subtitle: 'Via Maris · 埃及—非利士—米吉多—大马士革',
    wayPoints: [
      [30.86, 32.30],
      [31.12, 33.80],
      [31.50, 34.46],
      [31.78, 34.65],
      [32.05, 34.77],
      [32.10, 34.93],
      [32.58, 35.18],
      [32.83, 35.51],
      [33.01, 35.57],
      [33.51, 36.30],
    ],
    summary: '连接尼罗河三角洲与两河流域的国际干道：沿地中海东岸北上，经米吉多山口入耶斯列谷，过夏琐直抵大马士革。',
  },
  {
    id: 'road_kings_highway',
    name: '约旦河东王道',
    subtitle: "King's Highway · 亚喀巴湾—以东—摩押—大马士革",
    wayPoints: [
      [29.55, 35.00],
      [30.33, 35.44],
      [31.18, 35.70],
      [31.50, 35.78],
      [31.81, 35.81],
      [31.95, 35.93],
      [32.56, 35.98],
      [32.78, 36.10],
      [33.51, 36.30],
    ],
    summary: '外约旦高原南北大动脉（民 20:17）：自以旬迦别北上，串联以东、摩押、亚扪与基列高原，直通大马士革。',
  },
  {
    id: 'road_ridge_route',
    name: '中央山地族长大道',
    subtitle: 'Ridge Route · 别是巴—希伯仑—耶路撒冷—示剑',
    wayPoints: [
      [31.24, 34.79],
      [31.52, 35.11],
      [31.71, 35.20],
      [31.78, 35.23],
      [31.93, 35.22],
      [32.05, 35.29],
      [32.21, 35.28],
      [32.28, 35.19],
      [32.42, 35.24],
      [32.58, 35.18],
    ],
    summary: '沿迦南中央分水岭山脊蜿蜒的族长足迹之路：串联别是巴、希伯仑、伯利恒、耶路撒冷、伯特利、示罗与示剑。',
  },
];

export const BIBLE_MIRACLE_SITES: BibleMiracleSiteSpec[] = [
  {
    id: 'miracle_red_sea',
    name: '红海芦苇海分开',
    testament: 'ot', eraLabel: '出埃及记', bookRef: '出 14:21-22',
    lat: 30.24, lon: 32.38,
    summary: '摩西向海伸杖，耶和华用大东风使海水一夜退去成干地，以色列人下海中走干地，水在左右作墙垣。',
  },
  {
    id: 'miracle_marah',
    name: '玛拉苦水变甜',
    testament: 'ot', eraLabel: '出埃及记', bookRef: '出 15:23-25',
    lat: 29.30, lon: 32.96,
    summary: '百姓在书珥旷野走三日无水，玛拉的水苦不能喝；摩西呼求耶和华，将一棵树丢在水里，水就变甜。',
  },
  {
    id: 'miracle_sinai',
    name: '西奈山雷轰火焰降临',
    testament: 'ot', eraLabel: '出埃及记', bookRef: '出 19:16-20',
    lat: 28.54, lon: 33.97,
    summary: '耶和华在密云、雷轰、闪电与角声中降临西奈山顶，全山冒烟大大震动，摩西蒙召上山领受十诫。',
  },
  {
    id: 'miracle_jordan_adam',
    name: '约旦河亚当城旁水停立',
    testament: 'ot', eraLabel: '约书亚记', bookRef: '书 3:14-17',
    lat: 32.104, lon: 35.538,
    summary: '扛抬约柜的祭司脚一入涨溢的约旦河，从上往下流的水便停住，在亚当城旁立起成垒，全会众走干地过河。',
  },
  {
    id: 'miracle_jericho_walls',
    name: '耶利哥城墙倒塌',
    testament: 'ot', eraLabel: '约书亚记', bookRef: '书 6:20',
    lat: 31.87, lon: 35.44,
    summary: '以色列人绕城七日、第七日绕城七次，祭司吹角、百姓大声呼喊，耶利哥城墙随即塌陷。',
  },
  {
    id: 'miracle_ajalon_sun',
    name: '亚雅仑谷日月停止',
    testament: 'ot', eraLabel: '约书亚记', bookRef: '书 10:12-13',
    lat: 31.842, lon: 35.022,
    summary: '约书亚驰援基遍迎战亚摩利五王，向耶和华祷告使日头停在基遍、月亮止在亚雅仑谷，约有一日之久。',
  },
  {
    id: 'miracle_zarephath',
    name: '撒勒法坛面瓶油不竭',
    testament: 'ot', eraLabel: '列王纪上', bookRef: '王上 17:14-23',
    lat: 33.455, lon: 35.291,
    summary: '大旱饥荒年间，以利亚在西顿的撒勒法使寡妇坛内之面不减少、瓶里之油不缺短，并求神使其死去的儿子复活。',
  },
  {
    id: 'miracle_carmel_fire',
    name: '迦密山降火烧尽燔祭',
    testament: 'ot', eraLabel: '列王纪上', bookRef: '王上 18:36-38',
    lat: 32.668, lon: 35.075,
    summary: '以利亚重修十二石坛并三次倒水满沟，呼求耶和华降下火来，烧尽燔祭、木柴、石头、尘土并烧干沟里的水。',
  },
  {
    id: 'miracle_kishon',
    name: '基顺河求雨大雨倾盆',
    testament: 'ot', eraLabel: '列王纪上', bookRef: '王上 18:40-45',
    lat: 32.725, lon: 35.085,
    summary: '以利亚在迦密山下基顺河边除去巴力先知后，俯伏祷告七次直至天边现出小云，霎时降下大雨止息三年旱灾。',
  },
  {
    id: 'miracle_shunem',
    name: '书念妇人之子复活',
    testament: 'ot', eraLabel: '列王纪下', bookRef: '王下 4:32-37',
    lat: 32.606, lon: 35.335,
    summary: '书念妇人的独生子骤死，以利沙赶赴书念闭门祷告并伏在孩子身上，孩子打了七个喷嚏便睁开眼睛活过来。',
  },
  {
    id: 'miracle_naaman_jordan',
    name: '约旦河乃缦沐浴洁净',
    testament: 'ot', eraLabel: '列王纪下', bookRef: '王下 5:10-14',
    lat: 31.837, lon: 35.546,
    summary: '亚兰元帅乃缦遵照以利沙先知之言，谦卑下到约旦河中沐浴七回，大麻风立刻得洁净，肉复原如小孩子。',
  },
  {
    id: 'miracle_hezekiah_sundial',
    name: '耶路撒冷日影倒退十度',
    testament: 'ot', eraLabel: '列王纪下', bookRef: '王下 20:8-11',
    lat: 31.7767, lon: 35.2345,
    summary: '希西家王病危祈祷蒙恩延寿十五年，以赛亚求告耶和华，使亚哈斯日晷上向前进的日影往后退了十度作兆头。',
  },
  {
    id: 'miracle_cana_wine',
    name: '迦拿水变美酒',
    testament: 'nt', eraLabel: '四福音', bookRef: '约 2:1-11',
    lat: 32.7472, lon: 35.3391,
    summary: '主耶稣赴加利利迦拿婚宴，命仆人将六口石缸倒满水，水随即变成上好美酒，为所行的头一件神迹。',
  },
  {
    id: 'miracle_capernaum_healing',
    name: '迦百农医百夫长仆与彼得岳母',
    testament: 'nt', eraLabel: '四福音', bookRef: '太 8:5-15',
    lat: 32.8803, lon: 35.5753,
    summary: '主耶稣在迦百农称赞罗马百夫长信心、遥言治愈其瘫痪仆人，又进彼得家摸他岳母的手，热症立刻退去。',
  },
  {
    id: 'miracle_galilee_storm',
    name: '加利利海平静风浪',
    testament: 'nt', eraLabel: '四福音', bookRef: '可 4:37-41',
    lat: 32.835, lon: 35.585,
    summary: '加利利海忽起暴风、波浪打入船内，主耶稣起身斥责风和海说「住了吧！静了吧！」，风浪大大平静。',
  },
  {
    id: 'miracle_gerasa_swine',
    name: '格拉森赶鬼入群猪',
    testament: 'nt', eraLabel: '四福音', bookRef: '可 5:1-13',
    lat: 32.8256, lon: 35.6497,
    summary: '主耶稣渡海至格拉森境内，赶出被名叫「群」的污鬼所附之人身上的邪灵，群鬼进入约二千头猪里闯崖投海。',
  },
  {
    id: 'miracle_bethsaida_loaves',
    name: '伯赛大五饼二鱼饱五千人',
    testament: 'nt', eraLabel: '四福音', bookRef: '路 9:10-17',
    lat: 32.9102, lon: 35.6308,
    summary: '在伯赛大野地，主耶稣拿着五个饼和两条鱼望天祝福掰开，喂饱男丁约五千人，零碎装满十二个篮子。',
  },
  {
    id: 'miracle_nain_widow',
    name: '拿因城寡妇独子复活',
    testament: 'nt', eraLabel: '四福音', bookRef: '路 7:11-15',
    lat: 32.6305, lon: 35.3472,
    summary: '主耶稣将近拿因城门，怜悯失去独生子的寡妇，按住扛抬的杠吩咐少年人起来，那死人便坐起并且说话。',
  },
  {
    id: 'miracle_bethesda_pool',
    name: '毕士大池医三十八年瘫子',
    testament: 'nt', eraLabel: '四福音', bookRef: '约 5:2-9',
    lat: 31.7814, lon: 35.2361,
    summary: '在耶路撒冷羊门旁五廊子毕士大池边，主耶稣吩咐病了三十八年的人拿起褥子行走，那人立刻痊愈。',
  },
  {
    id: 'miracle_siloam_pool',
    name: '西罗亚池医治生来瞎眼',
    testament: 'nt', eraLabel: '四福音', bookRef: '约 9:6-7',
    lat: 31.7706, lon: 35.2352,
    summary: '主耶稣和泥抹在生来瞎眼之人的眼睛上，吩咐他往西罗亚池子去洗，他去一洗，回头就看见了。',
  },
  {
    id: 'miracle_bethany_lazarus',
    name: '伯大尼拉撒路复活',
    testament: 'nt', eraLabel: '四福音', bookRef: '约 11:43-44',
    lat: 31.7714, lon: 35.2614,
    summary: '拉撒路在坟墓里已死四天，主耶稣挪开墓石大声呼叫「拉撒路出来」，那死人就手脚裹着布走了出来。',
  },
  {
    id: 'miracle_bartimaeus',
    name: '耶利哥瞎子巴底买复明',
    testament: 'nt', eraLabel: '四福音', bookRef: '可 10:46-52',
    lat: 31.8535, lon: 35.4342,
    summary: '出耶利哥时，瞎子巴底买大声呼求大卫的子孙怜悯，主耶稣对他说「你的信救了你」，他立刻看见并跟随主。',
  },
  {
    id: 'miracle_joppa_dorcas',
    name: '约帕多加复活',
    testament: 'nt', eraLabel: '使徒行传', bookRef: '徒 9:36-41',
    lat: 32.0543, lon: 34.7503,
    summary: '吕大信徒闻邻近约帕广行善事的女徒多加病逝，邀彼得前往；彼得跪下祷告吩咐大比大起来，她便睁眼坐起。',
  },
  {
    id: 'miracle_malta_viper',
    name: '马耳他岛毒蛇不伤与医治',
    testament: 'nt', eraLabel: '使徒行传', bookRef: '徒 28:3-9',
    lat: 35.9486, lon: 14.3869,
    summary: '保罗在米利大（马耳他）岛拾柴生火时，毒蛇咬手毫发无伤，随后按手医好岛长部百流父亲热病与岛上众病人。',
  },
];
