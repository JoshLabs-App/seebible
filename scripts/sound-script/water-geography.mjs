/**
 * 水声与地貌对得上（O-69，JOSHUA 2026-12-19：徒 10 在海边却放水流声）。
 * 选声规则是按经文关键词选的，容易错：「河东」「河西」是地界不是河边，「井」「池」没有流水，
 * 「该撒利亚」会误中内陆的该撒利亚腓立比，经文只是提到远处的港口也会放海港声。
 * 这里在所有规则之后统一把关，只管水声四条（海浪 / 海港 / 船 / 流水），别的声不动：
 *   海边、海上  → 海浪（deep_ocean）、海港（harbor_dockside）、船（ship_creak_sail）
 *   加利利海    → 湖水（lake_water，CC0 湖岸录音）、湖上木船（lake_boat，CC0 划桨录音）；不放海浪、海港
 *   河、溪、泉  → 流水（river_brook）
 *   内陆、城里  → 不放水声
 * 逐卷逐章专门写的规则（scene-rules.mjs）定下的水声是照经文内容写的，这里不删，只把加利利海上的海浪换成湖水。
 * 改规则只改这里；改完跑 `node scripts/gen-sound-scripts.mjs`，排查清单见 docs/SOUND-WATER-AUDIT.md。
 */

/** 在海边的地点（幕的地名也要写着这座港或海，才算人在海边：地点表较粗，「吕大」也挂在约帕名下） */
const SEA_PLACES = new Set([
  'ap_caesarea', 'ap_joppa', 'ke_joppa', 'ap_malta', 'ap_miletus', 'ap_troas', 'ap_patmos', 'ap_fair_havens', 'ap_myra',
  'ap_paphos', 'ap_puteoli', 'ap_rhegium', 'gp_tyre_sidon', 'ke_tyre', 'ke_sidon_zarephath', 'ex_red_sea', 'ex_ezion_geber',
]);
const SEA_LABEL = /该撒利亚(?!腓立比)|约帕|推罗|西顿|海|港|岛|米利都|特罗亚|部丢利|利基翁|帕弗|每拉|佳澳|米利大|拔摩|以旬迦别/;
/** 加利利海四周的地点 */
const LAKE_PLACES = new Set(['gp_capernaum', 'gp_magdala', 'gp_bethsaida', 'gp_gerasa']);
const LAKE_WORDS = /加利利海|加利利的海|提比哩亚海|革尼撒勒湖|湖/;
const LAKESIDE_WORDS = /海|湖|船|岸|渡|网|打鱼/;

/** 不是水的「海」「河」：先从经文里拿掉再判断 */
const NOT_WATER = /铜海|河东|河西|河外|大河(?:西|东|那边)|约[旦但]河外|约[旦但]河东|约[旦但]河西|两河之间|海拔/g;
const SEA_WORDS = /大海|海边|海岛|海中|海里|海面|海岸|海口|沿海|海上|海水|红海|芦苇海|盐海|海港|码头|拔摩|航海|洋海|深渊|渊面|众水|海/;
const SHIP_WORDS = /船|舟|航海|水手|开船/;
const RIVER_WORDS = /河|溪|泉|活水|瀑|渡口|过约[旦但]|施洗|受洗|洗礼|出水|流水|水流|引水|水沟|水边|大水旁/;

const SEA_STEMS = ['deep_ocean', 'harbor_dockside'];

/**
 * @returns {string[]} 改了什么（给排查清单用），没改返回空数组
 */
export function applyWaterGeography(bookKey, ch, beat, text, ambRaw, pinned = new Set()) {
  const changes = [];
  const has = (k) => ambRaw[k] !== undefined;
  if (!has('deep_ocean') && !has('harbor_dockside') && !has('ship_creak_sail') && !has('river_brook')) return changes;
  // 创 1 太初渊面、启示录天上的海另有专门安排，不按地上的地貌管
  if ((bookKey === 'gen' && ch === 1) || bookKey === 'rev') return changes;

  const clean = text.replace(NOT_WATER, '');
  const label = beat.placeLabel || '';
  const onLake = LAKE_WORDS.test(clean) || (LAKE_PLACES.has(beat.placeId) && LAKESIDE_WORDS.test(clean));
  const noLake = clean.replace(/加利利海|加利利的海|提比哩亚海/g, '');
  const atSeaPlace = SEA_PLACES.has(beat.placeId) && SEA_LABEL.test(label);
  const seaText = !onLake && SEA_WORDS.test(noLake);
  const ship = SHIP_WORDS.test(clean);
  // 约旦河外伯大尼就是约翰施洗的河边（约 1:28、10:40）
  const river = RIVER_WORDS.test(clean) || (beat.placeId === 'gp_bethany_jordan' && /伯大尼/.test(label));
  // pinned：逐卷逐章专门规则定的声，是照经文内容写的（诗 23 水边、但 7 大海异象），不按关键词删
  const drop = (k, why) => { if (has(k) && !pinned.has(k)) { delete ambRaw[k]; changes.push(`去掉${NAMES[k]}（${why}）`); } };

  if (onLake) {
    // 加利利海：海浪、海港换成湖水
    for (const k of SEA_STEMS) {
      if (!has(k)) continue;
      const gain = ambRaw[k];
      delete ambRaw[k];
      if (!has('lake_water')) ambRaw.lake_water = Math.min(gain, 0.18);
      changes.push(`${NAMES[k]}改成湖水（加利利海是湖）`);
    }
    // 湖上的船：用木船划水声，不用底是海浪的帆船声
    if (has('ship_creak_sail')) {
      const gain = ambRaw.ship_creak_sail;
      delete ambRaw.ship_creak_sail;
      ambRaw.lake_boat = Math.min(gain, 0.19);
      changes.push('船声改成湖上木船声（加利利海是湖）');
    }
    // 湖边的「流水」其实是湖水：经文没写河、溪、泉的，换成湖岸水声
    if (has('river_brook') && !RIVER_WORDS.test(clean) && !pinned.has('river_brook')) {
      const gain = ambRaw.river_brook;
      delete ambRaw.river_brook;
      if (!has('lake_water')) ambRaw.lake_water = Math.min(gain, 0.18);
      changes.push('流水声改成湖水（加利利海是湖）');
    }
    return changes;
  }
  if (!atSeaPlace && !seaText && !ship) {
    drop('deep_ocean', '不在海边，经文也没写海');
    drop('harbor_dockside', '人不在港口，经文只是提到那座城');
    drop('ship_creak_sail', '经文没有船');
  } else if (!atSeaPlace && !seaText && has('harbor_dockside')) {
    drop('harbor_dockside', '人不在港口');
  }
  if (!ship) drop('ship_creak_sail', '经文没有船');
  if (!river) drop('river_brook', (atSeaPlace || seaText) ? '这里是海边，不是河' : '经文里没有河、溪、泉，只有井、池或「河东」这类地界');
  // 海边的幕原来只有流水声：补上海浪
  if ((atSeaPlace || seaText) && !has('deep_ocean') && !has('harbor_dockside') && changes.some((c) => c.includes('流水'))) {
    ambRaw[atSeaPlace ? 'harbor_dockside' : 'deep_ocean'] = 0.18;
    changes.push(`补上${atSeaPlace ? '海港海浪' : '海浪'}`);
  }
  return changes;
}

const NAMES = { deep_ocean: '海浪', harbor_dockside: '海港声', ship_creak_sail: '船声', river_brook: '流水声', lake_water: '湖水声', lake_boat: '湖上木船声' };
