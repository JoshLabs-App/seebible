#!/usr/bin/env node
/**
 * 圣经全书 66 卷「从 A 到 B」固定路线转场表生成器
 * 输出：public/data/packs/journey-transitions.json
 * 单一真相源：严格绑定 public/data/beats/*.json 的 (bookId, chapter, beatIndex, from, to)
 * 坐标系：统一输出 [lon, lat][]（与 MapLibre / bookRoute.ts 一致）
 */

import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd();
const BEATS_DIR = path.join(ROOT, 'public/data/beats');
const OUT_PATH = path.join(ROOT, 'public/data/packs/journey-transitions.json');

const BOOK_ORDER = [
  'gen','exo','lev','num','deu','josh','judg','ruth','1sam','2sam','1kgs','2kgs','1chr','2chr',
  'ezra','neh','esth','job','ps','prov','eccl','song','isa','jer','lam','ezek','dan',
  'hos','joel','amos','obad','jonah','mic','nah','hab','zeph','hag','zech','mal',
  'matt','mark','luke','john','acts',
  'rom','1cor','2cor','gal','eph','phil','col','1thess','2thess','1tim','2tim','titus','phlm',
  'heb','jas','1pet','2pet','1john','2john','3john','jude','rev',
];

const BOOK_ZH_PREFIX = {
  gen:'创',exo:'出',lev:'利',num:'民',deu:'申',josh:'书',judg:'士',ruth:'得',
  '1sam':'撒上','2sam':'撒下','1kgs':'王上','2kgs':'王下','1chr':'代上','2chr':'代下',
  ezra:'拉',neh:'尼',esth:'斯',job:'伯',ps:'诗',prov:'箴',eccl:'传',song:'歌',
  isa:'赛',jer:'耶',lam:'哀',ezek:'结',dan:'但',hos:'何',joel:'珥',amos:'摩',obad:'俄',
  jonah:'拿',mic:'弥',nah:'鸿',hab:'哈',zeph:'番',hag:'该',zech:'亚',mal:'玛',
  matt:'太',mark:'可',luke:'路',john:'约',acts:'徒',rom:'罗','1cor':'林前','2cor':'林后',
  gal:'加',eph:'弗',phil:'腓',col:'西','1thess':'帖前','2thess':'帖后','1tim':'提前','2tim':'提后',
  titus:'多',phlm:'门',heb:'来',jas:'雅','1pet':'彼前','2pet':'彼后',
  '1john':'约一','2john':'约二','3john':'约三',jude:'犹',rev:'启',
};

async function loadAtlasData() {
  const dataPath = fs.existsSync(path.join(ROOT, 'src/data/bibleAllRoutesData.ts'))
    ? './src/data/bibleAllRoutesData'
    : './src/data/bibleAllRoutes';
  const result = await build({
    stdin: {
      contents: `
        import { ALL_BIBLE_LANDMARKS, ALL_BIBLE_ROUTES } from '${dataPath}';
        export { ALL_BIBLE_LANDMARKS, ALL_BIBLE_ROUTES };
      `,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  const landmarks = new Map();
  for (const lm of mod.ALL_BIBLE_LANDMARKS) {
    landmarks.set(lm.id, lm);
  }
  const routes = mod.ALL_BIBLE_ROUTES.map((r) => ({
    ...r,
    // 注意：ALL_BIBLE_ROUTES.wayPoints 为 [lat, lon]，转为标准 [lon, lat]
    lonLatWayPoints: r.wayPoints.map(([lat, lon]) => [Number(lon.toFixed(4)), Number(lat.toFixed(4))]),
  }));
  return { landmarks, routes };
}

function haversineKm(a, b) {
  const r = Math.PI / 180;
  const [lon1, lat1] = a;
  const [lon2, lat2] = b;
  const x =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

function pathKm(pts) {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) sum += haversineKm(pts[i - 1], pts[i]);
  return sum;
}

function zoomProfileForKm(km) {
  if (km < 30) return 'local';
  if (km <= 250) return 'regional';
  if (km <= 1200) return 'mediterranean';
  return 'epic';
}

function degDist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function findTrunkSlice(routes, fromCoord, toCoord, preferMaritime) {
  let best = null;
  let bestScore = Infinity;
  for (const r of routes) {
    if (preferMaritime !== undefined && Boolean(r.isMaritime) !== preferMaritime) continue;
    const pts = r.lonLatWayPoints;
    if (pts.length < 2) continue;
    let iFrom = -1;
    let dFrom = Infinity;
    let iTo = -1;
    let dTo = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const df = degDist(pts[i], fromCoord);
      if (df < dFrom) { dFrom = df; iFrom = i; }
      const dt = degDist(pts[i], toCoord);
      if (dt < dTo) { dTo = dt; iTo = i; }
    }
    if (dFrom <= 0.45 && dTo <= 0.45 && iFrom !== iTo) {
      const slice = iFrom < iTo
        ? pts.slice(iFrom, iTo + 1)
        : pts.slice(iTo, iFrom + 1).reverse();
      if (slice.length >= 2) {
        const stitched = [fromCoord, ...slice.slice(1, -1), toCoord];
        const score = dFrom + dTo + (pathKm(stitched) * 0.0001);
        if (score < bestScore) {
          bestScore = score;
          best = stitched;
        }
      }
    }
  }
  return best;
}

function buildCurvedFallback(fromCoord, toCoord, bowSign = 1) {
  const dx = toCoord[0] - fromCoord[0];
  const dy = toCoord[1] - fromCoord[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-5) return [fromCoord, toCoord];
  const nx = -dy / len;
  const ny = dx / len;
  const offset = Math.min(0.45, len * 0.14) * bowSign;
  const mid = [
    Number(((fromCoord[0] + toCoord[0]) * 0.5 + nx * offset).toFixed(4)),
    Number(((fromCoord[1] + toCoord[1]) * 0.5 + ny * offset).toFixed(4)),
  ];
  return [fromCoord, mid, toCoord];
}

const MARITIME_PORT_IDS = new Set([
  'ap_caesarea', 'ap_myra', 'ap_fair_havens', 'ap_malta', 'ap_syracuse', 'ap_rhegium', 'ap_puteoli',
  'ap_salamis', 'ap_paphos', 'ap_perga', 'ap_troas', 'ap_neapolis', 'ap_corinth', 'ap_ephesus',
  'ap_miletus', 'ke_joppa',
]);

const GALILEE_HARBOR_WATER = {
  gp_capernaum: [35.575, 32.874],
  gp_bethsaida: [35.616, 32.874],
  gp_magdala: [35.526, 32.842],
  gp_gerasa: [35.642, 32.825],
};

function buildGalileeWaterArc(fromId, toId) {
  const a = GALILEE_HARBOR_WATER[fromId];
  const b = GALILEE_HARBOR_WATER[toId];
  if (!a || !b) return null;
  // 湖心偏中线航点 [35.585, 32.842] 保证所有跨湖段稳居水面内部
  const mid = [
    Number(((a[0] + b[0]) * 0.35 + 35.585 * 0.30).toFixed(4)),
    Number(((a[1] + b[1]) * 0.35 + 32.842 * 0.30).toFixed(4)),
  ];
  return [a, mid, b];
}

function inferMode(bookId, beat) {
  const txt = `${beat.title ?? ''} ${beat.event ?? ''}`;
  const fromId = beat.placeId ?? '';
  const toId = beat.toPlaceId ?? '';
  const isGalileeCross =
    Boolean(GALILEE_HARBOR_WATER[fromId] && GALILEE_HARBOR_WATER[toId]) &&
    /(渡|船|海|湖|履海)/.test(txt);

  if (isGalileeCross) return 'galilee_boat';
  if (
    MARITIME_PORT_IDS.has(fromId) &&
    MARITIME_PORT_IDS.has(toId) &&
    /(乘船|上船|开船|渡海|航海|抛锚|风浪|亚力山太船|亚大米田船|漂流|飘流)/.test(txt)
  ) {
    return bookId === 'acts' || bookId === 'jonah' || bookId === '1kgs' ? 'roman_ship' : 'galilee_boat';
  }
  if (bookId === 'gen' && /(方舟|洪水)/.test(txt)) return 'ark';
  if (bookId === 'exo' || bookId === 'num' || bookId === 'deu') {
    if (/(追|兵|车|战|攻)/.test(txt)) return 'chariot_army';
    return 'exodus_pillar';
  }
  if (/(战|攻|兵|击|军|杀|追赶|围城|拉伯沙基|西拿基立|法老)/.test(txt)) return 'chariot_army';
  if (/(被掳|掳|归回|出巴比伦|安葬|抬|迁)/.test(txt) || ['ezra', 'neh', '2kgs', 'jer', 'dan'].includes(bookId)) {
    return /(战|攻|兵|军)/.test(txt) ? 'chariot_army' : 'exile_march';
  }
  if (bookId === 'gen' || /(骆驼|商队|米甸人|示巴女王|驮)/.test(txt)) return 'camel_caravan';
  return 'foot_party';
}

function buildTierSOverrides(landmarks, routes) {
  const pt = (id) => {
    const lm = landmarks.get(id);
    if (!lm) throw new Error(`Missing landmark ${id}`);
    return [Number(lm.lon.toFixed(4)), Number(lm.lat.toFixed(4))];
  };
  const galileeArc = (fromId, toId) => buildGalileeWaterArc(fromId, toId) ?? [pt(fromId), pt(toId)];

  /** 旗舰精修转场表：key = `${bookId}:${chapter}:${beatIndex}` */
  const specs = [
    // === 使徒行传 27 章（全章 6 幕完整地中海纯水海难航路） ===
    {
      bookId: 'acts', chapter: 27, beatIndex: 0, fromPlaceId: 'ap_caesarea', toPlaceId: 'ap_myra',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒27:1-5 亚大米田船自该撒利亚外海经迦密山海角西侧深海、西顿港外海，绕居比路东北背风岸与格利多尼亚角抵每拉',
      waypoints: [
        [34.86, 32.50], // 该撒利亚港外海
        [34.80, 32.68], // 黎凡特近海北上
        [34.82, 32.88], // 绕迦密山海角西侧深海
        [34.96, 33.10], // 推罗西南外海
        [35.12, 33.29], // 推罗西外海
        [35.32, 33.56], // 西顿港外海
        [35.18, 34.30], // 黎凡特北外海
        [34.92, 35.15], // 塞浦路斯东岸外海
        [34.78, 35.75], // 塞浦路斯东北外海
        [34.48, 35.98], // 绕过卡尔帕斯角外海
        [32.85, 35.95], // 基利家海峡
        [31.25, 36.10], // 旁非利亚外海
        [30.42, 36.12], // 绕格利多尼亚角外海
        [30.01, 36.235], // 每拉港安德里亚克海湾
      ],
    },
    {
      bookId: 'acts', chapter: 27, beatIndex: 1, fromPlaceId: 'ap_myra', toPlaceId: 'ap_fair_havens',
      mode: 'roman_ship', weather: 'headwind', pace: 'slow',
      notes: '徒27:6-8 换乘亚力山太运麦巨舰逆风慢行经帕大喇外海、革尼土对面与马尔马里斯海峡，绕罗得岛西外海贴撒摩尼角抵佳澳',
      waypoints: [
        [29.99, 36.22], // 每拉港外海
        [29.22, 36.12], // 帕大喇外海
        [28.55, 36.38], // 罗得岛东北外海
        [28.18, 36.56], // 马尔马里斯海峡（不穿罗得岛）
        [27.42, 36.66], // 革尼土西外海
        [27.20, 36.25], // 罗得岛西外海
        [26.75, 35.55], // 卡尔帕索斯海峡
        [26.42, 35.15], // 撒摩尼角东南外海
        [26.25, 34.90], // 绕过克里特东南角外海
        [25.75, 34.84], // 克里特南岸深海
        [24.81, 34.90], // 佳澳湾水面
      ],
    },
    {
      bookId: 'acts', chapter: 27, beatIndex: 2, fromPlaceId: 'ap_fair_havens', toPlaceId: null,
      endsAtSea: true, mode: 'roman_ship', weather: 'calm', pace: 'slow',
      notes: '徒27:9-13 趁微起南风离开佳澳湾绕利提诺角南侧驶向麦萨拉湾外海',
      waypoints: [
        [24.81, 34.90],
        [24.74, 34.89], // 利提诺角南侧水面
        [24.58, 34.92], // 麦萨拉湾海面
      ],
    },
    {
      bookId: 'acts', chapter: 27, beatIndex: 3, fromPlaceId: null, toPlaceId: null,
      startsAtSea: true, endsAtSea: true, mode: 'roman_ship', weather: 'storm', pace: 'drift',
      notes: '徒27:14-26 狂风友拉革罗自克里特山地扑下，经高大岛南侧背风面飘入亚底亚海东段',
      waypoints: [
        [24.58, 34.92],
        [24.05, 34.76], // 高大岛南侧深海
        [22.50, 34.95], // 亚底亚海飘流东段
        [20.60, 35.20], // 亚底亚海飘流中东段
        [18.60, 35.48], // 亚底亚海飘流中段
      ],
    },
    {
      bookId: 'acts', chapter: 27, beatIndex: 4, fromPlaceId: null, toPlaceId: null,
      startsAtSea: true, endsAtSea: true, mode: 'roman_ship', weather: 'storm', pace: 'drift',
      notes: '徒27:27-38 第十四夜亚底亚海飘流渐近陆地，夜探水深二十至十五丈并砍断小船',
      waypoints: [
        [18.60, 35.48],
        [16.50, 35.72], // 亚底亚海西段
        [14.85, 35.92], // 探水深二十丈处
        [14.55, 35.95], // 抛四锚候天亮
      ],
    },
    {
      bookId: 'acts', chapter: 27, beatIndex: 5, fromPlaceId: null, toPlaceId: 'ap_malta',
      startsAtSea: true, mode: 'roman_ship', weather: 'storm', pace: 'urgent',
      notes: '徒27:39-44 天亮见海湾斩锚驶向圣保罗湾两水夹流浅滩搁浅',
      waypoints: [
        [14.55, 35.95],
        [14.42, 35.962], // 圣保罗湾两水夹流浅滩
        [14.395, 35.955], // 马耳他圣保罗湾水面
      ],
    },

    // === 使徒行传 28 章（马耳他 -> 叙拉古 -> 利基翁/部丢利 -> 罗马） ===
    {
      bookId: 'acts', chapter: 28, beatIndex: 2, fromPlaceId: 'ap_malta', toPlaceId: 'ap_syracuse',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒28:11-12 过冬三月后乘丢斯双子记号亚力山太船北航马耳他海峡泊叙拉古港水面',
      waypoints: [[14.395, 35.955], [14.85, 36.45], [15.31, 37.05]],
    },
    {
      bookId: 'acts', chapter: 28, beatIndex: 3, fromPlaceId: 'ap_syracuse', toPlaceId: 'ap_puteoli',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒28:13 从叙拉古港水面绕行利基翁外海，起南风过墨西拿海峡第勒尼安海抵部丢利海湾',
      waypoints: [
        [15.31, 37.05],
        [15.46, 37.65],
        [15.63, 38.11], // 利基翁海峡水面
        [15.63, 38.28], // 墨西拿海峡北口水面
        [15.10, 38.95],
        [14.62, 39.85],
        [14.12, 40.81], // 部丢利海湾水面
      ],
    },
    {
      bookId: 'acts', chapter: 28, beatIndex: 4, fromPlaceId: 'ap_puteoli', toPlaceId: 'ap_rome',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '徒28:14-16 经卡普阿入亚壁古道，经特拉奇纳、亚比乌市、三馆进罗马',
      waypoints: [
        pt('ap_puteoli'),
        [14.25, 41.08], // 卡普阿
        [13.25, 41.29], // 特拉奇纳
        [12.99, 41.48], // 亚比乌市
        [12.86, 41.58], // 三馆
        pt('ap_rome'),
      ],
    },

    // === 使徒行传宣教旗舰线（13 / 14 / 16 / 18 / 20 / 21） ===
    {
      bookId: 'acts', chapter: 13, beatIndex: 1, fromPlaceId: 'ap_antioch_syria', toPlaceId: 'ap_salamis',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒13:4-5 自西流基港水面启航渡海至居比路撒拉米港水面（不经内陆开船）',
      waypoints: [[35.92, 36.12], [35.15, 35.80], [34.15, 35.25], [33.93, 35.18]],
    },
    {
      bookId: 'acts', chapter: 13, beatIndex: 3, fromPlaceId: 'ap_paphos', toPlaceId: 'ap_antioch_pisidia',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '徒13:13-14 抵别加后翻托罗斯山脉陆路北上彼西底安提阿',
      waypoints: [pt('ap_perga'), [30.72, 37.55], pt('ap_antioch_pisidia')],
    },
    {
      bookId: 'acts', chapter: 14, beatIndex: 4, fromPlaceId: 'ap_perga', toPlaceId: 'ap_antioch_syria',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒14:24-28 经别加下亚大利港水面，乘船横渡东北地中海回西流基港水面',
      waypoints: [[30.69, 36.84], [32.75, 36.05], [34.80, 36.05], [35.92, 36.12]],
    },
    {
      bookId: 'acts', chapter: 16, beatIndex: 2, fromPlaceId: 'ap_troas', toPlaceId: 'ap_neapolis',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒16:11 从特罗亚港外海开船经撒摩特喇西外海抵尼亚波利海湾',
      waypoints: [[26.12, 39.75], [25.55, 40.42], [24.42, 40.92]],
    },
    {
      bookId: 'acts', chapter: 18, beatIndex: 2, fromPlaceId: 'ap_corinth', toPlaceId: 'ap_ephesus',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒18:18-21 坚革哩东港水面登船，绕阿提卡苏尼翁角南侧深海横渡爱琴海抵以弗所海湾',
      waypoints: [[23.02, 37.88], [23.35, 37.66], [24.02, 37.55], [25.55, 37.78], [27.24, 37.94]],
    },
    {
      bookId: 'acts', chapter: 18, beatIndex: 3, fromPlaceId: 'ap_caesarea', toPlaceId: 'ap_antioch_syria',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '徒18:22-23 该撒利亚登岸后上耶路撒冷问安，再循陆路北返叙利亚安提阿',
      waypoints: [pt('ap_caesarea'), pt('ap_jerusalem'), [35.60, 34.80], pt('ap_antioch_syria')],
    },
    {
      bookId: 'acts', chapter: 20, beatIndex: 0, fromPlaceId: 'ap_ephesus', toPlaceId: 'ap_troas',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '徒20:1-6 离以弗所经马其顿与希腊巡回坚固众教会后抵特罗亚',
      waypoints: [pt('ap_ephesus'), pt('ap_philippi'), pt('ap_corinth'), pt('ap_philippi'), pt('ap_troas')],
    },
    {
      bookId: 'acts', chapter: 20, beatIndex: 2, fromPlaceId: 'ap_troas', toPlaceId: 'ap_miletus',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒20:13-17 自特罗亚外海绕巴巴角经亚朔南外海、莱斯沃斯东海峡、希俄斯与萨摩斯海峡抵米利都海湾',
      waypoints: [[26.12, 39.75], [26.02, 39.46], [26.34, 39.44], [26.58, 39.08], [26.25, 38.37], [26.98, 37.66], [27.24, 37.53]],
    },
    {
      bookId: 'acts', chapter: 21, beatIndex: 0, fromPlaceId: 'ap_miletus', toPlaceId: 'ap_caesarea',
      mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '徒21:1-7 米利都海湾开船直行哥士海峡、罗得北外海、帕大喇外海，过居比路南岸与绕迦密山外海抵该撒利亚外海',
      waypoints: [
        [27.24, 37.53], [27.20, 36.85], [28.18, 36.52], [29.22, 36.14],
        [32.15, 34.40], [35.04, 33.28], [34.94, 32.92], [34.82, 32.88], [34.86, 32.50],
      ],
    },

    // === 约拿书 1–2 章（约帕外海下船往他施遇风浪飘流） ===
    {
      bookId: 'jonah', chapter: 1, beatIndex: 0, fromPlaceId: 'ke_joppa', toPlaceId: null,
      endsAtSea: true, mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '拿1:1-3 约拿逃避神下约帕港外海买船往他施去，驶入东地中海深水区',
      waypoints: [[34.72, 32.05], [33.80, 32.35], [32.10, 32.75]],
    },
    {
      bookId: 'jonah', chapter: 1, beatIndex: 1, fromPlaceId: null, toPlaceId: null,
      startsAtSea: true, endsAtSea: true, mode: 'roman_ship', weather: 'storm', pace: 'drift',
      notes: '拿1:4-10 耶和华使海中起大风，船在狂浪中颠簸几乎破坏',
      waypoints: [[32.10, 32.75], [31.20, 33.10], [30.60, 33.40]],
    },
    {
      bookId: 'jonah', chapter: 1, beatIndex: 2, fromPlaceId: null, toPlaceId: null,
      startsAtSea: true, endsAtSea: true, mode: 'roman_ship', weather: 'storm', pace: 'drift',
      notes: '拿1:11-16 船员抛约拿入海，海的狂浪即刻平息',
      waypoints: [[30.60, 33.40], [31.30, 33.20]],
    },
    {
      bookId: 'jonah', chapter: 2, beatIndex: 1, fromPlaceId: null, toPlaceId: 'ke_joppa',
      startsAtSea: true, mode: 'roman_ship', weather: 'calm', pace: 'normal',
      notes: '拿2:10 三日三夜后大鱼把约拿吐在约帕海滩浅水近岸',
      waypoints: [[31.30, 33.20], [33.40, 32.45], [34.72, 32.05]],
    },

    // === 创世记列祖旗舰线 ===
    {
      bookId: 'gen', chapter: 11, beatIndex: 2, fromPlaceId: 'gen_ur', toPlaceId: 'gen_haran',
      mode: 'camel_caravan', weather: 'desert_heat', pace: 'slow',
      notes: '创11:27-32 他拉携亚伯兰沿幼发拉底河古道西北迁徙至哈兰',
      waypoints: findTrunkSlice(routes, pt('gen_ur'), pt('gen_haran')) ?? [pt('gen_ur'), [44.42, 32.54], [40.15, 35.33], pt('gen_haran')],
    },
    {
      // 终点是示剑（创 12:6，约旦河西）：干道走到雅博河口一带后，过约旦河沿法拉河谷上到示剑（D-548）
      bookId: 'gen', chapter: 12, beatIndex: 0, fromPlaceId: 'gen_haran', toPlaceId: 'ex_shechem_ebal',
      mode: 'camel_caravan', weather: 'calm', pace: 'normal',
      notes: '创12:1-5 亚伯兰带家眷财物离开哈兰，经哈马、大马士革南下进入迦南示剑',
      waypoints: [...(findTrunkSlice(routes, pt('gen_haran'), pt('penuel_jabbok')) ?? [pt('gen_haran'), [36.29, 33.51], pt('penuel_jabbok')]).slice(0, -1), [35.56, 32.12], [35.42, 32.2], pt('ex_shechem_ebal')],
    },
    {
      bookId: 'gen', chapter: 12, beatIndex: 1, fromPlaceId: 'ex_shechem_ebal', toPlaceId: 'gen_bethel',
      mode: 'camel_caravan', weather: 'calm', pace: 'normal',
      notes: '创12:6-9 经示剑摩利橡树往伯特利与艾中间的山筑坛',
      waypoints: [pt('ex_shechem_ebal'), [35.26, 32.06], pt('gen_bethel')],
    },
    {
      bookId: 'gen', chapter: 22, beatIndex: 0, fromPlaceId: 'gen_beersheba', toPlaceId: 'gen_moriah',
      mode: 'foot_party', weather: 'calm', pace: 'slow',
      notes: '创22:1-8 亚伯拉罕与以撒备驴劈柴走三日路往摩利亚山',
      waypoints: findTrunkSlice(routes, pt('gen_beersheba'), pt('gen_moriah')) ?? [pt('gen_beersheba'), pt('gen_hebron'), pt('gen_moriah')],
    },
    {
      bookId: 'gen', chapter: 22, beatIndex: 2, fromPlaceId: 'gen_moriah', toPlaceId: 'gen_beersheba',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '创22:15-19 献燔祭后父子一同回到别是巴',
      waypoints: [pt('gen_moriah'), pt('gen_hebron'), pt('gen_beersheba')],
    },
    {
      bookId: 'gen', chapter: 31, beatIndex: 1, fromPlaceId: 'gen_haran', toPlaceId: 'penuel_jabbok',
      mode: 'camel_caravan', weather: 'calm', pace: 'urgent',
      notes: '创31:17-21 雅各携妻儿牛羊过伯拉大河面向基列山逃离拉班',
      waypoints: findTrunkSlice(routes, pt('gen_haran'), pt('penuel_jabbok')) ?? [pt('gen_haran'), [36.29, 33.51], [35.89, 32.55], pt('penuel_jabbok')],
    },
    {
      bookId: 'gen', chapter: 37, beatIndex: 1, fromPlaceId: 'gen_hebron', toPlaceId: 'gen_dothan',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '创37:12-17 约瑟受父差遣自希伯仑谷经示剑北上多坍寻众兄长',
      waypoints: [pt('gen_hebron'), pt('gen_moriah'), [35.28, 32.21], pt('gen_dothan')],
    },
    {
      bookId: 'gen', chapter: 37, beatIndex: 3, fromPlaceId: 'gen_dothan', toPlaceId: 'gen_hebron',
      mode: 'camel_caravan', weather: 'desert_heat', pace: 'normal',
      notes: '创37:29-36 以实玛利商队沿基列大道下埃及，众兄持染血彩衣返希伯仑报丧',
      waypoints: [pt('gen_dothan'), [35.28, 32.21], pt('gen_hebron')],
    },
    {
      bookId: 'gen', chapter: 50, beatIndex: 1, fromPlaceId: 'gen_memphis_on', toPlaceId: 'gen_hebron',
      mode: 'exile_march', weather: 'calm', pace: 'slow',
      notes: '创50:7-14 约瑟携埃及长老车辆马兵大队经亚达禾场送雅各遗体安葬希伯仑麦比拉洞',
      waypoints: [pt('gen_memphis_on'), pt('gen_goshen'), [34.45, 31.12], pt('gen_beersheba'), pt('gen_hebron')],
    },

    // === 出埃及与旷野旗舰线 ===
    {
      bookId: 'exo', chapter: 12, beatIndex: 2, fromPlaceId: 'ex_rameses', toPlaceId: 'ex_succoth',
      mode: 'exodus_pillar', weather: 'pillar_cloud', pace: 'urgent',
      notes: '出12:37-42 逾越节夜以色列大队六十万壮丁自兰塞起行往疏割',
      waypoints: findTrunkSlice(routes, pt('ex_rameses'), pt('ex_succoth')) ?? [pt('ex_rameses'), pt('ex_succoth')],
    },
    {
      bookId: 'exo', chapter: 16, beatIndex: 0, fromPlaceId: 'ex_elim', toPlaceId: null,
      endsAtSea: false, mode: 'exodus_pillar', weather: 'pillar_cloud', pace: 'slow',
      notes: '出16:1-12 修复旷野断点：会众从以琳起行进入以琳和西奈中间汛的旷野',
      waypoints: [pt('ex_elim'), [33.36, 28.88]],
    },
    {
      bookId: 'exo', chapter: 16, beatIndex: 1, fromPlaceId: null, toPlaceId: 'ex_sinai',
      mode: 'exodus_pillar', weather: 'pillar_cloud', pace: 'slow',
      notes: '出16:13-36 降吗哪鹌鹑并经脱加、亚录向利非订与西奈山推进',
      waypoints: [[33.36, 28.88], [33.68, 28.69], pt('ex_sinai')],
    },
    {
      bookId: 'num', chapter: 10, beatIndex: 1, fromPlaceId: 'ex_sinai', toPlaceId: 'ex_paran',
      mode: 'exodus_pillar', weather: 'pillar_cloud', pace: 'normal',
      notes: '民10:11-36 云彩自法版会幕上升，约柜在前探路离开西奈往巴兰旷野安营',
      waypoints: findTrunkSlice(routes, pt('ex_sinai'), pt('ex_paran')) ?? [pt('ex_sinai'), [34.45, 29.10], pt('ex_paran')],
    },
    {
      bookId: 'num', chapter: 13, beatIndex: 0, fromPlaceId: 'ex_paran', toPlaceId: 'gen_hebron',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '民13:1-25 十二探子从巴兰旷野北上寻的旷野，直达希伯仑以实各谷',
      waypoints: [pt('ex_paran'), pt('ex_kadesh'), pt('gen_beersheba'), pt('gen_hebron')],
    },
    {
      bookId: 'num', chapter: 20, beatIndex: 2, fromPlaceId: 'ex_kadesh', toPlaceId: 'ex_mount_hor',
      mode: 'exodus_pillar', weather: 'pillar_cloud', pace: 'slow',
      notes: '民20:22-29 全会众自加低斯起行赴以东边界何珥山',
      waypoints: [pt('ex_kadesh'), pt('ex_mount_hor')],
    },

    // === 四福音渡海与上京旗舰线 ===
    {
      bookId: 'matt', chapter: 2, beatIndex: 2, fromPlaceId: 'gp_bethlehem', toPlaceId: 'gp_egypt_refuge',
      mode: 'foot_party', weather: 'calm', pace: 'urgent',
      notes: '太2:13-15 约瑟连夜带小孩子和母亲经南地海岸古道逃往埃及避难',
      waypoints: [pt('gp_bethlehem'), pt('gen_hebron'), pt('gen_beersheba'), [33.80, 31.12], pt('gp_egypt_refuge')],
    },
    {
      bookId: 'matt', chapter: 2, beatIndex: 4, fromPlaceId: 'gp_egypt_refuge', toPlaceId: 'gp_nazareth',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '太2:19-23 自埃及沿滨海大道北返以色列地定居加利利拿撒勒',
      waypoints: [pt('gp_egypt_refuge'), [34.45, 31.50], [34.89, 32.50], pt('gp_nazareth')],
    },
    {
      bookId: 'matt', chapter: 8, beatIndex: 3, fromPlaceId: 'gp_capernaum', toPlaceId: 'gp_gerasa',
      mode: 'galilee_boat', weather: 'storm', pace: 'normal',
      notes: '太8:18-27 门徒自迦百农开船渡加利利海往东岸格拉森，途中风浪大作主斥责平静',
      waypoints: galileeArc('gp_capernaum', 'gp_gerasa', 0.025),
    },
    {
      bookId: 'matt', chapter: 14, beatIndex: 2, fromPlaceId: 'gp_bethsaida', toPlaceId: 'gp_magdala',
      mode: 'galilee_boat', weather: 'headwind', pace: 'normal',
      notes: '太14:22-33 门徒先上船渡海往西岸革尼撒勒，四更天主履海面而来',
      waypoints: galileeArc('gp_bethsaida', 'gp_magdala', -0.024),
    },
    {
      bookId: 'mark', chapter: 4, beatIndex: 1, fromPlaceId: 'gp_capernaum', toPlaceId: 'gp_gerasa',
      mode: 'galilee_boat', weather: 'storm', pace: 'normal',
      notes: '可4:35-41 当天晚上从迦百农渡加利利海往那边格拉森去，暴风起主斥责风海',
      waypoints: galileeArc('gp_capernaum', 'gp_gerasa', 0.028),
    },
    {
      bookId: 'mark', chapter: 5, beatIndex: 1, fromPlaceId: 'gp_gerasa', toPlaceId: 'gp_capernaum',
      mode: 'galilee_boat', weather: 'calm', pace: 'normal',
      notes: '可5:21-43 耶稣坐船又渡到西岸迦百农海边，医血漏妇人与睚鲁女儿',
      waypoints: galileeArc('gp_gerasa', 'gp_capernaum', -0.022),
    },
    {
      bookId: 'mark', chapter: 6, beatIndex: 4, fromPlaceId: 'gp_bethsaida', toPlaceId: 'gp_magdala',
      mode: 'galilee_boat', weather: 'headwind', pace: 'normal',
      notes: '可6:45-52 门徒摇橹甚苦渡加利利海向革尼撒勒岸驶去',
      waypoints: galileeArc('gp_bethsaida', 'gp_magdala', -0.025),
    },
    {
      bookId: 'mark', chapter: 8, beatIndex: 1, fromPlaceId: 'gp_magdala', toPlaceId: 'gp_bethsaida',
      mode: 'galilee_boat', weather: 'calm', pace: 'normal',
      notes: '可8:10-21 从大玛努他上船渡到对岸伯赛大',
      waypoints: galileeArc('gp_magdala', 'gp_bethsaida', 0.022),
    },
    {
      bookId: 'luke', chapter: 2, beatIndex: 0, fromPlaceId: 'gp_nazareth', toPlaceId: 'gp_bethlehem',
      mode: 'foot_party', weather: 'calm', pace: 'slow',
      notes: '路2:1-7 约瑟携怀有身孕的马利亚自加利利拿撒勒上犹太伯利恒报名上册',
      waypoints: [pt('gp_nazareth'), [35.30, 32.45], [35.28, 32.21], pt('gp_jerusalem'), pt('gp_bethlehem')],
    },
    {
      bookId: 'luke', chapter: 8, beatIndex: 2, fromPlaceId: 'gp_capernaum', toPlaceId: 'gp_gerasa',
      mode: 'galilee_boat', weather: 'storm', pace: 'normal',
      notes: '路8:22-25 门徒渡加利利湖往格拉森，狂风降在湖上主平静风浪',
      waypoints: galileeArc('gp_capernaum', 'gp_gerasa', 0.026),
    },
    {
      bookId: 'luke', chapter: 24, beatIndex: 1, fromPlaceId: 'gp_jerusalem', toPlaceId: 'gp_emmaus',
      mode: 'foot_party', weather: 'calm', pace: 'slow',
      notes: '路24:13-32 七日头一日两门徒离耶路撒冷往二十五里外以马忤斯，主同行解经',
      waypoints: [pt('gp_jerusalem'), pt('gp_emmaus')],
    },
    {
      bookId: 'luke', chapter: 24, beatIndex: 2, fromPlaceId: 'gp_emmaus', toPlaceId: 'gp_jerusalem',
      mode: 'foot_party', weather: 'calm', pace: 'urgent',
      notes: '路24:33-49 两门徒连夜立时起身回耶路撒冷向十一个使徒报信',
      waypoints: [pt('gp_emmaus'), pt('gp_jerusalem')],
    },
    {
      bookId: 'john', chapter: 4, beatIndex: 1, fromPlaceId: 'gp_sychar', toPlaceId: 'gp_cana',
      mode: 'foot_party', weather: 'calm', pace: 'normal',
      notes: '约4:43-54 离撒玛利亚叙加经山道北上回到加利利迦拿',
      waypoints: [pt('gp_sychar'), [35.30, 32.56], pt('gp_cana')],
    },
    {
      bookId: 'john', chapter: 6, beatIndex: 0, fromPlaceId: 'gp_capernaum', toPlaceId: 'gp_bethsaida',
      mode: 'galilee_boat', weather: 'calm', pace: 'normal',
      notes: '约6:1-15 耶稣渡过提比哩亚海（加利利海）往伯赛大东岸旷野',
      waypoints: galileeArc('gp_capernaum', 'gp_bethsaida', 0.018),
    },
    {
      bookId: 'john', chapter: 6, beatIndex: 1, fromPlaceId: 'gp_bethsaida', toPlaceId: 'gp_capernaum',
      mode: 'galilee_boat', weather: 'headwind', pace: 'normal',
      notes: '约6:16-21 门徒黑夜摇橹渡海往迦百农，风翻海浪主履海面直抵所往之地',
      waypoints: galileeArc('gp_bethsaida', 'gp_capernaum', -0.022),
    },
  ];

  const map = new Map();
  for (const s of specs) {
    map.set(`${s.bookId}:${s.chapter}:${s.beatIndex}`, s);
  }
  return map;
}

const EPISTLE_BOOKS = new Set(['rom','1cor','2cor','gal','eph','phil','col','1thess','2thess','1tim','2tim','titus','phlm','heb','jas','1pet','2pet','1john','2john','3john','jude']);
const AERIAL_CUT_KEYS = new Set([
  'exo:2:3',   // 神听见以色列人的哀声（米甸切回埃及）
  '2kgs:18:1', // 复记希西家六年北国沦陷被掳（平行插叙）
  'ezra:4:1', 'ezra:4:2', 'ezra:6:1', 'ezra:7:1',
  'matt:2:3',  // 希律杀尽伯利恒男孩（逃埃及切回伯利恒）
  'acts:12:3', // 希律被虫咬死（彼得脱监切往该撒利亚）
]);

const { landmarks, routes } = await loadAtlasData();
const tierSMap = buildTierSOverrides(landmarks, routes);

const entries = [];
const touchedBooks = new Set();

for (const bookId of BOOK_ORDER) {
  const fp = path.join(BEATS_DIR, `${bookId}.json`);
  if (!fs.existsSync(fp)) continue;
  const bookJson = JSON.parse(fs.readFileSync(fp, 'utf8'));
  const prefix = BOOK_ZH_PREFIX[bookId] ?? bookId;

  const chEntries = Object.entries(bookJson.chapters).sort((a, b) => Number(a[0]) - Number(b[0]));
  for (const [chStr, beats] of chEntries) {
    const chapter = Number(chStr);
    beats.forEach((beat, beatIndex) => {
      const key = `${bookId}:${chapter}:${beatIndex}`;
      const scriptureRef = `${prefix} ${chapter}:${beat.from}${beat.to > beat.from ? `-${beat.to}` : ''}`;

      // 1. Tier S 旗舰精修优先
      const sSpec = tierSMap.get(key);
      if (sSpec) {
        const km = pathKm(sSpec.waypoints);
        entries.push({
          id: `${bookId}_${chapter}_${String(beatIndex).padStart(2, '0')}`,
          bookId,
          chapter,
          beatIndex,
          fromVerse: beat.from,
          toVerse: beat.to,
          fromPlaceId: sSpec.fromPlaceId,
          toPlaceId: sSpec.toPlaceId,
          tier: 'S',
          mode: sSpec.mode,
          waypoints: sSpec.waypoints,
          ...(sSpec.startsAtSea ? { startsAtSea: true } : {}),
          ...(sSpec.endsAtSea ? { endsAtSea: true } : {}),
          zoomProfile: zoomProfileForKm(km),
          weather: sSpec.weather,
          pace: sSpec.pace,
          scriptureRef,
          notes: sSpec.notes,
        });
        touchedBooks.add(bookId);
        return;
      }

      // 2. Tier B 书信 / 平行切镜拦截（严禁画实体船车）
      if (EPISTLE_BOOKS.has(bookId) && beat.toPlaceId) {
        entries.push({
          id: `${bookId}_${chapter}_${String(beatIndex).padStart(2, '0')}`,
          bookId, chapter, beatIndex,
          fromVerse: beat.from, toVerse: beat.to,
          fromPlaceId: beat.placeId ?? null, toPlaceId: beat.toPlaceId,
          tier: 'B', mode: 'epistle_courier',
          zoomProfile: 'mediterranean', pace: 'normal',
          scriptureRef,
          notes: '书信写致或传书对象切换，不渲染实体车船沿线移动',
        });
        touchedBooks.add(bookId);
        return;
      }
      if (AERIAL_CUT_KEYS.has(key) || (beat.toPlaceId && /^(复记|追记)/.test(beat.title ?? ''))) {
        entries.push({
          id: `${bookId}_${chapter}_${String(beatIndex).padStart(2, '0')}`,
          bookId, chapter, beatIndex,
          fromVerse: beat.from, toVerse: beat.to,
          fromPlaceId: beat.placeId ?? null, toPlaceId: beat.toPlaceId ?? null,
          tier: 'B', mode: 'aerial_cut',
          zoomProfile: 'regional', pace: 'normal',
          scriptureRef,
          notes: '平行叙事或公文异地切镜，仅做干净视角切镜，不渲染实体移动',
        });
        touchedBooks.add(bookId);
        return;
      }

      // 3. Tier A 全书剩余全部真实 toPlaceId 行程幕自动转场
      if (beat.placeId && beat.toPlaceId && beat.placeId !== beat.toPlaceId) {
        const fromLm = landmarks.get(beat.placeId);
        const toLm = landmarks.get(beat.toPlaceId);
        if (!fromLm || !toLm) return;
        const fromCoord = [Number(fromLm.lon.toFixed(4)), Number(fromLm.lat.toFixed(4))];
        const toCoord = [Number(toLm.lon.toFixed(4)), Number(toLm.lat.toFixed(4))];
        const mode = inferMode(bookId, beat);
        const isMaritime = mode === 'roman_ship' || mode === 'galilee_boat' || mode === 'ark';
        const galileePts = mode === 'galilee_boat' ? buildGalileeWaterArc(beat.placeId, beat.toPlaceId) : null;
        const trunk = !galileePts
          ? (findTrunkSlice(routes, fromCoord, toCoord, isMaritime ? true : undefined)
            ?? findTrunkSlice(routes, fromCoord, toCoord))
          : null;
        const waypoints = galileePts ?? trunk ?? buildCurvedFallback(fromCoord, toCoord, (chapter + beatIndex) % 2 === 0 ? 1 : -1);
        const km = pathKm(waypoints);
        entries.push({
          id: `${bookId}_${chapter}_${String(beatIndex).padStart(2, '0')}`,
          bookId, chapter, beatIndex,
          fromVerse: beat.from, toVerse: beat.to,
          fromPlaceId: beat.placeId, toPlaceId: beat.toPlaceId,
          tier: 'A',
          mode,
          waypoints,
          zoomProfile: zoomProfileForKm(km),
          weather: isMaritime && /(风|浪)/.test(`${beat.title}${beat.event}`) ? 'storm' : 'calm',
          pace: /(逃|连夜|急|立时)/.test(`${beat.title}${beat.event}`) ? 'urgent' : 'normal',
          scriptureRef,
          notes: `${beat.title}（${trunk ? '匹配历史主干古道切片' : '真实地标弧线'}）`,
        });
        touchedBooks.add(bookId);
      }
    });
  }
}

const pack = {
  version: 1,
  generatedBy: 'scripts/build-journey-transitions.mjs',
  stats: {
    total: entries.length,
    tierS: entries.filter((e) => e.tier === 'S').length,
    tierA: entries.filter((e) => e.tier === 'A').length,
    tierB: entries.filter((e) => e.tier === 'B').length,
    books: touchedBooks.size,
  },
  entries,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(pack, null, 2) + '\n', 'utf8');
console.log(
  `生成完成: ${OUT_PATH}\n总条目: ${pack.stats.total} (Tier S=${pack.stats.tierS}, Tier A=${pack.stats.tierA}, Tier B=${pack.stats.tierB}), 覆盖 ${pack.stats.books} 卷`,
);
